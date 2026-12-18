/** UI store: projection-only state, pending writes, filters, and actions. */

import type {
  AgentSpecView,
  Asset,
  AssetEdge,
  AutomationRule,
  BoardEntry,
  Capability,
  ChatMessage,
  CommandSummaryView,
  Exploration,
  Finding,
  MeetingView,
  Memory,
  Mission,
  ProjectSummary,
  RuntimeView,
  Task,
  TraceView,
  UiSnapshot,
} from '../../shared/entities.js'
import type { ProjectionMessage } from '../../shared/entities.js'
import type { BootstrapData } from '../../shared/protocol.js'
import { applyAssistantStream, type AssistantStreamEvent, type StreamingAssistantMessage } from '../../shared/streaming.js'
import { ApiClient, ApiError, newId } from '../api-client.js'
import type { AgentAuditResponse, AgentRunTranscriptResponse, ArtifactReadResponse } from '../../shared/audit-types.js'
import { SseClient } from '../sse-client.js'

export type ConnectionState = 'loading' | 'ready' | 'empty' | 'offline' | 'reconnecting' | 'error'
export type ViewMode = 'assets' | 'exploration'
export type DockTab = 'chat' | 'tasks' | 'team'
export type SettingsTab = 'operator' | 'custom' | 'models' | 'roles' | 'prompts' | 'agents' | 'capability' | 'wechat' | 'security' | 'secrets' | 'exploration' | 'environment' | 'memory' | 'report' | 'skills' | 'mcp' | 'automation' | 'board' | 'appearance'

export interface ViewFilters {
  traceKind: 'all' | 'decision' | 'execution' | 'discovery' | 'qa' | 'exception'
  traceActor: string
  hideLocalCommands: boolean
  graphQuery: string
  assetKind: string
  explorationStatus: 'all' | 'candidate' | 'active' | 'known' | 'dead' | 'blocked'
  severity: 'all' | 'critical' | 'high' | 'medium' | 'low' | 'info'
  findingStatus: 'all' | 'open' | 'verified' | 'false-positive' | 'fixed'
  boardKind: string
  boardAuthor: string
}

export interface ConfigView {
  revision: number
  modelTiers: Record<string, { label: string; modelRef: string; provider: string; model: string; reasoningEffort: string; maxTokens: number }>
  customModels: Array<{ id: string; name: string; provider: string; keyRef: string; baseURL: string; protocol: string; model: string; reasoning: string; hasKey: boolean; createdAt: number }>
  roleTiers: Record<string, string>
  rolePrompts: Record<string, string>
  commonPrompt: string
  prompts: {
    common: string
    securityProtocol: string
    capabilityPlanner: { system: string; user: string }
    runtime: { commanderTurn: string; specialistTurn: string; qaTurn: string }
    coreRoles: { commander: string; staff: string; specialist: string; qa: string }
    specialistRoles: { recon: string; vuln: string; exploit: string; reverse: string; privesc: string; lateral: string; report: string }
    templates: Record<string, string>
    version: number
    updatedAt: number
  }
  promptDefaults: {
    common: string
    securityProtocol: string
    capabilityPlanner: { system: string; user: string }
    runtime: { commanderTurn: string; specialistTurn: string; qaTurn: string }
    coreRoles: { commander: string; staff: string; specialist: string; qa: string }
    specialistRoles: { recon: string; vuln: string; exploit: string; reverse: string; privesc: string; lateral: string; report: string }
    templates: Record<string, string>
    version: number
    updatedAt: number
  }
  board: { limit: number }
  operator: {
    displayName: string
    organization: string
    authorizationNote: string
    defaultScope: string
    confirmDestructive: boolean
    autoAuthorizeAll: boolean
  }
  agents: {
    maxConcurrentSpecialists: number
    maxAutomationAgents: number
    enableAgents: boolean
    timeoutMs: { commander: number; staff: number; specialist: number; qa: number }
    maxStepsPerSpecialist: number
    maxMinutesPerSpecialist: number
    maxCommandsPerSpecialist: number
    maxTokensPerSpecialist: number
    maxReworkDepth: number
    maxQaNoConclusionAttempts: number
  }
  security: {
    commandMode: 'sandbox' | 'host'
    commandTimeoutMs: number
    allowDockerFull: boolean
    allowSudoListing: boolean
    extraExecutables: Record<string, string[]>
  }
  environment: { allowToolInstall: boolean; allowToolAuthoring: boolean; allowHostInstall: boolean; executionBackend: 'auto' | 'host' | 'docker'; dockerImage: string; dockerNetwork: string }
  exploration: { frontierLimit: number; autoExpand: boolean; riskCeiling: number; autoApproveRisk: number; parallelBatchMax: number; maxInlineCandidatesPerNode: number; staffReviewEnabled: boolean; staffReviewBatchMax: number; unlimitedTokens: boolean; tokenBudget: number; stallRecoveryEnabled: boolean; stallIdleWaitMs: number; stallFailureThreshold: number; stallCheckTimeoutMs: number; allHandsEnabled: boolean; allHandsReportTimeoutMs: number; allHandsStaffTimeoutMs: number; allHandsDecisionTimeoutMs: number; allHandsMaxParticipants: number }
  memory: { maxEntries: number; maxChars: number }
  report: { titlePrefix: string; footer: string; language: 'zh' | 'en'; includeEvidence: boolean }
  appearance: {
    accent: string
    accent2: string
    scanlines: boolean
    radarScanline: boolean
    verticalScanline: boolean
    edgeFlowDots: boolean
    grid: boolean
    minimap: boolean
    labels: boolean
    density: 'compact' | 'normal' | 'comfortable'
    traceLimit: number
    followTheme: boolean
    graphAnimation: 'off' | 'subtle' | 'full'
  }
  agentDefaults: Record<string, unknown>
  capability: import('../../shared/capability-types.js').CapabilitySettings
  wechat: { enabled: boolean; baseUrl: string; botId: string; ilinkUserId: string; defaultTo: string; projectId: string; lastError: string; boundAt: number; bridgeStatus: string; lastPollAt: number; lastMessageAt: number; lastSendAt: number; helpDeliveredAt: number }
  automation: { rules: AutomationRule[] }
  plugin: Record<string, unknown>
}

