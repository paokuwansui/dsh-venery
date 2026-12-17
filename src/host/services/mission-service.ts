/** Mission lifecycle: goals, scope, closing. */

import type { Goal, Mission } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str, oneOf, arr, bool, int } from '../validation/v.js'
import { allDeliverableChainsResolved, isEnvironmentBootstrapTask, requireMission, tasksOfMission } from '../domain/queries.js'
import { conflict } from '../contracts/errors.js'
import { hashId } from '../domain/exploration.js'
import type { UnsequencedEvent } from '../contracts/events.js'

const GetSchema = obj({})

const GoalSchema = obj({
  text: str({ min: 1, max: 500 }),
  condition: str({ max: 500 }).default(''),
  status: oneOf(['open', 'met', 'blocked', 'canceled'] as const).default('open'),
})

const ConstraintSchema = obj({
  type: oneOf(['deny', 'allow'] as const),
  text: str({ min: 1, max: 500 }),
  enforced: bool().default(true),
})

const UpdateGoalSchema = obj({
  goals: arr(GoalSchema, { min: 1, max: 20 }),
  constraints: arr(ConstraintSchema, { max: 50 }).default([]),
})

const CloseSchema = obj({
  report: str({ min: 1, max: 8000 }),
  force: bool().default(false),
})

const ScopeSchema = obj({ scope: arr(str({ min: 1, max: 300 }), { min: 1, max: 100 }) })

