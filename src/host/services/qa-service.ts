/** QA service: evidence-checked acceptance, rejection, and bounded Rework. */

import type { Finding, Task, TaskEvidence } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str } from '../validation/v.js'
import { assertEvidenceReferences, assertTaskStatus, requireTask } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import type { TaskService } from './task-service.js'

const AcceptSchema = obj({
  taskId: str({ min: 1 }),
  note: str({ max: 2000 }).default(''),
})

const RejectSchema = obj({
  taskId: str({ min: 1 }),
  reason: str({ min: 1, max: 2000 }),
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
        assertEvidenceReferences(state, task.evidence)
        const findings: Finding[] = task.evidence.vulnIds
          .map((id) => state.findings.get(id))
          .filter((finding): finding is Finding => finding !== undefined)
        for (const finding of findings) {
          if ((finding.severity === 'high' || finding.severity === 'critical') && finding.commandIds.length === 0) {
            throw validation(`高危漏洞 ${finding.id} 缺少 commandId 证据，不能通过`, { findingId: finding.id })
          }
          if (finding.status !== 'open' && finding.status !== 'verified') {
            throw validation(`漏洞 ${finding.id} 状态为 ${finding.status}，不能升级为 verified`)
          }
        }
        const events: UnsequencedEvent[] = [{
          type: 'task.accepted',
          payload: { taskId: task.id, by: ctx.actor.name, note: ctx.payload.note, acceptedAt: ctx.now },
          actor: ctx.actor,
        }]
        for (const finding of findings) {
          events.push({
            type: 'vuln.updated',
            payload: { finding: { ...finding, status: 'verified', updatedAt: ctx.now } },
            actor: { kind: 'system', id: 'system', name: 'system', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
          })
        }
        return { data: { task: { ...task, status: 'passed' }, verifiedFindingIds: findings.map((finding) => finding.id) }, events }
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
        if (task.reworkDepth >= MAX_REWORK_DEPTH) {
          return {
            data: rejectResult({ task: { ...task, status: 'failed' }, rework: null, escalated: true }),
            events: [{
              type: 'task.rejected',
              payload: { taskId: task.id, by: ctx.actor.name, reason: ctx.payload.reason, reworkTaskId: null },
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
                payload: { reason: `返工超过 ${MAX_REWORK_DEPTH} 层：Task ${task.id}`, agenda: ctx.payload.reason },
                idempotencyKey: `sys:meeting:rework-limit:${task.id}`,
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
        }, ctx.now)
        return {
          data: rejectResult({ task: { ...task, status: 'failed' }, rework: rework.task, escalated: false }),
          events: [
            {
              type: 'task.rejected',
              payload: { taskId: task.id, by: ctx.actor.name, reason: ctx.payload.reason, reworkTaskId: rework.task.id },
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
