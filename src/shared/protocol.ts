/**
 * Wire protocol shared by the Host gateway and the browser bundle.
 */

import type {
  Capability,
  EpochMs,
  ProjectId,
  ProjectSummary,
  SchemaVersion,
} from './entities.js'

export type ErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'VALIDATION'
  | 'RATE_LIMITED'
  | 'TIMEOUT'
  | 'INTERNAL'
  | 'EVIDENCE_REQUIRED'
  | 'TASK_NOT_READY'
  | 'DIRECTIVE_VIOLATION'
  | 'SCOPE_VIOLATION'
  | 'CONTEXT_OVER_BUDGET'
  | 'SCHEMA_INCOMPATIBLE'
  | 'CONSUMER_DEAD_LETTER'

export interface AppError {
  code: ErrorCode
  message: string
  details?: Record<string, unknown> | undefined
  retryable?: boolean | undefined
}

export interface ApiRequest<P = unknown> {
  op: string
  projectId?: string
  missionId?: string
  payload: P
  idempotencyKey?: string
  expectedSeq?: number
}

export interface ApiResponse<T = unknown> {
  ok: boolean
  data?: T
  error?: AppError
  eventSeq?: number
  requestId: string
}

export interface BootstrapData {
  csrfToken: string
  pluginVersion: string
  schemaVersion: SchemaVersion
  serverTime: EpochMs
  actor: { kind: 'human'; name: string; projectId: ProjectId | null }
  capabilities: Capability[]
  limits: {
    maxConcurrentSpecialists: number
    commandTimeoutMs: number
    taskLeaseMs: number
    frontierLimit: number
    boardLimit: number
  }
  projects: ProjectSummary[]
}

export const ROUTES = {
  bootstrap: '/recon/bootstrap',
  api: '/recon/api',
  stream: '/recon/stream',
  asset: '/recon/asset',
} as const

export const HTTP_STATUS: Record<ErrorCode, number> = {
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION: 400,
  RATE_LIMITED: 429,
  TIMEOUT: 504,
  INTERNAL: 500,
  EVIDENCE_REQUIRED: 400,
  TASK_NOT_READY: 409,
  DIRECTIVE_VIOLATION: 403,
  SCOPE_VIOLATION: 403,
  CONTEXT_OVER_BUDGET: 422,
  SCHEMA_INCOMPATIBLE: 409,
  CONSUMER_DEAD_LETTER: 500,
}

export const WRITE_OPS: ReadonlySet<string> = new Set([
  'project.setScope',
  'mission.updateGoal', 'mission.close',
  'plan.write', 'plan.approve',
  'task.create', 'task.approve', 'task.ready', 'task.assign', 'task.submit', 'task.block',
  'task.failed', 'task.bind_exploration', 'task.reopen', 'task.cancel', 'task.qaAccept', 'task.qaReject', 'task.qa_attempt',
  'asset.upsert', 'asset.link', 'graph.delete',
  'finding.upsert', 'finding.updateStatus',
  'board.post',
  'memory.add', 'memory.update', 'memory.remove',
  'trace.record', 'report.write',
  'meeting.convene', 'meeting.brief', 'meeting.phase', 'meeting.close',
  'exploration.next', 'exploration.mark', 'exploration.refresh', 'exploration.finish', 'exploration.account',
  'runtime.pause', 'runtime.resume', 'runtime.deadline', 'recovery.update', 'recovery.answer',
  'agent.stop', 'config.set',
  'automation.upsert', 'automation.toggle', 'automation.fire',
  'chat.send', 'chat.stop', 'chat.clear',
])

export const ROLE_LABEL: Record<string, string> = {
  human: '人类',
  commander: '总指挥',
  staff: '参谋',
  specialist: '专员',
  qa: 'QA',
  system: '系统',
}
