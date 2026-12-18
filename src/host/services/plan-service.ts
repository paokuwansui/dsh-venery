/** Plan service: staff proposes a Task DAG, commander approves it. */

import type { Plan, PlanPhase, Task, TaskId } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { arr, int, obj, str, stringArray } from '../validation/v.js'
import { requireMission, requirePlan, tasksOfMission } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import { makeTask, TASK_STATUS_ORDER } from './task-factory.js'
import { ACTION_CATALOG, computeUtility, explorationPatch, hashId, rebuildFrontier, type ActionDefinition } from '../domain/exploration.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import type { ExplorationEdge, ExplorationNode } from '../../shared/entities.js'
import type { UnsequencedEvent } from '../contracts/events.js'

const DraftSchema = obj({
  title: str({ min: 1, max: 160 }),
  goal: str({ min: 1, max: 2000 }),
  acceptance: str({ min: 1, max: 2000 }),
  role: str({ min: 1, max: 40 }),
  dependsOnTitles: stringArray({ max: 50 }).default([]),
  assetIds: stringArray({ max: 50 }).default([]),
  priority: int({ min: 0, max: 100 }).default(50),
})

const WriteSchema = obj({
  summary: str({ min: 1, max: 4000 }),
  phases: arr(obj({ title: str({ min: 1, max: 200 }), intent: str({ max: 1000 }).default('') }), { max: 20 }).default([]),
  tasks: arr(DraftSchema, { min: 1, max: 100 }),
  assumptions: stringArray({ max: 50 }).default([]),
  risks: stringArray({ max: 50 }).default([]),
})

const ApproveSchema = obj({ planId: str({ max: 120 }).default('') })

