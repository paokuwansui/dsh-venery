/**
 * Event catalogue: the complete set of facts a Mission can record.
 *
 * Adding an event requires updating this map, the reducer, the projection
 * mapper, the dispatcher consumers, and the corresponding tests.
 */

import type {
  Actor,
  Agent,
  Asset,
  AssetEdge,
  BoardEntry,
  ChatMessage,
  CommandId,
  EdgeId,
  EpochMs,
  EventId,
  Exploration,
  Finding,
  FindingId,
  Handoff,
  Meeting,
  MeetingBrief,
  Memory,
  Mission,
  MissionId,
  Plan,
  Project,
  ProjectId,
  RunId,
  SCHEMA_VERSION,
  Task,
  TaskEvidence,
  TaskId,
  TaskStatus,
  TimerId,
  TokenUsageTotals,
  Trace,
} from '../../shared/entities.js'

export interface TaskAssignedPayload {
  taskId: TaskId
  from: 'ready'
  to: 'running'
  owner: string
  leaseUntil: EpochMs
  runId: RunId
}

export interface MissionPatch {
  status?: Mission['status']
  name?: string
  scope?: string[]
  goals?: Mission['goals']
  constraints?: Mission['constraints']
  planId?: string | null
}

export interface EventPayloads {
  'project.created': { project: Project }
  'project.updated': { project: Project }
  'project.deleted': { projectId: ProjectId; deletedAt: EpochMs }
  'mission.created': { mission: Mission }
  'mission.updated': { missionId: MissionId; patch: MissionPatch }
  'plan.proposed': { plan: Plan }
  'plan.approved': { planId: string; approvedBy: string; approvedAt: EpochMs }
  'plan.presented': { planId: string; presentedAt: EpochMs }
  'plan.superseded': { planId: string; reason: string; supersededAt: EpochMs }
  'task.created': { task: Task }
  'task.approved': { taskId: TaskId; approvedBy: string; approvedAt: EpochMs; explorationEdgeId?: EdgeId | null }
  'task.ready': { taskId: TaskId }
  'task.exploration_bound': { taskId: TaskId; edgeId: EdgeId }
  'task.failed': { taskId: TaskId; reason: string }
  'task.assigned': TaskAssignedPayload
  'task.submitted': { taskId: TaskId; evidence: TaskEvidence; summary: string; outcome?: 'completed' | 'unobtainable' }
  'task.accepted': { taskId: TaskId; by: string; note: string; acceptedAt: EpochMs; outcome?: 'completed' | 'unobtainable' }
  'task.rejected': { taskId: TaskId; by: string; reason: string; reworkTaskId: TaskId | null; requiredEvidence?: string[]; suggestedRole?: string | null; recoverableBySameRole?: boolean; escalated?: boolean }
  'task.blocked': { taskId: TaskId; reason: string; pausedFromStatus: TaskStatus | null }
  'task.reopened': { taskId: TaskId; by: string; reason: string }
  'task.canceled': { taskId: TaskId; reason: string }
  'task.qa_attempted': { taskId: TaskId; runId: RunId | null; error: string | null }
  'agent.upserted': { agent: Agent }
  'agent.offboarded': { agentId: string; handoffId: string | null }
  'agent.run.started': { runId: RunId; agentId: string; role: string; taskId: TaskId | null; modelTier: string }
  'agent.run.completed': { runId: RunId; text: string; usage: TokenUsageTotals; artifact?: import('../../shared/entities.js').AgentRunArtifactMeta }
  'agent.run.failed': { runId: RunId; error: string; artifact?: import('../../shared/entities.js').AgentRunArtifactMeta }
  'agent.run.timeout': { runId: RunId; timeoutMs: number; artifact?: import('../../shared/entities.js').AgentRunArtifactMeta }
  'command.started': { commandId: CommandId; taskId: TaskId; agentId: string; command: string; purpose: string; startedAt: EpochMs }
  'command.finished': {
    commandId: CommandId
    exitCode: number | null
    signal: string | null
    timedOut: boolean
    durationMs: number
    outputPath: string
    outputSha256: string
    stdoutBytes: number
    stderrBytes: number
  }
  'node.created': { asset: Asset }
  'node.updated': { asset: Asset }
  'node.removed': { assetId: string; reason: string; kind?: string; value?: string; removedEdgeIds?: string[]; removedFindingIds?: string[] }
  'edge.created': { assetEdge: AssetEdge }
  'edge.updated': { assetEdge: AssetEdge }
  'edge.removed': { edgeId: string; reason: string }
  'vuln.created': { finding: Finding }
  'vuln.updated': { finding: Finding }
  'board.posted': { entry: BoardEntry }
  'board.compacted': { removedIds: string[]; summaryEntry: BoardEntry; retainedCount: number }
  'memory.added': { memory: Memory }
  'memory.updated': { memory: Memory }
  'memory.removed': { memoryId: string }
  'trace.recorded': { trace: Trace }
  'meeting.opened': { meeting: Meeting }
  'meeting.briefed': { meetingId: string; brief: MeetingBrief }
  'meeting.phase': { meetingId: string; phase: NonNullable<import('../../shared/entities.js').Meeting['phase']> }
  'meeting.closed': { meetingId: string; decision: string; closedAt: EpochMs }
  'exploration.updated': { exploration: Exploration }
  'environment.updated': { environment: import('../../shared/environment.js').EnvironmentManifest }
  'exploration.patched': { patch: import('../../shared/entities.js').ExplorationPatch; baseVersion?: number }
  'exploration.budgeted': { commands: number; tokens: number; steps: number }
  'automation.task_created': {
    ruleId: string
    eventId: EventId
    taskId: string
    depth: number
    dedupeKey: string
    cooldownKey: string
    firedAt: EpochMs
  }
  'automation.seat_triggered': {
    ruleId: string
    eventId: EventId
    role: 'commander' | 'staff'
    depth: number
    dedupeKey: string
    cooldownKey: string
    firedAt: EpochMs
  }
  'runtime.paused': { reason: string; pausedAt: EpochMs }
  'runtime.recovery': { recovery: import('../../shared/entities.js').RecoveryState }
  'runtime.resumed': { resumedAt: EpochMs }
  'runtime.deadline_set': { deadline: EpochMs | null }
  'timer.due': { timerId: TimerId; kind: string; entityId: string; dueAt: EpochMs }
  'handoff.created': { handoff: Handoff }
  'ledger.recorded': { usage: TokenUsageTotals }
  'chat.message': { message: ChatMessage }
  'chat.cleared': { clearedAt: EpochMs }
}

export type EventType = keyof EventPayloads

export interface IdempotencyMeta {
  key: string
  requestHash: string
  result?: unknown
}

export interface DomainEvent<T extends EventType = EventType> {
  eventId: EventId
  seq: number
  type: T
  occurredAt: EpochMs
  projectId: ProjectId
  missionId: MissionId
  actor: Actor
  schemaVersion: typeof SCHEMA_VERSION
  payload: EventPayloads[T]
  causationId?: string
  correlationId?: string
  automationDepth?: number
  idempotency?: IdempotencyMeta
}

export type AnyEvent = { [K in EventType]: DomainEvent<K> }[EventType]

export interface UnsequencedEvent<T extends EventType = EventType> {
  type: T
  payload: EventPayloads[T]
  actor: Actor
  causationId?: string
  correlationId?: string
  automationDepth?: number
  idempotency?: IdempotencyMeta
}

export interface EventFrame {
  frameId: string
  checksum: string
  events: AnyEvent[]
}
