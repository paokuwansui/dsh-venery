/** Runtime control: pause, resume, deadline. All changes are events. */

import type { Task } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str, int } from '../validation/v.js'
import { requireMission, tasksOfMission } from '../domain/queries.js'
import { dependenciesSatisfied } from '../domain/queries.js'
import { conflict, validation } from '../contracts/errors.js'
import type { UnsequencedEvent } from '../contracts/events.js'

const PauseSchema = obj({ reason: str({ max: 300 }).default('human_pause') })
const ResumeSchema = obj({})
const DeadlineSchema = obj({ deadline: int({ min: 0 }).nullable().default(null) })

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
  }
}
