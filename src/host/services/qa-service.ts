/** QA service: evidence-checked acceptance, rejection, and bounded Rework. */

import type { Finding, Task, TaskEvidence } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { arr, bool, obj, oneOf, str } from '../validation/v.js'
import { assertEvidenceReferences, assertTaskStatus, requireTask } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import type { TaskService } from './task-service.js'

const AcceptSchema = obj({
  taskId: str({ min: 1 }),
  note: str({ max: 2000 }).default(''),
  outcome: oneOf(['completed', 'unobtainable'] as const).default('completed'),
})

const RejectSchema = obj({
  taskId: str({ min: 1 }),
  reason: str({ min: 1, max: 2000 }),
  requiredEvidence: arr(str({ min: 1, max: 500 }), { max: 10 }).default([]),
  suggestedRole: str({ max: 40 }).optional(),
  recoverableBySameRole: bool().default(true),
})

const EvidenceSchema = obj({ taskId: str({ min: 1 }) })

export const MAX_REWORK_DEPTH = 2

export interface RejectResult {
  task: Task
  rework: Task | null
  escalated: boolean
}

function rejectResult(value: RejectResult): RejectResult {
  return value
}

export class QaService {
  private readonly env: ServiceEnv
  private readonly tasks: TaskService

  constructor(env: ServiceEnv, tasks: TaskService) {
    this.env = env
    this.tasks = tasks
  }

  register(): void {
    this.env.bus.register({
      op: 'task.qaAccept',
      capability: 'task.qaAccept',
      write: true,
      schema: AcceptSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const task = requireTask(state, ctx.payload.taskId)
        assertTaskStatus(task, ['review'], '通过验收')
        if (ctx.actor.kind !== 'qa') throw validation('只有 QA 可以通过验收')
        if (ctx.actor.taskId !== task.id) throw conflict('QA 只能验收当前绑定的 Task')
        if (ctx.payload.outcome === 'unobtainable' && ctx.payload.note.trim().length === 0) {
          throw validation('以“无法完成/目标不可达”通过时，必须在 note 中写明证据依据和不可达原因')
        }
        assertEvidenceReferences(state, task.evidence)
        const findings: Finding[] = task.evidence.vulnIds
          .map((id) => state.findings.get(id))
          .filter((finding): finding is Finding => finding !== undefined)
        for (const finding of findings) {
          const commandOwned = finding.commandIds.some((commandId) => state.commands.get(commandId)?.taskId === task.id)
          if (!task.assetIds.includes(finding.assetId) && !commandOwned) {
            throw validation(`漏洞 ${finding.id} 不属于当前 Task`, { findingId: finding.id })
          }
          if ((finding.severity === 'high' || finding.severity === 'critical') && finding.commandIds.length === 0) {
            throw validation(`高危漏洞 ${finding.id} 缺少 commandId 证据，不能通过`, { findingId: finding.id })
          }
          if (finding.status !== 'open' && finding.status !== 'verified') {
            throw validation(`漏洞 ${finding.id} 状态为 ${finding.status}，不能升级为 verified`)
          }
        }
        const events: UnsequencedEvent[] = [{
          type: 'task.accepted',
          payload: { taskId: task.id, by: ctx.actor.name, note: ctx.payload.note, acceptedAt: ctx.now, outcome: ctx.payload.outcome },
          actor: ctx.actor,
        }]
        const edge = task.explorationEdgeId === null ? undefined : state.exploration?.edges.find((candidate) => candidate.id === task.explorationEdgeId)
        const action = edge?.action ?? ''
        const canPromote = ctx.payload.outcome === 'completed' && (task.role === 'exploit' || (!['cve_lookup', 'js_audit', 'evidence_report'].includes(action) && !['recon', 'report', 'reverse'].includes(task.role)))
        for (const finding of findings) {
          if (!canPromote) continue
          events.push({
            type: 'vuln.updated',
            payload: { finding: { ...finding, status: 'verified', updatedAt: ctx.now } },
            actor: { kind: 'system', id: 'system', name: 'system', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
          })
        }
        return { data: { task: { ...task, status: 'passed' }, verifiedFindingIds: canPromote ? findings.map((finding) => finding.id) : [] }, events }
      },
    })

    this.env.bus.register({
      op: 'task.qaReject',
      capability: 'task.qaReject',
      write: true,
      schema: RejectSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const task = requireTask(state, ctx.payload.taskId)
        assertTaskStatus(task, ['review'], '驳回')
        if (ctx.actor.kind !== 'qa') throw validation('只有 QA 可以驳回')
        if (ctx.actor.taskId !== task.id) throw conflict('QA 只能驳回当前绑定的 Task')
        if (ctx.payload.reason.trim().length === 0) throw validation('驳回必须给出缺口原因')
        const maxRework = this.env.settings.get().agents.maxReworkDepth
        const parent = task.reworkOf === null ? undefined : state.tasks.get(task.reworkOf)
        const sameRejection = parent?.lastRejectionReason === ctx.payload.reason
        const sameEvidence = parent !== undefined && JSON.stringify(parent.evidence) === JSON.stringify(task.evidence)
        const noProgress = sameRejection && sameEvidence
        const notRecoverable = ctx.payload.recoverableBySameRole === false
        if (!notRecoverable && task.reworkDepth < maxRework && !noProgress && ctx.payload.requiredEvidence.length === 0) {
          throw validation('返工必须指出具体错误/疏漏，并至少列出 1 条成功条件（requiredEvidence）；无法给出成功条件时，请改为无法完成通过')
        }
        if (task.reworkDepth >= maxRework || noProgress || notRecoverable) {
          const escalationReason = task.reworkDepth >= maxRework
            ? `返工超过 ${maxRework} 层：Task ${task.id}`
            : noProgress ? `检测到无进展返工：Task ${task.id}` : `QA 判定当前角色无法补足证据：Task ${task.id}`
          return {
            data: rejectResult({ task: { ...task, status: 'failed' }, rework: null, escalated: true }),
            events: [{
              type: 'task.rejected',
              payload: { taskId: task.id, by: ctx.actor.name, reason: ctx.payload.reason, reworkTaskId: null, requiredEvidence: ctx.payload.requiredEvidence, suggestedRole: ctx.payload.suggestedRole ?? null, recoverableBySameRole: ctx.payload.recoverableBySameRole, escalated: true },
              actor: ctx.actor,
            }],
            after: async () => {
              const system = {
                kind: 'system' as const,
                id: 'system',
                name: 'system',
                projectId: this.env.store.projectId,
                missionId: this.env.store.missionId,
              }
              await this.env.bus.dispatch('meeting.convene', {
                actor: system,
                projectId: this.env.store.projectId,
                missionId: this.env.store.missionId,
                payload: { reason: escalationReason, agenda: ctx.payload.reason },
                idempotencyKey: `sys:meeting:rework-limit:${task.id}:${task.reworkDepth}`,
              }).catch(() => undefined)
            },
          }
        }
        const rework = this.tasks.buildReworkEvents(task, {
          kind: 'system',
          id: 'system',
          name: 'system',
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
        }, ctx.now, ctx.payload.reason, ctx.payload.requiredEvidence, ctx.payload.suggestedRole ?? null)
        return {
          data: rejectResult({ task: { ...task, status: 'failed' }, rework: rework.task, escalated: false }),
          events: [
            {
              type: 'task.rejected',
              payload: { taskId: task.id, by: ctx.actor.name, reason: ctx.payload.reason, reworkTaskId: rework.task.id, requiredEvidence: ctx.payload.requiredEvidence, suggestedRole: ctx.payload.suggestedRole ?? null, recoverableBySameRole: ctx.payload.recoverableBySameRole, escalated: false },
              actor: ctx.actor,
            },
            ...rework.events,
          ],
        }
      },
    })

