/**
 * RuntimeKernel: the single scheduler. Event-driven, no polling, no sleeps.
 */

import type { Actor, Agent, Meeting, RecoveryState, Task, TimerRecord } from '../../shared/entities.js'
import type { ServiceEnv } from '../services/types.js'
import type { RunOutcome } from '../agent/adapter.js'
import type { AgentRunner } from '../agent/adapter.js'
import type { ExecRole } from '../agent/roles.js'
import type { RunLauncher } from './run-launcher.js'
import { QA_INSTRUCTION, TASK_INSTRUCTION } from './run-launcher.js'
import type { TimerRegistry } from './timer-registry.js'
import type { RunServices } from '../agent/role-api.js'
import type { AnyEvent } from '../contracts/events.js'
import { allDeliverableChainsResolved, dependenciesSatisfied, isEnvironmentBootstrapTask, reworkChainInProgress, reworkChainResolved, tasksOfMission } from '../domain/queries.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import { isActionApplicable, isGoalSatisfied, nodeSemanticFingerprint, staffReviewRecommended } from '../domain/exploration.js'
import { asAppError } from '../contracts/errors.js'
import { recoveryState } from '../domain/recovery.js'

const MAX_ACTIONS_PER_PUMP = 200

interface RecoveryMeetingRuntime {
  meetingId: string
  phase: 'reports' | 'synthesis' | 'decision'
  pendingReports: Set<string>
  reportAgents: Agent[]
  staffRunId: string | null
  decisionRunId: string | null
}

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
  private recoveryTimer: number | null = null
  private recoveryFailureStreak = 0
  private recoveryCheckReason: 'idle' | 'failure_storm' = 'idle'
  private recoveryCheckStartFingerprint: string | null = null
  private recoveryCheckRunId: string | null = null
  private recoveryMeetingStartFingerprint: string | null = null
  private recoveryMeeting: RecoveryMeetingRuntime | null = null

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
    this.clearRecoveryTimer()
    try {
      for (let index = 0; index < MAX_ACTIONS_PER_PUMP; index++) {
        const state = this.env.store.state
        const mission = state.mission
        if (mission === null || (mission.status !== 'running' && mission.status !== 'bootstrapping')) return
        if (state.runtime.status === 'paused' || state.runtime.status === 'deadline') return
        let actions = await this.armRecoveryIfNeeded()
        if (await this.advanceRecovery()) return
        actions += await this.pruneInapplicableActionTasks()
        actions += await this.promoteApproved()
        actions += await this.propagateDependencyFailures()
        actions += await this.bindUnboundTasks()
        actions += await this.autoApproveExplorationTasks()
        actions += await this.dispatchReview()
        actions += await this.dispatchReady()
        actions += await this.ensureGoalFromFindings()
        actions += await this.requestStaffCandidateReviews()
        actions += await this.maybeExpand()
        if (actions === 0) { this.scheduleRecoveryIdle(); return }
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
    const recovery = recoveryState(this.env.store.state)
    if (event.type !== 'runtime.recovery' && event.actor.kind === 'human' && recovery.marker === 1 && (recovery.phase === 'waiting_human' || recovery.phase === 'commander_answered')) {
      await this.setRecovery({ phase: 'idle', waitingForHuman: false, allHandsRequested: false }, `recovery:human:${event.seq}`)
    }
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
    const wasRunning = task !== undefined && task.status === 'running'
    if (wasRunning) {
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
    const aborted = outcome.error === 'paused' || outcome.error === 'mission_closed' || outcome.error === 'disposed'
      || outcome.error === 'task_canceled' || outcome.error === 'task_deadline' || outcome.error === 'lease_expired'
    if (outcome.status === 'completed' && !aborted) {
      // The model/tool chain worked, even if the task ended in review rather
      // than still being `running` at this point.
      this.recoveryFailureStreak = 0
    } else if (!wasRunning || aborted) {
      // A run aborted by pause/close must not count toward an environment
      // failure storm.
    } else if (outcome.status === 'failed' || outcome.status === 'timeout') {
      this.recoveryFailureStreak += 1
      await this.maybeTriggerFailureStormRecovery()
    }
    this.schedule()
  }

  /** Auto-approve exploration-created tasks when global authorization-all is enabled. */
  private async autoApproveExplorationTasks(): Promise<number> {
    if (!this.env.settings.get().operator.autoAuthorizeAll) return 0
    const state = this.env.store.state
    const pending = tasksOfMission(state).filter((task) => task.status === 'proposed' && task.createdBy === 'exploration')
    let actions = 0
    for (const task of pending) {
      try {
        await this.env.bus.dispatch('task.approve', {
          actor: this.systemActor(),
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
          payload: { taskId: task.id },
          idempotencyKey: `sys:auto-authorize:${task.id}`,
        })
        actions++
      } catch (error) {
        this.env.log('warn', 'auto-authorize exploration task failed', { taskId: task.id, error: asAppError(error).message })
      }
    }
    return actions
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
    const mission = state.mission
    if (mission === null || mission.status !== 'running') return 0
    const exploration = state.exploration
    if (exploration === null) return 0
    if (exploration.termination === 'frontier_empty') {
      const activeEdge = exploration.edges.some((edge) => edge.status === 'active')
      const runnableTask = [...state.tasks.values()].some((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))
      if (activeEdge || runnableTask) {
        await this.services.exploration.reopenFrontier(this.systemActor(), '探索仍有未结束的任务或探索边，恢复探索目标')
        return 1
      }
    }
    if (exploration.termination !== null) return 0
    if (exploration.goal.status === 'reached') return 0
    const tasks = tasksOfMission(state)
    const limit = Math.max(1, Math.min(this.env.config.maxConcurrentSpecialists, settings.agents.maxConcurrentSpecialists))
    const activeCount = tasks.filter((task) => task.status === 'ready' || task.status === 'running').length
    if (activeCount >= limit) return 0
    if (exploration.frontier.length === 0) {
      if (exploration.edges.some((edge) => edge.status === 'active')) return 0
      if (tasks.some((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))) return 0
      if (this.env.hooks.candidateReviewPending?.() === true) return 0
      await this.services.exploration.finish('frontier_empty', 'open', this.systemActor(), 'frontier 为空，没有可执行前沿')
      return 1
    }
    let actions = 0
    const maxBatch = Math.min(settings.exploration.parallelBatchMax, limit - activeCount)
    for (let index = 0; index < maxBatch; index++) {
      const before = tasksOfMission(this.env.store.state)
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
          if (!openTasks && !openEdges && !reviewing) await this.services.exploration.finish(reason as 'budget_exhausted' | 'frontier_empty', reason === 'frontier_empty' ? 'open' : 'blocked', this.systemActor(), reason)
        }
        break
      }
    }
    return actions
  }

  /** Goal write-back when QA accepts a task. Called by the goal consumer. */
  async onTaskAccepted(taskId: string): Promise<void> {
    this.recoveryFailureStreak = 0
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
      const unobtainable = task.lastAcceptanceOutcome === 'unobtainable'
      try {
        await this.services.exploration.markOutcome(
          task.explorationEdgeId, unobtainable ? 'dead' : 'known', system,
          `${unobtainable ? 'QA accepted unobtainable' : 'QA passed'} ${task.id}`, task.evidence.commandIds,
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
    if (isEnvironmentBootstrapTask(this.env.store.state, task)) {
      // The environment first task is a mandatory handoff point: notify the
      // commander even when other tasks are already active.
      this.env.hooks.notifyCommander?.(this.environmentCompletionNotification(task))
    } else if (!activeTasks) {
      this.env.hooks.notifyCommander?.(`系统通知：Task ${task.id}（${task.title}）已通过 QA。当前没有其他可执行 Task；系统会自动扩展前沿，请不要重复创建同类 Task。`)
    }
    this.schedule()
  }

  private environmentCompletionNotification(task: Task): string {
    const environment = this.env.store.state.environment
    if (environment === null) {
      return `系统通知：环境初始化 Task ${task.id}（${task.title}）已通过 QA，但环境清单尚未写入。请先调用 venery_environment_get；如仍为空，请让环境专员刷新后再接管。`
    }
    const available = environment.capabilities.filter((capability) => capability.status !== 'unavailable').length
    const gaps = environment.gaps.length === 0 ? '无' : environment.gaps.map((gap) => gap.capability).join('、')
    const sandbox = environment.sandbox === null ? '无' : `${environment.sandbox.engine} ${environment.sandbox.image} ${environment.sandbox.status}`
    const policy = environment.installPolicy
    return [
      `系统通知：环境初始化 Task ${task.id}（${task.title}）已通过 QA。`,
      `环境清单 v${environment.version}：后端 ${environment.backend}；沙箱 ${sandbox}；能力 ${available}/${environment.capabilities.length}；缺口 ${gaps}；安装策略 allowToolInstall=${String(policy.allowToolInstall)} allowToolAuthoring=${String(policy.allowToolAuthoring)} allowHostInstall=${String(policy.allowHostInstall)}。`,
      `引用：memoryId=${environment.memoryId ?? '无'}；taskId=${task.id}。`,
      '必须先调用 venery_environment_get 读取完整环境清单；随后必须调用 venery_memory_add 写一条总指挥署名的“环境初始化结论”记忆，简短说明后端、关键能力、缺口和对后续计划的影响，并引用上面的 memoryId，不要复制整份清单。最后向人类回报一条环境结果摘要。',
      '环境交接完成后，如果当前还没有参谋计划，调用 venery_request_plan 让参谋出计划；这是环境任务之后的下一步，不要重复创建环境任务。',
    ].join('\n')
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
        if (meeting.kind === 'recovery') {
          this.recoveryMeeting = null
          await this.setRecovery({ phase: 'waiting_human', meetingId: null, waitingForHuman: true, lastDecision: '全员大会超时自动关闭，等待人类确认' }, `recovery:meeting-timeout:${meeting.id}`)
        }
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

  /* ---------------------------------------------------- stall recovery */

  private async armRecoveryIfNeeded(): Promise<number> {
    const state = this.env.store.state
    const mission = state.mission
    if (mission === null || (mission.status !== 'running' && mission.status !== 'bootstrapping')) return 0
    const recovery = recoveryState(state)
    if (recovery.marker === 1) return 0
    this.recoveryFailureStreak = 0
    const tasks = tasksOfMission(state)
    const dispatched = tasks.some((task) =>
      task.owner !== null || ['running', 'review', 'passed', 'failed', 'blocked'].includes(task.status))
    if (!dispatched) return 0
    await this.setRecovery({
      marker: 1,
      phase: 'idle',
      armedAt: this.env.clock.now(),
      waitingForHuman: false,
      allHandsRequested: false,
    }, `recovery:arm:${state.seq}`)
    return 1
  }

  private async advanceRecovery(): Promise<boolean> {
    const state = this.env.store.state
    const recovery = recoveryState(state)
    if (recovery.marker !== 1) return false
    if (recovery.phase === 'idle') return false
    if (recovery.phase === 'waiting_human') return true
    if (recovery.phase === 'commander_check' || recovery.phase === 'commander_answered') {
      if (this.recoveryCheckRunId === null) {
        // A restart lost the structured check run. Re-arm the idle guard.
        await this.setRecovery({ phase: 'idle', waitingForHuman: false }, `recovery:restart-check:${state.seq}`)
        return false
      }
      return true
    }
    if (recovery.phase === 'meeting_pending') {
      await this.startAllHandsMeeting()
      return true
    }
    if (['meeting_reports', 'meeting_synthesis', 'meeting_decision'].includes(recovery.phase)) {
      await this.resumeRecoveryMeeting()
      return true
    }
    return false
  }

  private recoveryIdleEligible(): boolean {
    const state = this.env.store.state
    const settings = this.env.settings.get().exploration
    if (!settings.stallRecoveryEnabled) return false
    if (state.mission?.status !== 'running' && state.mission?.status !== 'bootstrapping') return false
    if (state.runtime.status !== 'running') return false
    const recovery = recoveryState(state)
    if (recovery.marker !== 1 || recovery.phase !== 'idle') return false
    if (state.exploration?.goal.status === 'reached') return false
    return this.recoveryAgentsStopped()
  }

  private clearRecoveryTimer(): void {
    if (this.recoveryTimer !== null) {
      this.env.clock.clearTimeout(this.recoveryTimer)
      this.recoveryTimer = null
    }
  }

  private scheduleRecoveryIdle(): void {
    if (!this.recoveryIdleEligible()) { this.clearRecoveryTimer(); return }
    if (this.recoveryTimer !== null) return
    const wait = Math.max(1_000, this.env.settings.get().exploration.stallIdleWaitMs)
    this.recoveryTimer = this.env.clock.setTimeout(wait, () => {
      this.recoveryTimer = null
      void this.triggerRecoveryCheck().catch((error: unknown) => {
        this.env.log('warn', 'recovery check failed', { error: asAppError(error).message })
      })
    })
  }

  private async triggerRecoveryCheck(): Promise<void> {
    if (this.disposed || !this.recoveryIdleEligible()) return
    await this.startCommanderCheck()
  }

  private findAgent(role: string): Agent | undefined {
    return [...this.env.store.state.agents.values()].find((agent) => agent.role === role && agent.core)
  }

  /** True only when no agent, command, or meeting is still executing. */
  private recoveryAgentsStopped(): boolean {
    const state = this.env.store.state
    if (this.runner.activeRuns().length > 0) return false
    if ([...state.commands.values()].some((command) => command.status === 'running')) return false
    if ([...state.meetings.values()].some((meeting) => meeting.status === 'open')) return false
    return true
  }

  private async maybeTriggerFailureStormRecovery(): Promise<void> {
    if (this.disposed) return
    const settings = this.env.settings.get().exploration
    if (!settings.stallRecoveryEnabled) return
    if (this.recoveryFailureStreak < Math.max(2, settings.stallFailureThreshold)) return
    const state = this.env.store.state
    const recovery = recoveryState(state)
    if (recovery.marker !== 1 || recovery.phase !== 'idle') return
    if (state.mission?.status !== 'running' || state.runtime.status !== 'running') return
    if (this.recoveryCheckRunId !== null) return
    // A failure storm may reach the threshold while other specialists are
    // still working. Do not interrupt them with a commander "is it over?"
    // check; keep the streak and wait until every run has stopped.
    if (!this.recoveryAgentsStopped()) return
    this.recoveryFailureStreak = 0
    await this.startCommanderCheck('failure_storm')
  }

  private async startCommanderCheck(reason: 'idle' | 'failure_storm' = 'idle'): Promise<void> {
    if (this.disposed) return
    const state = this.env.store.state
    const settings = this.env.settings.get().exploration
    const commander = this.findAgent('commander')
    if (commander === undefined) {
      await this.setRecovery({ phase: 'waiting_human', waitingForHuman: true, lastDecision: '缺少总指挥 Agent，无法执行恢复检查' }, `recovery:no-commander:${state.seq}`)
      return
    }
    const recovery = recoveryState(state)
    const now = this.env.clock.now()
    const runId = this.env.ids.run()
    this.recoveryCheckStartFingerprint = this.recoveryFingerprint()
    this.recoveryCheckRunId = runId
    this.recoveryCheckReason = reason
    await this.setRecovery({
      phase: 'commander_check',
      checkRunId: runId,
      checkCount: recovery.checkCount + 1,
      lastCheckAt: now,
      lastDecision: '',
      allHandsRequested: false,
      waitingForHuman: false,
    }, `recovery:check:${state.seq}`)
    const instruction = this.commanderCheckInstruction(now, reason)
    try {
      const launched = this.launcher.launch({
        runId,
        agent: commander,
        role: 'commander',
        taskId: null,
        instruction,
        timeoutMs: settings.stallCheckTimeoutMs,
      })
      void launched.promise.then(
        (outcome) => { void this.onCommanderCheckFinished(outcome).catch((error: unknown) => this.env.log('warn', 'recovery commander check callback failed', { error: asAppError(error).message })) },
        (error: unknown) => {
          this.env.log('warn', 'recovery commander check crashed', { error: asAppError(error).message })
          void this.onCommanderCheckFinished({ runId, agentId: commander.id, status: 'failed', text: '', usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 } }).catch(() => undefined)
        },
      )
    } catch (error) {
      this.recoveryCheckRunId = null
      this.recoveryCheckStartFingerprint = null
      this.recoveryCheckReason = 'idle'
      this.env.log('warn', 'recovery commander check launch failed', { error: asAppError(error).message })
      await this.setRecovery({ phase: 'idle', checkRunId: null }, `recovery:check-launch-failed:${state.seq}`)
    }
  }

  private recoveryBrief(): string {
    const state = this.env.store.state
    const tasks = tasksOfMission(state)
    const taskLines = tasks.map((task) =>
      `- ${task.id} [${task.status}] ${task.title}（owner=${task.owner ?? '-'}${task.blockedReason === null ? '' : `，blocked=${task.blockedReason}`}）`)
    const plans = [...state.plans.values()].map((plan) => `- ${plan.id} [${plan.status}]`).join('\n')
    const frontier = state.exploration === null
      ? ''
      : state.exploration.frontier.slice(0, 8).map((id) => {
        const edge = state.exploration?.edges.find((candidate) => candidate.id === id)
        return edge === undefined ? '' : `- ${edge.action}@${edge.from} risk=${edge.risk} utility=${edge.utility.toFixed(2)}`
      }).filter((line) => line.length > 0).join('\n')
    const active = this.runner.activeRuns()
    return [
      `mission=${state.mission?.id ?? '-'} goal=${state.exploration?.goal.status ?? 'unknown'} marker=1`,
      `activeRuns=${active.length} runningCommands=${[...state.commands.values()].filter((command) => command.status === 'running').length}`,
      `tasks:\n${taskLines.length === 0 ? '（无）' : taskLines.join('\n')}`,
      `plans:\n${plans.length === 0 ? '（无）' : plans}`,
      `frontier:\n${frontier.length === 0 ? '（无）' : frontier}`,
      `lastDecision=${recoveryState(state).lastDecision || '（无）'}`,
    ].join('\n\n')
  }

  private commanderCheckInstruction(now: number, reason: 'idle' | 'failure_storm'): string {
    const trigger = reason === 'failure_storm'
      ? `系统检测到连续 ${this.env.settings.get().exploration.stallFailureThreshold} 个专员 Agent 执行失败，当前已无其他运行中的 Agent，已达到失败阈值。通常是模型端点、工具接口或运行环境故障；失败不等于动作没有产出，不要把 Agent 失败当成探索边的证据否定。`
      : '系统检测到执行标记已启动，但当前没有任何 Agent/命令在运行。已连续无活动等待到检查点。'
    return `## 系统恢复检查\n${trigger}检查时间：${now}。\n\n${this.recoveryBrief()}\n\n请重新检查当前卡壳点，并调用一次 venery_recovery_answer 给出结论：\n- finished：仅当 Mission 目标已经达成且全部交付链已验收时使用；否则会被拒绝。\n- not_finished：说明卡壳点和下一步。如果是模型/工具/超时等暂时性失败，先用 venery_task_reopen 重开受影响的 Task；如果必须多角色协作，设置 allHandsRequested=true；否则继续创建/批准/重开任务或请求计划。\n- waiting_human：如果确实在等待人类授权、审批或输入，或运行环境（模型端点等）需要人类修复。\n\n这是系统检查，不是新的人类授权；不要向人类重复询问授权。不要只输出文字，必须调用 venery_recovery_answer。如果目标已达成且全部交付链已验收，可在回答后调用 venery_mission_close 收尾；若仍有未验收 Task，请改选 waiting_human，由人类决定是否强制收尾。`
  }

  private recoveryFingerprint(): string {
    const state = this.env.store.state
    const tasks = tasksOfMission(state)
      .map((task) => `${task.id}:${task.status}:${task.owner ?? ''}:${task.updatedAt}:${task.blockedReason ?? ''}`)
      .sort().join('|')
    const plans = [...state.plans.values()].map((plan) => `${plan.id}:${plan.status}:${plan.version}`).sort().join('|')
    const edges = state.exploration === null ? '' : state.exploration.edges
      .map((edge) => `${edge.id}:${edge.status}:${edge.utility.toFixed(3)}`).sort().join('|')
    const mission = state.mission === null ? '' : `${state.mission.id}:${state.mission.status}:${state.mission.updatedAt}:${state.mission.planId ?? ''}`
    return `${mission}#${tasks}#${plans}#${edges}`
  }

  private async setRecovery(patch: Partial<RecoveryState>, key: string): Promise<void> {
    try {
      await this.env.bus.dispatch('recovery.update', {
        actor: this.systemActor(),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: patch,
        idempotencyKey: `sys:${key}:${this.env.store.state.seq}`,
      })
    } catch (error) {
      this.env.log('warn', 'recovery update failed', { error: asAppError(error).message })
    }
  }

  private async onCommanderCheckFinished(outcome: RunOutcome): Promise<void> {
    const startFingerprint = this.recoveryCheckStartFingerprint
    const checkReason = this.recoveryCheckReason
    this.recoveryCheckReason = 'idle'
    this.recoveryCheckRunId = null
    this.recoveryCheckStartFingerprint = null
    if (this.disposed) return
    const state = this.env.store.state
    if (state.mission?.status !== 'running') return
    const recovery = recoveryState(state)
    const failureStorm = checkReason === 'failure_storm'
    if (recovery.phase === 'commander_answered') {
      const changed = this.recoveryFingerprint() !== startFingerprint
      const otherActive = this.runner.activeRuns().some((id) => id !== outcome.runId)
      if (recovery.allHandsRequested && this.env.settings.get().exploration.allHandsEnabled) {
        await this.setRecovery({ phase: 'meeting_pending', meetingId: null }, `recovery:all-hands:${state.seq}`)
      } else if (failureStorm && !changed && this.env.settings.get().exploration.allHandsEnabled) {
        await this.setRecovery({ phase: 'meeting_pending', meetingId: null }, `recovery:failure-all-hands:${state.seq}`)
      } else if (!changed && !otherActive && this.env.settings.get().exploration.allHandsEnabled) {
        await this.setRecovery({ phase: 'meeting_pending', meetingId: null }, `recovery:auto-all-hands:${state.seq}`)
      } else {
        await this.setRecovery({ phase: 'idle' }, `recovery:continue:${state.seq}`)
      }
    } else if (recovery.phase === 'commander_check') {
      // The commander did not answer (timeout/abort/error). Use the all-hands path as fallback.
      const settings = this.env.settings.get().exploration
      if (settings.allHandsEnabled) await this.setRecovery({ phase: 'meeting_pending', meetingId: null }, `recovery:no-answer:${state.seq}`)
      else await this.setRecovery({ phase: 'idle' }, `recovery:no-answer-idle:${state.seq}`)
    }
    this.schedule()
  }

  private agentActor(agent: Agent): Actor {
    return {
      kind: agent.role === 'qa' ? 'qa' : agent.role === 'commander' ? 'commander' : agent.role === 'staff' ? 'staff' : 'specialist',
      id: agent.id,
      name: agent.name,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
    }
  }

  private selectReportAgents(maxParticipants: number): { specialists: Agent[]; qa: Agent | undefined } {
    const state = this.env.store.state
    const tasks = tasksOfMission(state)
    const agents = [...state.agents.values()].filter((agent) => agent.status !== 'offboarded')
    const qa = agents.find((agent) => agent.role === 'qa')
    const limit = Math.max(1, maxParticipants - 3)
    const specialists = agents
      .filter((agent) => agent.role === 'specialist')
      .sort((a, b) => this.reportAgentPriority(b, tasks) - this.reportAgentPriority(a, tasks) || a.name.localeCompare(b.name))
      .slice(0, limit)
    return { specialists, qa }
  }

  private reportAgentPriority(agent: Agent, tasks: Task[]): number {
    const owned = tasks.filter((task) => task.owner === agent.id)
    let score = 0
    if (owned.some((task) => ['blocked', 'failed'].includes(task.status))) score += 8
    if (owned.some((task) => ['review', 'running', 'ready'].includes(task.status))) score += 4
    if (agent.currentTaskId !== null) score += 2
    if (agent.lastTaskId !== null) score += 1
    score += Math.min(owned.length, 3)
    return score
  }

  private reportTaskFor(agent: Agent, meetingId: string): Task | undefined {
    const state = this.env.store.state
    const tasks = tasksOfMission(state)
    const meeting = state.meetings.get(meetingId)
    const existing = meeting?.briefs.find((brief) => brief.stage === 'report' && brief.agentId === agent.id)?.taskId
    if (existing !== undefined && existing !== null) {
      const task = state.tasks.get(existing)
      if (task !== undefined) return task
    }
    if (agent.role === 'qa') {
      return tasks.find((task) => ['blocked', 'failed', 'review'].includes(task.status))
        ?? tasks.find((task) => !['passed', 'canceled'].includes(task.status))
    }
    const owned = tasks.filter((task) => task.owner === agent.id)
    return owned.find((task) => ['blocked', 'failed'].includes(task.status))
      ?? owned.find((task) => ['review', 'running', 'ready', 'approved'].includes(task.status))
      ?? (agent.currentTaskId === null ? undefined : state.tasks.get(agent.currentTaskId))
      ?? (agent.lastTaskId === null ? undefined : state.tasks.get(agent.lastTaskId))
      ?? tasks.find((task) => task.role === agent.skills[0] && !['passed', 'canceled'].includes(task.status))
  }

  private reportToolsFor(agent: Agent): string[] {
    const common = ['venery_task_context', 'venery_finding_list', 'venery_graph_query', 'venery_memory_search', 'venery_meeting_report', 'venery_skill_search', 'venery_skill_load']
    return agent.role === 'qa' ? ['venery_evidence_read', ...common] : common
  }

  private reportInstruction(agent: Agent, meeting: Meeting, task: Task | undefined): string {
    return `## 全员恢复会议：专员报告\n会议=${meeting.id}。你是 ${agent.name}。本次只做只读汇报，不能执行命令、不能修改 Task/资产/漏洞、不能创建计划。\n${task === undefined ? '你没有完成中的 Task。' : `你的相关 Task=${task.id} [${task.status}] ${task.title}；阻塞原因=${task.blockedReason ?? '无'}。`}\n请检查你的任务上下文、证据和卡壳点，必须调用一次 venery_meeting_report（stage=report，meetingId=${meeting.id}${task === undefined ? '' : `，taskId=${task.id}`}）提交：当前进度、卡在哪里、已尝试的路径、证据引用、缺少什么、建议下一个角色/动作、风险。不要只输出文字。内容会交给参谋和总指挥。`
  }

  private async setMeetingPhase(meetingId: string, phase: 'reports' | 'synthesis' | 'decision' | 'closed'): Promise<void> {
    try {
      await this.env.bus.dispatch('meeting.phase', {
        actor: this.systemActor(),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: { meetingId, phase },
        idempotencyKey: `sys:meeting-phase:${meetingId}:${phase}`,
      })
    } catch (error) {
      this.env.log('warn', 'meeting phase update failed', { meetingId, phase, error: asAppError(error).message })
    }
  }

  private async startAllHandsMeeting(): Promise<void> {
    const settings = this.env.settings.get().exploration
    if (!settings.allHandsEnabled) {
      await this.setRecovery({ phase: 'idle' }, `recovery:all-hands-disabled:${this.env.store.state.seq}`)
      return
    }
    if (this.recoveryMeeting !== null) return
    const state = this.env.store.state
    if ([...state.meetings.values()].some((meeting) => meeting.status === 'open')) {
      await this.setRecovery({ phase: 'idle' }, `recovery:meeting-busy:${state.seq}`)
      return
    }
    const commander = this.findAgent('commander')
    const staff = this.findAgent('staff')
    const selected = this.selectReportAgents(settings.allHandsMaxParticipants)
    const participantAgents = [commander, staff, selected.qa, ...selected.specialists]
      .filter((agent): agent is Agent => agent !== undefined)
      .map((agent) => agent.id)
    try {
      const result = await this.env.bus.dispatch<Meeting>('meeting.convene', {
        actor: this.systemActor(),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: {
          reason: '执行阶段长时间无活动或连续执行失败，总指挥恢复检查判定需要多方协同',
          agenda: '专员汇报卡壳点 → 参谋综合方案 → 总指挥下派新任务/新方向',
          recovery: true,
          participantAgents,
        },
        idempotencyKey: `sys:recovery-meeting:${state.seq}`,
      })
      const meeting = result.data
      this.recoveryMeeting = {
        meetingId: meeting.id,
        phase: 'reports',
        pendingReports: new Set<string>(),
        reportAgents: [...(selected.qa === undefined ? [] : [selected.qa]), ...selected.specialists],
        staffRunId: null,
        decisionRunId: null,
      }
      await this.setRecovery({
        phase: 'meeting_reports',
        meetingId: meeting.id,
        meetingRound: recoveryState(state).meetingRound + 1,
        allHandsRequested: false,
      }, `recovery:meeting-started:${state.seq}`)
      this.recoveryMeetingStartFingerprint = this.recoveryFingerprint()
      this.env.log('info', 'recovery all-hands opened', { meetingId: meeting.id, participants: participantAgents.length })
      this.launchRecoveryReports(meeting.id)
    } catch (error) {
      this.recoveryMeeting = null
      this.env.log('warn', 'recovery meeting open failed', { error: asAppError(error).message })
      await this.setRecovery({ phase: 'idle' }, `recovery:meeting-open-failed:${state.seq}`)
    }
  }

  private launchRecoveryReports(meetingId: string): void {
    const runtime = this.recoveryMeeting
    if (runtime === null || runtime.meetingId !== meetingId || runtime.phase !== 'reports') return
    const state = this.env.store.state
    const meeting = state.meetings.get(meetingId)
    if (meeting === undefined || meeting.status !== 'open') return
    for (const agent of runtime.reportAgents) {
      if (runtime.pendingReports.has(agent.id)) continue
      const hasReport = meeting.briefs.some((brief) => brief.stage === 'report' && brief.agentId === agent.id)
      if (hasReport) continue
      this.launchRecoveryReport(agent, meeting, runtime)
    }
    if (runtime.pendingReports.size === 0) {
      void this.startStaffSynthesis(meetingId).catch((error: unknown) => {
        this.env.log('warn', 'recovery staff synthesis start failed', { error: asAppError(error).message })
      })
    }
  }

  private launchRecoveryReport(agent: Agent, meeting: Meeting, runtime: RecoveryMeetingRuntime): void {
    const state = this.env.store.state
    const task = this.reportTaskFor(agent, meeting.id)
    const runId = this.env.ids.run()
    runtime.pendingReports.add(agent.id)
    const instruction = this.reportInstruction(agent, meeting, task)
    const specialistRole = agent.role === 'qa' ? undefined : canonicalSpecialistRole(task?.role ?? agent.skills[0] ?? '') ?? undefined
    try {
      const launched = this.launcher.launch({
        runId,
        agent,
        role: agent.role === 'qa' ? 'qa' : 'specialist',
        taskId: task?.id ?? null,
        ...(task === undefined ? {} : { task }),
        instruction,
        allowedTools: this.reportToolsFor(agent),
        ...(specialistRole === undefined ? {} : { specialistRole }),
        timeoutMs: this.env.settings.get().exploration.allHandsReportTimeoutMs,
      })
      void launched.promise.then(
        (outcome) => { void this.onRecoveryReportFinished(meeting.id, agent, task?.id ?? null, outcome).catch((error: unknown) => this.env.log('warn', 'recovery report callback failed', { agentId: agent.id, error: asAppError(error).message })) },
        (error: unknown) => {
          this.env.log('warn', 'recovery report run crashed', { agentId: agent.id, error: asAppError(error).message })
          runtime.pendingReports.delete(agent.id)
          if (runtime.pendingReports.size === 0) void this.startStaffSynthesis(meeting.id).catch(() => undefined)
        },
      )
    } catch (error) {
      runtime.pendingReports.delete(agent.id)
      this.env.log('warn', 'recovery report launch failed', { agentId: agent.id, error: asAppError(error).message })
    }
  }

  private async ensureMeetingReport(meetingId: string, agent: Agent, stage: 'report' | 'solution', text: string, taskId: string | null): Promise<void> {
    const state = this.env.store.state
    const meeting = state.meetings.get(meetingId)
    if (meeting === undefined || meeting.status !== 'open') return
    if (meeting.briefs.some((brief) => brief.stage === stage && brief.agentId === agent.id)) return
    const body = text.trim().length > 0 ? text.trim().slice(0, 4000) : '（本轮未提交文字内容）'
    try {
      await this.env.bus.dispatch('meeting.brief', {
        actor: this.agentActor(agent),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: {
          meetingId,
          text: body,
          stage,
          taskId: taskId ?? '',
        },
        idempotencyKey: `sys:recovery-brief:${meetingId}:${agent.id}:${stage}`,
      })
    } catch (error) {
      this.env.log('warn', 'recovery report fallback failed', { meetingId, agentId: agent.id, stage, error: asAppError(error).message })
    }
  }

  private async onRecoveryReportFinished(meetingId: string, agent: Agent, taskId: string | null, outcome: RunOutcome): Promise<void> {
    if (this.disposed) return
    const runtime = this.recoveryMeeting
    if (runtime === null || runtime.meetingId !== meetingId || runtime.phase !== 'reports') return
    await this.ensureMeetingReport(meetingId, agent, 'report', outcome.text, taskId)
    runtime.pendingReports.delete(agent.id)
    if (runtime.pendingReports.size === 0) await this.startStaffSynthesis(meetingId)
  }

  private staffTools(): string[] {
    return ['venery_plan_get', 'venery_task_list', 'venery_finding_list', 'venery_graph_query', 'venery_memory_search', 'venery_meeting_report', 'venery_skill_search', 'venery_skill_load']
  }

  private async startStaffSynthesis(meetingId: string): Promise<void> {
    const runtime = this.recoveryMeeting
    if (runtime === null || runtime.meetingId !== meetingId || runtime.phase !== 'reports') return
    const state = this.env.store.state
    const meeting = state.meetings.get(meetingId)
    const staff = this.findAgent('staff')
    if (meeting === undefined || meeting.status !== 'open' || staff === undefined) {
      await this.startCommanderDecision(meetingId)
      return
    }
    runtime.phase = 'synthesis'
    await this.setMeetingPhase(meetingId, 'synthesis')
    await this.setRecovery({ phase: 'meeting_synthesis', meetingId }, `recovery:synthesis:${state.seq}`)
    const reports = meeting.briefs.filter((brief) => brief.stage === 'report')
      .map((brief) => `### ${brief.author}（${brief.role}）\n${brief.text}`).join('\n\n')
    const instruction = `## 全员恢复会议：参谋综合\n会议=${meetingId}。只输出方案，不执行命令、不创建/修改 Task、不写计划、不提交资产漏洞。\n请阅读以下专员卡壳汇报和实时状态，提交一份结构化解决方案：根因、可选方案、建议新 Task 草案（标题/角色/目标/验收/依赖）、建议重开/取消任务、风险与需要人类确认的事项。\n必须调用一次 venery_meeting_report（stage=solution，meetingId=${meetingId}）。不要只输出文字。\n\n## 专员汇报\n${reports.length === 0 ? '（无专员汇报）' : reports}\n\n## 当前状态\n${this.recoveryBrief()}`
    try {
      const runId = this.env.ids.run()
      const { promise } = this.launcher.launch({
        runId,
        agent: staff,
        role: 'staff',
        taskId: null,
        instruction,
        allowedTools: this.staffTools(),
        timeoutMs: this.env.settings.get().exploration.allHandsStaffTimeoutMs,
      })
      runtime.staffRunId = runId
      void promise.then(
        (outcome) => { void this.onStaffSolutionFinished(meetingId, staff, outcome).catch((error: unknown) => this.env.log('warn', 'recovery staff callback failed', { error: asAppError(error).message })) },
        (error: unknown) => {
          this.env.log('warn', 'recovery staff run crashed', { error: asAppError(error).message })
          void this.startCommanderDecision(meetingId).catch(() => undefined)
        },
      )
    } catch (error) {
      this.env.log('warn', 'recovery staff launch failed', { error: asAppError(error).message })
      await this.startCommanderDecision(meetingId)
    }
  }

  private async onStaffSolutionFinished(meetingId: string, staff: Agent, outcome: RunOutcome): Promise<void> {
    if (this.disposed) return
    const runtime = this.recoveryMeeting
    if (runtime === null || runtime.meetingId !== meetingId || runtime.phase !== 'synthesis') return
    await this.ensureMeetingReport(meetingId, staff, 'solution', outcome.text, null)
    runtime.phase = 'decision'
    await this.startCommanderDecision(meetingId)
  }

  private async startCommanderDecision(meetingId: string): Promise<void> {
    const runtime = this.recoveryMeeting
    if (runtime === null || runtime.meetingId !== meetingId) return
    if (runtime.phase === 'decision' && runtime.decisionRunId !== null) return
    const state = this.env.store.state
    const meeting = state.meetings.get(meetingId)
    const commander = this.findAgent('commander')
    if (meeting === undefined || meeting.status !== 'open' || commander === undefined) {
      await this.finishRecoveryMeeting(meetingId, '总指挥或会议不可用，自动结束')
      return
    }
    runtime.phase = 'decision'
    runtime.decisionRunId = this.env.ids.run()
    await this.setMeetingPhase(meetingId, 'decision')
    await this.setRecovery({ phase: 'meeting_decision', meetingId }, `recovery:decision:${state.seq}`)
    const reports = meeting.briefs.filter((brief) => brief.stage === 'report')
      .map((brief) => `### ${brief.author}\n${brief.text}`).join('\n\n')
    const solution = meeting.briefs.filter((brief) => brief.stage === 'solution')
      .map((brief) => brief.text).join('\n\n')
    const instruction = `## 全员恢复会议：总指挥决议\n会议=${meetingId}。你是总指挥。以下是专员汇报和参谋方案。现在必须形成可执行结论：\n- 用现有工具创建/批准/重开任务、请求新计划或调整方向；\n- 如果目标已达成，按正常流程收尾；\n- 如果仍需要人类，明确记录；\n- 最后必须调用一次 venery_meeting_close（meetingId=${meetingId}）记录 decision。\n你在会议中的新任务会在会议关闭后由调度器派发。\n\n## 专员汇报\n${reports.length === 0 ? '（无）' : reports}\n\n## 参谋方案\n${solution.length === 0 ? '（无）' : solution}\n\n## 当前状态\n${this.recoveryBrief()}`
    try {
      const launched = this.launcher.launch({
        runId: runtime.decisionRunId,
        agent: commander,
        role: 'commander',
        taskId: null,
        instruction,
        timeoutMs: this.env.settings.get().exploration.allHandsDecisionTimeoutMs,
      })
      void launched.promise.then(
        (outcome) => { void this.onCommanderDecisionFinished(meetingId, outcome).catch((error: unknown) => this.env.log('warn', 'recovery decision callback failed', { error: asAppError(error).message })) },
        (error: unknown) => {
          this.env.log('warn', 'recovery commander decision crashed', { error: asAppError(error).message })
          void this.finishRecoveryMeeting(meetingId, '总指挥决议运行失败，自动结束').catch(() => undefined)
        },
      )
    } catch (error) {
      this.env.log('warn', 'recovery commander decision launch failed', { error: asAppError(error).message })
      await this.finishRecoveryMeeting(meetingId, '总指挥决议无法启动，自动结束')
    }
  }

  private async onCommanderDecisionFinished(meetingId: string, outcome: RunOutcome): Promise<void> {
    if (this.disposed) return
    const state = this.env.store.state
    const meeting = state.meetings.get(meetingId)
    const otherActive = this.runner.activeRuns().some((id) => id !== outcome.runId)
    if (meeting !== undefined && meeting.status === 'open') {
      await this.finishRecoveryMeeting(meetingId, outcome.text.trim().length > 0 ? outcome.text.trim().slice(0, 2000) : '总指挥决议运行结束，会议自动关闭', otherActive)
    } else {
      await this.completeRecoveryMeeting(meetingId, otherActive)
    }
  }

  private async finishRecoveryMeeting(meetingId: string, decision: string, otherActive = false): Promise<void> {
    const state = this.env.store.state
    try {
      await this.env.bus.dispatch('meeting.close', {
        actor: this.systemActor(),
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: { meetingId, decision, action: 'none', taskId: '' },
        idempotencyKey: `sys:recovery-meeting-close:${meetingId}`,
      })
    } catch (error) {
      this.env.log('warn', 'recovery meeting close failed', { error: asAppError(error).message })
    }
    await this.completeRecoveryMeeting(meetingId, otherActive)
  }

  private async completeRecoveryMeeting(meetingId: string, otherActive = false): Promise<void> {
    const state = this.env.store.state
    const before = this.recoveryMeetingStartFingerprint
    const changed = before === null || this.recoveryFingerprint() !== before
    const runnable = this.hasRecoveryRunnableWork()
    this.recoveryMeeting = null
    this.recoveryMeetingStartFingerprint = null
    const recovery = recoveryState(state)
    const phase = !changed && !otherActive && !runnable && state.exploration?.goal.status !== 'reached' ? 'waiting_human' as const : 'idle' as const
    await this.setRecovery({
      phase,
      meetingId: null,
      waitingForHuman: phase === 'waiting_human',
      lastDecision: phase === 'waiting_human' ? '全员大会未产生新的执行进展，等待人类确认' : recovery.lastDecision,
    }, `recovery:meeting-complete:${state.seq}`)
    this.schedule()
  }

  private hasRecoveryRunnableWork(): boolean {
    const state = this.env.store.state
    const tasks = tasksOfMission(state)
    if (tasks.some((task) => ['ready', 'approved', 'running', 'review', 'proposed'].includes(task.status))) return true
    if ([...state.plans.values()].some((plan) => plan.status === 'proposed')) return true
    return false
  }

  private async resumeRecoveryMeeting(): Promise<void> {
    const state = this.env.store.state
    const recovery = recoveryState(state)
    if (recovery.meetingId === null) {
      await this.setRecovery({ phase: 'idle', meetingId: null }, `recovery:meeting-missing-recover:${state.seq}`)
      return
    }
    if (this.recoveryMeeting !== null) return
    const meeting = state.meetings.get(recovery.meetingId)
    if (meeting === undefined || meeting.status !== 'open') {
      await this.setRecovery({ phase: 'idle', meetingId: null }, `recovery:meeting-closed-resume:${state.seq}`)
      return
    }
    const agents = [...state.agents.values()]
    const reportAgents = (meeting.participantAgents ?? []).map((id) => agents.find((agent) => agent.id === id))
      .filter((agent): agent is Agent => agent !== undefined && (agent.role === 'specialist' || agent.role === 'qa'))
    if (recovery.phase === 'meeting_reports') {
      this.recoveryMeeting = {
        meetingId: meeting.id,
        phase: 'reports',
        pendingReports: new Set<string>(),
        reportAgents,
        staffRunId: null,
        decisionRunId: null,
      }
      this.launchRecoveryReports(meeting.id)
      return
    }
    const runtime: RecoveryMeetingRuntime = {
      meetingId: meeting.id,
      phase: recovery.phase === 'meeting_synthesis' ? 'synthesis' : 'decision',
      pendingReports: new Set<string>(),
      reportAgents,
      staffRunId: null,
      decisionRunId: null,
    }
    this.recoveryMeeting = runtime
    if (recovery.phase === 'meeting_synthesis') {
      const hasSolution = meeting.briefs.some((brief) => brief.stage === 'solution')
      if (hasSolution) await this.startCommanderDecision(meeting.id)
      else {
        runtime.phase = 'reports'
        await this.startStaffSynthesis(meeting.id)
      }
    } else {
      await this.startCommanderDecision(meeting.id)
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

  dispose(): void {
    this.disposed = true
    this.clearRecoveryTimer()
    this.started = false
    this.timers?.dispose()
    this.timers = null
  }
}
