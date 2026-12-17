/** Asset graph + findings service. Every write carries a commandId. */

import type {
  Asset,
  AssetEdge,
  AssetKind,
  Finding,
  FindingStatus,
  Severity,
} from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str, oneOf, stringArray, int, bool } from '../validation/v.js'
import { SeveritySchema, FindingStatusSchema } from './schemas.js'
import { requireAsset, requireCommand, requireFinding, taskAssetIds } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import { refreshExploration } from './exploration-service.js'
import { explorationPatch, isGoalSatisfied, taskProductionsFromState } from '../domain/exploration.js'
import type { Actor } from '../../shared/entities.js'

const AssetKinds = [
  'root', 'domain', 'ip', 'cidr', 'service', 'url', 'endpoint', 'tech', 'cert', 'asset',
] as const

const UpsertSchema = obj({
  kind: oneOf(AssetKinds),
  value: str({ min: 1, max: 500 }),
  label: str({ max: 300 }).default(''),
  ip: str({ max: 100 }).default(''),
  port: str({ max: 20 }).default(''),
  proto: str({ max: 20 }).default(''),
  tech: stringArray({ max: 50 }).default([]),
  tags: stringArray({ max: 50 }).default([]),
  note: str({ max: 2000 }).default(''),
  commandId: str({ min: 1, max: 120 }),
})

const ArchiveSchema = obj({ assetId: str({ min: 1 }), archived: bool().default(true) })

const LinkSchema = obj({
  from: str({ min: 1, max: 120 }),
  to: str({ min: 1, max: 120 }),
  type: str({ min: 1, max: 60 }),
  label: str({ max: 200 }).default(''),
  note: str({ max: 1000 }).default(''),
  commandId: str({ min: 1, max: 120 }),
})

const RemoveSchema = obj({
  nodeId: str({ min: 1 }),
  reason: str({ min: 1, max: 1000 }),
})

const FindingUpsertSchema = obj({
  assetId: str({ max: 120 }).default(''),
  title: str({ min: 1, max: 300 }),
  severity: SeveritySchema,
  type: str({ min: 1, max: 100 }),
  endpoint: str({ max: 1000 }).default(''),
  param: str({ max: 300 }).default(''),
  payload: str({ max: 4000 }).default(''),
  cve: str({ max: 40 }).default(''),
  description: str({ max: 8000 }).default(''),
  commandIds: stringArray({ max: 50 }),
})

const FindingStatusSchemaUpdate = obj({
  findingId: str({ min: 1 }),
  status: oneOf(['verified', 'false-positive', 'fixed'] as const),
  note: str({ min: 1, max: 2000 }),
})

const QuerySchema = obj({
  q: str({ max: 300 }).default(''),
  kind: oneOf(AssetKinds).optional(),
  limit: int({ min: 1, max: 2000 }).default(500),
})

const NeighborsSchema = obj({
  nodeId: str({ min: 1 }),
  depth: int({ min: 1, max: 2 }).default(1),
})

const FindingListSchema = obj({
  severity: SeveritySchema.optional(),
  status: oneOf(['open', 'verified', 'false-positive', 'fixed'] as const).optional(),
  limit: int({ min: 1, max: 1000 }).default(500),
})

const ExportSchema = obj({ format: oneOf(['json', 'md'] as const).default('json') })

