/**
 * Shared domain vocabulary for the Venery plugin.
 *
 * Pure data plus types: no Node, no DSH, no clock, no randomness. Both the
 * Host half and the browser bundle import this file, so it must stay free of
 * runtime side effects.
 */

export type EpochMs = number

export const SCHEMA_VERSION = 2 as const
export type SchemaVersion = typeof SCHEMA_VERSION

export type ProjectId = string
export type MissionId = string
export type TaskId = string
export type AgentId = string
export type RunId = string
export type EdgeId = string
export type AssetId = string
export type FindingId = string
export type CommandId = string
export type BoardId = string
export type TraceId = string
export type EventId = string
export type MeetingId = string
export type TimerId = string
export type MemoryId = string

export type ActorKind = 'human' | 'commander' | 'staff' | 'specialist' | 'qa' | 'system'

export interface Actor {
  kind: ActorKind
  id: string
  name: string
  projectId: ProjectId
  missionId?: MissionId
  taskId?: TaskId
  runId?: RunId
}

export type MissionStatus = 'bootstrapping' | 'planning' | 'running' | 'done'
export type GoalStatus = 'open' | 'met' | 'blocked' | 'canceled'
export type ConstraintType = 'deny' | 'allow'

export interface Goal {
  id: string
  text: string
  condition: string
  status: GoalStatus
}

export interface Constraint {
  id: string
  type: ConstraintType
  text: string
  enforced: boolean
}

export interface Project {
  id: ProjectId
  name: string
  scope: string[]
  createdAt: EpochMs
  active: boolean
  activeMissionId: MissionId | null
  deletedAt: EpochMs | null
  schemaVersion: SchemaVersion
}

export interface ProjectSummary {
  id: ProjectId
  name: string
  scope: string[]
  active: boolean
  activeMissionId: MissionId | null
  createdAt: EpochMs
  deletedAt: EpochMs | null
}

export interface Mission {
  id: MissionId
  projectId: ProjectId
  name: string
  scope: string[]
  goals: Goal[]
  constraints: Constraint[]
  status: MissionStatus
  planId: string | null
  createdAt: EpochMs
  updatedAt: EpochMs
}

export type AssetKind = 'root' | 'domain' | 'ip' | 'cidr' | 'service' | 'url' | 'endpoint' | 'tech' | 'cert' | 'asset'

export interface Asset {
  id: AssetId
  kind: AssetKind
  value: string
  label: string
  ip?: string
  port?: string
  proto?: string
  tech: string[]
  tags: string[]
  note: string
  commandId: CommandId | ''
  commandIds: CommandId[]
  archived?: boolean
  createdAt: EpochMs
  updatedAt: EpochMs
}

export interface AssetEdge {
  id: string
  from: AssetId
  to: AssetId
  type: string
  label: string
  note: string
  commandId: CommandId | ''
  createdAt: EpochMs
}

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info'
export type FindingStatus = 'open' | 'verified' | 'false-positive' | 'fixed'

export interface Finding {
  id: FindingId
  assetId: AssetId | ''
  title: string
  severity: Severity
  type: string
  endpoint: string
  param: string
  payload: string
  cve: string
  description: string
  status: FindingStatus
  commandIds: CommandId[]
  evidence: string
  createdAt: EpochMs
  updatedAt: EpochMs
}

export type TaskStatus =
  | 'proposed'
  | 'approved'
  | 'ready'
  | 'running'
  | 'review'
  | 'passed'
  | 'failed'
  | 'blocked'
  | 'canceled'

export interface TaskEvidence {
  commandIds: CommandId[]
  sourceTaskIds?: TaskId[]
  nodeIds: AssetId[]
  vulnIds: FindingId[]
  paths: string[]
}

export interface AgentSpec {
  name: string
  prompt: string
  skills: string[]
  mcp: string[]
  tier: string
  /** Dedicated system identity, e.g. the one-shot environment specialist. */
  systemRole?: string
}

export interface TaskBudget {
  maxSteps: number
  maxMinutes: number
  maxCommands: number
  maxTokens: number
}