export class PlanService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'plan.get',
      capability: 'mission.read',
      write: false,
      schema: obj({ planId: str({ max: 120 }).default('') }),
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        const planId = ctx.payload.planId.length > 0 ? ctx.payload.planId : mission.planId
        if (planId === null) return { data: null, events: [] }
        const plan = state.plans.get(planId)
        if (plan === undefined) throw validation('计划不存在')
        const tasks = plan.taskIds.map((id) => state.tasks.get(id)).filter((task): task is Task => task !== undefined)
        return { data: { plan, tasks }, events: [] }
      },
    })

    this.env.bus.register({
      op: 'plan.write',
      capability: 'plan.write',
      write: true,
      schema: WriteSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        if (ctx.actor.kind !== 'staff') throw validation('只有参谋可以写计划')
        if (mission.status === 'bootstrapping') throw conflict('环境初始化尚未完成：参谋必须等待环境清单后再写计划')
        if (mission.planId !== null) throw conflict('Mission 已有计划，不能重复提出')
        const titles = new Map<string, string>() // title -> temp id
        const order: string[] = []
        for (const draft of ctx.payload.tasks) {
          if (titles.has(draft.title)) throw validation(`计划内 Task 标题重复：${draft.title}`)
          const id = this.env.ids.task()
          titles.set(draft.title, id)
          order.push(id)
        }
        for (const draft of ctx.payload.tasks) {
          for (const assetId of draft.assetIds) {
            if (!this.env.store.state.assets.has(assetId)) throw validation(`资产不存在：${assetId}`)
          }
          for (const dependencyTitle of draft.dependsOnTitles) {
            if (!titles.has(dependencyTitle)) throw validation(`依赖的标题不在计划内：${dependencyTitle}`)
          }
        }
        this.assertAcyclic(ctx.payload.tasks, titles)
        const planId = this.env.ids.next('plan')
        const tasks: Task[] = ctx.payload.tasks.map((draft, index) => {
          const id = titles.get(draft.title)
          if (id === undefined) throw validation('内部错误：Task 标题映射丢失')
          return makeTask({
            id,
            missionId: mission.id,
            planId,
            title: draft.title,
            goal: draft.goal,
            acceptance: draft.acceptance,
            role: draft.role,
            dependsOn: draft.dependsOnTitles.map((title) => titles.get(title) ?? ''),
            assetIds: draft.assetIds,
            status: 'proposed',
            explorationEdgeId: null,
            agent: { name: `专员·${draft.role}`, prompt: '', skills: [draft.role], mcp: [], tier: '' },
            priority: draft.priority,
            budget: {
              maxSteps: this.env.settings.get().agents.maxStepsPerSpecialist,
              maxMinutes: this.env.settings.get().agents.maxMinutesPerSpecialist,
              maxCommands: this.env.settings.get().agents.maxCommandsPerSpecialist,
              maxTokens: this.env.settings.get().agents.maxTokensPerSpecialist,
            },
            createdBy: 'staff',
            reworkOf: null,
            reworkDepth: 0,
            automationDepth: 0,
            ruleId: null,
            now: ctx.now + index,
          })
        })
        const phases: PlanPhase[] = this.buildPhases(ctx.payload.phases, tasks, order)
        const plan: Plan = {
          id: planId,
          missionId: mission.id,
          version: state.plans.size + 1,
          summary: ctx.payload.summary,
          phases,
          taskIds: tasks.map((task) => task.id),
          assumptions: ctx.payload.assumptions,
          risks: ctx.payload.risks,
          status: 'proposed',
          approvedBy: '',
          approvedAt: null,
          presentedAt: null,
          createdAt: ctx.now,
        }
        const events: UnsequencedEvent[] = [{ type: 'plan.proposed', payload: { plan }, actor: ctx.actor }]
        const attachment = this.attachTaskEdges(tasks, ctx.now)
        if (attachment !== null) {
          events.push(state.exploration === null
            ? { type: 'exploration.updated', payload: { exploration: attachment.exploration }, actor: ctx.actor }
            : { type: 'exploration.patched', payload: { patch: explorationPatch(state.exploration, attachment.exploration), baseVersion: state.exploration.version ?? 0 }, actor: ctx.actor })
        }
        for (const task of tasks) {
          events.push({
            type: 'task.created',
            payload: { task: { ...task, explorationEdgeId: attachment?.edgeByTask.get(task.id) ?? null } },
            actor: ctx.actor,
          })
        }
        return { data: { planId, taskIds: tasks.map((task) => task.id) }, events }
      },
    })

    this.env.bus.register({
      op: 'plan.supersede',
      capability: 'plan.approve',
      write: true,
      schema: obj({ planId: str({ max: 120 }).default(''), reason: str({ max: 2000 }).default('plan superseded') }),
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        const planId = ctx.payload.planId.length > 0 ? ctx.payload.planId : mission.planId
        if (planId === null) throw validation('没有可废止的计划')
        const plan = requirePlan(state, planId)
        if (plan.status !== 'proposed' && plan.status !== 'approved') throw conflict('计划已结束，不能废止')
        const events: UnsequencedEvent[] = [{ type: 'plan.superseded', payload: { planId: plan.id, reason: ctx.payload.reason, supersededAt: ctx.now }, actor: ctx.actor }]
        for (const task of tasksOfMission(state)) {
          if (task.planId !== plan.id) continue
          if (['proposed', 'approved', 'ready', 'running', 'blocked'].includes(task.status)) {
            events.push({ type: 'task.canceled', payload: { taskId: task.id, reason: 'plan_superseded' }, actor: ctx.actor })
          } else if (task.status === 'review') {
            events.push({ type: 'task.failed', payload: { taskId: task.id, reason: 'plan_superseded' }, actor: ctx.actor })
          }
        }
        return { data: { planId: plan.id, superseded: true }, events, after: async () => { this.env.hooks.abortAllRuns?.('plan_superseded') } }
      },
    })

    this.env.bus.register({
      op: 'plan.approve',
      capability: 'plan.approve',
      write: true,
      schema: ApproveSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        const planId = ctx.payload.planId.length > 0 ? ctx.payload.planId : mission.planId
        if (planId === null) throw validation('没有待批准的计划')
        const plan = requirePlan(state, planId)
        if (plan.status !== 'proposed') throw conflict('计划已批准')
        if (mission.status !== 'planning') throw conflict('只有 planning 的 Mission 可以批准计划')
        const events: UnsequencedEvent[] = [{
          type: 'plan.approved',
          payload: { planId: plan.id, approvedBy: ctx.actor.name, approvedAt: ctx.now },
          actor: ctx.actor,
        }]
        const planTasks = plan.taskIds
          .map((id) => state.tasks.get(id))
          .filter((task): task is Task => task !== undefined)
        const edgeByTask = new Map<string, string>()
        for (const task of planTasks) {
          events.push({
            type: 'task.approved',
            payload: {
              taskId: task.id, approvedBy: ctx.actor.name, approvedAt: ctx.now,
              explorationEdgeId: task.explorationEdgeId,
            },
            actor: ctx.actor,
          })
        }
        for (const task of planTasks) {
          const dependencySatisfied = task.dependsOn.length === 0
          if (dependencySatisfied) {
            events.push({ type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor })
          }
        }
        return { data: { planId: plan.id, taskIds: plan.taskIds }, events }
      },
    })
  }

  private attachTaskEdges(tasks: Task[], now: number): { exploration: import('../../shared/entities.js').Exploration; edgeByTask: Map<string, string> } | null {
    const exploration = this.env.store.state.exploration
    if (exploration === null || tasks.length === 0) return null
    const root = exploration.nodes.find((node) => node.kind === 'root') ?? exploration.nodes[0]
    if (root === undefined) return null
    const nodeIdByTask = new Map(tasks.map((task) => [task.id, `n_task_${task.id}`]))
    const newNodes: ExplorationNode[] = tasks
      .filter((task) => !exploration.nodes.some((node) => node.id === nodeIdByTask.get(task.id)))
      .map((task) => ({
        id: nodeIdByTask.get(task.id) ?? `n_task_${task.id}`,
        kind: 'task',
        value: task.title,
        label: task.title,
        status: 'known',
        createdAt: now,
      }))
    const edgeByTask = new Map<string, string>()
    const newEdges: ExplorationEdge[] = tasks.map((task, index) => {
      const action = this.chooseAction(task)
      const role = canonicalSpecialistRole(task.role) ?? task.role
      const dependency = task.dependsOn[0]
      const fromNode = dependency !== undefined && nodeIdByTask.has(dependency)
        ? nodeIdByTask.get(dependency) ?? root.id
        : exploration.nodes.some((node) => node.id === `n_task_${dependency}`)
          ? `n_task_${dependency}`
          : root.id
      const edgeId = `x_task_${task.id}`
      edgeByTask.set(task.id, edgeId)
      return {
        id: edgeId,
        from: fromNode,
        to: nodeIdByTask.get(task.id) ?? `n_task_${task.id}`,
        action: action?.action ?? `task:${role}`,
        label: task.title,
        role,
        kind: 'action',
        status: 'active',
        cost: action?.cost ?? 1,
        risk: action?.risk ?? 1,
        infoGain: action?.infoGain ?? 1,
        confidence: action?.confidence ?? 0.8,
        utility: action === undefined ? 0.1 : Number(computeUtility(action).toFixed(6)),
        commandIds: [],
        note: 'plan task',
        createdAt: now + index,
        updatedAt: now + index,
      }
    })
    const edges = [...exploration.edges, ...newEdges]
    const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
    const reopened = exploration.termination === 'frontier_empty' && newEdges.some((edge) => edge.status === 'active')
    return {
      exploration: {
        ...exploration,
        nodes: [...exploration.nodes, ...newNodes],
        edges,
        frontier: rebuildFrontier(edges, activeIds, this.env.settings.get().exploration.frontierLimit, this.env.settings.get().exploration.riskCeiling),
        ...(reopened ? {
          termination: null,
          goal: { ...exploration.goal, status: exploration.goal.status === 'blocked' ? 'open' : exploration.goal.status },
        } : {}),
        updatedAt: now,
      },
      edgeByTask,
    }
  }

  private chooseAction(task: Task): ActionDefinition | undefined {
    const role = canonicalSpecialistRole(task.role) ?? task.role
    const options = ACTION_CATALOG.filter((action) => (canonicalSpecialistRole(action.role) ?? action.role) === role)
    const text = `${task.title} ${task.goal}`.toLowerCase()
    return options.find((action) => text.includes(action.label.toLowerCase()) || text.includes(action.action))
      ?? [...options].sort((a, b) => computeUtility(b) - computeUtility(a))[0]
  }

  private buildPhases(input: Array<{ title: string; intent: string }>, tasks: Task[], order: string[]): PlanPhase[] {
    const phases = input.length > 0 ? input : [{ title: '执行', intent: '' }]
    const buckets: string[][] = phases.map(() => [])
    const taskIds = tasks.map((task) => task.id)
    taskIds.forEach((id, index) => {
      const phaseIndex = Math.min(phases.length - 1, Math.floor((index * phases.length) / Math.max(1, taskIds.length)))
      buckets[phaseIndex]?.push(id)
    })
    return phases.map((phase, index) => ({
      id: `ph_${hashId(`${phase.title}:${index}`)}`,
      title: phase.title,
      intent: phase.intent,
      taskIds: buckets[index] ?? [],
    }))
    void order
  }

  private assertAcyclic(drafts: Array<{ title: string; dependsOnTitles: string[] }>, titles: Map<string, string>): void {
    const byTemp = new Map<string, string[]>()
    for (const draft of drafts) {
      const id = titles.get(draft.title)
      if (id === undefined) continue
      byTemp.set(id, draft.dependsOnTitles.map((title) => titles.get(title) ?? ''))
    }
    const visiting = new Set<string>()
    const visited = new Set<string>()
    const visit = (id: string): void => {
      if (visited.has(id)) return
      if (visiting.has(id)) throw validation('计划中的 Task 依赖成环')
      visiting.add(id)
      for (const dependency of byTemp.get(id) ?? []) visit(dependency)
      visiting.delete(id)
      visited.add(id)
    }
    for (const id of byTemp.keys()) visit(id)
    void TASK_STATUS_ORDER
  }
}
