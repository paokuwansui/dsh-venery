import { createHash } from 'node:crypto'

import type {
  AgentAuditResponse, AgentAuditRun, AgentAuditTask, AgentRunTranscriptResponse,
  AuditLifecycleItem, AgentTranscriptEntry, AgentRunLaunchMeta, ArtifactReadResponse,
} from '../../shared/audit-types.js'
import type { AnyEvent } from '../contracts/events.js'
import type { ServiceEnv } from './types.js'
import { obj, str, int } from '../validation/v.js'
import { requireAgent, tasksOfMission } from '../domain/queries.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import { validation } from '../contracts/errors.js'

const AuditSchema = obj({ agentId: str({ min: 1, max: 120 }) })
const TranscriptSchema = obj({ runId: str({ min: 1, max: 120 }) })
const ArtifactSchema = obj({ path: str({ min: 1, max: 200 }), maxBytes: int({ min: 1, max: 2_000_000 }).default(500_000) })

function rec(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

function text(value: unknown, max = 4000): string {
  return (typeof value === 'string' ? value : '').slice(0, max)
}

function eventSummary(event: AnyEvent): { kind: AuditLifecycleItem['kind']; title: string; detail: string; status: AuditLifecycleItem['status'] } | null {
  const p = rec(event.payload) ?? {}
  switch (event.type) {
    case 'task.assigned': return { kind: 'task-assigned', title: 'Task 已派发', detail: text(p.owner), status: 'info' }
    case 'task.created': { const task = rec(p.task) ?? {}; return { kind: 'task-created', title: 'Task 已创建', detail: text(task.title, 500), status: 'info' } }
    case 'plan.proposed': return { kind: 'plan', title: '参谋提交计划', detail: text(rec(p.plan)?.summary, 2000), status: 'info' }
    case 'plan.approved': return { kind: 'plan', title: '计划已批准', detail: text(p.approvedBy), status: 'success' }
    case 'plan.superseded': return { kind: 'plan', title: '计划已废止', detail: text(p.reason), status: 'warn' }
    case 'task.submitted': return { kind: 'task-submitted', title: 'Task 已提交', detail: text(p.summary), status: 'info' }
    case 'task.accepted': return { kind: 'task-accepted', title: 'QA 通过', detail: text(p.note), status: 'success' }
    case 'task.rejected': return { kind: 'task-rejected', title: 'QA 驳回', detail: text(p.reason), status: 'error' }
    case 'task.blocked': return { kind: 'task-blocked', title: 'Task 阻塞', detail: text(p.reason), status: 'warn' }
    case 'task.reopened': return { kind: 'task-reopened', title: 'Task 重开', detail: text(p.reason), status: 'info' }
    case 'task.canceled': return { kind: 'task-canceled', title: 'Task 取消', detail: text(p.reason), status: 'warn' }
    case 'task.failed': return { kind: 'task-failed', title: 'Task 失败', detail: text(p.reason), status: 'error' }
    case 'task.qa_attempted': return { kind: 'task-qa-attempted', title: 'QA 复核', detail: text(p.error), status: 'warn' }
    case 'agent.offboarded': return { kind: 'agent-offboarded', title: '专员已离岗', detail: '', status: 'warn' }
    case 'agent.run.started': return { kind: 'run-started', title: '运行开始', detail: text(p.taskId), status: 'info' }
    case 'agent.run.completed': return { kind: 'run-completed', title: '运行完成', detail: text(p.text, 2000), status: 'success' }
    case 'agent.run.failed': return { kind: 'run-failed', title: '运行失败', detail: text(p.error), status: 'error' }
    case 'agent.run.timeout': return { kind: 'run-timeout', title: '运行超时', detail: `${String(p.timeoutMs ?? '')}ms`, status: 'error' }
    case 'command.finished': return { kind: 'command', title: '执行命令', detail: text(p.command ?? p.commandId), status: p.exitCode === 0 ? 'success' : 'error' }
    case 'trace.recorded': {
      const trace = rec(p.trace) ?? {}
      return { kind: 'trace', title: text(trace.title, 300), detail: text(trace.detail), status: 'info' }
    }
    case 'board.posted': {
      const entry = rec(p.entry) ?? {}
      return { kind: 'board', title: '看板', detail: `${text(entry.summary, 500)} ${text(entry.detail, 1500)}`.trim(), status: 'info' }
    }
    case 'vuln.created':
    case 'vuln.updated': {
      const finding = rec(p.finding) ?? {}
      return { kind: 'finding', title: `${event.type === 'vuln.created' ? '发现漏洞' : '更新漏洞'}：${text(finding.title, 200)}`, detail: text(finding.description, 2000), status: 'info' }
    }
    case 'node.created':
    case 'node.updated':
    case 'edge.created': {
      const asset = rec(p.asset) ?? rec(rec(p.node) ?? {})
      return { kind: 'asset', title: '资产记录', detail: text(asset?.value ?? asset?.label, 1000), status: 'info' }
    }
    case 'handoff.created': {
      const handoff = rec(p.handoff) ?? {}
      return { kind: 'handoff', title: '交接', detail: text(handoff.summary, 2000), status: 'info' }
    }
    default: return null
  }
}

export class AuditIndex {
  private events: readonly AnyEvent[] = []
  private processedCount = 0
  byAgent = new Map<string, AnyEvent[]>()
  commandById = new Map<string, AnyEvent[]>()
  constructor(private readonly owner: AgentAuditService) {}
  sync(all: readonly AnyEvent[]): void {
    this.events = all
    for (let i = this.processedCount; i < all.length; i++) {
      const event = all[i]
      if (event === undefined) continue
      const p = rec(event.payload) ?? {}
      const taskId = typeof p.taskId === 'string' ? p.taskId : undefined
      const runId = typeof p.runId === 'string' ? p.runId : undefined
      const agentId = event.actor?.kind === 'specialist' ? event.actor.id : undefined
      if (agentId !== undefined) this.push(this.byAgent, agentId, event)
      if (runId !== undefined) this.push(this.byAgent, runId, event)
      if (taskId !== undefined) this.push(this.byAgent, taskId, event)
      if (event.type === 'command.started' || event.type === 'command.finished') {
        const commandId = typeof p.commandId === 'string' ? p.commandId : ''
        if (commandId.length > 0) this.push(this.commandById, commandId, event)
      }
    }
    this.processedCount = all.length
    void this.owner
  }
  private push(map: Map<string, AnyEvent[]>, key: string, event: AnyEvent): void {
    const list = map.get(key) ?? []
    if (!list.includes(event)) list.push(event)
    map.set(key, list)
  }
  all(): readonly AnyEvent[] { return this.events }
}

export class AgentAuditService {
  private readonly env: ServiceEnv
  private readonly index = new AuditIndex(this)

  constructor(env: ServiceEnv) { this.env = env }

  register(): void {
    this.env.bus.register({
      op: 'agent.audit', capability: 'mission.read', write: false, schema: AuditSchema,
      execute: async (ctx) => this.audit(ctx.payload.agentId),
    })
    this.env.bus.register({
      op: 'agent.run.transcript', capability: 'mission.read', write: false, schema: TranscriptSchema,
      execute: async (ctx) => this.transcript(ctx.payload.runId),
    })
    this.env.bus.register({
      op: 'artifact.read', capability: 'mission.read', write: false, schema: ArtifactSchema,
      execute: async (ctx) => this.artifact(ctx.payload.path, ctx.payload.maxBytes),
    })
  }

  private async audit(agentId: string): Promise<{ data: AgentAuditResponse; events: [] }> {
    const state = this.env.store.state
    const agent = requireAgent(state, agentId)
    this.index.sync(this.env.store.historyEvents())
    const events = this.index.all()
    const agentEvents = events.filter((event) => {
      const p = rec(event.payload) ?? {}
      return event.actor?.id === agentId || p.agentId === agentId || p.owner === agentId
    })
    const created = events.find((event) => event.type === 'agent.upserted' && rec(event.payload)?.agent !== undefined && rec(rec(event.payload)?.agent)?.id === agentId)
    const createdAgent = rec(rec(created?.payload)?.agent) ?? {}
    const roleKey = agent.role === 'specialist' ? canonicalSpecialistRole(agent.skills[0] ?? agent.role) ?? null : null
    const runs = [...state.runs.values()].filter((run) => run.agentId === agentId).sort((a, b) => a.startedAt - b.startedAt)
    const taskIds = new Set<string>()
    for (const task of state.tasks.values()) {
      if (task.owner === agentId || task.lastRejectionReason === undefined && task.owner === agentId) taskIds.add(task.id)
      if (task.owner === agentId || (agent.lastTaskId !== null && task.id === agent.lastTaskId) || (agent.currentTaskId !== null && task.id === agent.currentTaskId)) taskIds.add(task.id)
    }
    for (const event of events) {
      const p = rec(event.payload) ?? {}
      if (event.type === 'task.assigned' && p.owner === agentId && typeof p.taskId === 'string') taskIds.add(p.taskId)
      if (event.type === 'agent.run.started' && event.actor?.id === agentId && typeof p.taskId === 'string') taskIds.add(p.taskId)
      if (event.actor?.id === agentId && typeof p.taskId === 'string') taskIds.add(p.taskId)
      if (event.type === 'task.created' && event.actor?.id === agentId) {
        const task = rec(p.task)
        if (typeof task?.id === 'string') taskIds.add(task.id)
      }
    }
    const tasks: AgentAuditTask[] = [...taskIds].map((id) => state.tasks.get(id)).filter((task): task is NonNullable<typeof task> => task !== undefined).map((task) => ({
      id: task.id, title: task.title, role: task.role, status: task.status, planId: task.planId, goal: task.goal,
      acceptance: task.acceptance, evidence: task.evidence, blockedReason: task.blockedReason, reworkOf: task.reworkOf,
      reworkDepth: task.reworkDepth, createdAt: task.createdAt, updatedAt: task.updatedAt,
    })).sort((a, b) => a.createdAt - b.createdAt)
    const auditRuns: AgentAuditRun[] = []
    for (const run of runs) {
      const meta = run.artifact
      let hasTranscript = meta?.transcriptPath !== undefined
      let bytes = meta?.transcriptBytes ?? 0
      if (!hasTranscript) {
        const stat = await this.env.blobs.stat(`runs/${run.runId}.transcript.jsonl`).catch(() => ({ exists: false, bytes: 0 }))
        hasTranscript = stat.exists
        bytes = stat.bytes
      }
      auditRuns.push({
        runId: run.runId, taskId: run.taskId, role: run.role, modelTier: run.modelTier, status: run.status,
        startedAt: run.startedAt, endedAt: run.endedAt, durationMs: run.endedAt === null ? null : run.endedAt - run.startedAt,
        usage: run.usage, finalText: run.text, hasTranscript,
        transcriptComplete: meta?.complete ?? run.status !== 'running',
        transcriptEntries: meta?.transcriptEntries ?? -1, transcriptBytes: bytes,
        launchPath: meta?.launchPath ?? null, transcriptPath: meta?.transcriptPath ?? (hasTranscript ? `runs/${run.runId}.transcript.jsonl` : null),
      })
    }
    const lifecycle: AuditLifecycleItem[] = []
    for (const event of events) {
      if (!this.eventBelongsToAgent(event, agentId, taskIds)) continue
      const summary = eventSummary(event)
      if (summary === null) continue
      const p = rec(event.payload) ?? {}
      lifecycle.push({
        id: `life:${event.seq}:${event.eventId}`, seq: event.seq, ts: event.occurredAt, ...summary,
        ...(typeof p.taskId === 'string' ? { taskId: p.taskId } : {}),
        ...(typeof p.runId === 'string' ? { runId: p.runId } : {}),
        ...(typeof p.commandId === 'string' ? { commandId: p.commandId } : {}),
        ...(typeof p.command === 'string' ? { command: p.command } : {}),
        ...(typeof p.purpose === 'string' ? { purpose: p.purpose } : {}),
        ...(typeof p.exitCode === 'number' || p.exitCode === null ? { exitCode: p.exitCode as number | null } : {}),
        ...(typeof p.durationMs === 'number' ? { durationMs: p.durationMs } : {}),
        ...(typeof p.outputPath === 'string' ? { outputPath: p.outputPath } : {}),
      })
    }
    lifecycle.sort((a, b) => a.ts - b.ts || a.seq - b.seq)
    const commandIds = new Set(lifecycle.filter((item) => item.kind === 'command' && item.commandId !== undefined).map((item) => item.commandId as string))
    const traceCount = lifecycle.filter((item) => item.kind === 'trace').length
    const boardCount = lifecycle.filter((item) => item.kind === 'board').length
    const findingCount = lifecycle.filter((item) => item.kind === 'finding').length
    const tokenInput = auditRuns.reduce((sum, run) => sum + run.usage.input, 0)
    const tokenOutput = auditRuns.reduce((sum, run) => sum + run.usage.output, 0)
    const cacheRead = auditRuns.reduce((sum, run) => sum + run.usage.cacheRead, 0)
    const cacheWrite = auditRuns.reduce((sum, run) => sum + run.usage.cacheWrite, 0)
    const allTimes = [agent.createdAt, ...auditRuns.map((run) => run.startedAt), ...tasks.map((task) => task.createdAt), ...lifecycle.map((item) => item.ts)].filter((value): value is number => typeof value === 'number')
    const full = auditRuns.length > 0 && auditRuns.every((run) => run.hasTranscript && run.transcriptComplete)
    const partial = auditRuns.some((run) => run.hasTranscript)
    const data: AgentAuditResponse = {
      schemaVersion: 1, generatedAt: this.env.clock.now(), projectId: this.env.store.projectId, missionId: this.env.store.missionId,
      agent: {
        id: agent.id, name: agent.name, role: agent.role, roleKey, status: agent.status, core: agent.core,
        skills: [...agent.skills], mcp: [...agent.mcp], modelTier: agent.modelTier, prompt: agent.prompt,
        createdAt: agent.createdAt, updatedAt: agent.updatedAt,
        createdBy: created === undefined ? null : { kind: created.actor.kind, name: created.actor.name },
        createdSeq: created?.seq ?? null, lastTaskId: agent.lastTaskId, currentTaskId: agent.currentTaskId,
      },
      tasks, runs: auditRuns, lifecycle,
      stats: {
        runCount: auditRuns.length, commandCount: commandIds.size, traceCount, boardCount, findingCount,
        tokenInput, tokenOutput, cacheRead, cacheWrite,
        firstAt: allTimes.length === 0 ? null : Math.min(...allTimes),
        lastAt: allTimes.length === 0 ? null : Math.max(...allTimes),
      },
      transcriptCoverage: full ? 'full' : partial ? 'partial' : 'none',
    }
    void createdAgent
    return { data, events: [] }
  }

  private eventBelongsToAgent(event: AnyEvent, agentId: string, taskIds: Set<string>): boolean {
    const p = rec(event.payload) ?? {}
    if (event.actor?.id === agentId) return true
    if (p.agentId === agentId || p.owner === agentId) return true
    if (typeof p.taskId === 'string' && taskIds.has(p.taskId)) return true
    if (event.type === 'command.finished') {
      const command = this.env.store.state.commands.get(String(p.commandId ?? ''))
      return command?.agentId === agentId
    }
    return false
  }

  private async transcript(runId: string): Promise<{ data: AgentRunTranscriptResponse; events: [] }> {
    const state = this.env.store.state
    const run = state.runs.get(runId)
    if (run === undefined) throw validation(`运行不存在：${runId}`)
    let launch: AgentRunLaunchMeta | null = null
    try {
      const launchBuffer = await this.env.blobs.read(`runs/${runId}.launch.json`)
      launch = JSON.parse(launchBuffer.toString('utf8')) as AgentRunLaunchMeta
    } catch { launch = null }
    let entries: AgentTranscriptEntry[] = []
    let bytes = 0
    let complete = run.artifact?.complete ?? run.status !== 'running'
    try {
      const buffer = await this.env.blobs.read(`runs/${runId}.transcript.jsonl`)
      bytes = buffer.byteLength
      for (const [index, line] of buffer.toString('utf8').split('\n').entries()) {
        if (line.trim().length === 0) continue
        try {
          const entry = JSON.parse(line) as AgentTranscriptEntry
          entries.push({ ...entry, id: entry.id ?? `${runId}:${index + 1}` })
        } catch {
          this.env.log('warn', 'skip malformed transcript line', { runId, line: index + 1 })
          complete = false
        }
      }
    } catch { entries = [] }
    return {
      data: {
        schemaVersion: 1, runId, agentId: run.agentId, taskId: run.taskId, launch, entries, complete,
        sha256: run.artifact?.transcriptSha256 ?? null, bytes,
      }, events: [],
    }
  }

  private async artifact(path: string, maxBytes: number): Promise<{ data: ArtifactReadResponse; events: [] }> {
    if (!/^artifacts\/[A-Za-z0-9._-]+$/.test(path)) throw validation('只允许读取 artifacts/ 下的文件')
    const buffer = await this.env.blobs.read(path)
    const truncated = buffer.byteLength > maxBytes
    return {
      data: {
        path, text: buffer.subarray(0, maxBytes).toString('utf8'), bytes: buffer.byteLength, truncated,
        sha256: createHash('sha256').update(buffer).digest('hex'),
      }, events: [],
    }
  }
}
