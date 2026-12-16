/**
 * RuntimeKernel: the single scheduler. Event-driven, no polling, no sleeps.
 */

import type { Agent, Task, TimerRecord } from '../../shared/entities.js'
import type { ServiceEnv } from '../services/types.js'
import type { RunOutcome } from '../agent/adapter.js'
import type { AgentRunner } from '../agent/adapter.js'
import type { ExecRole } from '../agent/roles.js'
import type { RunLauncher } from './run-launcher.js'
import { QA_INSTRUCTION, TASK_INSTRUCTION } from './run-launcher.js'
import type { TimerRegistry } from './timer-registry.js'
import type { RunServices } from '../agent/role-api.js'
import type { AnyEvent } from '../contracts/events.js'
import { allDeliverableChainsResolved, dependenciesSatisfied, reworkChainInProgress, reworkChainResolved, tasksOfMission } from '../domain/queries.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import { isActionApplicable, isGoalSatisfied, nodeSemanticFingerprint, staffReviewRecommended } from '../domain/exploration.js'
import { asAppError } from '../contracts/errors.js'

const MAX_ACTIONS_PER_PUMP = 200

export class RuntimeKernel {
  private readonly env: ServiceEnv
  private readonly runner: AgentRunner
  private readonly launcher: RunLauncher
  private readonly services: RunServices
  private timers: TimerRegistry | null = null
  private queued = false
  private pumping = false
  private pending = false
  private disposed = false
  private started = false
  private readonly specialistRuns = new Map<string, string>()
  private readonly qaRuns = new Map<string, string>()
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private watchdogSeq = -1

  constructor(env: ServiceEnv, runner: AgentRunner, launcher: RunLauncher, services: RunServices) {
    this.env = env
    this.runner = runner
    this.launcher = launcher
    this.services = services
  }

  attachTimers(timers: TimerRegistry): void {
    this.timers = timers
  }

  start(): void {
    if (this.disposed) return
    this.started = true
    this.schedule()
  }

  schedule(): void {
    if (this.disposed || this.queued) return
    this.queued = true
    queueMicrotask(() => {
      this.queued = false
      void this.pump().catch((error) => {
        this.env.log('error', 'kernel pump failed', { error: asAppError(error).message })
      })
    })
  }

  async pump(): Promise<void> {
    if (this.disposed || !this.started) return
    if (this.pumping) {
      this.pending = true
      return
    }
    this.pumping = true
    try {
      for (let index = 0; index < MAX_ACTIONS_PER_PUMP; index++) {
        const state = this.env.store.state
        const mission = state.mission
        if (mission === null || mission.status !== 'running') return
        if (state.runtime.status === 'paused' || state.runtime.status === 'deadline') return
        let actions = 0
        actions += await this.pruneInapplicableActionTasks()
        actions += await this.promoteApproved()
        actions += await this.propagateDependencyFailures()
        actions += await this.bindUnboundTasks()
        actions += await this.dispatchReview()
        actions += await this.dispatchReady()
        actions += await this.ensureGoalFromFindings()
        actions += await this.requestStaffCandidateReviews()
        actions += await this.maybeExpand()
        if (actions === 0) { this.armWatchdog(); return }
      }
    } finally {
      this.pumping = false
      if (this.pending) {
        this.pending = false
        this.schedule()
      }
    }
  }

  async onEvent(event: AnyEvent): Promise<void> {
    if (this.disposed) return
    if (event.type === 'trace.recorded' || event.type === 'ledger.recorded') return
    this.timers?.resync()
    this.schedule()
  }

  /** Bind approved/ready/running tasks without an edge to a new same-role candidate. */
  private async ensureGoalFromFindings(): Promise<number> {
    const state = this.env.store.state
    if (state.mission?.status !== 'running') return 0
    const exploration = state.exploration
    if (exploration === null || exploration.goal.status !== 'open') return 0
    const reached = [...state.findings.values()].some((finding) => finding.status === 'verified' && (finding.severity === 'high' || finding.severity === 'critical'))
    if (!reached) return 0
    try {
      await this.env.bus.dispatch('exploration.goal', {
        actor: this.systemActor(),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: { status: 'reached' },
        idempotencyKey: `sys:goal-recompute:${state.seq}`,
      })
      if (allDeliverableChainsResolved(this.env.store.state)) await this.services.exploration.finish('goal_reached', 'reached', this.systemActor(), '目标达成且交付链全部结束')
      return 1
    } catch {
      return 0
    }
  }