export class MissionService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'mission.get',
      capability: 'mission.read',
      write: false,
      schema: GetSchema,
      execute: async () => {
        const mission = this.env.store.state.mission
        return { data: mission, events: [] }
      },
    })

    this.env.bus.register({
      op: 'mission.updateGoal',
      capability: 'mission.updateGoal',
      write: true,
      schema: UpdateGoalSchema,
      execute: async (ctx) => {
        const mission = requireMission(this.env.store.state)
        const goals: Goal[] = ctx.payload.goals.map((goal) => ({
          id: `g_${hashId(goal.text)}`,
          text: goal.text,
          condition: goal.condition,
          status: goal.status,
        }))
        const constraints = ctx.payload.constraints.map((constraint) => ({
          id: `c_${hashId(`${constraint.type}:${constraint.text}`)}`,
          type: constraint.type,
          text: constraint.text,
          enforced: constraint.enforced,
        }))
        const patch = { goals, constraints }
        return {
          data: { ...mission, ...patch },
          events: [{ type: 'mission.updated', payload: { missionId: mission.id, patch }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'mission.bootstrapComplete',
      capability: 'mission.bootstrapComplete',
      write: true,
      schema: obj({}),
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        if (mission.status !== 'bootstrapping') throw conflict('Mission 不在环境初始化阶段')
        if (state.environment === null || !state.environment.initialized) throw conflict('环境清单尚未完成，不能进入规划阶段')
        const envChain = [...state.tasks.values()].filter((task) => isEnvironmentBootstrapTask(state, task))
        const envPassed = envChain.some((task) => task.status === 'passed')
        const envPending = envChain.some((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))
        if (envChain.length > 0 && (!envPassed || envPending)) throw conflict('环境初始化任务尚未通过验收')
        return {
          data: { ...mission, status: 'planning' },
          events: [{ type: 'mission.updated', payload: { missionId: mission.id, patch: { status: 'planning' } }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'mission.close',
      capability: 'mission.close',
      write: true,
      schema: CloseSchema,
      execute: async (ctx) => {
        const mission = requireMission(this.env.store.state)
        if (mission.status === 'done') throw conflict('Mission 已结束')
        const reportPath = ctx.payload.report.trim().length > 0
          ? (await this.env.blobs.write('artifacts', `mission-report-${mission.id}-${ctx.now}.md`, ctx.payload.report)).path
          : ''
        if (!allDeliverableChainsResolved(this.env.store.state)) {
          if (!ctx.payload.force) throw conflict('仍有 Task 未通过验收；人类可强制收尾')
          if (ctx.actor.kind !== 'human') throw conflict('只有人类可以强制收尾')
        }
        return {
          data: { ...mission, status: 'done', reportPath },
          after: async () => {
            this.env.hooks.abortAllRuns?.('mission_closed')
            const system = { kind: 'system' as const, id: 'system', name: 'system', projectId: this.env.store.projectId, missionId: this.env.store.missionId }
            await this.env.bus.dispatch('recovery.update', {
              actor: system,
              projectId: this.env.store.projectId,
              missionId: this.env.store.missionId,
              payload: { marker: 0, phase: 'idle', meetingId: null, waitingForHuman: false, allHandsRequested: false },
              idempotencyKey: `sys:mission-close-recovery:${mission.id}`,
            }).catch(() => undefined)
            for (const meeting of this.env.store.state.meetings.values()) {
              if (meeting.status !== 'open') continue
              await this.env.bus.dispatch('meeting.close', {
                actor: system,
                projectId: this.env.store.projectId,
                missionId: this.env.store.missionId,
                payload: { meetingId: meeting.id, decision: 'Mission 已关闭，会议自动结束', action: 'none', taskId: '' },
                idempotencyKey: `sys:mission-close-meeting:${meeting.id}`,
              }).catch(() => undefined)
            }
            for (const task of tasksOfMission(this.env.store.state)) {
              if (!['proposed', 'approved', 'ready', 'running', 'blocked', 'review'].includes(task.status)) continue
              if (task.status === 'review') {
                await this.env.bus.dispatch('task.failed', {
                  actor: { kind: 'system', id: 'system', name: 'system', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
                  projectId: this.env.store.projectId, missionId: this.env.store.missionId,
                  payload: { taskId: task.id, reason: 'mission_closed' }, idempotencyKey: `sys:mission-close-fail:${task.id}`,
                }).catch(() => undefined)
              } else {
                await this.env.bus.dispatch('task.cancel', {
                  actor: { kind: 'system', id: 'system', name: 'system', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
                  projectId: this.env.store.projectId, missionId: this.env.store.missionId,
                  payload: { taskId: task.id, reason: 'mission_closed' }, idempotencyKey: `sys:mission-close-cancel:${task.id}`,
                }).catch(() => undefined)
              }
            }
          },
          events: [{
            type: 'mission.updated',
            payload: { missionId: mission.id, patch: { status: 'done' } },
            actor: ctx.actor,
          }],
        }
      },
    })

    this.env.bus.register({
      op: 'project.setScope',
      capability: 'project.setScope',
      write: true,
      schema: ScopeSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const mission = requireMission(state)
        const project = state.project
        if (project === null) throw conflict('项目不存在')
        const scope = [...new Set(ctx.payload.scope.map((entry) => entry.trim()).filter((entry) => entry.length > 0))]
        if (scope.length === 0) throw conflict('scope 不能为空')
        const nextProject = { ...project, scope }
        const events: UnsequencedEvent[] = [
          { type: 'mission.updated', payload: { missionId: mission.id, patch: { scope } }, actor: ctx.actor },
          { type: 'project.updated', payload: { project: nextProject }, actor: ctx.actor },
        ]
        return {
          data: { project: nextProject, mission: { ...mission, scope } },
          events,
          after: async () => {
            await this.env.registry.update(state.projectId, { scope })
          },
        }
      },
    })
  }

  mission(): Mission {
    return requireMission(this.env.store.state)
  }

  goalSummary(): string {
    const mission = this.env.store.state.mission
    if (mission === null) return '（无 Mission）'
    const goals = mission.goals.map((goal) => `- [${goal.status}] ${goal.text}${goal.condition.length > 0 ? `（条件：${goal.condition}）` : ''}`).join('\n')
    const constraints = mission.constraints.map((constraint) => `- [${constraint.type}${constraint.enforced ? '' : '/未强制'}] ${constraint.text}`).join('\n')
    return [
      `Mission：${mission.name}（${mission.status}）`,
      `scope：${mission.scope.join(', ')}`,
      goals.length > 0 ? `目标：\n${goals}` : '目标：未设置',
      constraints.length > 0 ? `纪律：\n${constraints}` : '纪律：无',
    ].join('\n')
  }

  async updateDeadline(deadline: number | null, actor: import('../../shared/entities.js').Actor): Promise<void> {
    void int
    await this.env.bus.dispatch('runtime.deadline', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { deadline },
      idempotencyKey: `set-deadline:${String(deadline)}`,
    })
  }
}