export interface UiState {
  connection: ConnectionState
  bootstrap: BootstrapData | null
  projects: ProjectSummary[]
  projectId: string | null
  project: ProjectSummary | null
  mission: Mission | null
  runtime: RuntimeView
  tasks: Map<string, Task>
  agents: Map<string, AgentSpecView>
  assets: Map<string, Asset>
  edges: Map<string, AssetEdge>
  findings: Map<string, Finding>
  board: BoardEntry[]
  traces: TraceView[]
  commands: Map<string, CommandSummaryView>
  memories: Memory[]
  exploration: Exploration | null
  environment: import('../../shared/environment.js').EnvironmentManifest | null
  meetings: MeetingView[]
  counts: { assets: number; edges: number; findings: number; commands: number; tasks: number; agents: number }
  capabilities: Capability[]
  seq: number
  view: ViewMode
  fullscreen: boolean
  selected: { kind: 'asset' | 'edge' | 'task' | 'finding' | 'trace' | 'command' | 'agent' | 'board'; id: string } | null
  filters: ViewFilters
  pending: Map<string, number>
  lastError: { code: string; message: string } | null
  toast: { id: number; kind: 'info' | 'success' | 'error'; text: string } | null
  settingsOpen: boolean
  settingsTab: SettingsTab
  settings: ConfigView | null
  dockTab: DockTab
  dockCollapsed: boolean
  chat: ChatMessage[]
  streaming: StreamingAssistantMessage | null
  needsSnapshot: boolean
}

const EMPTY_RUNTIME: RuntimeView = { status: 'idle', pausedAt: null, pauseReason: null, deadline: null, generation: 0 }

export const EMPTY_FILTERS: ViewFilters = {
  traceKind: 'all',
  traceActor: '',
  hideLocalCommands: false,
  graphQuery: '',
  assetKind: 'all',
  explorationStatus: 'all',
  severity: 'all',
  findingStatus: 'all',
  boardKind: 'all',
  boardAuthor: '',
}

export function createEmptyUiState(): UiState {
  return {
    connection: 'loading',
    bootstrap: null,
    projects: [],
    projectId: null,
    project: null,
    mission: null,
    runtime: EMPTY_RUNTIME,
    tasks: new Map(),
    agents: new Map(),
    assets: new Map(),
    edges: new Map(),
    findings: new Map(),
    board: [],
    traces: [],
    commands: new Map(),
    memories: [],
    exploration: null,
    environment: null,
    meetings: [],
    counts: { assets: 0, edges: 0, findings: 0, commands: 0, tasks: 0, agents: 0 },
    capabilities: [],
    seq: 0,
    view: 'assets',
    fullscreen: false,
    selected: null,
    filters: EMPTY_FILTERS,
    pending: new Map(),
    lastError: null,
    toast: null,
    settingsOpen: false,
    settingsTab: 'models',
    settings: null,
    dockTab: 'chat',
    dockCollapsed: false,
    chat: [],
    streaming: null,
    needsSnapshot: false,
  }
}

export class UiStore {
  private state: UiState = createEmptyUiState()
  private readonly listeners = new Set<() => void>()
  private readonly api = new ApiClient()
  private readonly sse: SseClient
  private toastTimer: ReturnType<typeof setTimeout> | null = null
  private resyncing = false
  private initStarted = false
  private readonly pendingCounts = new Map<string, number>()
  private selectionGeneration = 0
  private disposed = false
  private refreshTimer: ReturnType<typeof setTimeout> | null = null