  private async bindUnboundTasks(): Promise<number> {
    const state = this.env.store.state
    const exploration = state.exploration
    if (exploration === null) return 0
    let actions = 0
    for (const task of tasksOfMission(state)) {
      if (task.explorationEdgeId !== null) continue
      if (!['approved', 'ready', 'running'].includes(task.status)) continue
      const role = canonicalSpecialistRole(task.role) ?? task.role
      const fresh = this.env.store.state.exploration?.edges.filter((edge) => edge.status === 'candidate') ?? []
      const nodeById = new Map((this.env.store.state.exploration?.nodes ?? []).map((node) => [node.id, node]))
      const edge = fresh
        .filter((candidate) => (canonicalSpecialistRole(candidate.role) ?? candidate.role) === role)
        .filter((candidate) => task.assetIds.length === 0
          || [nodeById.get(candidate.from)?.assetId, nodeById.get(candidate.to)?.assetId].some((assetId) => assetId !== undefined && task.assetIds.includes(assetId)))
        .sort((a, b) => b.utility - a.utility)[0]
      if (edge === undefined) continue
      try {
        await this.env.bus.dispatch('task.bind_exploration', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId: task.id },
          idempotencyKey: `sys:bind:${task.id}:${edge.id}:${this.env.store.state.seq}`,
        })
        actions++
      } catch (error) {
        this.env.log('warn', 'task bind failed', { taskId: task.id, error: asAppError(error).message })
      }
    }
    return actions
  }

  /** Cancel exploration tasks whose action is no longer semantically applicable to the target. */
  private async pruneInapplicableActionTasks(): Promise<number> {
    const state = this.env.store.state
    const exploration = state.exploration
    if (exploration === null) return 0
    const nodes = new Map(exploration.nodes.map((node) => [node.id, node]))
    const edges = new Map(exploration.edges.map((edge) => [edge.id, edge]))
    let actions = 0
    for (const task of tasksOfMission(state)) {
      if (task.createdBy !== 'exploration' || task.explorationEdgeId === null) continue
      if (!['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status)) continue
      const edge = edges.get(task.explorationEdgeId)
      const node = edge === undefined ? undefined : nodes.get(edge.from)
      if (edge === undefined || node === undefined || edge.kind !== 'action' || edge.origin === 'staff' || isActionApplicable(node, edge.action)) continue
      const reason = `action_not_applicable:${edge.action}`
      try {
        if (task.status === 'review') {
          await this.env.bus.dispatch('task.failed', {
            actor: this.systemActor(),
            projectId: this.env.store.projectId,
            missionId: this.env.store.missionId,
            payload: { taskId: task.id, reason },
            idempotencyKey: `sys:semantic-invalid:${task.id}:${edge.action}`,
          })
        } else {
          await this.env.bus.dispatch('task.cancel', {
            actor: this.systemActor(),
            projectId: this.env.store.projectId,
            missionId: this.env.store.missionId,
            payload: { taskId: task.id, reason },
            idempotencyKey: `sys:semantic-invalid:${task.id}:${edge.action}`,
          })
        }
        actions++
      } catch (error) {
        this.env.log('warn', 'semantic task prune failed', { taskId: task.id, error: asAppError(error).message })
      }
    }
    return actions
  }

  /** Approved tasks (e.g. created while planning) enter ready once the Mission runs. */
  private async promoteApproved(): Promise<number> {
    const state = this.env.store.state
    if (state.mission?.status !== 'running') return 0
    if (state.runtime.status === 'paused' || state.runtime.status === 'deadline') return 0
    const candidates = tasksOfMission(state).filter((task) => task.status === 'approved' && dependenciesSatisfied(state, task))
    let actions = 0
    for (const task of candidates) {
      try {
        await this.env.bus.dispatch('task.ready', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId: task.id },
          idempotencyKey: `sys:ready:${task.id}:${this.env.store.state.seq}`,
        })
        actions++
      } catch (error) {
        this.env.log('warn', 'task ready failed', { taskId: task.id, error: asAppError(error).message })
      }
    }
    return actions
  }

  private async dispatchReady(): Promise<number> {
    const state = this.env.store.state
    if (!this.env.settings.get().agents.enableAgents) return 0
    const tasks = tasksOfMission(state)
    const running = tasks.filter((task) => task.status === 'running')
    const limit = Math.min(this.env.config.maxConcurrentSpecialists, this.env.settings.get().agents.maxConcurrentSpecialists)
    // Count real occupied specialist slots, not only task.status=running.
    // A specialist that just called task_submit leaves the task in `review`
    // while its Agent run is still finishing; `specialistRuns` keeps that run
    // until onSpecialistFinished() releases it.
    const activeBefore = Math.max(running.length, this.specialistRuns.size)
    if (activeBefore >= limit) return 0
    const autoRunning = running.filter((task) => task.ruleId !== null).length
    const ready = tasks
      .filter((task) => task.status === 'ready')
      .sort((a, b) => {
        const originRank = (task: typeof a): number => task.createdBy === 'staff' ? 0 : task.createdBy === 'commander' ? 1 : task.createdBy === 'qa' ? 2 : 3
        const originDelta = originRank(a) - originRank(b)
        if (originDelta !== 0) return originDelta
        const aAuto = a.ruleId !== null ? 1 : 0
        const bAuto = b.ruleId !== null ? 1 : 0
        if (aAuto !== bAuto) return aAuto - bAuto
        if (a.priority !== b.priority) return b.priority - a.priority
        if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt
        return a.id < b.id ? -1 : 1
      })
    let actions = 0
    for (const task of ready) {
      if (activeBefore + actions >= limit) break
      if (task.ruleId !== null && autoRunning + actions >= Math.min(this.env.config.maxAutomationAgents, this.env.settings.get().agents.maxAutomationAgents)) continue
      if (this.specialistRuns.has(task.id)) continue
      const system = this.systemActor()
      let assigned: { taskId: string; agentId: string; runId: string }
      try {
        const result = await this.env.bus.dispatch<{ taskId: string; agentId: string; runId: string }>('task.assign', {
          actor: system,
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId: task.id, agentId: '' },
          idempotencyKey: `sys:assign:${task.id}:${this.env.store.state.seq}`,
        })
        assigned = result.data
      } catch (error) {
        this.env.log('warn', 'task assign failed', { taskId: task.id, error: asAppError(error).message })
        continue
      }
      const agent = this.env.store.state.agents.get(assigned.agentId)
      if (agent === undefined) continue
      const currentTask = this.env.store.state.tasks.get(task.id)
      if (currentTask === undefined) continue
      this.startSpecialistRun(currentTask, agent, assigned.runId)
      actions++
    }
    return actions
  }

  private startSpecialistRun(task: Task, agent: Agent, runId: string): void {
    this.specialistRuns.set(task.id, runId)
    let launched: ReturnType<RunLauncher['launch']>
    try {
      launched = this.launcher.launch({
      runId,
      agent,
      role: 'specialist',
      taskId: task.id,
      task,
        instruction: this.env.settings.get().prompts.runtime.specialistTurn,
      })
    } catch (error) {
      this.specialistRuns.delete(task.id)
      this.env.log('warn', 'specialist launch failed', { taskId: task.id, error: asAppError(error).message })
      void this.safeDispatch('task.block', { taskId: task.id, reason: `agent_launch_failed: ${asAppError(error).message}` }, `sys:launch-failed:${runId}`)
      return
    }
    void launched.promise.then(async (outcome) => {
      await this.onSpecialistFinished(task.id, runId, outcome)
    }).catch((error: unknown) => {
      this.env.log('error', 'specialist run rejected', { error: asAppError(error).message })
    })
  }

  private async onSpecialistFinished(taskId: string, runId: string, outcome: RunOutcome): Promise<void> {
    this.specialistRuns.delete(taskId)
    const state = this.env.store.state
    const task = state.tasks.get(taskId)
    if (task !== undefined && task.status === 'running') {
      const reason = outcome.status === 'timeout'
        ? 'agent_timeout'
        : outcome.status === 'failed'
          ? `agent_failed: ${outcome.error ?? 'unknown'}`
          : 'agent_completed_without_submit'
      try {
        await this.env.bus.dispatch('task.block', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId, reason },
          idempotencyKey: `sys:run-finished:${runId}:block`,
        })
      } catch (error) {
        this.env.log('warn', 'failed to block task after run', { taskId, error: asAppError(error).message })
      }
      const after = this.env.store.state.tasks.get(taskId)
      if (after?.status === 'blocked' && ![...this.env.store.state.tasks.values()].some((item) => ['ready', 'running', 'review', 'proposed', 'approved'].includes(item.status))) {
        this.env.hooks.notifyCommander?.(`系统通知：Task ${taskId}（${after.title}）阻塞：${after.blockedReason ?? reason}。当前没有可执行 Task，请检查并决定下一步。`)
      }
    }
    this.schedule()
  }

  private async dispatchReview(): Promise<number> {
    const state = this.env.store.state
    const qa = [...state.agents.values()].find((agent) => agent.role === 'qa' && agent.core && agent.status !== 'offboarded')
    if (qa === undefined) return 0
    if (qa.status !== 'idle') return 0
    const review = tasksOfMission(state)
      .filter((task) => task.status === 'review' && !this.qaRuns.has(task.id) && task.qaAttempts < this.env.settings.get().agents.maxQaNoConclusionAttempts)
      .sort((a, b) => a.updatedAt - b.updatedAt || (a.id < b.id ? -1 : 1))[0]
    if (review === undefined) return 0
    const runId = this.env.ids.run()
    this.qaRuns.set(review.id, runId)
    let launched: ReturnType<RunLauncher['launch']>
    try {
      launched = this.launcher.launch({
        runId,
        agent: qa,
        role: 'qa',
        taskId: review.id,
        task: review,
        instruction: this.env.settings.get().prompts.runtime.qaTurn,
      })
    } catch (error) {
      this.qaRuns.delete(review.id)
      this.env.log('warn', 'qa launch failed', { taskId: review.id, error: asAppError(error).message })
      await this.safeDispatch('task.block', { taskId: review.id, reason: `qa_launch_failed: ${asAppError(error).message}` }, `sys:qa-launch-failed:${runId}`)
      return 1
    }
    void launched.promise.then(async (outcome) => {
      await this.onQaFinished(review.id, runId, outcome)
    }).catch((error: unknown) => {
      this.env.log('error', 'qa run rejected', { error: asAppError(error).message })
    })
    return 1
  }

  private async onQaFinished(taskId: string, runId: string, outcome: RunOutcome): Promise<void> {
    this.qaRuns.delete(taskId)
    const state = this.env.store.state
    const task = state.tasks.get(taskId)
    if (task !== undefined && task.status === 'review') {
      try {
        await this.env.bus.dispatch('task.qa_attempt', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId, runId, error: outcome.status === 'completed' ? '' : (outcome.error ?? outcome.status) },
          idempotencyKey: `sys:qa-attempt:${runId}`,
        })
        const updated = this.env.store.state.tasks.get(taskId)
        if (updated !== undefined && updated.status === 'review' && updated.qaAttempts >= this.env.settings.get().agents.maxQaNoConclusionAttempts) {
          await this.env.bus.dispatch('task.block', {
            actor: this.systemActor(),
            projectId: this.env.store.projectId,
            missionId: this.env.store.missionId,
            payload: { taskId, reason: 'qa_no_conclusion' },
            idempotencyKey: `sys:qa-no-conclusion:${taskId}`,
          })
        }
      } catch (error) {
        this.env.log('warn', 'qa attempt bookkeeping failed', { taskId, error: asAppError(error).message })
      }
    }
    this.schedule()
  }

  private async propagateDependencyFailures(): Promise<number> {
    const state = this.env.store.state
    let actions = 0
    for (const task of tasksOfMission(state)) {
      if (task.status !== 'approved' && task.status !== 'ready') continue
      const deadDependency = task.dependsOn.find((id) => {
        const dependency = state.tasks.get(id)
        if (dependency === undefined) return false
        if (dependency.status === 'failed') return !reworkChainResolved(state, dependency) && !reworkChainInProgress(state, dependency)
        return dependency.status === 'blocked' || dependency.status === 'canceled'
      })
      if (deadDependency === undefined) continue
      try {
        await this.env.bus.dispatch('task.block', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId: task.id, reason: `dependency_failed:${deadDependency}` },
          idempotencyKey: `sys:dependency-failed:${task.id}:${deadDependency}`,
        })
        actions++
      } catch (error) {
        this.env.log('warn', 'dependency failure propagation failed', { taskId: task.id, error: asAppError(error).message })
      }
    }
    return actions
  }

  /** Ask staff to supplement complex/unknown/finding targets with targeted candidates. */
  private async requestStaffCandidateReviews(): Promise<number> {
    if (!this.env.settings.get().exploration.staffReviewEnabled) return 0
    if (this.env.hooks.requestCandidateReview === undefined) return 0
    const state = this.env.store.state
    const exploration = state.exploration
    if (exploration === null) return 0
    const pending = exploration.nodes
      .filter((node) => node.status === 'known' && node.kind !== 'root' && node.kind !== 'task')
      .filter((node) => node.staffReviewHash !== nodeSemanticFingerprint(node))
      .filter((node) => staffReviewRecommended(node))
      .map((node) => node.id)
    if (pending.length === 0) return 0
    return this.env.hooks.requestCandidateReview(pending) ? 1 : 0
  }

  private async maybeExpand(): Promise<number> {
    const settings = this.env.settings.get()
    if (!settings.exploration.autoExpand) return 0
    const state = this.env.store.state
    const exploration = state.exploration
    if (exploration === null || exploration.termination !== null) return 0
    if (exploration.goal.status === 'reached') return 0
    const tasks = tasksOfMission(state)
    if (tasks.some((task) => task.status === 'proposed')) return 0
    const limit = Math.max(1, Math.min(this.env.config.maxConcurrentSpecialists, settings.agents.maxConcurrentSpecialists))
    const activeCount = tasks.filter((task) => task.status === 'ready' || task.status === 'running').length
    if (activeCount >= limit) return 0
    if (exploration.frontier.length === 0) {
      if (exploration.edges.some((edge) => edge.status === 'active')) return 0
      if (tasks.some((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))) return 0
      if (this.env.hooks.candidateReviewPending?.() === true) return 0
      await this.services.exploration.finish('frontier_empty', 'blocked', this.systemActor(), 'frontier 为空，没有可执行前沿')
      return 1
    }
    let actions = 0
    const maxBatch = Math.min(settings.exploration.parallelBatchMax, limit - activeCount)
    for (let index = 0; index < maxBatch; index++) {
      const before = tasksOfMission(this.env.store.state)
      if (before.some((task) => task.status === 'proposed')) break
      if (before.filter((task) => task.status === 'ready' || task.status === 'running').length >= limit) break
      let result: { done: boolean; reason?: string }
      try {
        const dispatched = await this.env.bus.dispatch<{ done: boolean; reason?: string }>('exploration.next', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: {},
          idempotencyKey: `sys:exploration-next:${this.env.store.state.seq}`,
        })
        result = dispatched.data
      } catch (error) {
        this.env.log('warn', 'exploration.next failed', { error: asAppError(error).message })
        break
      }
      actions++
      if (result.done) {
        const reason = result.reason ?? 'frontier_empty'
        if (reason === 'budget_exhausted' || reason === 'frontier_empty') {
          const current = this.env.store.state
          const openTasks = tasksOfMission(current).some((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))
          const openEdges = current.exploration?.edges.some((edge) => edge.status === 'active') ?? false
          const reviewing = this.env.hooks.candidateReviewPending?.() === true
          if (!openTasks && !openEdges && !reviewing) await this.services.exploration.finish(reason as 'budget_exhausted' | 'frontier_empty', 'blocked', this.systemActor(), reason)
        }
        break
      }
    }
    return actions
  }

  /** Goal write-back when QA accepts a task. Called by the goal consumer. */
  async onTaskAccepted(taskId: string): Promise<void> {
    const state = this.env.store.state
    const task = state.tasks.get(taskId)
    if (task === undefined) return
    const system = this.systemActor()
    try {
      await this.services.exploration.refreshForAssets(task.evidence.nodeIds, task.evidence.vulnIds, system)
    } catch (error) {
      this.env.log('warn', 'exploration refresh after QA failed', { taskId: task.id, error: asAppError(error).message })
    }
    if (task.explorationEdgeId !== null) {
      const edge = this.env.store.state.exploration?.edges.find((candidate) => candidate.id === task.explorationEdgeId)
      const taskEdge = edge?.action.startsWith('task:') === true
        || this.env.store.state.exploration?.nodes.some((node) => node.id === edge?.to && node.kind === 'task') === true
      const targetId = task.evidence.nodeIds[0] ?? task.evidence.vulnIds[0]
      try {
        await this.services.exploration.markOutcome(
          task.explorationEdgeId, 'known', system, `QA passed ${task.id}`, task.evidence.commandIds,
          taskEdge || targetId === undefined ? undefined : `n_${targetId}`, task.evidence.sourceTaskIds ?? [], task.evidence.paths,
        )
      } catch (error) {
        this.env.log('warn', 'exploration outcome marking failed', { taskId: task.id, error: asAppError(error).message })
      }
    }
    const current = this.env.store.state
    for (const candidate of tasksOfMission(current)) {
      if (candidate.status !== 'approved') continue
      if (!dependenciesSatisfied(current, candidate)) continue
      await this.safeDispatch('task.ready', { taskId: candidate.id }, `sys:dep-ready:${candidate.id}:${current.seq}`)
    }
    const findings = [...state.findings.values()]
    if (isGoalSatisfied(task, findings)) {
      try {
        await this.env.bus.dispatch('exploration.goal', {
          actor: system,
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { status: 'reached' },
          idempotencyKey: `sys:goal-reached:${task.id}`,
        })
      } catch (error) {
        this.env.log('warn', 'goal marker failed', { error: asAppError(error).message })
      }
      try {
        await this.services.board.postSystem({
          kind: 'finding',
          summary: '探索目标达成',
          detail: `Task ${task.id} 经 QA 通过，并关联已验证的高危/严重漏洞。`,
        })
      } catch {
        // Board posting is advisory; the exploration fact is authoritative.
      }
      if (allDeliverableChainsResolved(this.env.store.state)) {
        await this.services.exploration.finish('goal_reached', 'reached', system, '目标达成且交付链全部结束')
      }
    }
    const activeTasks = tasksOfMission(this.env.store.state).some((candidate) => ['ready', 'running', 'review', 'proposed', 'approved'].includes(candidate.status))
    if (!activeTasks) {
      this.env.hooks.notifyCommander?.(`系统通知：Task ${task.id}（${task.title}）已通过 QA。当前没有其他可执行 Task；系统会自动扩展前沿，请不要重复创建同类 Task。`)
    }
    this.schedule()
  }

  async stopAgent(agentId: string, reason: string, runId?: string): Promise<void> {
    const agent = this.env.store.state.agents.get(agentId)
    const targetRun = runId ?? agent?.currentRunId ?? null
    if (targetRun !== null && targetRun !== undefined) this.runner.abortRun(targetRun, reason)
    for (const activeRunId of this.runner.activeRuns()) {
      const run = this.env.store.state.runs.get(activeRunId)
      if (run?.agentId === agentId) this.runner.abortRun(activeRunId, reason)
    }
    this.schedule()
  }

  async handleTimerDue(record: TimerRecord): Promise<void> {
    const state = this.env.store.state
    const system = this.systemActor()
    if (record.kind === 'task_lease') {
      const task = state.tasks.get(record.entityId)
      if (task !== undefined && task.status === 'running' && task.leaseUntil <= record.dueAt) {
        const runId = this.specialistRuns.get(task.id)
        if (runId !== undefined) this.runner.abortRun(runId, 'lease_expired')
        await this.safeDispatch('task.block', { taskId: task.id, reason: 'lease_expired' }, `sys:lease:${task.id}:${record.dueAt}`)
      }
      return
    }
    if (record.kind === 'task_deadline') {
      const task = state.tasks.get(record.entityId)
      if (task !== undefined && ['running', 'ready', 'review', 'approved'].includes(task.status)) {
        const runId = this.specialistRuns.get(task.id)
        if (runId !== undefined) this.runner.abortRun(runId, 'task_deadline')
        await this.safeDispatch('task.block', { taskId: task.id, reason: 'task_deadline' }, `sys:task-deadline:${task.id}:${record.dueAt}`)
      }
      return
    }
    if (record.kind === 'mission_deadline') {
      await this.safeDispatch('runtime.pause', { reason: 'mission_deadline' }, `sys:mission-deadline:${record.dueAt}`)
      return
    }
    if (record.kind === 'meeting_timeout') {
      const meeting = state.meetings.get(record.entityId)
      if (meeting !== undefined && meeting.status === 'open') {
        await this.safeDispatch('meeting.close', { meetingId: meeting.id, decision: '超时自动关闭（未形成新方案）' }, `sys:meeting-timeout:${meeting.id}`)
        this.env.hooks.notifyCommander?.(`会议 ${meeting.id} 超时自动关闭，未形成新方案；请总指挥记录 blocker 或重新决策。`)
      }
    }
  }

  private async safeDispatch(op: string, payload: Record<string, unknown>, key: string): Promise<void> {
    try {
      await this.env.bus.dispatch(op, {
        actor: this.systemActor(),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload,
        idempotencyKey: key,
      })
    } catch (error) {
      this.env.log('warn', `kernel dispatch ${op} failed`, { error: asAppError(error).message })
    }
  }

  private systemActor(): import('../../shared/entities.js').Actor {
    return {
      kind: 'system',
      id: 'system',
      name: 'runtime',
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
    }
  }

  abortTask(taskId: string, reason: string): void {
    const runId = this.specialistRuns.get(taskId)
    if (runId !== undefined) this.runner.abortRun(runId, reason)
    this.specialistRuns.delete(taskId)
  }

  activeSpecialistRuns(): number {
    return this.specialistRuns.size
  }

  roleRuns(): { specialists: number; qa: number } {
    return { specialists: this.specialistRuns.size, qa: this.qaRuns.size }
  }

  private armWatchdog(): void {
    const mission = this.env.store.state.mission
    if (mission === null || mission.status !== 'running' || this.env.store.state.runtime.status !== 'running') return
    if (this.watchdog !== null) return
    const armedSeq = this.env.store.state.seq
    this.watchdogSeq = armedSeq
    this.watchdog = setTimeout(() => {
      this.watchdog = null
      if (this.disposed) return
      const state = this.env.store.state
      if (state.seq !== armedSeq || state.mission?.status !== 'running' || state.runtime.status !== 'running') return
      const tasks = tasksOfMission(state)
      if (tasks.some((task) => ['ready', 'running', 'review', 'proposed'].includes(task.status))) return
      const stuck = tasks.filter((task) => ['failed', 'blocked', 'approved'].includes(task.status))
      if (stuck.length === 0) return
      this.env.hooks.notifyCommander?.(`系统警告：调度已停滞且没有可执行 Task。未解决任务：${stuck.map((task) => `${task.title}(${task.status})`).join('；')}`)
      this.env.log('warn', 'scheduler stalled', { seq: state.seq, stuck: stuck.map((task) => task.id) })
    }, 30_000)
    this.watchdog.unref?.()
  }

  dispose(): void {
    this.disposed = true
    if (this.watchdog !== null) { clearTimeout(this.watchdog); this.watchdog = null }
    this.started = false
    this.timers?.dispose()
    this.timers = null
  }
}