    this.env.bus.register({
      op: 'task.evidence',
      capability: 'mission.read',
      write: false,
      schema: EvidenceSchema,
      execute: async (ctx) => {
        const task = requireTask(this.env.store.state, ctx.payload.taskId)
        return { data: this.evidenceView(task, task.evidence), events: [] }
      },
    })
  }

  evidenceView(task: Task, evidence: TaskEvidence): {
    taskId: string
    taskStatus: string
    acceptance: string
    evidence: TaskEvidence
    commands: Array<{ id: string; command: string; purpose: string; exitCode: number | null; durationMs: number; outputPath: string }>
    assets: Array<{ id: string; kind: string; value: string }>
    findings: Finding[]
    traces: Array<{ id: string; kind: string; title: string; ts: number }>
  } {
    const state = this.env.store.state
    return {
      taskId: task.id,
      taskStatus: task.status,
      acceptance: task.acceptance,
      evidence,
      commands: evidence.commandIds
        .map((id) => state.commands.get(id))
        .filter((command): command is NonNullable<typeof command> => command !== undefined)
        .map((command) => ({
          id: command.id,
          command: command.command,
          purpose: command.purpose,
          exitCode: command.exitCode,
          durationMs: command.durationMs,
          outputPath: command.outputPath,
        })),
      assets: evidence.nodeIds
        .map((id) => state.assets.get(id))
        .filter((asset): asset is NonNullable<typeof asset> => asset !== undefined)
        .map((asset) => ({ id: asset.id, kind: asset.kind, value: asset.value })),
      findings: evidence.vulnIds
        .map((id) => state.findings.get(id))
        .filter((finding): finding is Finding => finding !== undefined),
      traces: state.traces
        .filter((trace) => trace.taskId === task.id || (trace.refs.taskIds?.includes(task.id) ?? false))
        .slice(-20)
        .map((trace) => ({ id: trace.id, kind: trace.kind, title: trace.title, ts: trace.ts })),
    }
  }
}
