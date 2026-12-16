import type {
  AgentId, AgentRunArtifactMeta, AgentStatus, EpochMs, MissionId, ProjectId, RunId, TaskEvidence,
  TaskId, TaskStatus, TokenUsageTotals, TraceKind,
} from './entities.js'

export interface TranscriptBlock {
  type: 'reasoning' | 'text' | 'tool-call'
  text?: string
  callId?: string
  name?: string
  arguments?: string
  truncated?: boolean
}

export interface AgentTranscriptEntry {
  id: string
  ts: EpochMs
  kind: 'system-message' | 'user-message' | 'assistant-message' | 'tool-result' | 'metadata' | 'turn-boundary'
  turn?: number
  step?: number
  role?: 'system' | 'user' | 'assistant'
  text?: string
  source?: string
  blocks?: TranscriptBlock[]
  toolCallId?: string
  toolName?: string
  resultText?: string
  resultJson?: unknown
  truncated?: boolean
  usage?: TokenUsageTotals
  model?: { provider?: string; model?: string; maxTokens?: number; reasoningEffort?: string }
  toolNames?: string[]
}

export interface AgentRunLaunchMeta {
  schemaVersion: 1
  runId: RunId
  agentId: AgentId
  role: string
  taskId: TaskId | null
  modelTier: string
  createdAt: EpochMs
  cwd: string
  timeoutMs: number
  modelRoute: { provider: string; model: string; reasoningEffort?: string; maxTokens?: number } | null
  agent: { id: AgentId; name: string; role: string; skills: string[]; mcp: string[]; modelTier: string; prompt: string; core: boolean }
  task: {
    id: TaskId; title: string; role: string; goal: string; acceptance: string; status: TaskStatus;
    planId: string | null; dependsOn: TaskId[]; assetIds: string[]; explorationEdgeId: string | null; evidence: TaskEvidence
  } | null
  prompt: {
    injectedSystemPrompt: string; userPrompt: string; taskText: string; actionCode: string;
    assetKinds: string[]; assignedSkills: string[]; allowedMcpServers: string[]
  }
}

export interface AgentAuditTask {
  id: TaskId
  title: string
  role: string
  status: TaskStatus
  planId: string | null
  goal: string
  acceptance: string
  evidence: TaskEvidence
  blockedReason: string | null
  reworkOf: TaskId | null
  reworkDepth: number
  createdAt: EpochMs
  updatedAt: EpochMs
}

export interface AgentAuditRun {
  runId: RunId
  taskId: TaskId | null
  role: string
  modelTier: string
  status: 'running' | 'completed' | 'failed' | 'timeout'
  startedAt: EpochMs
  endedAt: EpochMs | null
  durationMs: number | null
  usage: TokenUsageTotals
  finalText: string
  hasTranscript: boolean
  transcriptComplete: boolean
  transcriptEntries: number
  transcriptBytes: number
  launchPath: string | null
  transcriptPath: string | null
}

export type AuditLifecycleKind =
  | 'agent-created' | 'task-created' | 'plan' | 'task-assigned' | 'task-submitted' | 'task-accepted' | 'task-rejected'
  | 'task-blocked' | 'task-reopened' | 'task-canceled' | 'task-failed' | 'task-qa-attempted'
  | 'agent-offboarded' | 'run-started' | 'run-completed' | 'run-failed' | 'run-timeout'
  | 'command' | 'trace' | 'board' | 'finding' | 'asset' | 'handoff' | 'meeting'

export interface AuditLifecycleItem {
  id: string
  seq: number
  ts: EpochMs
  kind: AuditLifecycleKind
  title: string
  detail: string
  status: 'info' | 'success' | 'warn' | 'error'
  taskId?: TaskId
  runId?: RunId
  commandId?: string
  command?: string
  purpose?: string
  exitCode?: number | null
  durationMs?: number
  outputPath?: string
  refs?: Record<string, string[]>
  traceKind?: TraceKind
}

export interface AgentAuditResponse {
  schemaVersion: 1
  generatedAt: EpochMs
  projectId: ProjectId
  missionId: MissionId
  agent: {
    id: AgentId; name: string; role: string; roleKey: string | null; status: AgentStatus; core: boolean;
    skills: string[]; mcp: string[]; modelTier: string; prompt: string; createdAt: EpochMs; updatedAt: EpochMs;
    createdBy: { kind: string; name: string } | null; createdSeq: number | null;
    lastTaskId: TaskId | null; currentTaskId: TaskId | null
  }
  tasks: AgentAuditTask[]
  runs: AgentAuditRun[]
  lifecycle: AuditLifecycleItem[]
  stats: {
    runCount: number; commandCount: number; traceCount: number; boardCount: number; findingCount: number;
    tokenInput: number; tokenOutput: number; cacheRead: number; cacheWrite: number;
    firstAt: EpochMs | null; lastAt: EpochMs | null
  }
  transcriptCoverage: 'full' | 'partial' | 'none'
}

export interface AgentRunTranscriptResponse {
  schemaVersion: 1
  runId: RunId
  agentId: AgentId
  taskId: TaskId | null
  launch: AgentRunLaunchMeta | null
  entries: AgentTranscriptEntry[]
  complete: boolean
  sha256: string | null
  bytes: number
}

export interface ArtifactReadResponse {
  path: string
  text: string
  bytes: number
  truncated: boolean
  sha256: string | null
}

export type { AgentRunArtifactMeta }