  constructor() {
    this.sse = new SseClient({
      onProjection: (message) => this.applyProjection(message),
      onAssistantStream: (event) => this.handleAssistantStream(event),
      onReset: () => { this.set({ streaming: null }); void this.reloadSnapshot() },
      onState: (state) => {
        if (state === 'open') this.set({ connection: 'ready' })
        else if (state === 'connecting') this.set({ connection: 'reconnecting' })
        else if (this.state.connection !== 'loading' && this.state.connection !== 'empty') this.set({ connection: 'offline' })
      },
    })
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot = (): UiState => this.state

  private set(patch: Partial<UiState>): void {
    this.state = { ...this.state, ...patch }
    for (const listener of this.listeners) listener()
  }

  private fail(error: unknown): void {
    const appError = error instanceof ApiError
      ? { code: error.code, message: error.message }
      : { code: 'INTERNAL', message: error instanceof Error ? error.message : String(error) }
    this.set({ lastError: appError })
    this.toast('error', `${appError.code}: ${appError.message}`)
  }

  private toast(kind: 'info' | 'success' | 'error', text: string): void {
    if (this.toastTimer !== null) clearTimeout(this.toastTimer)
    const id = Date.now()
    this.set({ toast: { id, kind, text } })
    this.toastTimer = setTimeout(() => {
      if (this.state.toast?.id === id) this.set({ toast: null })
      this.toastTimer = null
    }, 4200)
  }

  clearToast(): void {
    if (this.toastTimer !== null) clearTimeout(this.toastTimer)
    this.set({ toast: null })
  }

  clearError(): void {
    this.set({ lastError: null })
  }

  /* ------------------------------------------------------------------ lifecycle */

  async init(): Promise<void> {
    if (this.initStarted) return
    this.initStarted = true
    try {
      this.set({ connection: 'loading' })
      const bootstrap = await this.api.bootstrap()
      this.set({ bootstrap, projects: bootstrap.projects, capabilities: bootstrap.capabilities })
      if (bootstrap.projects.length === 0) {
        this.set({ connection: 'empty', projectId: null })
        return
      }
      const remembered = readRememberedProject()
      const target = bootstrap.projects.find((project) => project.id === remembered) ?? bootstrap.projects[0]
      if (target === undefined) {
        this.set({ connection: 'empty' })
        return
      }
      await this.selectProject(target.id)
      await this.loadConfig()
    } catch (error) {
      this.fail(error)
      this.set({ connection: 'error' })
      this.initStarted = false
    }
  }

  async refreshProjects(): Promise<void> {
    try {
      const data = await this.api.read<{ projects: ProjectSummary[] }>('project.list', null, {})
      this.set({ projects: data.projects })
    } catch (error) {
      this.fail(error)
    }
  }

  async selectProject(projectId: string): Promise<void> {
    const generation = ++this.selectionGeneration
    const previousId = this.state.projectId
    const previousConnection = this.state.connection
    this.sse.close()
    this.set({ connection: 'loading', streaming: null })
    try {
      const snapshot = await this.api.selectProject(projectId)
      if (generation !== this.selectionGeneration) return
      if (snapshot.project !== null && snapshot.project.id !== projectId) {
        throw new Error(`项目切换响应不匹配：请求 ${projectId}，收到 ${snapshot.project.id}`)
      }
      this.applySnapshot(snapshot)
      rememberProject(projectId)
      this.sse.connect(projectId, snapshot.seq)
      this.set({ connection: 'ready' })
      void this.refreshProjects()
      void this.fetchChat()
    } catch (error) {
      if (generation !== this.selectionGeneration) return
      this.fail(error)
      this.set({ projectId: previousId, connection: previousId === null ? 'error' : previousConnection })
      if (previousId !== null && previousId !== projectId) {
        void this.api.selectProject(previousId).catch(() => undefined)
      }
    }
  }

  async retryConnection(): Promise<void> {
    this.clearError()
    if (this.state.projectId === null) {
      this.initStarted = false
      await this.init()
      return
    }
    await this.reloadSnapshot()
    await this.loadConfig()
  }

  async reloadSnapshot(): Promise<void> {
    if (this.state.projectId === null || this.resyncing) return
    const projectId = this.state.projectId
    const generation = this.selectionGeneration
    const currentSeq = this.state.seq
    this.resyncing = true
    try {
      const snapshot = await this.api.snapshot(projectId)
      if (generation !== this.selectionGeneration || this.state.projectId !== projectId) return
      if (snapshot.seq < currentSeq) return
      this.applySnapshot(snapshot)
      this.sse.updateLastSeq(snapshot.seq)
      if (this.state.connection !== 'ready') this.set({ connection: 'ready' })
      this.set({ needsSnapshot: false })
    } catch (error) {
      this.fail(error)
    } finally {
      this.resyncing = false
    }
  }

  private applySnapshot(snapshot: UiSnapshot): void {
    this.set({
      connection: snapshot.project === null ? 'empty' : 'ready',
      projectId: snapshot.project?.id ?? this.state.projectId,
      project: snapshot.project,
      mission: snapshot.mission,
      runtime: snapshot.runtime,
      tasks: new Map(snapshot.tasks.map((task) => [task.id, task])),
      agents: new Map(snapshot.agents.map((agent) => [agent.id, agent])),
      assets: new Map(snapshot.assets.map((asset) => [asset.id, asset])),
      edges: new Map(snapshot.assetEdges.map((edge) => [edge.id, edge])),
      findings: new Map(snapshot.findings.map((finding) => [finding.id, finding])),
      board: snapshot.board,
      traces: snapshot.traces,
      commands: new Map((snapshot.commands ?? []).map((command) => [command.id, command])),
      memories: snapshot.memories,
      exploration: snapshot.exploration,
      environment: snapshot.environment,
      meetings: snapshot.meetings,
      counts: snapshot.counts,
      capabilities: snapshot.capabilities,
      seq: snapshot.seq,
      needsSnapshot: false,
    })
  }

  async fetchChat(): Promise<void> {
    if (this.state.projectId === null) return
    try {
      const messages = await this.api.read<ChatMessage[]>('chat.list', this.state.projectId, { limit: 200 })
      this.set({ chat: messages })
    } catch {
      // Chat history is non-critical; the next snapshot/SSE restores it.
    }
  }

  private scheduleSnapshot(delayMs = 250): void {
    if (this.refreshTimer !== null) return
    this.refreshTimer = setTimeout(() => {
      this.refreshTimer = null
      void this.reloadSnapshot()
    }, delayMs)
  }

  dispose(): void {
    this.disposed = true
    this.sse.close()
    if (this.toastTimer !== null) clearTimeout(this.toastTimer)
    if (this.refreshTimer !== null) clearTimeout(this.refreshTimer)
    this.listeners.clear()
  }

  /* ---------------------------------------------------------------- projections */

  private handleAssistantStream(event: AssistantStreamEvent): void {
    const next = applyAssistantStream(this.state.streaming, event)
    if (next !== this.state.streaming) this.set({ streaming: next })
  }

  private applyProjection(message: ProjectionMessage): void {
    if (this.disposed) return
    if (message.seq <= this.state.seq) return
    if (message.seq !== this.state.seq + 1) {
      this.set({ needsSnapshot: true, connection: 'reconnecting' })
      this.scheduleSnapshot(0)
      return
    }
    const next = applyProjection(this.state, message)
    this.state = { ...next, seq: message.seq }
    for (const listener of this.listeners) listener()
    const changes = message.payload.changes
    if ((changes?.removedAssetIds?.length ?? 0) > 0 || ((changes?.assets?.length ?? 0) > 0 && this.state.counts.assets !== this.state.assets.size)) this.scheduleSnapshot(0)
  }

  /* ------------------------------------------------------------------- commands */

  private pendingKey(op: string, payload: unknown): string {
    const record = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {}
    for (const field of ['id', 'taskId', 'agentId', 'ruleId', 'nodeId', 'edgeId', 'path', 'projectId']) {
      const value = record[field]
      if (typeof value === 'string' && value.length > 0) return `${op}:${value}`
    }
    return op
  }

  private async run<T>(op: string, payload: unknown, options: { projectScoped?: boolean; idempotencyKey?: string; silent?: boolean } = {}): Promise<T | null> {
    const projectId = options.projectScoped === false ? null : this.state.projectId
    const key = this.pendingKey(op, payload)
    const pending = new Map(this.state.pending)
    pending.set(key, Date.now())
    if (key !== op) pending.set(op, Date.now())
    this.pendingCounts.set(op, (this.pendingCounts.get(op) ?? 0) + 1)
    this.set({ pending })
    try {
      const result = await this.api.command<T>(op, projectId, payload, {
        idempotencyKey: options.idempotencyKey ?? newId(),
      })
      return result
    } catch (error) {
      if (options.silent !== true) this.fail(error)
      return null
    } finally {
      const after = new Map(this.state.pending)
      after.delete(key)
      const count = Math.max(0, (this.pendingCounts.get(op) ?? 1) - 1)
      if (count === 0) { this.pendingCounts.delete(op); after.delete(op) } else this.pendingCounts.set(op, count)
      this.set({ pending: after })
    }
  }

  isLoading(op: string, payload?: unknown): boolean {
    return this.state.pending.has(payload === undefined ? op : this.pendingKey(op, payload))
  }

  /* ------------------------------------------------------------------ projects */

  async createProject(name: string, scopeText: string): Promise<boolean> {
    const scope = scopeText.split(/[\s,，;；]+/).map((entry) => entry.trim()).filter((entry) => entry.length > 0)
    const key = this.pendingKey('project.create', {})
    const pending = new Map(this.state.pending)
    pending.set(key, Date.now())
    this.set({ pending })
    try {
      const created = await this.api.command<{ project: ProjectSummary; missionId: string }>('project.create', null, { name, scope }, { idempotencyKey: newId() })
      await this.refreshProjects()
      await this.selectProject(created.project.id)
      this.toast('success', `项目已创建：${created.project.name}`)
      return true
    } catch (error) {
      this.fail(error)
      return false
    } finally {
      const after = new Map(this.state.pending)
      after.delete(key)
      this.set({ pending: after })
    }
  }

  async setScope(scopeText: string): Promise<boolean> {
    const scope = scopeText.split(/[\s,，;；]+/).map((entry) => entry.trim()).filter((entry) => entry.length > 0)
    const result = await this.run('project.setScope', { scope })
    if (result === null) return false
    this.toast('success', '授权范围已更新')
    void this.refreshProjects()
    return true
  }

  async deleteProject(confirmText: string): Promise<boolean> {
    if (this.state.projectId === null) return false
    try {
      await this.api.command('project.delete', this.state.projectId, { projectId: this.state.projectId, confirmText }, { idempotencyKey: newId() })
      this.sse.close()
      this.toast('success', '项目已删除')
      this.state = createEmptyUiState()
      await this.init()
      return true
    } catch (error) {
      this.fail(error)
      return false
    }
  }

  /* ------------------------------------------------------------- runtime / tasks */

  async pauseTeam(): Promise<void> {
    const result = await this.run('runtime.pause', { reason: 'human_pause' })
    if (result !== null) this.toast('info', '团队已暂停')
  }

  async resumeTeam(): Promise<void> {
    const result = await this.run('runtime.resume', {})
    if (result !== null) this.toast('info', '团队已继续')
  }

  async setDeadline(deadline: number | null): Promise<void> {
    const result = await this.run('runtime.deadline', { deadline })
    if (result !== null) this.toast('info', '截止时间已更新')
  }

  async createTask(input: { title: string; goal: string; acceptance: string; role: string; priority?: number; tier?: string; agentName?: string; agentPrompt?: string }): Promise<boolean> {
    const agent = {
      name: input.agentName ?? '', prompt: input.agentPrompt ?? '', skills: [], mcp: [], tier: input.tier ?? '',
    }
    const result = await this.run('task.create', {
      title: input.title,
      goal: input.goal,
      acceptance: input.acceptance,
      role: input.role,
      priority: input.priority ?? 50,
      ...(input.tier === undefined && (input.agentName ?? '').length === 0 && (input.agentPrompt ?? '').length === 0 ? {} : { agent }),
    })
    return result !== null
  }

  async approveTask(taskId: string): Promise<void> {
    const result = await this.run('task.approve', { taskId })
    if (result !== null) this.toast('success', '任务已批准')
  }

  async dispatchTask(taskId: string, agentId?: string): Promise<void> {
    const result = await this.run('task.assign', { taskId, agentId: agentId ?? '' })
    if (result !== null) this.toast('success', 'Task 已派发')
  }

  async qaAccept(taskId: string, note: string, outcome: 'completed' | 'unobtainable' = 'completed'): Promise<void> {
    const result = await this.run('task.qaAccept', { taskId, note, outcome })
    if (result !== null) this.toast('success', outcome === 'unobtainable' ? '已按无法完成通过，下游已解锁' : '已通过验收')
  }

  async qaReject(taskId: string, reason: string, requiredEvidence: string[]): Promise<void> {
    const result = await this.run('task.qaReject', { taskId, reason, requiredEvidence })
    if (result !== null) this.toast('info', '已驳回并生成返工')
  }

  async reopenTask(taskId: string, reason: string): Promise<void> {
    const result = await this.run('task.reopen', { taskId, reason })
    if (result !== null) this.toast('success', '任务已重开')
  }

  async cancelTask(taskId: string, reason: string): Promise<void> {
    const result = await this.run('task.cancel', { taskId, reason })
    if (result !== null) this.toast('info', '任务已取消')
  }

  async approvePlan(): Promise<void> {
    const result = await this.run('plan.approve', {})
    if (result !== null) this.toast('success', '计划已批准，Mission 开始运行')
  }

  async closeMission(report: string, force: boolean): Promise<void> {
    const result = await this.run('mission.close', { report, force })
    if (result !== null) this.toast('success', 'Mission 已收尾')
  }

  async stopAgent(agentId: string, reason: string): Promise<void> {
    const result = await this.run('agent.stop', { agentId, reason })
    if (result !== null) this.toast('info', 'Agent 已停止')
  }

  /* ------------------------------------------------------------ content actions */

  async postBoard(kind: string, summary: string, detail: string): Promise<boolean> {
    const result = await this.run('board.post', { kind, summary, detail })
    return result !== null
  }

  async compactBoard(count: number): Promise<void> {
    const result = await this.run('board.compact', { count })
    if (result !== null) this.toast('success', `已压缩 ${count} 条看板记录`)
  }

  async updateFindingStatus(findingId: string, status: string, note: string): Promise<void> {
    const result = await this.run('finding.updateStatus', { findingId, status, note })
    if (result !== null) this.toast('success', '漏洞状态已更新')
  }

  async archiveAsset(assetId: string, archived: boolean): Promise<void> {
    const result = await this.run('asset.archive', { assetId, archived })
    if (result !== null) this.toast('success', archived ? '资产已归档' : '资产已恢复')
  }

  async deleteAsset(nodeId: string, reason: string): Promise<void> {
    const result = await this.run('graph.delete', { nodeId, reason })
    if (result !== null) {
      this.toast('info', '资产已删除')
      if (this.state.selected?.kind === 'asset' && this.state.selected.id === nodeId) this.set({ selected: null })
    }
  }

  async refreshEnvironment(): Promise<void> {
    void this.run('environment.probe', {})
  }

  async explorationNext(): Promise<void> {
    const result = await this.run('exploration.next', {})
    if (result !== null) this.toast('info', '已选择下一条前沿')
  }

  async explorationMark(edgeId: string, status: string, note: string): Promise<void> {
    const result = await this.run('exploration.mark', { edgeId, status, note, commandIds: [] })
    if (result !== null) this.toast('success', `探索边已标记为${status === 'dead' ? '死路' : status === 'blocked' ? '阻断' : '已知'}`)
  }

  async exportGraph(format: 'json' | 'md'): Promise<void> {
    const result = await this.run<{ format: string; content: string }>('graph.export', { format })
    if (result === null) return
    try {
      const blob = new Blob([result.content], { type: format === 'json' ? 'application/json' : 'text/markdown' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `venery-${this.state.project?.name ?? 'graph'}.${format === 'json' ? 'json' : 'md'}`
      anchor.click()
      URL.revokeObjectURL(url)
      this.toast('success', '已导出')
    } catch (error) {
      this.fail(error)
    }
  }

  /* --------------------------------------------------------------------- chat */

  async sendChat(text: string, tier?: string): Promise<boolean> {
    if (text.trim().length === 0) return false
    const result = await this.run('chat.send', { text: text.trim(), ...(tier === undefined || tier.length === 0 ? {} : { tier }) })
    if (result === null) return false
    this.set({ dockTab: 'chat', dockCollapsed: false })
    return true
  }

  async stopChat(): Promise<void> {
    await this.run('chat.stop', {})
  }

  async clearChat(): Promise<void> {
    await this.run('chat.clear', {})
  }

  /* ----------------------------------------------------------------- meetings */

  async conveneMeeting(reason: string): Promise<void> {
    const result = await this.run('meeting.convene', { reason, agenda: reason })
    if (result !== null) this.toast('info', '会议已召开')
  }

  async closeMeeting(decision: string): Promise<void> {
    const result = await this.run('meeting.close', { decision })
    if (result !== null) this.toast('info', '会议已关闭')
  }

  /* ------------------------------------------------------------------ settings */

  async auditAgent(agentId: string): Promise<AgentAuditResponse> {
    return this.api.read<AgentAuditResponse>('agent.audit', this.state.projectId, { agentId })
  }

  async auditRunTranscript(runId: string): Promise<AgentRunTranscriptResponse> {
    return this.api.read<AgentRunTranscriptResponse>('agent.run.transcript', this.state.projectId, { runId })
  }

  async readArtifact(path: string): Promise<ArtifactReadResponse> {
    return this.api.read<ArtifactReadResponse>('artifact.read', this.state.projectId, { path })
  }

  async loadConfig(): Promise<void> {
    try {
      const config = await this.api.read<ConfigView>('config.get', this.state.projectId, {})
      this.set({ settings: config })
    } catch (error) {
      this.fail(error)
    }
  }

  async scanSkills(input: { refresh?: boolean; directories?: import('../../shared/capability-types.js').SkillDirectorySetting[]; maxFileBytes?: number; maxSkills?: number } = {}): Promise<import('../../shared/capability-types.js').SkillScanResult | null> {
    return this.run('skill.directory.scan', {
      refresh: input.refresh === true ? '1' : '',
      ...(input.directories === undefined ? {} : { directories: input.directories }),
      ...(input.maxFileBytes === undefined ? {} : { maxFileBytes: input.maxFileBytes }),
      ...(input.maxSkills === undefined ? {} : { maxSkills: input.maxSkills }),
    })
  }

  notify(kind: 'success' | 'error' | 'info', text: string): void { this.toast(kind, text) }

  async readSkill(name: string): Promise<{ name: string; content: string; path: string } | null> {
    return this.run('skill.read', { name })
  }

  async listMcpServices(): Promise<{ available: boolean; services: Array<Record<string, unknown>>; error: string | null } | null> {
    return this.run('mcp.service.list', {})
  }

  async readCommandOutput(id: string): Promise<{ path: string; text: string; truncated: boolean } | null> {
    return this.run('command.output', { id })
  }

  async startWechatLogin(): Promise<{ qrcode: string; image: string } | null> {
    return this.run('wechat.login.start', {})
  }

  async pollWechatLogin(qrcode: string, verifyCode = ''): Promise<{ status: string; needVerifyCode?: boolean; bound?: boolean; message?: string } | null> {
    const result = await this.run<{ status: string; needVerifyCode?: boolean; bound?: boolean; message?: string }>('wechat.login.poll', { qrcode, verifyCode })
    if (result !== null && result.bound === true) await this.loadConfig()
    return result
  }

  async reconnectWechat(): Promise<boolean> {
    const result = await this.run('wechat.reconnect', {})
    return result !== null
  }

  async testWechatHelp(): Promise<{ ok: boolean; error?: string } | null> {
    return this.run<{ ok: boolean; error?: string }>('wechat.testHelp', {})
  }

  async logoutWechat(): Promise<boolean> {
    const result = await this.run('wechat.logout', {})
    if (result !== null) await this.loadConfig()
    return result !== null
  }

  async applyMcp(): Promise<{ ok: boolean; errors: string[] } | null> {
    return this.run<{ ok: boolean; errors: string[] }>('mcp.service.apply', {})
  }

  async probeMcp(name: string): Promise<Record<string, unknown> | null> {
    const result = await this.run<Record<string, unknown>>('mcp.service.probe', { name })
    if (result !== null) this.toast(result.ok === true ? 'success' : 'error', result.ok === true ? `${name} 探测成功` : `${name} 探测失败：${String(result.message ?? '')}`)
    return result
  }

  async restartMcp(name: string): Promise<boolean> {
    const result = await this.run('mcp.service.restart', { name })
    if (result !== null) this.toast('success', `${name} 已重启`)
    return result !== null
  }

  async recommendCapability(input: { tier: string; mode: string; maxSkillsPerRole: string; maxMcpPerRole: string; systemPrompt?: string; userPrompt?: string; feedback?: string; directories?: import('../../shared/capability-types.js').SkillDirectorySetting[]; maxFileBytes?: number; maxSkills?: number }): Promise<Record<string, unknown> | null> {
    return this.run('ai.capability.recommend', input)
  }

  async discoverModels(input: { baseURL: string; protocol: string; apiKey: string; keyRef: string }): Promise<{ models: string[]; error: string | null } | null> {
    return this.run('model.discover', input)
  }

  async testModel(input: { baseURL: string; protocol: string; apiKey: string; keyRef: string; model: string }): Promise<{ ok: boolean; reply: string; error: string | null; elapsedMs: number } | null> {
    return this.run('model.test', input)
  }

  async listSecrets(): Promise<{ secrets: Array<{ name: string; description: string; masked: string; updatedAt: number }> } | null> {
    return this.run('secret.list', {})
  }

  async saveSecret(input: { name: string; value?: string; description?: string }): Promise<boolean> {
    const result = await this.run<{ name: string; saved: boolean }>('secret.set', input)
    if (result === null) return false
    this.toast('success', `密钥已保存：${result.name}`)
    return true
  }

  async removeSecret(name: string): Promise<boolean> {
    const result = await this.run('secret.remove', { name })
    if (result === null) return false
    this.toast('info', `密钥已移除：${name}`)
    return true
  }

  async saveConfig(patch: Record<string, unknown>): Promise<boolean> {
    const result = await this.run('config.set', {
      ...patch,
      expectedRevision: this.state.settings?.revision ?? 0,
    })
    if (result === null) return false
    await this.loadConfig()
    this.toast('success', '设置已保存')
    return true
  }

  async addMemory(input: { title: string; content: string; tags: string[]; scope: string; source: string; confidence: number }): Promise<boolean> {
    const result = await this.run('memory.add', input)
    if (result === null) return false
    void this.reloadSnapshot()
    return true
  }

  async removeMemory(id: string): Promise<void> {
    const result = await this.run('memory.remove', { id })
    if (result !== null) void this.reloadSnapshot()
  }

  async upsertRule(rule: AutomationRule): Promise<void> {
    const result = await this.run('automation.upsert', { rule })
    if (result !== null) await this.loadConfig()
  }

  async removeRule(ruleId: string): Promise<void> {
    const result = await this.run('automation.remove', { ruleId })
    if (result !== null) await this.loadConfig()
  }

  async toggleRule(ruleId: string, enabled: boolean): Promise<void> {
    const result = await this.run('automation.toggle', { ruleId, enabled })
    if (result !== null) await this.loadConfig()
  }

  /* ---------------------------------------------------------------- local state */

  setView(view: ViewMode): void {
    this.set({ view })
  }

  setFullscreen(fullscreen: boolean): void {
    this.set({ fullscreen })
  }

  select(selected: UiState['selected']): void {
    this.set({ selected })
  }

  setFilters(patch: Partial<ViewFilters>): void {
    this.set({ filters: { ...this.state.filters, ...patch } })
  }

  openSettings(tab?: SettingsTab): void {
    this.set({ settingsOpen: true, ...(tab === undefined ? {} : { settingsTab: tab }) })
    void this.loadConfig()
  }

  closeSettings(): void {
    this.set({ settingsOpen: false })
  }

  setSettingsTab(tab: SettingsTab): void {
    this.set({ settingsTab: tab })
  }

  setDockTab(tab: DockTab): void {
    this.set({ dockTab: tab, dockCollapsed: false })
  }

  toggleDock(): void {
    this.set({ dockCollapsed: !this.state.dockCollapsed })
  }
}

/* ------------------------------------------------------------ state transitions */

export function applyProjection(state: UiState, message: ProjectionMessage): UiState {
  const next: UiState = { ...state }
  const payload = message.payload
  if (payload.project !== undefined) next.project = payload.project
  if (payload.mission !== undefined) next.mission = payload.mission
  if (payload.runtime !== undefined) next.runtime = payload.runtime
  if (payload.exploration !== undefined) next.exploration = payload.exploration
  if (payload.chat !== undefined) {
    next.chat = [...state.chat.filter((entry) => entry.id !== payload.chat?.id), payload.chat]
    if (state.streaming !== null && payload.chat?.runId === state.streaming.runId) next.streaming = null
  }
  if (payload.cleared !== undefined) {
    next.chat = []
    next.streaming = null
  }
  const changes = payload.changes
  if (changes !== undefined) {
    if (changes.tasks !== undefined || changes.removedTaskIds !== undefined) {
      const tasks = new Map(state.tasks)
      for (const task of changes.tasks ?? []) tasks.set(task.id, task)
      for (const id of changes.removedTaskIds ?? []) tasks.delete(id)
      next.tasks = tasks
    }
    if (changes.agents !== undefined) {
      const agents = new Map(state.agents)
      for (const agent of changes.agents) agents.set(agent.id, agent)
      next.agents = agents
    }
    if (changes.commands !== undefined) {
      const commands = new Map(state.commands)
      for (const command of changes.commands) commands.set(command.id, command)
      next.commands = commands
    }
    if (changes.assets !== undefined || changes.removedAssetIds !== undefined) {
      const assets = new Map(state.assets)
      for (const asset of changes.assets ?? []) assets.set(asset.id, asset)
      for (const id of changes.removedAssetIds ?? []) assets.delete(id)
      next.assets = assets
    }
    if (changes.edges !== undefined || changes.removedEdgeIds !== undefined) {
      const edges = new Map(state.edges)
      for (const edge of changes.edges ?? []) edges.set(edge.id, edge)
      for (const id of changes.removedEdgeIds ?? []) edges.delete(id)
      next.edges = edges
    }
    if (changes.findings !== undefined || changes.removedFindingIds !== undefined) {
      const findings = new Map(state.findings)
      for (const finding of changes.findings ?? []) findings.set(finding.id, finding)
      for (const id of changes.removedFindingIds ?? []) findings.delete(id)
      next.findings = findings
    }
    if (changes.board !== undefined || changes.removedBoardIds !== undefined) {
      const removed = new Set(changes.removedBoardIds ?? [])
      const merged = [...state.board.filter((entry) => !removed.has(entry.id)), ...(changes.board ?? [])]
      const deduped = new Map(merged.map((entry) => [entry.id, entry]))
      next.board = [...deduped.values()].sort((a, b) => b.createdAt - a.createdAt)
    }
    if (changes.traces !== undefined) {
      next.traces = [...state.traces, ...changes.traces].slice(-5000)
    }
    if (changes.memories !== undefined) next.memories = changes.memories
    if (changes.meetings !== undefined) {
      const meetings = new Map(state.meetings.map((meeting) => [meeting.id, meeting]))
      for (const meeting of changes.meetings) meetings.set(meeting.id, meeting)
      next.meetings = [...meetings.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20)
    }
  }
  const added = <T extends { id: string }>(items: T[] | undefined, map: Map<string, T>): number =>
    (items ?? []).filter((item) => !map.has(item.id)).length
  const removed = (ids: string[] | undefined): number => (ids ?? []).length
  next.counts = {
    assets: Math.max(0, state.counts.assets + added(changes?.assets, state.assets) - removed(changes?.removedAssetIds)),
    edges: Math.max(0, state.counts.edges + added(changes?.edges, state.edges) - removed(changes?.removedEdgeIds)),
    findings: Math.max(0, state.counts.findings + added(changes?.findings, state.findings) - removed(changes?.removedFindingIds)),
    commands: Math.max(0, state.counts.commands + added(changes?.commands, state.commands)),
    tasks: Math.max(0, state.counts.tasks + added(changes?.tasks, state.tasks) - removed(changes?.removedTaskIds)),
    agents: Math.max(0, state.counts.agents + added(changes?.agents, state.agents)),
  }
  return next
}

function rememberProject(projectId: string): void {
  try {
    window.localStorage.setItem('venery.project', projectId)
  } catch {
    // Storage may be unavailable.
  }
}

function readRememberedProject(): string | null {
  try {
    return window.localStorage.getItem('venery.project')
  } catch {
    return null
  }
}
