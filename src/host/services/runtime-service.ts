/** Runtime control: pause, resume, deadline. All changes are events. */

import type { RecoveryPhase, RecoveryState, Task } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { bool, int, obj, oneOf, str, stringArray } from '../validation/v.js'
import { allDeliverableChainsResolved, requireMission, tasksOfMission } from '../domain/queries.js'
import { dependenciesSatisfied } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import { RECOVERY_PHASES, defaultRecoveryState, recoveryState } from '../domain/recovery.js'

const PauseSchema = obj({ reason: str({ max: 300 }).default('human_pause') })
const ResumeSchema = obj({})
const DeadlineSchema = obj({ deadline: int({ min: 0 }).nullable().default(null) })
const RecoveryPhaseSchema = oneOf(RECOVERY_PHASES as unknown as readonly RecoveryPhase[])
const RecoveryUpdateSchema = obj({
  marker: oneOf([0, 1] as const).optional(),
  phase: RecoveryPhaseSchema.optional(),
  armedAt: int({ min: 0 }).nullable().optional(),
  checkRunId: str({ max: 200 }).nullable().optional(),
  checkCount: int({ min: 0, max: 1000 }).optional(),
  lastCheckAt: int({ min: 0 }).nullable().optional(),
  lastDecision: str({ max: 4000 }).optional(),
  allHandsRequested: bool().optional(),
  meetingId: str({ max: 200 }).nullable().optional(),
  meetingRound: int({ min: 0, max: 1000 }).optional(),
  waitingForHuman: bool().optional(),
  lastDecisionAt: int({ min: 0 }).nullable().optional(),
})
const RecoveryAnswerSchema = obj({
  decision: oneOf(['finished', 'not_finished', 'waiting_human'] as const),
  summary: str({ max: 4000 }).default(''),
  allHandsRequested: bool().default(false),
  stuckPoints: stringArray({ max: 40 }).default([]),
})