export class AssetService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'asset.upsert',
      capability: 'asset.write',
      write: true,
      schema: UpsertSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        this.assertCommand(ctx.payload.commandId)
        if (ctx.actor.kind === 'specialist') {
          if (ctx.actor.taskId === undefined) throw conflict('专员写资产必须绑定当前 Task')
          const command = state.commands.get(ctx.payload.commandId)
          if (command === undefined || command.taskId !== ctx.actor.taskId) throw conflict('证据命令不属于当前 Task')
        }
        if (state.tombstones.assetValues.has(`${ctx.payload.kind}:${ctx.payload.value.toLowerCase()}`)) {
          throw conflict('同值资产已被删除，不能复活；如需恢复请联系人类')
        }
        const existing = [...state.assets.values()].find((asset) => asset.kind === ctx.payload.kind && asset.value.trim().toLowerCase() === ctx.payload.value.trim().toLowerCase())
        if (existing !== undefined && ctx.actor.kind === 'specialist') {
          const existingCommand = existing.commandId.length > 0 ? state.commands.get(existing.commandId) : undefined
          if (existingCommand?.taskId !== ctx.actor.taskId) throw conflict('该资产由其他 Task 创建，不能跨 Task 覆盖')
        }
        const now = ctx.now
        const base: Asset = existing ?? {
          id: this.env.ids.asset(),
          kind: ctx.payload.kind as AssetKind,
          value: ctx.payload.value,
          label: ctx.payload.label,
          ...(ctx.payload.ip.length > 0 ? { ip: ctx.payload.ip } : {}),
          ...(ctx.payload.port.length > 0 ? { port: ctx.payload.port } : {}),
          ...(ctx.payload.proto.length > 0 ? { proto: ctx.payload.proto } : {}),
          tech: [],
          tags: [],
          note: '',
          commandId: ctx.payload.commandId,
          commandIds: [],
          createdAt: now,
          updatedAt: now,
        }
        const asset: Asset = {
          ...base,
          label: ctx.payload.label.length > 0 ? ctx.payload.label : base.label,
          tech: [...new Set([...base.tech, ...ctx.payload.tech])],
          tags: [...new Set([...base.tags, ...ctx.payload.tags])],
          note: ctx.payload.note.length > 0 ? ctx.payload.note : base.note,
          commandId: ctx.payload.commandId,
          commandIds: [...new Set([...base.commandIds, ctx.payload.commandId])],
          updatedAt: now,
        }
        if (asset.ip === undefined && ctx.payload.ip.length > 0) asset.ip = ctx.payload.ip
        if (asset.port === undefined && ctx.payload.port.length > 0) asset.port = ctx.payload.port
        if (asset.proto === undefined && ctx.payload.proto.length > 0) asset.proto = ctx.payload.proto
        const events: UnsequencedEvent[] = existing === undefined
          ? [{ type: 'node.created', payload: { asset }, actor: ctx.actor }]
          : [{ type: 'node.updated', payload: { asset }, actor: ctx.actor }]
        events.push(this.explorationEvent([asset], [], [], ctx.actor, now))
        return { data: asset, events, after: async () => { await this.refreshExploration([asset.id], []) } }
      },
    })

    this.env.bus.register({
      op: 'asset.link',
      capability: 'asset.write',
      write: true,
      schema: LinkSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        this.assertCommand(ctx.payload.commandId)
        const fromAsset = requireAsset(state, ctx.payload.from)
        const toAsset = requireAsset(state, ctx.payload.to)
        if (ctx.actor.kind === 'specialist') {
          const command = state.commands.get(ctx.payload.commandId)
          if (ctx.actor.taskId === undefined || command?.taskId !== ctx.actor.taskId) throw conflict('证据命令不属于当前 Task')
          const currentTask = ctx.actor.taskId === undefined ? undefined : state.tasks.get(ctx.actor.taskId)
          const inScope = (asset: Asset): boolean => {
            const owner = asset.commandId.length > 0 ? state.commands.get(asset.commandId) : undefined
            return owner?.taskId === ctx.actor.taskId || currentTask?.assetIds.includes(asset.id) === true
          }
          if (!inScope(fromAsset) && !inScope(toAsset)) throw conflict('关系至少一端必须属于当前 Task')
        }
        const existing = [...state.assetEdges.values()].find((edge) =>
          edge.from === ctx.payload.from && edge.to === ctx.payload.to && edge.type === ctx.payload.type)
        const edge: AssetEdge = existing === undefined
          ? {
              id: this.env.ids.next('e'),
              from: ctx.payload.from,
              to: ctx.payload.to,
              type: ctx.payload.type,
              label: ctx.payload.label,
              note: ctx.payload.note,
              commandId: ctx.payload.commandId,
              createdAt: ctx.now,
            }
          : { ...existing, label: ctx.payload.label, note: ctx.payload.note, commandId: ctx.payload.commandId }
        const events: UnsequencedEvent[] = existing === undefined
          ? [{ type: 'edge.created', payload: { assetEdge: edge }, actor: ctx.actor }]
          : [{ type: 'edge.updated', payload: { assetEdge: edge }, actor: ctx.actor }]
        events.push(this.explorationEvent([], [edge], [], ctx.actor, ctx.now))
        return { data: edge, events, after: async () => { await this.refreshExploration([edge.from, edge.to], []) } }
      },
    })

    this.env.bus.register({
      op: 'asset.archive',
      capability: 'asset.delete',
      write: true,
      schema: ArchiveSchema,
      execute: async (ctx) => {
        const asset = requireAsset(this.env.store.state, ctx.payload.assetId)
        if (ctx.actor.kind === 'specialist') {
          const task = ctx.actor.taskId === undefined ? undefined : this.env.store.state.tasks.get(ctx.actor.taskId)
          if (task === undefined || !task.assetIds.includes(asset.id)) {
            throw conflict('专员只能归档当前 Task 范围内的资产')
          }
        }
        const updated: Asset = { ...asset, archived: ctx.payload.archived, updatedAt: ctx.now }
        return {
          data: updated,
          events: [{ type: 'node.updated', payload: { asset: updated }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'graph.delete',
      capability: 'asset.delete',
      write: true,
      schema: RemoveSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const asset = requireAsset(state, ctx.payload.nodeId)
        if (ctx.actor.kind === 'specialist') {
          const task = ctx.actor.taskId === undefined ? undefined : state.tasks.get(ctx.actor.taskId)
          if (task === undefined || !task.assetIds.includes(asset.id)) {
            throw conflict('专员只能删除当前 Task 范围内的资产')
          }
        }
        const exploration = this.prunedExploration(asset.id, ctx.now)
        const removedEdgeIds = [...this.env.store.state.assetEdges.values()].filter((edge) => edge.from === asset.id || edge.to === asset.id).map((edge) => edge.id)
        const removedFindingIds = [...this.env.store.state.findings.values()].filter((finding) => finding.assetId === asset.id).map((finding) => finding.id)
        const events: UnsequencedEvent[] = [
          { type: 'node.removed', payload: { assetId: asset.id, reason: ctx.payload.reason, kind: asset.kind, value: asset.value, removedEdgeIds, removedFindingIds }, actor: ctx.actor },
        ]
        if (exploration !== null) {
          events.push(state.exploration === null
            ? { type: 'exploration.updated', payload: { exploration }, actor: ctx.actor }
            : { type: 'exploration.patched', payload: { patch: explorationPatch(state.exploration, exploration), baseVersion: state.exploration.version ?? 0 }, actor: ctx.actor })
        }
        return { data: { nodeId: asset.id }, events }
      },
    })

    this.env.bus.register({
      op: 'finding.upsert',
      capability: 'finding.write',
      write: true,
      schema: FindingUpsertSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        if (ctx.payload.commandIds.length === 0) throw validation('登记漏洞必须提供至少一个 commandId')
        for (const commandId of ctx.payload.commandIds) {
          const command = requireCommand(state, commandId)
          if (ctx.actor.kind === 'specialist' && (ctx.actor.taskId === undefined || command.taskId !== ctx.actor.taskId)) {
            throw conflict('漏洞证据命令不属于当前 Task')
          }
        }
        if (ctx.payload.assetId.length > 0) {
          const asset = requireAsset(state, ctx.payload.assetId)
          if (ctx.actor.kind === 'specialist') {
            const owner = asset.commandId.length > 0 ? state.commands.get(asset.commandId) : undefined
            const currentTask = ctx.actor.taskId === undefined ? undefined : state.tasks.get(ctx.actor.taskId)
            if (ctx.actor.taskId === undefined || (owner?.taskId !== ctx.actor.taskId && currentTask?.assetIds.includes(asset.id) !== true)) {
              throw conflict('漏洞关联资产不属于当前 Task')
            }
          }
        }
        const finding: Finding = {
          id: this.env.ids.finding(),
          assetId: ctx.payload.assetId,
          title: ctx.payload.title,
          severity: ctx.payload.severity as Severity,
          type: ctx.payload.type,
          endpoint: ctx.payload.endpoint,
          param: ctx.payload.param,
          payload: ctx.payload.payload,
          cve: ctx.payload.cve,
          description: ctx.payload.description,
          status: 'open',
          commandIds: [...new Set(ctx.payload.commandIds)],
          evidence: '',
          createdAt: ctx.now,
          updatedAt: ctx.now,
        }
        const events: UnsequencedEvent[] = [{ type: 'vuln.created', payload: { finding }, actor: ctx.actor }]
        events.push(this.explorationEvent([], [], [finding], ctx.actor, ctx.now))
        return { data: finding, events, after: async () => { await this.refreshExploration([], [finding.id]) } }
      },
    })

    this.env.bus.register({
      op: 'finding.updateStatus',
      capability: 'finding.status',
      write: true,
      schema: FindingStatusSchemaUpdate,
      execute: async (ctx) => {
        if (ctx.payload.status === 'verified') throw conflict('verified 只能由 QA 验收写入')
        if (ctx.actor.kind !== 'human' && ctx.actor.kind !== 'commander') throw validation('只有人类/总指挥可以处置漏洞状态')
        const finding = requireFinding(this.env.store.state, ctx.payload.findingId)
        const nextStatus = ctx.payload.status as FindingStatus
        if (nextStatus === finding.status) throw conflict('漏洞状态未变化')
        const finding2: Finding = {
          ...finding,
          status: nextStatus,
          description: `${finding.description}\n\n[状态变更] ${ctx.actor.name}: ${ctx.payload.note}`.trim(),
          updatedAt: ctx.now,
        }
        return { data: finding2, events: [{ type: 'vuln.updated', payload: { finding: finding2 }, actor: ctx.actor }] }
      },
    })

    this.env.bus.register({
      op: 'graph.query',
      capability: 'asset.read',
      write: false,
      schema: QuerySchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const visible = this.visibleAssetIds(ctx.actor)
        const q = ctx.payload.q.trim().toLowerCase()
        let assets = [...state.assets.values()]
        if (visible !== null) assets = assets.filter((asset) => visible.has(asset.id))
        if (ctx.payload.kind !== undefined) assets = assets.filter((asset) => asset.kind === ctx.payload.kind)
        if (q.length > 0) {
          assets = assets.filter((asset) => `${asset.value}\n${asset.label}\n${asset.tags.join(' ')}`.toLowerCase().includes(q))
        }
        assets.sort((a, b) => a.createdAt - b.createdAt)
        assets = assets.slice(0, ctx.payload.limit)
        const ids = new Set(assets.map((asset) => asset.id))
        const edges = [...state.assetEdges.values()].filter((edge) => ids.has(edge.from) && ids.has(edge.to))
        const findings = [...state.findings.values()].filter((finding) => finding.assetId.length > 0 && ids.has(finding.assetId))
        return { data: { nodes: assets, edges, findings, nextCursor: null }, events: [] }
      },
    })

    this.env.bus.register({
      op: 'graph.neighbors',
      capability: 'asset.read',
      write: false,
      schema: NeighborsSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        requireAsset(state, ctx.payload.nodeId)
        const visible = this.visibleAssetIds(ctx.actor)
        const nodes = new Set<string>([ctx.payload.nodeId])
        let frontier = new Set<string>([ctx.payload.nodeId])
        for (let depth = 0; depth < ctx.payload.depth; depth++) {
          const next = new Set<string>()
          for (const edge of state.assetEdges.values()) {
            if (frontier.has(edge.from)) next.add(edge.to)
            if (frontier.has(edge.to)) next.add(edge.from)
          }
          for (const id of next) if (!nodes.has(id)) nodes.add(id)
          frontier = next
        }
        const assets = [...nodes]
          .map((id) => state.assets.get(id))
          .filter((asset): asset is Asset => asset !== undefined && (visible === null || visible.has(asset.id)))
        const ids = new Set(assets.map((asset) => asset.id))
        const edges = [...state.assetEdges.values()].filter((edge) => ids.has(edge.from) && ids.has(edge.to))
        const findings = [...state.findings.values()].filter((finding) => finding.assetId.length > 0 && ids.has(finding.assetId))
        return { data: { nodes: assets, edges, findings }, events: [] }
      },
    })

    this.env.bus.register({
      op: 'finding.list',
      capability: 'finding.read',
      write: false,
      schema: FindingListSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const visible = this.visibleAssetIds(ctx.actor)
        let findings = [...state.findings.values()]
        if (visible !== null) {
          findings = findings.filter((finding) => finding.assetId.length === 0 || visible.has(finding.assetId))
        }
        if (ctx.payload.severity !== undefined) findings = findings.filter((finding) => finding.severity === ctx.payload.severity)
        if (ctx.payload.status !== undefined) findings = findings.filter((finding) => finding.status === ctx.payload.status)
        findings.sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.createdAt - a.createdAt)
        return { data: findings.slice(0, ctx.payload.limit), events: [] }
      },
    })

    this.env.bus.register({
      op: 'graph.export',
      capability: 'asset.read',
      write: false,
      schema: ExportSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const data = {
          projectId: state.projectId,
          mission: state.mission,
          assets: [...state.assets.values()],
          edges: [...state.assetEdges.values()],
          findings: [...state.findings.values()],
          exportedAt: ctx.now,
        }
        if (ctx.payload.format === 'json') return { data: { format: 'json', content: JSON.stringify(data, null, 2) }, events: [] }
        const lines: string[] = [`# 资产导出 · ${data.mission?.name ?? state.projectId}`, '']
        lines.push(`导出时间：${new Date(ctx.now).toISOString()}`, '')
        lines.push('## 资产')
        for (const asset of data.assets) lines.push(`- \`${asset.kind}\` **${asset.value}**${asset.label.length > 0 ? ` — ${asset.label}` : ''}`)
        lines.push('', '## 关系')
        for (const edge of data.edges) lines.push(`- ${edge.from} --${edge.type}--> ${edge.to}`)
        lines.push('', '## 漏洞')
        for (const finding of data.findings) lines.push(`- [${finding.severity}] ${finding.title}（${finding.status}）`)
        return { data: { format: 'md', content: lines.join('\n') }, events: [] }
      },
    })
  }

  assertCommand(commandId: string): void {
    requireCommand(this.env.store.state, commandId)
    const command = this.env.store.state.commands.get(commandId)
    if (command !== undefined && command.status !== 'finished') {
      throw conflict('命令尚未完成，不能作为证据')
    }
  }

  private explorationEvent(assets: Asset[], edges: AssetEdge[], findings: Finding[], actor: Actor, now: number): UnsequencedEvent {
    const state = this.env.store.state
    const mission = state.mission
    const base = state.exploration ?? {
      goal: { text: '默认目标', condition: '', status: 'open' as const },
      nodes: [],
      edges: [],
      frontier: [],
      cursor: null,
      bestPath: [],
      deadEnds: [],
      budget: { maxSteps: 500, maxMinutes: 1440, maxCommands: 2000, maxTokens: this.env.settings.get().exploration.unlimitedTokens ? 0 : this.env.settings.get().exploration.tokenBudget, steps: 0, commands: 0, tokens: 0, startedAt: now },
      termination: null,
      updatedAt: now,
    }
    const exploration = refreshExploration({
      exploration: base,
      scope: mission?.scope ?? [],
      now,
      limit: this.env.settings.get().exploration.frontierLimit,
      authorizeAll: this.env.settings.get().operator.autoAuthorizeAll,
      assets,
      assetEdges: edges,
      findings,
      taskProductions: taskProductionsFromState(state),
    })
    if (state.exploration === null) return { type: 'exploration.updated', payload: { exploration }, actor }
    return { type: 'exploration.patched', payload: { patch: explorationPatch(state.exploration, exploration), baseVersion: state.exploration.version ?? 0 }, actor }
  }

  private prunedExploration(assetId: string, now: number): import('../../shared/entities.js').Exploration | null {
    const state = this.env.store.state
    const exploration = state.exploration
    if (exploration === null) return null
    const nodeId = this.env.store.state.exploration?.nodes.find((node) => node.assetId === assetId)?.id
    if (nodeId === undefined) return null
    const nodes = exploration.nodes.filter((node) => node.id !== nodeId)
    const edges = exploration.edges.filter((edge) => edge.from !== nodeId && edge.to !== nodeId)
    const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
    return {
      ...exploration,
      nodes,
      edges,
      frontier: edges.filter((edge) => edge.status === 'candidate' && !activeIds.has(edge.id)).map((edge) => edge.id),
      updatedAt: now,
    }
  }

  private visibleAssetIds(actor: Actor): Set<string> | null {
    const state = this.env.store.state
    if (actor.kind === 'specialist') {
      const task = actor.taskId === undefined ? undefined : state.tasks.get(actor.taskId)
      if (task === undefined) return new Set()
      const ids = new Set(taskAssetIds(state, task))
      for (const edge of state.assetEdges.values()) {
        if (ids.has(edge.from)) ids.add(edge.to)
        if (ids.has(edge.to)) ids.add(edge.from)
      }
      return ids
    }
    if (actor.kind === 'qa') {
      const ids = new Set<string>()
      const task = actor.taskId === undefined ? undefined : state.tasks.get(actor.taskId)
      const tasks = task === undefined ? [...state.tasks.values()].filter((candidate) => candidate.status === 'review') : [task]
      for (const candidate of tasks) for (const id of candidate.evidence.nodeIds) ids.add(id)
      return ids
    }
    return null
  }
  private async refreshExploration(assetIds: string[], findingIds: string[]): Promise<void> {
    try {
      await this.env.bus.dispatch('exploration.refresh', {
        actor: { kind: 'system', id: 'system', name: 'system', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: { assets: assetIds, findingIds },
        idempotencyKey: `sys:explore-refresh:${this.env.store.state.seq}`,
      })
    } catch (error) {
      this.env.log('warn', 'exploration refresh after asset failed', { error: error instanceof Error ? error.message : String(error) })
    }
  }

}

function severityRank(severity: Severity): number {
  switch (severity) {
    case 'critical': return 5
    case 'high': return 4
    case 'medium': return 3
    case 'low': return 2
    case 'info': return 1
  }
}

void isGoalSatisfied
