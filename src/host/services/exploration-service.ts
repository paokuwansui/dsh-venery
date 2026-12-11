/**
 * Exploration service: candidate generation, frontier, next-edge selection,
 * outcome write-back, and termination.
 */

import type { Asset, AssetEdge, Exploration, ExplorationEdge, Finding, Task } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { int, obj, oneOf, str, stringArray } from '../validation/v.js'
import {
  addKnownRelationEdge,
  budgetExhausted,
  computeBestPath,
  createInitialExploration,
  generateCandidates,
  markEdge,
  rebuildFrontier,
  scopeAllowsValue,
  selectNextEdge,
  upsertAssetNode,
} from '../domain/exploration.js'
import { requireCommand, requireMission } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import { makeTask, TASK_STATUS_ORDER } from './task-factory.js'
import type { UnsequencedEvent } from '../contracts/events.js'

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
  note: str({ max: 1000 }).default(''),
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
  assets?: Asset[]
  assetEdges?: AssetEdge[]
  findings?: Finding[]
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
    if (!exploration.nodes.some((node) => node.id === nodeId)) {
      exploration = {
        ...exploration,
        nodes: [...exploration.nodes, {
          id: nodeId,
          kind: 'finding',
          value: finding.title,
          label: `${finding.severity.toUpperCase()} · ${finding.title}`,
          status: 'known',
          findingId: finding.id,
          createdAt: input.now,
        }],
      }
    }
  }
  const generated = generateCandidates({
    exploration,
    scope: input.scope,
    now: input.now,
    limit: input.limit,
    ...(input.maxRisk === undefined ? {} : { maxRisk: input.maxRisk }),
  })
  const edges = generated.length === 0 ? exploration.edges : [...exploration.edges, ...generated]
  const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
  const frontier = rebuildFrontier(edges, activeIds, input.limit)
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
        return { data: updated.budget, events: [{ type: 'exploration.updated', payload: { exploration: updated }, actor: ctx.actor }] }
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
          assets,
          assetEdges: [...this.env.store.state.assetEdges.values()],
          findings,
        })
        return {
          data: exploration,
          events: [{ type: 'exploration.updated', payload: { exploration }, actor: ctx.actor }],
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
        const busy = [...state.tasks.values()].some((task) =>
          task.status === 'approved' || task.status === 'ready' || task.status === 'running' || task.status === 'review')
        if (busy) throw conflict('已有进行中的 Task，先收敛当前探索再推进')
        const seeded = refreshExploration({
          exploration: this.baseExploration(ctx.now),
          scope: mission.scope,
          now: ctx.now,
          limit: this.env.settings.get().exploration.frontierLimit,
          maxRisk: this.env.settings.get().exploration.riskCeiling,
        })
        const base = seeded
        if (base.termination !== null) {
          return { data: nextResult({ done: true, reason: base.termination }), events: [{ type: 'exploration.updated', payload: { exploration: base }, actor: ctx.actor }] }
        }
        if (budgetExhausted(base, ctx.now)) {
          const exploration: Exploration = {
            ...base,
            termination: 'budget_exhausted',
            goal: { ...base.goal, status: 'blocked' },
            updatedAt: ctx.now,
          }
          return { data: nextResult({ done: true, reason: 'budget_exhausted' }), events: [{ type: 'exploration.updated', payload: { exploration }, actor: ctx.actor }] }
        }
        const edge = selectNextEdge(base)
        if (edge === null) {
          return { data: nextResult({ done: true, reason: 'frontier_empty' }), events: [{ type: 'exploration.updated', payload: { exploration: { ...base, updatedAt: ctx.now } }, actor: ctx.actor }] }
        }
        const status = edge.risk >= 2 ? 'proposed' : 'approved'
        const task = makeTask({
          id: this.env.ids.task(),
          missionId: mission.id,
          planId: null,
          title: `探索：${edge.label}`,
          goal: `从 ${edge.from} 执行 ${edge.action}；只做该前沿扩展并取得证据。`,
          acceptance: '给出可复核 commandId/节点/漏洞证据；成功或失败都要说明。',
          role: edge.role === 'scout' ? 'scout' : edge.role === 'web' ? 'web' : edge.role,
          dependsOn: [],
          assetIds: [],
          status,
          explorationEdgeId: edge.id,
          agent: edge.agentSpec ?? { name: `专员·${edge.role}`, prompt: '', skills: [edge.role], mcp: [], tier: '' },
          priority: Math.round(50 + edge.utility * 10),
          budget: {
            maxSteps: this.env.settings.get().agents.maxStepsPerSpecialist,
            maxMinutes: this.env.settings.get().agents.maxMinutesPerSpecialist,
            maxCommands: 100,
            maxTokens: 120_000,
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
          frontier: rebuildFrontier(activeEdges, activeIds, this.env.settings.get().exploration.frontierLimit),
          cursor: edge.to,
          bestPath: computeBestPath(activeEdges, edge.id),
          budget: { ...base.budget, steps: base.budget.steps + 1 },
          updatedAt: ctx.now,
        }
        const events: UnsequencedEvent[] = [{ type: 'task.created', payload: { task }, actor: ctx.actor }]
        if (status === 'approved') events.push({ type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor })
        events.push({ type: 'exploration.updated', payload: { exploration }, actor: ctx.actor })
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
        if (edge.status === 'dead' || edge.status === 'blocked') {
          throw conflict(`${edge.status} 的边不可再改状态`)
        }
        if (ctx.payload.status === 'known') {
          if (edge.status !== 'active') throw conflict('只有 active 边可以确认 known')
          if (ctx.payload.commandIds.length === 0) throw validation('known 必须携带 commandId 证据')
          for (const commandId of ctx.payload.commandIds) requireCommand(this.env.store.state, commandId)
        }
        if (ctx.payload.status === 'candidate') {
          if (edge.status !== 'active' || ctx.actor.kind !== 'system') throw conflict('只有系统可把取消的 active 边放回候选')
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
          frontier: rebuildFrontier(edges, activeIds, this.env.settings.get().exploration.frontierLimit),
          updatedAt: ctx.now,
        }
        return {
          data: updated.edges.find((candidate) => candidate.id === edge.id),
          events: [{ type: 'exploration.updated', payload: { exploration: updated }, actor: ctx.actor }],
        }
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
        const goalStatus = system
          ? (ctx.payload.goalStatus ?? (ctx.payload.reason === 'goal_reached' ? 'reached' : 'blocked'))
          : 'blocked'
        const updated: Exploration = {
          ...exploration,
          termination: ctx.payload.reason,
          goal: { ...exploration.goal, status: goalStatus },
          updatedAt: ctx.now,
        }
        return {
          data: updated,
          events: [{ type: 'exploration.updated', payload: { exploration: updated }, actor: ctx.actor }],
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
        return { data: updated, events: [{ type: 'exploration.updated', payload: { exploration: updated }, actor: ctx.actor }] }
      },
    })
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
        maxTokens: 5_000_000,
      },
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

  async markOutcome(edgeId: string, status: ExplorationEdge['status'], actor: import('../../shared/entities.js').Actor, note: string, commandIds: string[] = [], toNodeId?: string): Promise<void> {
    const edge = this.env.store.state.exploration?.edges.find((candidate) => candidate.id === edgeId)
    if (edge === undefined) return
    if (edge.status === status) return
    await this.env.bus.dispatch('exploration.mark', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { edgeId, status, commandIds, note, ...(toNodeId === undefined ? {} : { to: toNodeId }) },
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
