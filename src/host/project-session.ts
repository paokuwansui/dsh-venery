/**
 * One open project mission: storage, services, dispatcher, kernel, SSE hub.
 */

import type { ProjectRecord } from './storage/project-registry.js'
import type { DshContext } from './contracts/dsh.js'
import type { PluginConfig } from './contracts/config.js'
import type { Clock, IdGenerator } from './contracts/ids.js'
import type { ProjectRegistry } from './storage/project-registry.js'
import type { SettingsStore } from './storage/settings-store.js'
import { MissionStore } from './storage/mission-store.js'
import { BlobStore } from './storage/blob-store.js'
import { ConsumerOffsets } from './storage/consumer-offset.js'
import { ProjectionHub } from './http/sse.js'
import { Dispatcher, type DispatcherConsumer } from './bus/dispatcher.js'
import { CommandBus } from './services/command-bus.js'
import type { RuntimeHooks, ServiceEnv } from './services/types.js'
import { TaskService } from './services/task-service.js'
import { QaService } from './services/qa-service.js'
import { PlanService } from './services/plan-service.js'
import { AssetService } from './services/asset-service.js'
import { BoardService } from './services/board-service.js'
import { MemoryService } from './services/memory-service.js'
import { TraceService } from './services/trace-service.js'
import { ReportService } from './services/report-service.js'
import { MeetingService } from './services/meeting-service.js'
import { ExplorationService } from './services/exploration-service.js'
import { MissionService } from './services/mission-service.js'
import { ChatService } from './services/chat-service.js'
import { AutomationService } from './services/automation-service.js'
import { ConfigService } from './services/config-service.js'
import { RuntimeService } from './services/runtime-service.js'
import { AgentService } from './services/agent-service.js'
import { CapabilityService } from './services/capability-service.js'
import { DshAgentRunner } from './agent/adapter.js'
import type { AgentRunner } from './agent/adapter.js'
import type { RunServices } from './agent/role-api.js'
import { ContextBuilder } from './agent/context-builder.js'
import { RunLauncher } from './runtime/run-launcher.js'
import { RuntimeKernel } from './runtime/kernel.js'
import { TimerRegistry } from './runtime/timer-registry.js'
import { ChatController } from './runtime/chat-controller.js'
import { GoalService } from './runtime/goal-service.js'
import { recoverSession } from './runtime/recovery.js'
import { rebuildFrontier } from './domain/exploration.js'
import type { ExplorationEdge } from '../shared/entities.js'
import { buildSnapshot } from './services/snapshot.js'
import { capabilitiesOf } from './contracts/permissions.js'
import { projectEvent } from './domain/projections.js'
import { asAppError } from './contracts/errors.js'
import { obj, str } from './validation/v.js'
import type { Capability, UiSnapshot } from '../shared/entities.js'
import { CommandExecutor } from './integration/command-executor.js'

export interface ProjectSessionOptions {
  ctx?: DshContext
  /** Test injection: an alternate runner replaces the DSH adapter. */
  runner?: AgentRunner
  config: PluginConfig
  clock: Clock
  ids: IdGenerator
  registry: ProjectRegistry
  settings: SettingsStore
  record: ProjectRecord
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
}

export class ProjectSession {
  readonly projectId: string
  readonly missionId: string
  readonly store: MissionStore
  readonly bus: CommandBus
  readonly hub: ProjectionHub
  readonly kernel: RuntimeKernel
  readonly blobs: BlobStore
  readonly services: RunServices
  readonly planner: PlanService
  private readonly options: ProjectSessionOptions
  private readonly env: ServiceEnv
  private readonly runner: AgentRunner
  private readonly dispatcher: Dispatcher
  private readonly timers: TimerRegistry
  private readonly chat: ChatController
  private readonly goal: GoalService
  private readonly offsets: ConsumerOffsets
  private readonly offEvents: () => void
  private opened = false
  private disposed = false

