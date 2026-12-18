/** Task service: creation, DAG, atomic claim, submission, blocking, reopen. */

import type { Agent, Task, TaskEvidence, TaskStatus } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str, int, oneOf, stringArray } from '../validation/v.js'
import { TaskBudgetSchema, TaskCreateSchema, TaskEvidenceSchema } from './schemas.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import { explorationPatch } from '../domain/exploration.js'
import {
  activeSpecialistCount,
  assertEvidenceReferences,
  assertTaskOwner,
  assertTaskStatus,
  dependenciesSatisfied,
  isEnvironmentBootstrapTask,
  isEnvironmentSpecialist,
  requireAgent,
  requireMission,
  requireTask,
  tasksOfMission,
} from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import { makeTask, normalizeAgentSpec, type TaskDraft } from './task-factory.js'
import { markEdge, rebuildFrontier } from '../domain/exploration.js'
import type { Exploration } from '../../shared/entities.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import type { Actor } from '../../shared/entities.js'

const ApproveSchema = obj({ taskId: str({ min: 1 }) })

const AssignSchema = obj({
  taskId: str({ min: 1 }),
  agentId: str({ max: 120 }).default(''),
})

const SubmitSchema = obj({
  taskId: str({ min: 1 }),
  evidence: TaskEvidenceSchema,
  summary: str({ max: 4000 }).default(''),
  outcome: oneOf(['completed', 'unobtainable'] as const).default('completed'),
})

const BlockSchema = obj({
  taskId: str({ min: 1 }),
  reason: str({ min: 1, max: 1000 }),
})

const ReopenSchema = obj({
  taskId: str({ min: 1 }),
  reason: str({ min: 1, max: 1000 }),
})

const CancelSchema = obj({
  taskId: str({ min: 1 }),
  reason: str({ min: 1, max: 1000 }),
})

const FailSchema = obj({
  taskId: str({ min: 1 }),
  reason: str({ min: 1, max: 1000 }),
})

const ReadySchema = obj({ taskId: str({ min: 1 }) })

const QaAttemptSchema = obj({
  taskId: str({ min: 1 }),
  runId: str({ max: 120 }).default(''),
  error: str({ max: 1000 }).default(''),
})

const ListSchema = obj({
  status: oneOf([
    'proposed', 'approved', 'ready', 'running', 'review', 'passed', 'failed', 'blocked', 'canceled',
  ] as const).optional(),
  role: str({ max: 40 }).default(''),
  limit: int({ min: 1, max: 1000 }).default(500),
})

const GetSchema = obj({ taskId: str({ min: 1 }) })

