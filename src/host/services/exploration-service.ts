/**
 * Exploration service: candidate generation, frontier, next-edge selection,
 * outcome write-back, and termination.
 */

import type { Asset, AssetEdge, Exploration, ExplorationEdge, Finding, Task } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import type { TaskProduction } from '../domain/exploration.js'
import { arr, int, num, obj, oneOf, str, stringArray } from '../validation/v.js'
import {
  actionDefinition,
  addKnownRelationEdge,
  applyTaskProductions,
  candidateKey,
  candidateTargetAllowed,
  computeBestPath,
  computeUtility,
  createInitialExploration,
  explorationPatch,
  budgetExhausted,
  generateCandidates,
  hashId,
  isActionApplicable,
  markEdge,
  nodeSemanticFingerprint,
  pruneInapplicableCandidateEdges,
  rebuildFrontier,
  scopeAllowsValue,
  taskProductionsFromState,
  selectNextEdge,
  upsertAssetNode,
} from '../domain/exploration.js'
import { requireCommand, requireMission } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import { makeTask, TASK_STATUS_ORDER } from './task-factory.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'

export interface NextResult {
  done: boolean
  reason?: string
  edgeId?: string
  taskId?: string
  task?: Task
}

function nextResult(value: NextResult): NextResult {
  return value
}

const GetSchema = obj({})

const NextSchema = obj({})

const MarkSchema = obj({
  edgeId: str({ min: 1 }),
  status: oneOf(['candidate', 'active', 'known', 'dead', 'blocked'] as const),
  to: str({ max: 300 }).optional(),
  commandIds: stringArray({ max: 50 }).default([]),
  sourceTaskIds: stringArray({ max: 50 }).default([]),
  paths: stringArray({ max: 50 }).default([]),
  note: str({ max: 1000 }).default(''),
})

const ProposedActionSchema = obj({
  action: str({ min: 1, max: 64, pattern: /^[a-z][a-z0-9_]*$/ }),
  label: str({ min: 1, max: 120 }),
  role: str({ min: 1, max: 40 }),
  goal: str({ min: 1, max: 1000 }),
  acceptance: str({ min: 1, max: 1000 }),
  rationale: str({ max: 1000 }).default(''),
  requiredEvidence: stringArray({ max: 20 }).default([]),
  risk: num({ min: 0, max: 5 }),
  cost: num({ min: 1, max: 5 }),
  infoGain: num({ min: 1, max: 5 }),
  confidence: num({ min: 0, max: 1 }),
})

const ProposeSchema = obj({
  nodeId: str({ min: 1 }),
  rationale: str({ max: 1000 }).default(''),
  actions: arr(ProposedActionSchema, { max: 5 }).default([]),
})

const FinishSchema = obj({
  reason: oneOf([
    'goal_reached', 'frontier_empty', 'budget_exhausted', 'deadline',
    'authorization_blocked', 'risk_blocked', 'human_stop',
  ] as const),
  note: str({ max: 1000 }).default(''),
  goalStatus: oneOf(['open', 'reached', 'blocked'] as const).optional(),
})

const AssignSchema = obj({ taskId: str({ min: 1 }), edgeId: str({ min: 1 }) })
void int