  constructor(options: ProjectSessionOptions) {
    this.options = options
    this.projectId = options.record.id
    this.missionId = options.record.activeMissionId ?? ''
    if (this.missionId.length === 0) throw new Error(`项目 ${this.projectId} 没有 activeMissionId`)
    const paths = options.registry.pathsFor(this.projectId, this.missionId)
    this.store = new MissionStore({
      projectId: this.projectId,
      missionId: this.missionId,
      paths,
      clock: options.clock,
      ids: options.ids,
      snapshotEvery: 100,
    })
    this.blobs = new BlobStore(paths)

    const log = options.log
    let killCommands: (reason: string) => number = () => 0
    let killAgentCommands: (agentId: string, reason: string) => number = () => 0
    let killTaskCommands: (taskId: string, reason: string) => number = () => 0
    const hooks: RuntimeHooks = {
      startCommanderRun: (text, tier) => this.chat.send(text, tier),
      stopCommanderRun: () => this.chat.stop(),
      requestQa: () => this.kernel.schedule(),
      stopAgent: (agentId, reason) => { killAgentCommands(agentId, reason); void this.kernel.stopAgent(agentId, reason) },
      requestPlan: (goal) => { void this.requestPlan(goal) },
      schedule: () => this.kernel.schedule(),
      abortAllRuns: (reason) => {
        killCommands(reason)
        this.runner.abortAll(reason)
      },
      abortTask: (taskId, reason) => { killTaskCommands(taskId, reason); this.kernel.abortTask(taskId, reason) },
      killAllCommands: (reason) => { killCommands(reason) },
    }
    const bus = new CommandBus({
      store: this.store,
      clock: options.clock,
      ids: options.ids,
      settings: () => options.settings.get(),
      onAfterError: (error, op) => log('warn', `after-hook failed for ${op}`, { error: asAppError(error).message }),
    })
    this.bus = bus
    const env: ServiceEnv = {
      store: this.store,
      bus,
      clock: options.clock,
      ids: options.ids,
      config: options.config,
      settings: options.settings,
      ...(options.ctx === undefined ? {} : { ctx: options.ctx }),
      registry: options.registry,
      blobs: this.blobs,
      hooks,
      log,
    }
    this.env = env

    const executor = new CommandExecutor(env)
    env.bus.register({ op: 'command.output', capability: 'trace.read', write: false, schema: obj({ id: str({ min: 1, max: 120 }) }), execute: async (ctx) => {
      const output = await executor.readOutput(ctx.payload.id)
      return { data: { path: output.path, text: output.redacted.slice(-20000), truncated: output.redacted.length > 20000 }, events: [] }
    } })
    killCommands = (reason) => executor.killAll(reason)
    killAgentCommands = (agentId, reason) => executor.killByAgent(agentId, reason)
    killTaskCommands = (taskId, reason) => executor.killByTask(taskId, reason)
    const tasks = new TaskService(env)
    const qa = new QaService(env, tasks)
    const plan = new PlanService(env)
    const assets = new AssetService(env)
    const board = new BoardService(env)
    const memory = new MemoryService(env)
    const trace = new TraceService(env)
    const report = new ReportService(env)
    const meeting = new MeetingService(env)
    const exploration = new ExplorationService(env)
    const mission = new MissionService(env)
    const chat = new ChatService(env)
    const automation = new AutomationService(env, tasks)
    const configService = new ConfigService(env)
    const runtime = new RuntimeService(env)
    const agents = new AgentService(env)
    const capability = new CapabilityService(env)
    this.services = {
      tasks, qa, plan, assets, board, memory, trace, meeting, exploration, mission, chat, executor,
    }
    this.planner = plan

    tasks.register()
    qa.register()
    plan.register()
    assets.register()
    board.register()
    memory.register()
    trace.register()
    report.register()
    meeting.register()
    exploration.register()
    mission.register()
    chat.register()
    automation.register()
    configService.register()
    runtime.register()
    agents.register()
    capability.register()

    let offEvents: () => void = () => undefined
    let runner: AgentRunner
    if (options.runner !== undefined) {
      runner = options.runner
      offEvents = runner.install()
    } else {
      if (options.ctx === undefined) throw new Error('ProjectSession 需要 dsh ctx 或注入 runner')
      const dshRunner = new DshAgentRunner(options.ctx, env, this.services)
      offEvents = dshRunner.install()
      runner = dshRunner
    }
    this.runner = runner
    this.offEvents = offEvents

    const contextBuilder = new ContextBuilder(env)
    const launcher = new RunLauncher(env, runner, contextBuilder, this.services)
    this.kernel = new RuntimeKernel(env, runner, launcher, this.services)
    this.timers = new TimerRegistry(env, (record) => this.kernel.handleTimerDue(record))
    this.kernel.attachTimers(this.timers)
    this.chat = new ChatController(env, runner, launcher, chat)
    this.goal = new GoalService(env, this.kernel, exploration)

    this.hub = new ProjectionHub({
      heartbeatMs: options.config.sseHeartbeatMs,
      queueLimit: options.config.sseQueueLimit,
      clock: options.clock,
      log,
    })

    const consumers: DispatcherConsumer[] = [
      {
        id: 'ui',
        handle: async (event) => {
          this.hub.publish(projectEvent(this.store.state, event))
        },
      },
      { id: 'scheduler', handle: async (event) => { await this.kernel.onEvent(event) } },
      { id: 'automation', handle: async (event) => { await automation.handleEvent(event) } },
      { id: 'goal', handle: async (event) => { await this.goal.handleEvent(event) } },
    ]
    this.offsets = new ConsumerOffsets(this.store.paths.missionDir, options.clock)
    this.dispatcher = new Dispatcher({
      store: this.store,
      offsets: this.offsets,
      consumers,
      clock: options.clock,
      retryDelaysMs: options.config.dispatcherRetryDelaysMs,
      log,
    })
  }