export class TaskService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'task.create',
      capability: 'task.create',
      write: true,
      schema: TaskCreateSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        if (mission.status === 'done') throw conflict('Mission 已结束，不能创建 Task')
        if (mission.status === 'bootstrapping') throw conflict('环境初始化尚未完成，不能创建目标任务')
        if (ctx.payload.missionId !== undefined && ctx.payload.missionId !== mission.id) throw conflict('Task 的 missionId 与当前 Mission 不一致')
        this.assertDependencies(state, ctx.payload.dependsOn)
        for (const assetId of ctx.payload.assetIds) {
          if (!state.assets.has(assetId)) throw validation(`资产不存在：${assetId}`)
        }
        if (ctx.payload.explorationEdgeId.length > 0) {
          const edge = state.exploration?.edges.find((candidate) => candidate.id === ctx.payload.explorationEdgeId)
          if (edge === undefined) throw validation('探索边不存在')
          if (edge.status !== 'candidate') throw conflict('只能为 candidate 边创建 Task')
          const busy = [...state.tasks.values()].some((candidate) =>
            candidate.explorationEdgeId === edge.id && !['passed', 'failed', 'canceled'].includes(candidate.status))
          if (busy) throw conflict('该探索边已有未结案 Task')
          if (ctx.payload.assetIds.length === 0) {
            const fromNode = state.exploration?.nodes.find((node) => node.id === edge.from)
            if (fromNode?.assetId !== undefined) (ctx.payload as { assetIds: string[] }).assetIds = [fromNode.assetId]
          }
        }
        const status: 'proposed' | 'approved' = ctx.actor.kind === 'commander' || ctx.actor.kind === 'system' ? 'approved' : 'proposed'
        let task = makeTask({
          id: this.env.ids.task(),
          missionId: mission.id,
          planId: null,
          title: ctx.payload.title,
          goal: ctx.payload.goal,
          acceptance: ctx.payload.acceptance,
          role: ctx.payload.role,
          dependsOn: ctx.payload.dependsOn,
          assetIds: ctx.payload.assetIds,
          status,
          explorationEdgeId: ctx.payload.explorationEdgeId.length > 0 ? ctx.payload.explorationEdgeId : null,
          agent: ctx.payload.agent,
          priority: ctx.payload.priority,
          budget: ctx.payload.budget,
          createdBy: ctx.actor.kind,
          reworkOf: null,
          reworkDepth: 0,
          automationDepth: 0,
          ruleId: null,
          now: ctx.now,
        })
        const events: UnsequencedEvent[] = []
        if (task.explorationEdgeId === null && status === 'approved') {
          const binding = this.bindExploration(task, ctx.actor, ctx.now)
          if (binding !== null) {
            task = { ...task, explorationEdgeId: binding.edgeId }
            events.push(binding.event)
          }
        }
        events.unshift({ type: 'task.created', payload: { task }, actor: ctx.actor })
        events.push(...this.readyEvents(task, ctx.actor, ctx.now))
        return { data: task, events }
      },
    })

    this.env.bus.register({
      op: 'task.approve',
      capability: 'task.approve',
      write: true,
      schema: ApproveSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const task = requireTask(state, ctx.payload.taskId)
        assertTaskStatus(task, ['proposed'], '批准')
        let edgeId = task.explorationEdgeId
        const binding = edgeId === null ? this.bindExploration(task, ctx.actor, ctx.now) : null
        if (binding !== null) edgeId = binding.edgeId
        const events: UnsequencedEvent[] = [{
          type: 'task.approved',
          payload: { taskId: task.id, approvedBy: ctx.actor.name, approvedAt: ctx.now, explorationEdgeId: edgeId },
          actor: ctx.actor,
        }]
        if (binding !== null) events.push(binding.event)
        const approved: Task = { ...task, status: 'approved', explorationEdgeId: edgeId, updatedAt: ctx.now }
        events.push(...this.readyEvents(approved, ctx.actor, ctx.now))
        return { data: { ...task, status: events.length > 1 ? 'ready' : 'approved' }, events, after: async () => {
          if (task.explorationEdgeId === null) return
          const edge = this.env.store.state.exploration?.edges.find((candidate) => candidate.id === task.explorationEdgeId)
          if (edge === undefined || (edge.status !== 'dead' && edge.status !== 'blocked')) return
          await this.env.bus.dispatch('exploration.reopen', {
            actor: ctx.actor,
            projectId: this.env.store.projectId,
            missionId: this.env.store.missionId,
            payload: { edgeId: task.explorationEdgeId },
            idempotencyKey: `reopen-edge:${task.explorationEdgeId}:${this.env.store.state.seq}`,
          }).catch(() => undefined)
        } }
      },
    })

    this.env.bus.register({
      op: 'task.bind_exploration',
      capability: 'task.assign',
      write: true,
      schema: obj({ taskId: str({ min: 1 }) }),
      execute: async (ctx) => {
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        if (task.explorationEdgeId !== null) throw conflict('Task 已绑定探索边')
        const binding = this.bindExploration(task, ctx.actor, ctx.now)
        if (binding === null) throw conflict('没有与 Task 角色匹配的候选边')
        return {
          data: { taskId: task.id, edgeId: binding.edgeId },
          events: [
            { type: 'task.exploration_bound', payload: { taskId: task.id, edgeId: binding.edgeId }, actor: ctx.actor },
            binding.event,
          ],
        }
      },
    })

    this.env.bus.register({
      op: 'task.ready',
      capability: 'task.ready',
      write: true,
      schema: ReadySchema,
      execute: async (ctx) => {
        const mission = requireMission(this.env.store.state)
        if (mission.status === 'done') throw conflict('Mission 已结束，不能推进 Task')
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        assertTaskStatus(task, ['approved'], '进入 ready')
        if (!dependenciesSatisfied(this.env.store.state, task)) throw conflict('依赖尚未满足')
        return {
          data: { ...task, status: 'ready' },
          events: [{ type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'task.assign',
      capability: 'task.assign',
      write: true,
      schema: AssignSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        if (state.mission?.status === 'done') throw conflict('Mission 已结束，不能领取 Task')
        if (state.runtime.status === 'paused' || state.runtime.status === 'deadline') {
          throw conflict('团队已暂停/截止，不能领取新 Task')
        }
        const original = requireTask(state, ctx.payload.taskId)
        if (original.status !== 'ready' && original.status !== 'approved') {
          throw conflict(`Task 当前为 ${original.status}，只有 ready/approved 可以领取`, { allowed: ['ready', 'approved'] })
        }
        if (state.mission?.status !== 'running') {
          if (state.mission?.status !== 'bootstrapping' || !isEnvironmentBootstrapTask(state, original)) throw conflict('Mission 尚未运行：请先完成环境初始化并批准计划')
        }
        if (original.owner !== null) throw conflict('Task 已有 owner', { owner: original.owner })
        this.assertConcurrency()
        const events: UnsequencedEvent[] = []
        let task = original
        if (task.status === 'approved') {
          if (!dependenciesSatisfied(state, task)) throw conflict('依赖尚未满足')
          events.push({ type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor })
          task = { ...task, status: 'ready', updatedAt: ctx.now }
        }
        let agent: Agent
        if (ctx.payload.agentId.length > 0) {
          agent = requireAgent(state, ctx.payload.agentId)
          if (agent.status !== 'idle' || agent.currentTaskId !== null) throw conflict('指定的 Agent 不空闲')
          if (agent.core) throw conflict('核心席位不能执行 Task')
          if (!isEnvironmentBootstrapTask(state, original) && isEnvironmentSpecialist(agent)) {
            throw conflict('环境专员只能执行环境初始化任务及其返工，不能执行普通目标任务')
          }
        } else {
          const free = this.pickIdleSpecialist(task)
          if (free !== undefined) {
            agent = free
          } else {
            agent = this.buildSpecialist(task, ctx.now)
            events.push({ type: 'agent.upserted', payload: { agent }, actor: ctx.actor })
          }
        }
        const runId = this.env.ids.run()
        events.push({
          type: 'task.assigned',
          payload: {
            taskId: task.id,
            from: 'ready',
            to: 'running',
            owner: agent.id,
            leaseUntil: ctx.now + Math.max(this.env.config.taskLeaseMs, this.env.settings.get().agents.timeoutMs.specialist + 60_000),
            runId,
          },
          actor: ctx.actor,
        })
        return { data: { taskId: task.id, agentId: agent.id, runId }, events }
      },
    })

    this.env.bus.register({
      op: 'task.submit',
      capability: 'task.submit',
      write: true,
      schema: SubmitSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const task = requireTask(state, ctx.payload.taskId)
        assertTaskStatus(task, ['running'], '提交')
        if (ctx.actor.kind !== 'specialist') throw validation('只有专员可以提交 Task')
        assertTaskOwner(task, ctx.actor.id)
        if (ctx.actor.taskId !== task.id) throw conflict('专员只能提交当前绑定的 Task')
        const normalized = this.normalizeEvidence(ctx.payload.evidence)
        const evidence = task.role === 'report' && (normalized.sourceTaskIds ?? []).length === 0
          ? { ...normalized, sourceTaskIds: [...new Set(task.dependsOn)] }
          : normalized
        assertEvidenceReferences(state, evidence)
        for (const commandId of evidence.commandIds) {
          const command = state.commands.get(commandId)
          if (command === undefined || command.taskId !== task.id) {
            throw validation(`命令 ${commandId} 不属于当前 Task`)
          }
        }
        for (const assetId of evidence.nodeIds) {
          const asset = state.assets.get(assetId)
          if (asset === undefined) throw validation(`资产不存在：${assetId}`)
          const owners = [asset.commandId, ...asset.commandIds].filter((id) => id.length > 0).map((id) => state.commands.get(id))
          if (!owners.some((owner) => owner?.taskId === task.id) && !task.assetIds.includes(assetId)) {
            throw validation(`资产 ${assetId} 不属于当前 Task`)
          }
        }
        for (const vulnId of evidence.vulnIds) {
          const finding = state.findings.get(vulnId)
          if (finding === undefined) throw validation(`漏洞不存在：${vulnId}`)
          const commandOwned = finding.commandIds.some((commandId) => state.commands.get(commandId)?.taskId === task.id)
          if (!task.assetIds.includes(finding.assetId) && !commandOwned) throw validation(`漏洞 ${vulnId} 不属于当前 Task`)
        }
        for (const evidencePath of evidence.paths) {
          try {
            await this.env.blobs.read(evidencePath)
          } catch {
            throw validation(`证据文件不存在或不可读：${evidencePath}`)
          }
        }
        return {
          data: { ...task, status: 'review', evidence },
          events: [{ type: 'task.submitted', payload: { taskId: task.id, evidence, summary: ctx.payload.summary, outcome: ctx.payload.outcome }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'task.block',
      capability: 'task.block',
      write: true,
      schema: BlockSchema,
      execute: async (ctx) => {
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        assertTaskStatus(task, ['proposed', 'approved', 'ready', 'running'], '阻塞')
        if (ctx.actor.kind === 'specialist') {
          assertTaskOwner(task, ctx.actor.id)
        }
        const pausedFromStatus: TaskStatus | null = task.status === 'running' ? 'running' : null
        return {
          data: { ...task, status: 'blocked', blockedReason: ctx.payload.reason },
          events: [{
            type: 'task.blocked',
            payload: { taskId: task.id, reason: ctx.payload.reason, pausedFromStatus },
            actor: ctx.actor,
          }],
        }
      },
    })

    this.env.bus.register({
      op: 'task.failed',
      capability: 'task.failed',
      write: true,
      schema: FailSchema,
      execute: async (ctx) => {
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        assertTaskStatus(task, ['running', 'blocked', 'review'], '标记失败')
        return {
          data: { ...task, status: 'failed' },
          events: [{ type: 'task.failed', payload: { taskId: task.id, reason: ctx.payload.reason }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'task.reopen',
      capability: 'task.reopen',
      write: true,
      schema: ReopenSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const task = requireTask(state, ctx.payload.taskId)
        assertTaskStatus(task, ['failed', 'blocked'], '重开')
        if (ctx.actor.kind === 'system') {
          if (task.blockedReason !== 'paused' && !ctx.payload.reason.startsWith('resume')) {
            throw conflict('系统只能重开因暂停而阻塞的 Task')
          }
        }
        const events: UnsequencedEvent[] = [{
          type: 'task.reopened',
          payload: { taskId: task.id, by: ctx.actor.name, reason: ctx.payload.reason },
          actor: ctx.actor,
        }]
        const reopened: Task = { ...task, status: 'approved', pausedFromStatus: null, blockedReason: null }
        events.push(...this.readyEvents(reopened, ctx.actor, ctx.now))
        return { data: { ...task, status: events.length > 1 ? 'ready' : 'approved' }, events, after: async () => {
          if (task.explorationEdgeId === null) return
          const edge = this.env.store.state.exploration?.edges.find((candidate) => candidate.id === task.explorationEdgeId)
          if (edge === undefined || (edge.status !== 'dead' && edge.status !== 'blocked')) return
          await this.env.bus.dispatch('exploration.reopen', {
            actor: ctx.actor,
            projectId: this.env.store.projectId,
            missionId: this.env.store.missionId,
            payload: { edgeId: task.explorationEdgeId },
            idempotencyKey: `reopen-edge:${task.explorationEdgeId}:${this.env.store.state.seq}`,
          }).catch(() => undefined)
        } }
      },
    })

    this.env.bus.register({
      op: 'task.cancel',
      capability: 'task.cancel',
      write: true,
      schema: CancelSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const task = requireTask(state, ctx.payload.taskId)
        assertTaskStatus(task, ['proposed', 'approved', 'ready', 'running', 'blocked'], '取消')
        const events: UnsequencedEvent[] = [{ type: 'task.canceled', payload: { taskId: task.id, reason: ctx.payload.reason }, actor: ctx.actor }]
        if (task.explorationEdgeId !== null && state.exploration !== null) {
          const otherActive = [...state.tasks.values()].some((candidate) =>
            candidate.id !== task.id && candidate.explorationEdgeId === task.explorationEdgeId
            && ['ready', 'running', 'review', 'blocked'].includes(candidate.status))
          if (!otherActive) {
            const edge = state.exploration.edges.find((candidate) => candidate.id === task.explorationEdgeId)
            const nextStatus = edge?.action.startsWith('task:') === true ? 'dead' : 'candidate'
            let updated = markEdge(state.exploration, task.explorationEdgeId, nextStatus, ctx.now, { note: 'task canceled' })
            const activeIds = new Set(updated.edges.filter((candidate) => candidate.status === 'active').map((candidate) => candidate.id))
            updated = { ...updated, frontier: rebuildFrontier(updated.edges, activeIds, this.env.settings.get().exploration.frontierLimit, this.env.settings.get().exploration.riskCeiling), updatedAt: ctx.now }
            events.push(this.explorationEvent(updated, ctx.actor))
          }
        }
        return { data: { ...task, status: 'canceled' }, events, after: async () => { this.env.hooks.abortTask?.(task.id, 'task_canceled') } }
      },
    })

    this.env.bus.register({
      op: 'task.qa_attempt',
      capability: 'task.qa_attempt',
      write: true,
      schema: QaAttemptSchema,
      execute: async (ctx) => {
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        assertTaskStatus(task, ['review'], '记录 QA 尝试')
        return {
          data: { ...task, qaAttempts: task.qaAttempts + 1 },
          events: [{
            type: 'task.qa_attempted',
            payload: { taskId: task.id, runId: ctx.payload.runId.length > 0 ? ctx.payload.runId : null, error: ctx.payload.error.length > 0 ? ctx.payload.error : null },
            actor: ctx.actor,
          }],
        }
      },
    })

    this.env.bus.register({
      op: 'task.list',
      capability: 'mission.read',
      write: false,
      schema: ListSchema,
      execute: async (ctx) => {
        let tasks = tasksOfMission(this.env.store.state)
        if (ctx.payload.status !== undefined) tasks = tasks.filter((task) => task.status === ctx.payload.status)
        if (ctx.payload.role.length > 0) tasks = tasks.filter((task) => task.role === ctx.payload.role)
        tasks = this.visibleTasks(ctx.actor, tasks)
        return { data: tasks.slice(0, ctx.payload.limit), events: [] }
      },
    })

    this.env.bus.register({
      op: 'task.get',
      capability: 'mission.read',
      write: false,
      schema: GetSchema,
      execute: async (ctx) => {
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        return { data: task, events: [] }
      },
    })
  }

  private visibleTasks(actor: Actor, tasks: Task[]): Task[] {
    if (actor.kind === 'specialist') {
      return tasks.filter((task) => actor.taskId !== undefined ? task.id === actor.taskId : task.owner === actor.id)
    }
    if (actor.kind === 'qa') {
      return tasks.filter((task) => actor.taskId !== undefined ? task.id === actor.taskId : task.status === 'review')
    }
    return tasks
  }

  private normalizeEvidence(input: TaskEvidence): TaskEvidence {
    return {
      commandIds: [...new Set(input.commandIds)],
      sourceTaskIds: [...new Set(input.sourceTaskIds ?? [])],
      nodeIds: [...new Set(input.nodeIds)],
      vulnIds: [...new Set(input.vulnIds)],
      paths: [...new Set(input.paths)],
    }
  }

  private assertConcurrency(): void {
    const state = this.env.store.state
    const running = tasksOfMission(state).filter((task) => task.status === 'running').length
    const kernelActive = this.env.hooks.activeSpecialistRuns?.()
    // In a live Host session the kernel registry is authoritative: it includes
    // runs whose task is already `review` but whose Agent turn is still alive.
    // The state fallback keeps direct service/unit usage correct as well.
    const active = kernelActive === undefined ? activeSpecialistCount(state) : Math.max(kernelActive, running)
    const maxConcurrent = Math.min(this.env.config.maxConcurrentSpecialists, this.env.settings.get().agents.maxConcurrentSpecialists)
    if (active >= maxConcurrent) {
      throw conflict('并发已达上限，Task 继续排队', {
        active,
        running,
        maxConcurrent,
      })
    }
  }

  private pickIdleSpecialist(task: Task): Agent | undefined {
    const environmentTask = isEnvironmentBootstrapTask(this.env.store.state, task)
    const candidates = [...this.env.store.state.agents.values()]
      .filter((agent) => !agent.core && agent.status === 'idle' && agent.currentTaskId === null && agentSupportsRole(agent, task.role)
        && (environmentTask ? isEnvironmentSpecialist(agent) : !isEnvironmentSpecialist(agent)))
      .sort((a, b) => {
        const aMatch = a.skills.includes(task.role) ? 1 : 0
        const bMatch = b.skills.includes(task.role) ? 1 : 0
        return bMatch - aMatch || a.createdAt - b.createdAt
      })
    return candidates[0]
  }

  /** Bind an approved task to the best matching candidate edge (same role, then utility). */
  private bindExploration(task: Task, actor: Actor, now: number): { edgeId: string; event: UnsequencedEvent } | null {
    const exploration: Exploration | null = this.env.store.state.exploration
    if (exploration === null) return null
    const role = canonicalSpecialistRole(task.role) ?? task.role
    const nodeById = new Map(exploration.nodes.map((node) => [node.id, node]))
    const preferred = new Set(task.assetIds)
    const candidates = exploration.edges.filter((edge) => {
      if (edge.status !== 'candidate') return false
      const edgeRole = canonicalSpecialistRole(edge.role) ?? edge.role
      if (edgeRole !== role) return false
      if (preferred.size === 0) return true
      const fromAsset = nodeById.get(edge.from)?.assetId
      return fromAsset !== undefined && preferred.has(fromAsset)
    }).sort((a, b) => b.utility - a.utility || (a.risk - b.risk))
    const edge = candidates[0]
    let updated: Exploration
    let edgeId: string
    if (edge !== undefined) {
      edgeId = edge.id
      updated = markEdge(exploration, edge.id, 'active', now, { note: `task ${task.id}` })
      updated = { ...updated, budget: { ...updated.budget, steps: updated.budget.steps + 1 }, updatedAt: now }
    } else {
      // No matching action yet: show the task itself as a plan/execution node.
      const root = exploration.nodes.find((node) => node.kind === 'root') ?? exploration.nodes[0]
      if (root === undefined) return null
      const nodeId = `n_task_${task.id}`
      edgeId = `x_task_${task.id}`
      const node = {
        id: nodeId, kind: 'task' as const, value: task.title, label: task.title,
        status: 'known' as const, createdAt: now,
      }
      const taskEdge = {
        id: edgeId, from: root.id, to: nodeId, action: `task:${role}`, label: task.title,
        role, kind: 'action' as const, status: 'active' as const,
        cost: 1, risk: 1, infoGain: 1, confidence: 0.8, utility: 0,
        commandIds: [], note: '', createdAt: now, updatedAt: now,
      }
      const nodes = exploration.nodes.some((candidate) => candidate.id === nodeId)
        ? exploration.nodes
        : [...exploration.nodes, node]
      updated = { ...exploration, nodes, edges: [...exploration.edges, taskEdge], updatedAt: now }
    }
    const activeIds = new Set(updated.edges.filter((candidate) => candidate.status === 'active').map((candidate) => candidate.id))
    updated = {
      ...updated,
      frontier: rebuildFrontier(updated.edges, activeIds, this.env.settings.get().exploration.frontierLimit, this.env.settings.get().exploration.riskCeiling),
      updatedAt: now,
    }
    return {
      edgeId,
      event: this.explorationEvent(updated, actor),
    }
  }

  private explorationEvent(next: import('../../shared/entities.js').Exploration, actor: Actor): UnsequencedEvent {
    const previous = this.env.store.state.exploration
    if (previous === null) return { type: 'exploration.updated', payload: { exploration: next }, actor }
    return { type: 'exploration.patched', payload: { patch: explorationPatch(previous, next), baseVersion: previous.version ?? 0 }, actor }
  }

  private buildSpecialist(task: Task, now: number): Agent {
    const spec = normalizeAgentSpec(task.role, task.agent, this.env.settings.get().agentDefaults[task.role])
    return {
      id: this.env.ids.agent(task.role),
      role: 'specialist',
      name: spec.name,
      status: 'idle',
      modelTier: spec.tier,
      skills: [...new Set([task.role, ...spec.skills])],
      mcp: [...spec.mcp],
      prompt: spec.prompt,
      ...(spec.systemRole === undefined ? {} : { systemRole: spec.systemRole }),
      currentTaskId: null,
      lastTaskId: null,
      core: false,
      currentRunId: null,
      createdAt: now,
      updatedAt: now,
    }
  }

  private assertDependencies(state: import('../domain/state.js').VeneryState, dependsOn: string[]): void {
    for (const dependencyId of dependsOn) {
      if (!state.tasks.has(dependencyId)) throw validation(`依赖的 Task 不存在：${dependencyId}`)
    }
    const seen = new Set<string>()
    const stack = [...dependsOn]
    while (stack.length > 0) {
      const id = stack.pop()
      if (id === undefined) continue
      if (seen.has(id)) continue
      seen.add(id)
      const task = state.tasks.get(id)
      if (task === undefined) continue
      stack.push(...task.dependsOn)
    }
  }

  /** Events needed to move an approved task into ready, if it can move now. */
  readyEvents(task: Task, actor: Actor, now: number): UnsequencedEvent[] {
    void now
    const state = this.env.store.state
    const mission = state.mission
    if (mission === null) return []
    if (mission.status !== 'running' && !(mission.status === 'bootstrapping' && isEnvironmentBootstrapTask(state, task))) return []
    if (task.status !== 'approved') return []
    if (!dependenciesSatisfied(state, task)) return []
    return [{ type: 'task.ready', payload: { taskId: task.id }, actor }]
  }

  /** Internal helper for QA Rework creation. */
  buildReworkEvents(original: Task, actor: Actor, now: number, feedback = '', requiredEvidence: string[] = [], suggestedRole: string | null = null): { task: Task; events: UnsequencedEvent[] } {
    const rootId = original.reworkRootId ?? original.id
    const root = this.env.store.state.tasks.get(rootId) ?? original
    const feedbackBlock = feedback.trim().length === 0
      ? ''
      : `\n\n【返工要求】\n轮次：${original.reworkDepth + 1} / ${this.env.settings.get().agents.maxReworkDepth}\n\n【本次错误/疏漏】\n${feedback}${requiredEvidence.length > 0 ? `\n\n【成功条件（必须逐项满足/补充）】\n${requiredEvidence.map((item, index) => `${index + 1}. ${item}`).join('\n')}` : ''}`
    const built = makeTask({
      id: this.env.ids.task(),
      missionId: original.missionId,
      planId: original.planId,
      title: `返工 #${original.reworkDepth + 1}：${root.title}`,
      goal: `${original.goal}${feedbackBlock}`,
      acceptance: requiredEvidence.length > 0 ? `${original.acceptance}\n\n【成功条件（本次必须逐项满足/补充）】\n${requiredEvidence.map((item) => `- ${item}`).join('\n')}` : original.acceptance,
      role: canonicalSpecialistRole(suggestedRole ?? '') ?? original.role,
      dependsOn: [...original.dependsOn],
      assetIds: original.assetIds,
      status: 'approved',
      explorationEdgeId: original.explorationEdgeId,
      agent: original.agent,
      priority: Math.min(100, original.priority + 5),
      budget: original.budget,
      createdBy: 'qa',
      reworkOf: original.id,
      reworkDepth: original.reworkDepth + 1,
      automationDepth: original.automationDepth,
      ruleId: original.ruleId,
      now,
    })
    const task: Task = {
      ...built,
      reworkRootId: rootId,
      reworkFeedback: feedback.trim().length > 0 ? feedback : null,
      reworkRequiredEvidence: [...requiredEvidence],
      reworkSuggestedRole: suggestedRole,
    }
    const events: UnsequencedEvent[] = [{ type: 'task.created', payload: { task }, actor }]
    events.push(...this.readyEvents(task, actor, now))
    return { task, events }
  }

  /** Internal helper used by automation to create an attributed Task. */
  buildAutomationEvents(input: {
    actor: Actor
    now: number
    title: string
    goal: string
    acceptance: string
    role: string
    agentSpec?: import('../../shared/entities.js').AgentSpec
    ruleId: string
    depth: number
    status: 'proposed' | 'approved'
    dedupeKey: string
    cooldownKey: string
    sourceEventId: string
  }): { task: Task; events: UnsequencedEvent[] } {
    const mission = requireMission(this.env.store.state)
    const draft: TaskDraft = {
      id: this.env.ids.task(),
      missionId: mission.id,
      planId: null,
      title: input.title,
      goal: input.goal,
      acceptance: input.acceptance,
      role: input.role,
      dependsOn: [],
      assetIds: [],
      status: input.status,
      explorationEdgeId: null,
      agent: input.agentSpec ?? { name: `专员·${input.role}`, prompt: '', skills: [input.role], mcp: [], tier: '' },
      priority: 60,
      budget: {
        maxSteps: this.env.settings.get().agents.maxStepsPerSpecialist,
        maxMinutes: this.env.settings.get().agents.maxMinutesPerSpecialist,
        maxCommands: this.env.settings.get().agents.maxCommandsPerSpecialist,
        maxTokens: this.env.settings.get().agents.maxTokensPerSpecialist,
      },
      createdBy: 'automation',
      reworkOf: null,
      reworkDepth: 0,
      automationDepth: input.depth,
      ruleId: input.ruleId,
      now: input.now,
    }
    const task = makeTask(draft)
    const events: UnsequencedEvent[] = [
      { type: 'task.created', payload: { task }, actor: input.actor },
      {
        type: 'automation.task_created',
        payload: {
          ruleId: input.ruleId,
          eventId: input.sourceEventId as import('../../shared/entities.js').EventId,
          taskId: task.id,
          depth: input.depth,
          dedupeKey: input.dedupeKey,
          cooldownKey: input.cooldownKey,
          firedAt: input.now,
        },
        actor: input.actor,
      },
    ]
    events.push(...this.readyEvents(task, input.actor, input.now))
    return { task, events }
  }

  validateBudget(input: import('../../shared/entities.js').TaskBudget): import('../../shared/entities.js').TaskBudget {
    const parsed = TaskBudgetSchema.parse(input, 'budget')
    void TaskCreateSchema
    void stringArray
    return parsed
  }
}


function agentSupportsRole(agent: import('../../shared/entities.js').Agent, role: string): boolean {
  const target = canonicalSpecialistRole(role) ?? role
  return agent.skills.some((skill) => (canonicalSpecialistRole(skill) ?? skill) === target)
}