/** Pure refresh: add known nodes/edges, generate candidates, rebuild frontier. */
export function refreshExploration(input: {
  exploration: Exploration
  scope: string[]
  now: number
  limit: number
  maxRisk?: number
  authorizeAll?: boolean
  assets?: Asset[]
  assetEdges?: AssetEdge[]
  findings?: Finding[]
  taskProductions?: readonly TaskProduction[]
}): Exploration {
  let exploration = input.exploration
  for (const asset of input.assets ?? []) {
    exploration = upsertAssetNode(exploration, asset, input.now)
  }
  for (const assetEdge of input.assetEdges ?? []) {
    exploration = addKnownRelationEdge(exploration, assetEdge, input.now)
  }
  for (const finding of input.findings ?? []) {
    const nodeId = `n_${finding.id}`
    const existing = exploration.nodes.find((node) => node.id === nodeId)
    const metadata = {
      value: finding.title,
      label: `${finding.severity.toUpperCase()} · ${finding.title}`,
      findingId: finding.id,
      findingType: finding.type,
      findingSeverity: finding.severity,
      findingEndpoint: finding.endpoint,
      findingCommandCount: finding.commandIds.length,
    }
    if (existing === undefined) {
      exploration = {
        ...exploration,
        nodes: [...exploration.nodes, {
          id: nodeId,
          kind: 'finding',
          status: 'known',
          ...metadata,
          createdAt: input.now,
        }],
      }
    } else if (existing.value !== metadata.value || existing.label !== metadata.label || existing.findingType !== metadata.findingType || existing.findingSeverity !== metadata.findingSeverity || existing.findingEndpoint !== metadata.findingEndpoint || existing.findingCommandCount !== metadata.findingCommandCount) {
      exploration = {
        ...exploration,
        nodes: exploration.nodes.map((node) => node.id === nodeId ? { ...node, ...metadata } : node),
      }
    }
  }
  if (input.taskProductions !== undefined && input.taskProductions.length > 0) {
    exploration = applyTaskProductions(exploration, input.taskProductions, input.now)
  }
  exploration = pruneInapplicableCandidateEdges(exploration)
  const generated = generateCandidates({
    exploration,
    scope: input.scope,
    now: input.now,
    limit: input.limit,
    ...(input.maxRisk === undefined ? {} : { maxRisk: input.maxRisk }),
    ...(input.authorizeAll === true ? { authorizeAll: true } : {}),
  })
  const edges = generated.length === 0 ? exploration.edges : [...exploration.edges, ...generated]
  const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
  const frontier = rebuildFrontier(edges, activeIds, input.limit, input.maxRisk ?? 5)
  if (exploration.termination === 'frontier_empty' && (frontier.length > 0 || activeIds.size > 0)) {
    return {
      ...exploration,
      edges,
      frontier,
      termination: null,
      goal: { ...exploration.goal, status: exploration.goal.status === 'blocked' ? 'open' : exploration.goal.status },
      updatedAt: input.now,
    }
  }
  return { ...exploration, edges, frontier, updatedAt: input.now }
}