export interface Task {
  id: TaskId
  missionId: MissionId
  planId: string | null
  title: string
  goal: string
  acceptance: string
  role: string
  dependsOn: TaskId[]
  assetIds: AssetId[]
  status: TaskStatus
  owner: AgentId | null
  leaseUntil: EpochMs
  evidence: TaskEvidence
  explorationEdgeId: EdgeId | null
  agent: AgentSpec
  priority: number
  budget: TaskBudget
  reworkOf: TaskId | null
  reworkTaskId: TaskId | null
  reworkDepth: number
  blockedReason: string | null
  pausedFromStatus: TaskStatus | null
  automationDepth: number
  ruleId: string | null
  createdBy: string
  qaAttempts: number
  lastSubmissionSummary?: string
  lastSubmissionOutcome?: 'completed' | 'unobtainable'
  /** QA acceptance note for the last accepted submission. */
  lastAcceptanceOutcome?: 'completed' | 'unobtainable'
  lastAcceptanceNote?: string | null
  lastRejectionReason?: string | null
  lastRejectedAt?: EpochMs | null
  reworkRootId?: TaskId | null
  reworkFeedback?: string | null
  reworkRequiredEvidence?: string[]
  reworkSuggestedRole?: string | null
  lastRejectionRequiredEvidence?: string[]
  lastRejectionSuggestedRole?: string | null
  lastRejectionRecoverable?: boolean
  lastRejectionEscalated?: boolean
  /** Start of the current execution attempt; the execution deadline starts here, not at creation. */
  startedAt?: EpochMs | null
  createdAt: EpochMs
  updatedAt: EpochMs
}

export type AgentStatus = 'idle' | 'running' | 'blocked' | 'offboarded'

export interface Agent {
  id: AgentId
  role: string
  name: string
  status: AgentStatus
  modelTier: string
  skills: string[]
  mcp: string[]
  prompt: string
  systemRole?: string
  currentTaskId: TaskId | null
  lastTaskId: TaskId | null
  core: boolean
  currentRunId: RunId | null
  createdAt: EpochMs
  updatedAt: EpochMs
}

export interface AgentSpecView {
  id: AgentId
  role: string
  name: string
  status: AgentStatus
  modelTier: string
  skills: string[]
  mcp: string[]
  currentTaskId: TaskId | null
  lastTaskId: TaskId | null
  core: boolean
  systemRole?: string
}

export type BoardKind =
  | 'plan'
  | 'decision'
  | 'finding'
  | 'fact'
  | 'technique'
  | 'blocker'
  | 'handoff'
  | 'question'
  | 'answer'
  | 'meeting'
  | 'note'

export interface BoardRefs {
  nodeIds: AssetId[]
  vulnIds: FindingId[]
  commandIds: CommandId[]
  taskIds: TaskId[]
  traceIds: TraceId[]
}

export interface BoardAuthor {
  kind: ActorKind
  name: string
  agentId?: AgentId
}

export interface BoardEntry {
  id: BoardId
  missionId: MissionId
  scope: string
  kind: BoardKind
  author: BoardAuthor
  summary: string
  detail: string
  refs: BoardRefs
  shots: string[]
  visibility: string[]
  immutable: boolean
  createdAt: EpochMs
}

export type TraceKind = 'decision' | 'execution' | 'discovery' | 'qa' | 'exception' | 'system'

export interface Trace {
  id: TraceId
  missionId: MissionId
  kind: TraceKind
  actor: BoardAuthor
  title: string
  detail: string
  refs: Record<string, string[]>
  commandId?: CommandId
  taskId?: TaskId
  ts: EpochMs
}

export interface Memory {
  id: MemoryId
  title: string
  content: string
  tags: string[]
  scope: string
  source: string
  confidence: number
  projectId: ProjectId
  createdAt: EpochMs
  updatedAt: EpochMs
  expiresAt: EpochMs | null
  author: string
}

export interface MeetingBrief {
  role: string
  author: string
  text: string
  createdAt: EpochMs
  agentId?: AgentId
  taskId?: TaskId | null
  stage?: 'report' | 'solution'
}

export interface Meeting {
  id: MeetingId
  missionId: MissionId
  trigger: string
  agenda: string
  participants: string[]
  briefs: MeetingBrief[]
  decision: string
  status: 'open' | 'closed'
  createdAt: EpochMs
  closedAt: EpochMs | null
  kind?: 'normal' | 'recovery'
  phase?: 'reports' | 'synthesis' | 'decision' | 'closed'
  participantAgents?: AgentId[]
  deadlineAt?: EpochMs | null
}

