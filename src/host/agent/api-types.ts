/** Role-bound capability API. Tools may only call these methods. */

import type {
  AgentSpec,
  BoardEntry,
  Finding,
  Severity,
  Task,
  Trace,
  Memory,
  Asset,
  AssetEdge,
  TaskEvidence,
} from '../../shared/entities.js'

export interface GraphQueryInput {
  q?: string
  kind?: string
  limit?: number
}

export interface GraphQueryResult {
  nodes: Asset[]
  edges: AssetEdge[]
  findings: Finding[]
  nextCursor: string | null
}

export interface GraphNeighborsInput {
  nodeId: string
  depth?: number
}

export interface GraphSubgraph {
  nodes: Asset[]
  edges: AssetEdge[]
  findings: Finding[]
}

export interface BoardPostInput {
  kind: BoardEntry['kind']
  summary: string
  detail: string
  refs?: Partial<BoardEntry['refs']>
}

export interface TraceRecordInput {
  kind: Trace['kind']
  title: string
  detail?: string
  refs?: Record<string, string[]>
  commandId?: string
}

export interface MemorySearchInput {
  q?: string
  limit?: number
}

export interface MemoryAddInput {
  title: string
  content: string
  tags?: string[]
  scope?: string
  source: string
  confidence?: number
}

export interface AssetUpsertInput {
  kind: Asset['kind']
  value: string
  label?: string
  ip?: string
  port?: string
  proto?: string
  tech?: string[]
  tags?: string[]
  note?: string
  commandId: string
}

export interface AssetLinkInput {
  from: string
  to: string
  type: string
  label?: string
  note?: string
  commandId: string
}

export interface FindingUpsertInput {
  assetId?: string
  title: string
  severity: Severity
  type: string
  endpoint?: string
  param?: string
  payload?: string
  cve?: string
  description?: string
  commandIds: string[]
}

export interface RunCommandInput {
  command: string
  purpose: string
  timeoutMs?: number
  signal?: AbortSignal
}

export interface RunCommandResult {
  commandId: string
  exitCode: number | null
  timedOut: boolean
  durationMs: number
  outputPath: string
  stdoutTail: string
  stderrTail: string
}

export interface BrowserInput {
  action: 'fetch' | 'screenshot'
  url?: string
  note?: string
}

export interface BrowserResult {
  ok: boolean
  commandId: string | null
  text: string
}

export interface TaskSubmitInput {
  summary: string
  outcome?: 'completed' | 'unobtainable'
  commandIds?: string[]
  sourceTaskIds?: string[]
  nodeIds?: string[]
  vulnIds?: string[]
  paths?: string[]
}

export interface HandoffInput {
  summary: string
  detail: string
}

export interface PlanTaskDraftInput {
  title: string
  goal: string
  acceptance: string
  role: string
  dependsOnTitles?: string[]
  assetIds?: string[]
  priority?: number
}

export interface PlanWriteInput {
  summary: string
  phases: Array<{ title: string; intent: string }>
  tasks: PlanTaskDraftInput[]
  assumptions?: string[]
  risks?: string[]
}

export interface TaskCreateInput {
  title: string
  goal: string
  acceptance: string
  role: string
  dependsOn?: string[]
  assetIds?: string[]
  priority?: number
  agent?: AgentSpec
}

export interface SpecialistTaskContext {
  task: Task
  evidence: {
    commands: Array<{ id: string; command: string; purpose: string; exitCode: number | null; outputPath: string; outputPreview?: string; outputTruncated?: boolean }>
    referencedCommands?: Array<{ id: string; command: string; originTaskId: string; originTaskTitle: string; via: 'sourceTask' | 'finding'; exitCode: number | null; outputPreview?: string; outputTruncated?: boolean }>
    sourceTasks?: Array<{ id: string; title: string; status: string }>
    assets: Asset[]
    findings: Finding[]
  }
  board: BoardEntry[]
  traces: Trace[]
  memories: Memory[]
  scope: string[]
}

export interface QaEvidenceView {
  task: Task
  commands: Array<{ id: string; command: string; purpose: string; exitCode: number | null; outputPath: string; outputPreview?: string; outputTruncated?: boolean }>
  referencedCommands?: Array<{ id: string; command: string; originTaskId: string; originTaskTitle: string; via: 'sourceTask' | 'finding'; exitCode: number | null; outputPreview?: string; outputTruncated?: boolean }>
  sourceTasks?: Array<{ id: string; title: string; status: string }>
  assets: Asset[]
  findings: Finding[]
  traces: Array<{ id: string; kind: string; title: string; ts: number }>
  acceptance: string
}

export interface ExplorationNextResult {
  done: boolean
  reason?: string
  edgeId?: string
  taskId?: string
}

export interface ExplorationMarkInput {
  edgeId: string
  status: 'known' | 'dead' | 'blocked' | 'candidate'
  commandIds?: string[]
  note?: string
}

export interface CandidateActionProposal {
  action: string
  label: string
  role: string
  goal: string
  acceptance: string
  rationale?: string
  requiredEvidence?: string[]
  risk: number
  cost: number
  infoGain: number
  confidence: number
}

export interface CandidateProposeInput {
  nodeId: string
  rationale?: string
  actions: CandidateActionProposal[]
}