  async open(): Promise<void> {
    if (this.opened) return
    await this.store.open()
    try {
      await this.openInner()
    } catch (error) {
      await this.store.close().catch(() => undefined)
      throw error
    }
  }

  private async openInner(): Promise<void> {
    // Missing offsets replay from 0: consumers are idempotent and history must not be skipped.
    await this.offsets.load(0)
    this.store.subscribe(() => {
      void this.dispatcher.kick().catch((error: unknown) => {
        this.options.log('error', 'dispatcher kick failed', { error: asAppError(error).message })
      })
    })
    await recoverSession(this.env)
    await this.repairEmptyExploration()
    await this.pruneLegacyPresetEdges()
    await this.dispatcher.kick()
    this.timers.resync()
    this.kernel.start()
    this.opened = true
    this.options.log('info', 'project session opened', {
      projectId: this.projectId,
      missionId: this.missionId,
      seq: this.store.seq,
    })
  }

  /** Rebuild task/known edges if a bad migration erased the graph. */
  private async repairEmptyExploration(): Promise<void> {
    const exploration = this.store.state.exploration
    if (exploration === null || exploration.nodes.length <= 1 || exploration.edges.length > 0) return
    const root = exploration.nodes.find((node) => node.kind === 'root')
    if (root === undefined) return
    const edges: ExplorationEdge[] = []
    const seen = new Set<string>()
    for (const task of this.store.state.tasks.values()) {
      const nodeId = `n_task_${task.id}`
      if (!exploration.nodes.some((node) => node.id === nodeId)) continue
      const edgeId = task.explorationEdgeId !== null && task.explorationEdgeId.startsWith('x_task_')
        ? task.explorationEdgeId
        : `x_task_${task.id}`
      if (seen.has(edgeId)) continue
      seen.add(edgeId)
      const status = task.status === 'passed' ? 'known' : (task.status === 'failed' || task.status === 'blocked' || task.status === 'canceled') ? 'dead' : 'active'
      edges.push({
        id: edgeId, from: root.id, to: nodeId, action: `task:${task.role}`, label: task.title,
        role: task.role, kind: 'action', status, cost: 1, risk: 1, infoGain: 1, confidence: 0.8,
        utility: 0.1, commandIds: [], note: 'plan task', createdAt: task.createdAt, updatedAt: task.updatedAt,
      })
    }
    for (const relation of this.store.state.assetEdges.values()) {
      const from = `n_${relation.from}`
      const to = `n_${relation.to}`
      if (!exploration.nodes.some((node) => node.id === from) || !exploration.nodes.some((node) => node.id === to)) continue
      const edgeId = `x_known_${relation.id}`
      if (seen.has(edgeId)) continue
      seen.add(edgeId)
      edges.push({
        id: edgeId, from, to, action: `link:${relation.type}`, label: relation.label.length > 0 ? relation.label : relation.type,
        role: 'system', kind: 'known', status: 'known', cost: 0, risk: 0, infoGain: 0, confidence: 1,
        utility: 0, commandIds: relation.commandId.length > 0 ? [relation.commandId] : [], note: '',
        createdAt: relation.createdAt, updatedAt: relation.createdAt,
      })
    }
    if (edges.length === 0) return
    const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
    const updated = {
      ...exploration,
      edges,
      frontier: rebuildFrontier(edges, activeIds, this.options.config.frontierLimit),
      updatedAt: this.options.clock.now(),
    }
    const actor = { kind: 'system' as const, id: 'system', name: 'repair', projectId: this.projectId, missionId: this.missionId }
    const events: Parameters<MissionStore['append']>[0] = [{
      type: 'exploration.updated',
      payload: { exploration: updated },
      actor,
    }]
    for (const task of this.store.state.tasks.values()) {
      if (task.explorationEdgeId !== null) continue
      const edge = edges.find((candidate) => candidate.to === `n_task_${task.id}`)
      if (edge === undefined) continue
      events.push({ type: 'task.exploration_bound', payload: { taskId: task.id, edgeId: edge.id }, actor })
    }
    await this.store.append(events)
  }