export class ExplorationService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'exploration.account',
      capability: 'exploration.mark',
      write: true,
      schema: obj({
        commands: int({ min: 0, max: 1000 }).default(0),
        tokens: int({ min: 0, max: 10_000_000 }).default(0),
        steps: int({ min: 0, max: 1000 }).default(0),
      }),
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        const updated: Exploration = {
          ...exploration,
          budget: {
            ...exploration.budget,
            commands: exploration.budget.commands + ctx.payload.commands,
            tokens: exploration.budget.tokens + ctx.payload.tokens,
            steps: exploration.budget.steps + ctx.payload.steps,
          },
          updatedAt: ctx.now,
        }
        return { data: updated.budget, events: [{ type: 'exploration.budgeted', payload: { commands: ctx.payload.commands, tokens: ctx.payload.tokens, steps: ctx.payload.steps }, actor: ctx.actor }] }
      },
    })

    this.env.bus.register({
      op: 'exploration.get',
      capability: 'exploration.read',
      write: false,
      schema: GetSchema,
      execute: async () => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) return { data: null, events: [] }
        return {
          data: {
            ...exploration,
            frontier: exploration.frontier.slice(0, this.env.settings.get().exploration.frontierLimit),
            candidates: exploration.edges.filter((edge) => edge.status === 'candidate').length,
            active: exploration.edges.filter((edge) => edge.status === 'active').length,
            known: exploration.edges.filter((edge) => edge.status === 'known').length,
            dead: exploration.edges.filter((edge) => edge.status === 'dead').length,
            blocked: exploration.edges.filter((edge) => edge.status === 'blocked').length,
          },
          events: [],
        }
      },
    })

    this.env.bus.register({
      op: 'exploration.refresh',
      capability: 'exploration.next',
      write: true,
      schema: obj({ assets: stringArray({ max: 200 }).default([]) , findingIds: stringArray({ max: 100 }).default([]) }),
      execute: async (ctx) => {
        const mission = requireMission(this.env.store.state)
        const base = this.baseExploration(ctx.now)
        const assets = ctx.payload.assets
          .map((id) => this.env.store.state.assets.get(id))
          .filter((asset): asset is Asset => asset !== undefined)
        const findings = ctx.payload.findingIds
          .map((id) => this.env.store.state.findings.get(id))
          .filter((finding): finding is Finding => finding !== undefined)
        const exploration = refreshExploration({
          exploration: base,
          scope: mission.scope,
          now: ctx.now,
          limit: this.env.settings.get().exploration.frontierLimit,
          maxRisk: this.env.settings.get().exploration.riskCeiling,
          authorizeAll: this.env.settings.get().operator.autoAuthorizeAll,
          assets,
          assetEdges: [...this.env.store.state.assetEdges.values()],
          findings,
          taskProductions: taskProductionsFromState(this.env.store.state),
        })
        return {
          data: exploration,
          events: [this.explorationEvent(exploration, ctx.actor)],
        }
      },
    })

    this.env.bus.register({
      op: 'exploration.next',
      capability: 'exploration.next',
      write: true,
      schema: NextSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        if (mission.status !== 'running') throw conflict('Mission 未运行，不能扩展探索')
        if (state.runtime.status === 'paused') throw conflict('团队已暂停，不能扩展探索')
        if (state.runtime.status === 'deadline') throw conflict('已到截止时间，不能扩展探索')
        const seeded = refreshExploration({
          exploration: this.baseExploration(ctx.now),
          scope: mission.scope,
          now: ctx.now,
          limit: this.env.settings.get().exploration.frontierLimit,
          maxRisk: this.env.settings.get().exploration.riskCeiling,
          authorizeAll: this.env.settings.get().operator.autoAuthorizeAll,
          taskProductions: taskProductionsFromState(this.env.store.state),
        })
        const base = seeded
        if (base.termination !== null) {
          return { data: nextResult({ done: true, reason: base.termination }), events: [this.explorationEvent(base, ctx.actor)] }
        }
        if (budgetExhausted(base, ctx.now, this.env.settings.get().exploration.unlimitedTokens)) {
          const exploration: Exploration = {
            ...base,
            termination: 'budget_exhausted',
            goal: { ...base.goal, status: 'blocked' },
            updatedAt: ctx.now,
          }
          return { data: nextResult({ done: true, reason: 'budget_exhausted' }), events: [this.explorationEvent(exploration, ctx.actor)] }
        }
        const edge = selectNextEdge(base, this.env.settings.get().exploration.riskCeiling)
        if (edge === null) {
          return { data: nextResult({ done: true, reason: 'frontier_empty' }), events: [this.explorationEvent({ ...base, updatedAt: ctx.now }, ctx.actor)] }
        }
        const edgeBusy = [...this.env.store.state.tasks.values()].some((task) => task.explorationEdgeId === edge.id && !['passed', 'failed', 'canceled'].includes(task.status))
        if (edgeBusy) return { data: nextResult({ done: true, reason: 'edge_busy' }), events: [this.explorationEvent({ ...base, updatedAt: ctx.now }, ctx.actor)] }
        const autoAuthorizeAll = this.env.settings.get().operator.autoAuthorizeAll
        const status = autoAuthorizeAll || edge.risk <= this.env.settings.get().exploration.autoApproveRisk ? 'approved' : 'proposed'
        const targetNode = base.nodes.find((node) => node.id === edge.to)
        const targetFinding = targetNode?.findingId === undefined ? undefined : this.env.store.state.findings.get(targetNode.findingId)
        const reportRole = canonicalSpecialistRole(edge.role) === 'report'
        const producerTasks = reportRole && targetFinding !== undefined
          ? [...new Set(targetFinding.commandIds.map((commandId) => this.env.store.state.commands.get(commandId)?.taskId).filter((id): id is string => id !== undefined && id !== null))]
          : []
        const task = makeTask({
          id: this.env.ids.task(),
          missionId: mission.id,
          planId: null,
          title: `探索：${edge.label}`,
          goal: reportRole
            ? `汇总上游证据形成可复核交付报告；引用本次发现的 finding、commandId 与 sourceTaskIds。`
            : (edge.goal ?? `从 ${edge.from} 执行 ${edge.action}；只做该前沿扩展并取得证据。`),
          acceptance: reportRole
            ? '报告提交必须包含 sourceTaskIds/path，逐项引用上游 commandId 与 finding；不能只写结论。'
            : `${edge.acceptance ?? '给出可复核 commandId/节点/漏洞证据；成功或失败都要说明。'}${edge.requiredEvidence !== undefined && edge.requiredEvidence.length > 0 ? ` 必需证据：${edge.requiredEvidence.join('、')}` : ''}`,
          role: edge.role === 'scout' ? 'scout' : edge.role === 'web' ? 'web' : edge.role,
          dependsOn: reportRole ? producerTasks : [],
          assetIds: reportRole && targetFinding?.assetId ? [targetFinding.assetId] : [],
          status,
          explorationEdgeId: edge.id,
          agent: edge.agentSpec ?? { name: `专员·${edge.role}`, prompt: '', skills: [edge.role], mcp: [], tier: '' },
          priority: Math.round(50 + edge.utility * 10),
          budget: {
            maxSteps: this.env.settings.get().agents.maxStepsPerSpecialist,
            maxMinutes: this.env.settings.get().agents.maxMinutesPerSpecialist,
            maxCommands: this.env.settings.get().agents.maxCommandsPerSpecialist,
            maxTokens: this.env.settings.get().agents.maxTokensPerSpecialist,
          },
          createdBy: 'exploration',
          reworkOf: null,
          reworkDepth: 0,
          automationDepth: 0,
          ruleId: null,
          now: ctx.now,
        })
        const activeEdges = base.edges.map((candidate) => candidate.id === edge.id
          ? { ...candidate, status: 'active' as const, updatedAt: ctx.now }
          : candidate)
        const activeIds = new Set(activeEdges.filter((candidate) => candidate.status === 'active').map((candidate) => candidate.id))
        const exploration: Exploration = {
          ...base,
          edges: activeEdges,
          frontier: rebuildFrontier(activeEdges, activeIds, this.env.settings.get().exploration.frontierLimit, this.env.settings.get().exploration.riskCeiling),
          cursor: edge.to,
          bestPath: computeBestPath(activeEdges, edge.id),
          budget: { ...base.budget, steps: base.budget.steps + 1 },
          updatedAt: ctx.now,
        }
        const events: UnsequencedEvent[] = [{ type: 'task.created', payload: { task }, actor: ctx.actor }]
        if (status === 'approved') events.push({ type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor })
        events.push(this.explorationEvent(exploration, ctx.actor))
        return { data: nextResult({ done: false, edgeId: edge.id, taskId: task.id, task }), events }
      },
    })

    this.env.bus.register({
      op: 'exploration.mark',
      capability: 'exploration.mark',
      write: true,
      schema: MarkSchema,
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        const edge = exploration.edges.find((candidate) => candidate.id === ctx.payload.edgeId)
        if (edge === undefined) throw validation('探索边不存在')
        const retiredQaPass = (edge.status === 'dead' || edge.status === 'blocked') && ctx.payload.status === 'known' && ctx.actor.kind === 'system' && ctx.payload.note.startsWith('QA passed')
        if ((edge.status === 'dead' || edge.status === 'blocked') && !retiredQaPass) {
          throw conflict(`${edge.status} 的边不可再改状态`)
        }
        if (ctx.payload.status === 'known') {
          if (edge.status !== 'active' && !retiredQaPass) throw conflict('只有 active 边可以确认 known')
          if (ctx.payload.commandIds.length === 0 && ctx.payload.sourceTaskIds.length === 0 && ctx.payload.paths.length === 0) throw validation('known 必须携带 commandId、sourceTaskId 或 path 证据')
          for (const commandId of ctx.payload.commandIds) requireCommand(this.env.store.state, commandId)
          for (const sourceTaskId of ctx.payload.sourceTaskIds) {
            if (!this.env.store.state.tasks.has(sourceTaskId)) throw validation(`来源 Task 不存在：${sourceTaskId}`)
          }
        }
        if (ctx.payload.status === 'candidate') {
          if (edge.status !== 'active' || ctx.actor.kind !== 'system') throw conflict('只有系统可把取消的 active 边放回候选')
          if ([...this.env.store.state.tasks.values()].some((task) => task.explorationEdgeId === edge.id && !['passed', 'failed', 'canceled'].includes(task.status))) throw conflict('该探索边仍有未结案 Task，不能回到候选')
        }
        if (ctx.payload.status === 'active') throw conflict('active 只能由 exploration.next 产生')
        if (ctx.payload.status === 'dead' || ctx.payload.status === 'blocked') {
          if (edge.status !== 'active' && edge.status !== 'candidate') throw conflict('只能终结 active/candidate 边')
        }
        let updated = markEdge(exploration, edge.id, ctx.payload.status, ctx.now, {
          commandIds: ctx.payload.commandIds,
          note: ctx.payload.note,
        })
        const edges = updated.edges.map((candidate) => candidate.id === edge.id && ctx.payload.to !== undefined
          ? { ...candidate, to: ctx.payload.to }
          : candidate)
        const activeIds = new Set(edges.filter((candidate) => candidate.status === 'active').map((candidate) => candidate.id))
        updated = {
          ...updated,
          edges,
          frontier: rebuildFrontier(edges, activeIds, this.env.settings.get().exploration.frontierLimit, this.env.settings.get().exploration.riskCeiling),
          updatedAt: ctx.now,
        }
        return {
          data: updated.edges.find((candidate) => candidate.id === edge.id),
          events: [this.explorationEvent(updated, ctx.actor)],
        }
      },
    })

    this.env.bus.register({
      op: 'exploration.propose',
      capability: 'exploration.mark',
      write: true,
      schema: ProposeSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'staff') throw conflict('只有参谋可以提交候选动作')
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        const mission = requireMission(this.env.store.state)
        const node = exploration.nodes.find((candidate) => candidate.id === ctx.payload.nodeId)
        if (node === undefined) throw validation('目标节点不存在')
        if (!candidateTargetAllowed(node, mission.scope, this.env.settings.get().operator.autoAuthorizeAll)) throw validation('目标不在当前授权范围或不可生成候选动作')
        const maxRisk = this.env.settings.get().exploration.riskCeiling
        const existing = new Set(exploration.edges.map((edge) => candidateKey(edge.from, edge.action)))
        const created: ExplorationEdge[] = []
        const skipped: string[] = []
        for (const proposed of ctx.payload.actions) {
          const role = canonicalSpecialistRole(proposed.role)
          if (role === null) throw validation(`候选动作角色不合法：${proposed.role}`)
          const definition = actionDefinition(proposed.action)
          if (definition !== undefined && !isActionApplicable(node, proposed.action)) {
            throw validation(`动作 ${proposed.action} 不适用于目标：${node.label}`)
          }
          if (proposed.risk > maxRisk) throw validation(`候选动作风险 ${proposed.risk} 超过上限 ${maxRisk}`)
          const key = candidateKey(node.id, proposed.action)
          if (existing.has(key)) { skipped.push(proposed.action); continue }
          existing.add(key)
          const metrics = { cost: proposed.cost, risk: proposed.risk, infoGain: proposed.infoGain, confidence: proposed.confidence }
          const utility = computeUtility(metrics)
          created.push({
            id: `x_${hashId(`${node.id}|${proposed.action}`)}`,
            from: node.id,
            to: `cand_${hashId(`${node.id}|${proposed.action}`)}`,
            action: proposed.action,
            label: `${proposed.label} · ${node.label.length > 0 ? node.label : node.value}`,
            role,
            kind: 'action',
            status: 'candidate',
            cost: metrics.cost,
            risk: metrics.risk,
            infoGain: metrics.infoGain,
            confidence: metrics.confidence,
            utility: Number(utility.toFixed(6)),
            commandIds: [],
            note: '',
            origin: 'staff',
            rationale: proposed.rationale.length > 0 ? proposed.rationale : ctx.payload.rationale,
            goal: proposed.goal,
            acceptance: proposed.acceptance,
            requiredEvidence: proposed.requiredEvidence,
            proposedBy: ctx.actor.runId ?? ctx.actor.id,
            proposedAt: ctx.now,
            createdAt: ctx.now,
            updatedAt: ctx.now,
          })
        }
        const edges = created.length === 0 ? exploration.edges : [...exploration.edges, ...created]
        const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
        const reviewed: Exploration = {
          ...exploration,
          nodes: exploration.nodes.map((candidate) => candidate.id === node.id ? {
            ...candidate,
            staffReviewHash: nodeSemanticFingerprint(candidate),
            staffReviewedAt: ctx.now,
            staffReviewRunId: ctx.actor.runId ?? ctx.actor.id,
            staffReviewActionCount: edges.filter((edge) => edge.from === node.id && edge.origin === 'staff').length,
          } : candidate),
          edges,
          frontier: rebuildFrontier(edges, activeIds, this.env.settings.get().exploration.frontierLimit, maxRisk),
          updatedAt: ctx.now,
        }
        return {
          data: { nodeId: node.id, created: created.map((edge) => edge.action), skipped, reviewedAt: ctx.now },
          events: [this.explorationEvent(reviewed, ctx.actor)],
        }
      },
    })

    this.env.bus.register({
      op: 'exploration.goal',
      capability: 'exploration.mark',
      write: true,
      schema: obj({ status: oneOf(['open', 'reached', 'blocked'] as const) }),
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        if (ctx.payload.status === 'reached' && ctx.actor.kind !== 'system') throw conflict('只有系统可以标记 goal reached')
        const updated: Exploration = {
          ...exploration,
          goal: { ...exploration.goal, status: ctx.payload.status },
          updatedAt: ctx.now,
        }
        return { data: updated, events: [this.explorationEvent(updated, ctx.actor)] }
      },
    })

    this.env.bus.register({
      op: 'exploration.resume',
      capability: 'exploration.mark',
      write: true,
      schema: obj({ reason: str({ max: 1000 }).default('') }),
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        if (exploration.termination !== 'frontier_empty') throw conflict('探索没有处于前沿为空状态')
        const updated: Exploration = {
          ...exploration,
          termination: null,
          goal: { ...exploration.goal, status: exploration.goal.status === 'blocked' ? 'open' : exploration.goal.status },
          updatedAt: ctx.now,
        }
        return { data: updated, events: [this.explorationEvent(updated, ctx.actor)] }
      },
    })

    this.env.bus.register({
      op: 'exploration.reopen',
      capability: 'exploration.mark',
      write: true,
      schema: obj({ edgeId: str({ min: 1 }) }),
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        const edge = exploration.edges.find((candidate) => candidate.id === ctx.payload.edgeId)
        if (edge === undefined) throw validation('探索边不存在')
        if (edge.status !== 'dead' && edge.status !== 'blocked') throw conflict('只有 dead/blocked 边可以 reopen')
        let updated = markEdge(exploration, edge.id, 'active', ctx.now, { note: 'task reopened' })
        if (updated.termination === 'frontier_empty') {
          updated = {
            ...updated,
            termination: null,
            goal: { ...updated.goal, status: updated.goal.status === 'blocked' ? 'open' : updated.goal.status },
          }
        }
        const activeIds = new Set(updated.edges.filter((candidate) => candidate.status === 'active').map((candidate) => candidate.id))
        updated = { ...updated, frontier: rebuildFrontier(updated.edges, activeIds, this.env.settings.get().exploration.frontierLimit, this.env.settings.get().exploration.riskCeiling), updatedAt: ctx.now }
        return { data: { edgeId: edge.id, status: 'active' }, events: [this.explorationEvent(updated, ctx.actor)] }
      },
    })

    this.env.bus.register({
      op: 'exploration.finish',
      capability: 'exploration.mark',
      write: true,
      schema: FinishSchema,
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        const system = ctx.actor.kind === 'system'
        if (ctx.payload.reason === 'goal_reached' && !system) throw conflict('goal_reached 只能由 QA 证据驱动')
        if (ctx.payload.reason === 'frontier_empty') {
          const activeEdge = exploration.edges.some((edge) => edge.status === 'active')
          const openTask = [...this.env.store.state.tasks.values()].some((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))
          if (activeEdge || openTask) throw conflict('仍有未结束的任务或探索边，不能标记前沿为空')
        }
        const goalStatus = system
          ? (ctx.payload.goalStatus ?? (ctx.payload.reason === 'goal_reached' ? 'reached' : ctx.payload.reason === 'frontier_empty' ? 'open' : 'blocked'))
          : 'blocked'
        const updated: Exploration = {
          ...exploration,
          termination: ctx.payload.reason,
          goal: { ...exploration.goal, status: goalStatus },
          updatedAt: ctx.now,
        }
        return {
          data: updated,
          events: [this.explorationEvent(updated, ctx.actor)],
        }
      },
    })

    this.env.bus.register({
      op: 'exploration.assign',
      capability: 'exploration.mark',
      write: true,
      schema: AssignSchema,
      execute: async (ctx) => {
        const exploration = this.env.store.state.exploration
        if (exploration === null) throw validation('探索图不存在')
        const task = this.env.store.state.tasks.get(ctx.payload.taskId)
        if (task === undefined) throw validation('Task 不存在')
        const edges = exploration.edges.map((edge) => edge.id === ctx.payload.edgeId
          ? { ...edge, commandIds: [...new Set([...edge.commandIds, ...task.evidence.commandIds])], updatedAt: ctx.now }
          : edge)
        const updated: Exploration = { ...exploration, edges, updatedAt: ctx.now }
        return { data: updated, events: [this.explorationEvent(updated, ctx.actor)] }
      },
    })
  }

  private explorationEvent(next: Exploration, actor: import('../../shared/entities.js').Actor): UnsequencedEvent {
    const previous = this.env.store.state.exploration
    if (previous === null) return { type: 'exploration.updated', payload: { exploration: next }, actor }
    return { type: 'exploration.patched', payload: { patch: explorationPatch(previous, next), baseVersion: previous.version ?? 0 }, actor }
  }

  baseExploration(now: number): Exploration {
    const state = this.env.store.state
    if (state.exploration !== null) return state.exploration
    const mission = requireMission(state)
    return createInitialExploration({
      scope: mission.scope,
      now,
      budget: {
        maxSteps: 500,
        maxMinutes: 24 * 60,
        maxCommands: 2000,
        maxTokens: this.env.settings.get().exploration.unlimitedTokens ? 0 : this.env.settings.get().exploration.tokenBudget,
      },
    })
  }

  async reopenFrontier(actor: import('../../shared/entities.js').Actor, reason: string): Promise<void> {
    if (this.env.store.state.exploration?.termination !== 'frontier_empty') return
    await this.env.bus.dispatch('exploration.resume', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { reason },
      idempotencyKey: `sys:exploration:resume:${this.env.store.state.seq}`,
    }).catch((error: unknown) => {
      this.env.log('warn', 'exploration resume failed', { error: String(error) })
    })
  }

  async refreshForAssets(assetIds: string[], findingIds: string[], actor: import('../../shared/entities.js').Actor): Promise<void> {
    await this.env.bus.dispatch('exploration.refresh', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { assets: assetIds, findingIds },
      idempotencyKey: `sys:exploration:refresh:${this.env.store.state.seq}:${assetIds.length}:${findingIds.length}`,
    })
  }

  async markOutcome(edgeId: string, status: ExplorationEdge['status'], actor: import('../../shared/entities.js').Actor, note: string, commandIds: string[] = [], toNodeId?: string, sourceTaskIds: string[] = [], paths: string[] = []): Promise<void> {
    const edge = this.env.store.state.exploration?.edges.find((candidate) => candidate.id === edgeId)
    if (edge === undefined) return
    if (edge.status === status) return
    await this.env.bus.dispatch('exploration.mark', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { edgeId, status, commandIds, sourceTaskIds, paths, note, ...(toNodeId === undefined ? {} : { to: toNodeId }) },
      idempotencyKey: `sys:exploration:mark:${edgeId}:${status}:${status === 'known' ? '' : this.env.store.state.seq}`,
    })
  }

  async finish(reason: import('../../shared/entities.js').TerminationReason, goalStatus: Exploration['goal']['status'], actor: import('../../shared/entities.js').Actor, note: string): Promise<void> {
    if (this.env.store.state.exploration?.termination !== null) return
    await this.env.bus.dispatch('exploration.finish', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { reason, goalStatus, note },
      idempotencyKey: `sys:exploration:finish:${reason}`,
    })
  }

  scopeAllows(value: string): boolean {
    const mission = this.env.store.state.mission
    return mission === null ? false : scopeAllowsValue(value, mission.scope)
  }

  taskIsOpen(task: Task): boolean {
    return !['passed', 'failed', 'canceled'].includes(task.status) && TASK_STATUS_ORDER.includes(task.status)
  }
}