export interface CandidateProposeResult {
  nodeId: string
  created: string[]
  skipped: string[]
  reviewedAt: number
}

export interface MeetingReportInput {
  meetingId: string
  stage: 'report' | 'solution'
  text: string
  taskId?: string
}

export interface RecoveryAnswerInput {
  decision: 'finished' | 'not_finished' | 'waiting_human'
  summary: string
  allHandsRequested?: boolean
  stuckPoints?: string[]
}

export interface RoleApiBase {
  readonly role: 'commander' | 'staff' | 'specialist' | 'qa'
  meetingReport(input: MeetingReportInput): Promise<unknown>
  graphQuery(input: GraphQueryInput): Promise<GraphQueryResult>
  graphNeighbors(input: GraphNeighborsInput): Promise<GraphSubgraph>
  findingList(input: { severity?: string; status?: string; limit?: number }): Promise<Finding[]>
  boardPost(input: BoardPostInput): Promise<BoardEntry>
  traceRecord(input: TraceRecordInput): Promise<Trace>
  memorySearch(input: MemorySearchInput): Promise<Memory[]>
  taskContext(): Promise<SpecialistTaskContext>
  taskList(): Promise<Task[]>
  evidenceRead(): Promise<QaEvidenceView>
  environmentGet(): Promise<import('../../shared/environment.js').EnvironmentManifest | null>
  environmentProbe(): Promise<import('../../shared/environment.js').EnvironmentManifest>
  environmentDeclare(): Promise<{ manifest: import('../../shared/environment.js').EnvironmentManifest; memoryId: string }>
  environmentPrepare(): Promise<import('../../shared/environment.js').EnvironmentManifest>
  toolRegister(input: { name: string; kind: 'installed' | 'generated'; capabilityIds: string[]; path: string; version: string; notes: string }): Promise<import('../../shared/environment.js').EnvironmentManifest>
}

export interface SpecialistApi extends RoleApiBase {
  runCommand(input: RunCommandInput): Promise<RunCommandResult>
  browser(input: BrowserInput): Promise<BrowserResult>
  assetUpsert(input: AssetUpsertInput): Promise<Asset>
  assetLink(input: AssetLinkInput): Promise<AssetEdge>
  findingUpsert(input: FindingUpsertInput): Promise<Finding>
  reportWrite(input: { title: string; markdown: string; filename?: string }): Promise<{ path: string; bytes: number; sha256: string }>
  taskSubmit(input: TaskSubmitInput): Promise<Task>
  taskBlock(input: { reason: string }): Promise<Task>
  handoffWrite(input: HandoffInput): Promise<{ id: string }>
}

export interface StaffApi extends RoleApiBase {
  planGet(input: { planId?: string }): Promise<unknown>
  planSupersede(input: { planId?: string; reason?: string }): Promise<unknown>
  memoryAdd(input: MemoryAddInput): Promise<Memory>
  explorationNext(): Promise<ExplorationNextResult>
  explorationMark(input: ExplorationMarkInput): Promise<unknown>
  candidatePropose(input: CandidateProposeInput): Promise<CandidateProposeResult>
  planWrite(input: PlanWriteInput): Promise<{ planId: string; taskIds: string[] }>
  taskCreate(input: TaskCreateInput): Promise<Task>
}

export interface CommanderApi extends RoleApiBase {
  planGet(input: { planId?: string }): Promise<unknown>
  planSupersede(input: { planId?: string; reason?: string }): Promise<unknown>
  memoryAdd(input: MemoryAddInput): Promise<Memory>
  explorationNext(): Promise<ExplorationNextResult>
  explorationMark(input: ExplorationMarkInput): Promise<unknown>
  planApprove(input: { planId?: string }): Promise<unknown>
  taskCreate(input: TaskCreateInput): Promise<Task>
  taskApprove(input: { taskId: string }): Promise<Task>
  taskReady(input: { taskId: string }): Promise<Task>
  taskAssign(input: { taskId: string; agentId?: string }): Promise<Task>
  taskReopen(input: { taskId: string; reason: string }): Promise<Task>
  meetingRequest(input: { reason: string; agenda?: string }): Promise<unknown>
  meetingClose(input: { meetingId?: string; decision: string; action?: 'none' | 'reopen' | 'cancel' | 'fail'; taskId?: string }): Promise<unknown>
  missionClose(input: { report: string; force?: boolean }): Promise<unknown>
  agentStop(input: { agentId: string; reason: string }): Promise<unknown>
  requestPlan(input: { goal: string }): Promise<{ requested: boolean }>
  requestStaffReview(input: { instruction?: string }): Promise<{ requested: boolean }>
  environmentTaskStart(): Promise<{ taskId: string; title: string; status: 'ready' }>
  recoveryAnswer(input: RecoveryAnswerInput): Promise<unknown>
}

export interface QaApi extends RoleApiBase {
  qaAccept(input: { taskId?: string; note?: string; outcome?: 'completed' | 'unobtainable' }): Promise<{ task: Task; verifiedFindingIds: string[] }>
  qaReject(input: { taskId?: string; reason: string; requiredEvidence?: string[]; suggestedRole?: string; recoverableBySameRole?: boolean }): Promise<{ task: Task; rework: Task | null }>
}

export type RoleApi = SpecialistApi | StaffApi | CommanderApi | QaApi
export type { TaskEvidence }