export type CommandStatus = 'running' | 'finished'

export interface CommandRecord {
  id: CommandId
  taskId: TaskId
  agentId: AgentId
  command: string
  purpose: string
  status: CommandStatus
  exitCode: number | null
  signal: string | null
  timedOut: boolean
  durationMs: number
  outputPath: string
  outputSha256: string
  stdoutBytes: number
  stderrBytes: number
  startedAt: EpochMs
  finishedAt: EpochMs | null
}

export interface AgentRunArtifactMeta {
  schemaVersion: 1
  launchPath: string
  transcriptPath: string
  transcriptSha256: string
  transcriptBytes: number
  transcriptEntries: number
  complete: boolean
  savedAt: EpochMs
}

export interface AgentRunRecord {
  runId: RunId
  agentId: AgentId
  role: ActorKind
  taskId: TaskId | null
  modelTier: string
  status: 'running' | 'completed' | 'failed' | 'timeout'
  text: string
  usage: TokenUsageTotals
  startedAt: EpochMs
  endedAt: EpochMs | null
  artifact?: AgentRunArtifactMeta
}

export interface TokenUsageTotals {
  input: number
  output: number
  cacheRead: number
  cacheWrite: number
  reasoning: number
}

export interface ChatMessage {
  id: string
  missionId: MissionId
  role: 'human' | 'commander'
  content: string
  /** DSH reasoning blocks for this commander reply; display-only. */
  reasoning?: string
  createdAt: EpochMs
  runId?: RunId
  notice?: 'error' | 'stopped'
}

export interface PlanTaskDraft {
  title: string
  goal: string
  acceptance: string
  role: string
  dependsOnTitles: string[]
  assetIds: AssetId[]
  priority: number
}

export interface PlanPhase {
  id: string
  title: string
  intent: string
  taskIds: TaskId[]
}

export interface Plan {
  id: string
  missionId: MissionId
  version: number
  summary: string
  phases: PlanPhase[]
  taskIds: TaskId[]
  assumptions: string[]
  risks: string[]
  status: 'proposed' | 'approved' | 'superseded'
  approvedBy: string
  approvedAt: EpochMs | null
  presentedAt?: EpochMs | null
  createdAt: EpochMs
}

export interface Handoff {
  id: string
  missionId: MissionId
  taskId: TaskId
  author: string
  summary: string
  detail: string
  createdAt: EpochMs
}

export interface TimerRecord {
  timerId: TimerId
  missionId: MissionId
  kind: 'task_lease' | 'task_deadline' | 'mission_deadline' | 'meeting_timeout' | 'agent_timeout' | 'automation_backoff'
  entityId: string
  dueAt: EpochMs
}

export type RecoveryPhase =
  | 'idle'
  | 'commander_check'
  | 'commander_answered'
  | 'meeting_pending'
  | 'meeting_reports'
  | 'meeting_synthesis'
  | 'meeting_decision'
  | 'waiting_human'

export interface RecoveryState {
  marker: 0 | 1
  phase: RecoveryPhase
  armedAt: EpochMs | null
  checkRunId: RunId | null
  checkCount: number
  lastCheckAt: EpochMs | null
  lastDecision: string
  allHandsRequested: boolean
  meetingId: MeetingId | null
  meetingRound: number
  waitingForHuman: boolean
  lastDecisionAt: EpochMs | null
}

export interface RuntimeState {
  status: 'idle' | 'running' | 'paused' | 'deadline' | 'done'
  pausedAt: EpochMs | null
  pauseReason: string | null
  deadline: EpochMs | null
  generation: number
  recovery?: RecoveryState
}

export interface IdempotencyRecord {
  key: string
  requestHash: string
  eventSeq: number
  result: unknown
  createdAt: EpochMs
  expiresAt: EpochMs | null
}

/* ---------------------------------------------------------------- exploration */

export type ExplorationNodeKind =
  | 'root'
  | 'domain'
  | 'ip'
  | 'cidr'
  | 'service'
  | 'url'
  | 'endpoint'
  | 'tech'
  | 'cert'
  | 'finding'
  | 'task'