export class RuntimeService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'runtime.pause',
      capability: 'runtime.pause',
      write: true,
      schema: PauseSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        requireMission(state)
        const system = {
          kind: 'system' as const,
          id: 'system',
          name: 'runtime',
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
        }
        const events: UnsequencedEvent[] = [{
          type: 'runtime.paused',
          payload: { reason: ctx.payload.reason, pausedAt: ctx.now },
          actor: ctx.actor,
        }]
        for (const task of tasksOfMission(state)) {
          if (task.status !== 'running') continue
          events.push({
            type: 'task.blocked',
            payload: { taskId: task.id, reason: 'paused', pausedFromStatus: 'running' },
            actor: system,
          })
        }
        return {
          data: { paused: true, blockedTasks: events.length - 1 },
          events,
          after: async () => {
            this.env.hooks.abortAllRuns('paused')
            this.env.hooks.schedule()
          },
        }
      },
    })

    this.env.bus.register({
      op: 'runtime.resume',
      capability: 'runtime.resume',
      write: true,
      schema: ResumeSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        if (state.runtime.status === 'deadline' || (state.runtime.deadline !== null && ctx.now >= state.runtime.deadline)) {
          throw conflict('已到截止时间：拒绝继续，请先设置新的截止时间')
        }
        if (state.runtime.status !== 'paused') throw conflict('团队未暂停')
        if (mission.status === 'done') throw conflict('Mission 已结束')
        const system = {
          kind: 'system' as const,
          id: 'system',
          name: 'runtime',
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
        }
        const events: UnsequencedEvent[] = [{
          type: 'runtime.resumed',
          payload: { resumedAt: ctx.now },
          actor: ctx.actor,
        }]
        const paused = tasksOfMission(state).filter((task) => task.status === 'blocked' && task.blockedReason === 'paused')
        for (const task of paused) {
          events.push({
            type: 'task.reopened',
            payload: { taskId: task.id, by: ctx.actor.name, reason: 'resume' },
            actor: system,
          })
        }
        const reopened = new Map<string, Task>(paused.map((task) => [task.id, { ...task, status: 'approved', blockedReason: null, pausedFromStatus: null }]))
        for (const task of reopened.values()) {
          if (dependenciesSatisfied(state, task)) {
            events.push({ type: 'task.ready', payload: { taskId: task.id }, actor: system })
          }
        }
        return {
          data: { resumed: true, reopenedTasks: paused.length },
          events,
          after: async () => {
            this.env.hooks.schedule()
          },
        }
      },
    })

    this.env.bus.register({
      op: 'runtime.deadline',
      capability: 'runtime.deadline',
      write: true,
      schema: DeadlineSchema,
      execute: async (ctx) => {
        requireMission(this.env.store.state)
        if (ctx.payload.deadline !== null && ctx.payload.deadline <= ctx.now) {
          throw validation('截止时间必须晚于当前时间')
        }
        const events: UnsequencedEvent[] = [{
          type: 'runtime.deadline_set',
          payload: { deadline: ctx.payload.deadline },
          actor: ctx.actor,
        }]
        if (this.env.store.state.runtime.status === 'deadline' && ctx.payload.deadline !== null) {
          events.push({ type: 'runtime.resumed', payload: { resumedAt: ctx.now }, actor: ctx.actor })
          const paused = tasksOfMission(this.env.store.state).filter((task) => task.status === 'blocked' && task.blockedReason === 'paused')
          for (const task of paused) {
            events.push({ type: 'task.reopened', payload: { taskId: task.id, by: ctx.actor.name, reason: 'resume-deadline' }, actor: ctx.actor })
            if (dependenciesSatisfied(this.env.store.state, { ...task, status: 'approved', blockedReason: null, pausedFromStatus: null })) {
              events.push({ type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor })
            }
          }
        }
        return {
          data: { deadline: ctx.payload.deadline },
          events,
          after: async () => {
            this.env.hooks.schedule()
          },
        }
      },
    })

    this.env.bus.register({
      op: 'recovery.update',
      capability: 'recovery.update',
      write: true,
      schema: RecoveryUpdateSchema,
      execute: async (ctx) => {
        const current = recoveryState(this.env.store.state)
        const payload = ctx.payload as unknown as Partial<RecoveryState>
        const next: RecoveryState = {
          ...current,
          ...(payload.marker === undefined ? {} : { marker: payload.marker }),
          ...(payload.phase === undefined ? {} : { phase: payload.phase }),
          ...(payload.armedAt === undefined ? {} : { armedAt: payload.armedAt }),
          ...(payload.checkRunId === undefined ? {} : { checkRunId: payload.checkRunId }),
          ...(payload.checkCount === undefined ? {} : { checkCount: payload.checkCount }),
          ...(payload.lastCheckAt === undefined ? {} : { lastCheckAt: payload.lastCheckAt }),
          ...(payload.lastDecision === undefined ? {} : { lastDecision: payload.lastDecision }),
          ...(payload.allHandsRequested === undefined ? {} : { allHandsRequested: payload.allHandsRequested }),
          ...(payload.meetingId === undefined ? {} : { meetingId: payload.meetingId }),
          ...(payload.meetingRound === undefined ? {} : { meetingRound: payload.meetingRound }),
          ...(payload.waitingForHuman === undefined ? {} : { waitingForHuman: payload.waitingForHuman }),
          ...(payload.lastDecisionAt === undefined ? {} : { lastDecisionAt: payload.lastDecisionAt }),
        }
        return {
          data: next,
          events: [{ type: 'runtime.recovery', payload: { recovery: next }, actor: ctx.actor }],
          after: async () => { this.env.hooks.schedule() },
        }
      },
    })

    this.env.bus.register({
      op: 'recovery.answer',
      capability: 'recovery.answer',
      write: true,
      schema: RecoveryAnswerSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        requireMission(state)
        const current = recoveryState(state)
        if (current.marker !== 1 || current.phase !== 'commander_check') {
          throw conflict('当前不在总指挥恢复检查阶段')
        }
        if (ctx.payload.decision === 'finished' && (state.exploration?.goal.status !== 'reached' || !allDeliverableChainsResolved(state))) {
          throw conflict('目标尚未达成或仍有 Task 未通过验收，不能标记完成；请继续或请求人类决定')
        }
        const base = {
          ...current,
          lastDecision: ctx.payload.summary,
          allHandsRequested: ctx.payload.allHandsRequested,
          lastDecisionAt: ctx.now,
        }
        let next: RecoveryState
        if (ctx.payload.decision === 'finished') {
          next = { ...base, marker: 0, phase: 'idle', waitingForHuman: false }
        } else if (ctx.payload.decision === 'waiting_human') {
          next = { ...base, phase: 'waiting_human', waitingForHuman: true }
        } else {
          next = { ...base, phase: 'commander_answered' }
        }
        return {
          data: next,
          events: [{ type: 'runtime.recovery', payload: { recovery: next }, actor: ctx.actor }],
          after: async () => { this.env.hooks.schedule() },
        }
      },
    })
  }
}