  /** Remove candidates that older versions pre-seeded from the root before any plan existed. */
  private async pruneLegacyPresetEdges(): Promise<void> {
    const exploration = this.store.state.exploration
    if (exploration === null) return
    const rootIds = new Set(exploration.nodes.filter((node) => node.kind === 'root').map((node) => node.id))
    const removable = new Set(exploration.edges
      .filter((edge) => edge.status === 'candidate' && edge.note === '' && !edge.action.startsWith('task:') && rootIds.has(edge.from))
      .map((edge) => edge.id))
    const edges = exploration.edges.filter((edge) => !removable.has(edge.id))
    // Older builds created a second root node for the root asset; keep one canonical root.
    const referenced = new Set(exploration.edges.flatMap((edge) => [edge.from, edge.to]))
    const roots = exploration.nodes.filter((node) => node.kind === 'root')
    const keepRoot = roots.find((node) => node.id.startsWith('n_root_'))
      ?? roots.find((node) => referenced.has(node.id))
      ?? roots[0]
    const nodes = exploration.nodes.filter((node) =>
      node.kind !== 'root' || node.id === keepRoot?.id || referenced.has(node.id))
    if (removable.size === 0 && nodes.length === exploration.nodes.length) return
    const activeIds = new Set(edges.filter((edge) => edge.status === 'active').map((edge) => edge.id))
    const updated = {
      ...exploration,
      nodes,
      edges,
      frontier: rebuildFrontier(edges, activeIds, this.options.config.frontierLimit),
      updatedAt: this.options.clock.now(),
    }
    await this.store.append([{
      type: 'exploration.updated',
      payload: { exploration: updated },
      actor: { kind: 'system', id: 'system', name: 'system', projectId: this.projectId, missionId: this.missionId },
    }])
  }