export interface ExplorationNode {
  id: string
  kind: ExplorationNodeKind
  value: string
  label: string
  status: 'known' | 'dead' | 'blocked'
  assetId?: AssetId
  findingId?: FindingId
  /** Task that produced this node; used to group the exploration layout. */
  producedByTaskId?: TaskId
  /** Original asset semantics retained for target-aware candidate generation. */
  assetKind?: AssetKind
  tags?: string[]
  tech?: string[]
  findingType?: string
  findingSeverity?: Severity
  findingEndpoint?: string
  findingCommandCount?: number
  /** Target fingerprint last reviewed by staff; changes when target semantics change. */
  staffReviewHash?: string
  staffReviewedAt?: EpochMs
  staffReviewRunId?: string
  staffReviewActionCount?: number
  createdAt: EpochMs
}

export type EdgeStatus = 'candidate' | 'active' | 'known' | 'dead' | 'blocked'

export interface ExplorationEdge {
  id: EdgeId
  from: string
  to: string
  action: string
  label: string
  role: string
  kind: 'action' | 'known'
  status: EdgeStatus
  cost: number
  risk: number
  infoGain: number
  confidence: number
  utility: number
  commandIds: CommandId[]
  agentSpec?: AgentSpec
  note: string
  origin?: 'rule' | 'staff' | 'legacy'
  rationale?: string
  goal?: string
  acceptance?: string
  requiredEvidence?: string[]
  proposedBy?: string
  proposedAt?: EpochMs
  createdAt: EpochMs
  updatedAt: EpochMs
}

export type TerminationReason =
  | 'goal_reached'
  | 'frontier_empty'
  | 'budget_exhausted'
  | 'deadline'
  | 'authorization_blocked'
  | 'risk_blocked'
  | 'human_stop'

export interface ExplorationBudgetState {
  maxSteps: number
  maxMinutes: number
  maxCommands: number
  maxTokens: number
  steps: number
  commands: number
  tokens: number
  startedAt: EpochMs
}

export interface ExplorationPatch {
  nodes?: ExplorationNode[]
  removedNodeIds?: string[]
  edges?: ExplorationEdge[]
  removedEdgeIds?: EdgeId[]
  frontier?: EdgeId[]
  cursor?: string | null
  bestPath?: EdgeId[]
  deadEnds?: EdgeId[]
  budget?: ExplorationBudgetState
  termination?: TerminationReason | null
  goal?: Exploration['goal']
  updatedAt: EpochMs
}

export interface Exploration {
  goal: { text: string; condition: string; status: 'open' | 'reached' | 'blocked' }
  nodes: ExplorationNode[]
  edges: ExplorationEdge[]
  frontier: EdgeId[]
  cursor: string | null
  bestPath: EdgeId[]
  deadEnds: EdgeId[]
  budget: ExplorationBudgetState
  termination: TerminationReason | null
  /** Monotonic optimistic-lock version; reducer-owned. */
  version?: number
  updatedAt: EpochMs
}

/* ---------------------------------------------------------------- automation */

export type AutomationEventType = 'node.created' | 'node.updated' | 'vuln.created' | 'command.finished' | 'interval.tick'

export interface AutomationRule {
  id: string
  enabled: boolean
  eventType: AutomationEventType
  filters: {
    kind?: string
    valuePattern?: string
    tag?: string
    status?: string
    minSeverity?: string
  }
  role: string
  taskTemplate: {
    titleTemplate: string
    goalTemplate: string
    acceptanceTemplate: string
  }
  agentSpec?: AgentSpec
  modelTier?: string
  skills: string[]
  mcp: string[]
  cooldownMs: number
  intervalMs?: number
  dedupeKey: string
  requiresApproval: boolean
  maxAutomationDepth: number
  riskLevel: number
}

/* ---------------------------------------------------------------- capabilities */

export const CAPABILITIES = [
  'project.create', 'project.read', 'project.setScope', 'project.delete',
  'mission.read', 'mission.updateGoal', 'mission.close', 'mission.bootstrapComplete',
  'plan.write', 'plan.approve',
  'task.create', 'task.approve', 'task.ready', 'task.assign', 'task.submit', 'task.failed', 'task.block',
  'task.qaAccept', 'task.qaReject', 'task.reopen', 'task.cancel',
  'asset.read', 'asset.write', 'asset.delete',
  'finding.read', 'finding.write',
  'board.read', 'board.post',
  'trace.read', 'trace.record',
  'memory.read', 'memory.write',
  'exploration.read', 'exploration.next', 'exploration.mark',
  'environment.read', 'environment.write',
  'meeting.request', 'meeting.report', 'meeting.close',
  'runtime.pause', 'runtime.resume', 'runtime.deadline', 'recovery.update', 'recovery.answer',
  'config.read', 'config.write',
  'automation.read', 'automation.write',
  'agent.read', 'agent.write', 'agent.stop',
  'finding.status',
  'task.qa_attempt',
  'chat.commander',
] as const

export type Capability = (typeof CAPABILITIES)[number]

/* ---------------------------------------------------------------- UI projection */

export interface RuntimeView {
  status: RuntimeState['status']
  pausedAt: EpochMs | null
  pauseReason: string | null
  deadline: EpochMs | null
  generation: number
  recovery?: RecoveryState
}

export interface TraceView {
  id: TraceId
  kind: TraceKind
  actor: BoardAuthor
  title: string
  detail: string
  refs: Record<string, string[]>
  ts: EpochMs
  commandId?: CommandId
  taskId?: TaskId
}

export interface MeetingView {
  id: MeetingId
  trigger: string
  agenda: string
  participants: string[]
  briefs: MeetingBrief[]
  decision: string
  status: 'open' | 'closed'
  createdAt: EpochMs
  closedAt: EpochMs | null
  kind?: Meeting['kind']
  phase?: Meeting['phase']
  participantAgents?: AgentId[]
  deadlineAt?: EpochMs | null
}

export interface CommandSummaryView {
  id: CommandId
  taskId: TaskId
  agentId: AgentId
  command: string
  purpose: string
  status: 'running' | 'finished'
  exitCode: number | null
  timedOut: boolean
  durationMs: number
  startedAt: EpochMs
  finishedAt: EpochMs | null
}

export interface UiSnapshot {
  schemaVersion: SchemaVersion
  seq: number
  revision: number
  serverTime: EpochMs
  project: ProjectSummary | null
  mission: Mission | null
  runtime: RuntimeView
  tasks: Task[]
  agents: AgentSpecView[]
  assets: Asset[]
  assetEdges: AssetEdge[]
  findings: Finding[]
  board: BoardEntry[]
  traces: TraceView[]
  commands?: CommandSummaryView[]
  memories: Memory[]
  exploration: Exploration | null
  environment: import('./environment.js').EnvironmentManifest | null
  meetings: MeetingView[]
  capabilities: Capability[]
  counts: {
    assets: number
    edges: number
    findings: number
    commands: number
    tasks: number
    agents: number
  }
  cursor: { task: string | null; trace: string | null; board: string | null }
}

export type ProjectionType =
  | 'project.updated'
  | 'mission.updated'
  | 'task.updated'
  | 'agent.updated'
  | 'asset.updated'
  | 'edge.updated'
  | 'vuln.updated'
  | 'command.updated'
  | 'board.posted'
  | 'board.compacted'
  | 'trace.recorded'
  | 'meeting.updated'
  | 'runtime.updated'
  | 'exploration.updated'
  | 'chat.message'
  | 'chat.cleared'
  | 'noop'

export interface ProjectionChanges {
  tasks?: Task[] | undefined
  removedTaskIds?: TaskId[] | undefined
  agents?: AgentSpecView[] | undefined
  assets?: Asset[] | undefined
  removedAssetIds?: AssetId[] | undefined
  edges?: AssetEdge[] | undefined
  removedEdgeIds?: string[] | undefined
  findings?: Finding[] | undefined
  removedFindingIds?: FindingId[] | undefined
  board?: BoardEntry[] | undefined
  removedBoardIds?: BoardId[] | undefined
  traces?: TraceView[] | undefined
  commands?: CommandSummaryView[] | undefined
  memories?: Memory[] | undefined
  meetings?: MeetingView[] | undefined
}

export interface ProjectionMessage {
  seq: number
  type: ProjectionType
  payload: {
    changes?: ProjectionChanges | undefined
    project?: ProjectSummary | undefined
    mission?: Mission | undefined
    runtime?: RuntimeView | undefined
    exploration?: Exploration | undefined
    chat?: ChatMessage | undefined
    cleared?: { seq: number } | undefined
    summaryEntry?: BoardEntry | undefined
    retainedCount?: number | undefined
  }
}