  /** Projections for events after `lastSeq`, used to replay a reconnecting SSE client. */
  replayAfter(lastSeq: number): import('../shared/entities.js').ProjectionMessage[] {
    const available = this.store.readAllFrames()[0]?.events[0]?.seq ?? this.store.seq + 1
    if (lastSeq + 1 < available && lastSeq < this.store.seq) return []
    return this.store.eventsAfter(lastSeq).map((event) => projectEvent(this.store.state, event))
  }

  availableFrom(): number {
    return this.store.readAllFrames()[0]?.events[0]?.seq ?? this.store.seq + 1
  }

  snapshot(): UiSnapshot {
    const record = this.options.registry.get(this.projectId)
    return buildSnapshot({
      state: this.store.state,
      project: record === undefined ? null : {
        id: record.id,
        name: record.name,
        scope: record.scope,
        active: record.deletedAt === null,
        activeMissionId: record.activeMissionId,
        createdAt: record.createdAt,
        deletedAt: record.deletedAt,
      },
      capabilities: capabilitiesOf('human') as Capability[],
      serverTime: this.options.clock.now(),
      revision: this.store.state.seq,
    })
  }

  async requestPlan(goal: string): Promise<void> {
    const staff = [...this.store.state.agents.values()].find((agent) => agent.role === 'staff' && agent.core)
    if (staff === undefined) return
    if (staff.status !== 'idle') {
      await this.services.board.postSystem({
        kind: 'blocker',
        summary: '参谋正在执行其他规划，请稍后再试',
        detail: `规划目标：${goal}`,
      }).catch(() => undefined)
      return
    }
    const runId = this.options.ids.run()
    const instruction = [
      '## 本轮规划任务',
      `人类目标：${goal}`,
      '先只读查看资产图、探索图与现有 Task，然后调用 venery_plan_write 提交计划（3-8 个 Task，含依赖与验收标准）。',
      '不要创建与计划重复的 Task，不要执行扫描，不要验收。',
    ].join('\n')
    const launcher = new RunLauncher(this.env, this.runner, new ContextBuilder(this.env), this.services)
    const launched = launcher.launch({ runId, agent: staff, role: 'staff', taskId: null, instruction })
    void launched.promise.then(async (outcome) => {
      if (outcome.status !== 'completed' || this.store.state.mission?.planId === null) {
        await this.services.board.postSystem({
          kind: 'blocker',
          summary: '参谋未产出计划',
          detail: `目标：${goal}\n结果：${outcome.status}${outcome.error === undefined ? '' : `（${outcome.error}）`}`,
        }).catch(() => undefined)
      }
      this.kernel.schedule()
    }).catch((error: unknown) => {
      this.options.log('warn', 'staff plan run failed', { error: asAppError(error).message })
    })
  }

  async pauseForDispose(): Promise<void> {
    if (this.disposed || !this.store.isOpen) return
    if (this.store.state.mission === null || this.store.state.mission.status === 'done') return
    try {
      await this.bus.dispatch('runtime.pause', {
        actor: {
          kind: 'system',
          id: 'system',
          name: 'runtime',
          projectId: this.projectId,
          missionId: this.missionId,
        },
        projectId: this.projectId,
        missionId: this.missionId,
        payload: { reason: 'plugin_dispose' },
        idempotencyKey: `sys:dispose-pause:${this.store.state.runtime.generation}`,
      })
    } catch {
      // Already paused or closed: disposal continues.
    }
  }

  async dispose(): Promise<void> {
    if (this.disposed) return
    await this.pauseForDispose()
    this.disposed = true
    this.chat.dispose()
    this.runner.abortAll('dispose')
    this.runner.dispose()
    this.kernel.dispose()
    this.timers.dispose()
    await this.dispatcher.stop()
    this.hub.dispose()
    this.offEvents()
    await this.services.executor.killAll('dispose')
    await this.store.close()
  }

  isDisposed(): boolean {
    return this.disposed
  }

  runningRuns(): { specialists: number; qa: number } {
    return this.kernel.roleRuns()
  }
}
