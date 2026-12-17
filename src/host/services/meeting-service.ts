/** Meetings: always closed, briefs bounded, never an execution surface. */

import type { Meeting, MeetingBrief } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { bool, obj, oneOf, str, stringArray } from '../validation/v.js'
import { tasksOfMission } from '../domain/queries.js'
import { validation } from '../contracts/errors.js'

const MAX_BRIEF_CHARS = 4000

const ConveneSchema = obj({
  reason: str({ min: 1, max: 400 }),
  agenda: str({ max: 1000 }).default(''),
  recovery: bool().default(false),
  participantAgents: stringArray({ max: 64 }).default([]),
})

const CloseSchema = obj({
  meetingId: str({ max: 120 }).default(''),
  decision: str({ max: 2000 }).default(''),
  action: oneOf(['none', 'reopen', 'cancel', 'fail'] as const).default('none'),
  taskId: str({ max: 120 }).default(''),
})

const BriefSchema = obj({
  meetingId: str({ min: 1 }),
  text: str({ min: 1, max: MAX_BRIEF_CHARS }),
  stage: oneOf(['report', 'solution'] as const).default('report'),
  taskId: str({ max: 120 }).default(''),
})

const PhaseSchema = obj({
  meetingId: str({ min: 1 }),
  phase: oneOf(['reports', 'synthesis', 'decision', 'closed'] as const),
})

const StatusSchema = obj({})

export class MeetingService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'meeting.convene',
      capability: 'meeting.request',
      write: true,
      schema: ConveneSchema,
      execute: async (ctx) => {
        if (this.openMeeting() !== undefined) throw validation('已有进行中的会议')
        const recovery = ctx.payload.recovery
        const participants = recovery
          ? [...new Set(['commander', 'staff', 'qa', ...ctx.payload.participantAgents.map((id) => this.env.store.state.agents.get(id)?.skills[0] ?? 'specialist')])]
          : ['commander', 'staff', 'qa']
        const meeting: Meeting = {
          id: this.env.ids.meeting(),
          missionId: this.env.store.missionId,
          trigger: ctx.payload.reason,
          agenda: ctx.payload.agenda.length > 0 ? ctx.payload.agenda : ctx.payload.reason,
          participants,
          briefs: [],
          decision: '',
          status: 'open',
          createdAt: ctx.now,
          closedAt: null,
          ...(recovery ? { kind: 'recovery' as const, phase: 'reports' as const, participantAgents: ctx.payload.participantAgents } : { kind: 'normal' as const }),
        }
        const events: import('../contracts/events.js').UnsequencedEvent[] = [
          { type: 'meeting.opened', payload: { meeting }, actor: ctx.actor },
        ]
        if (!recovery) {
          for (const brief of this.generateBriefs(meeting, ctx.now)) {
            events.push({ type: 'meeting.briefed', payload: { meetingId: meeting.id, brief }, actor: ctx.actor })
          }
        }
        return { data: meeting, events, ...(recovery ? {} : { after: async () => { this.env.hooks.notifyCommander?.(`会议 ${meeting.id} 已开启，议程：${meeting.agenda}。请在 2 分钟内调用 meeting.close 给出 decision。`) } }) }
      },
    })

    this.env.bus.register({
      op: 'meeting.brief',
      capability: 'meeting.report',
      write: true,
      schema: BriefSchema,
      execute: async (ctx) => {
        const meeting = this.env.store.state.meetings.get(ctx.payload.meetingId)
        if (meeting === undefined) throw validation('会议不存在')
        if (meeting.status !== 'open') throw validation('会议已关闭')
        if (ctx.payload.stage === 'solution' && ctx.actor.kind !== 'staff') throw validation('只有参谋可以提交会议解决方案')
        if (ctx.payload.stage === 'report' && !['specialist', 'qa', 'commander'].includes(ctx.actor.kind)) throw validation('当前角色不能提交会议报告')
        if (meeting.briefs.some((candidate) => candidate.stage === ctx.payload.stage && (candidate.agentId ?? candidate.role) === (ctx.actor.id ?? ctx.actor.kind))) {
          throw validation('本阶段已提交过会议汇报')
        }
        const brief: MeetingBrief = {
          role: ctx.actor.kind,
          author: ctx.actor.name,
          text: ctx.payload.text,
          createdAt: ctx.now,
          agentId: ctx.actor.id,
          taskId: ctx.payload.taskId.length > 0 ? ctx.payload.taskId : null,
          stage: ctx.payload.stage,
        }
        return {
          data: brief,
          events: [{ type: 'meeting.briefed', payload: { meetingId: meeting.id, brief }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'meeting.phase',
      capability: 'meeting.request',
      write: true,
      schema: PhaseSchema,
      execute: async (ctx) => {
        const meeting = this.env.store.state.meetings.get(ctx.payload.meetingId)
        if (meeting === undefined) throw validation('会议不存在')
        if (meeting.status !== 'open') throw validation('会议已关闭')
        return {
          data: { meetingId: meeting.id, phase: ctx.payload.phase },
          events: [{ type: 'meeting.phase', payload: { meetingId: meeting.id, phase: ctx.payload.phase }, actor: ctx.actor }],
        }
      },
    })

    this.env.bus.register({
      op: 'meeting.close',
      capability: 'meeting.close',
      write: true,
      schema: CloseSchema,
      execute: async (ctx) => {
        const open = ctx.payload.meetingId.length > 0
          ? this.env.store.state.meetings.get(ctx.payload.meetingId)
          : this.openMeeting()
        if (open === undefined) throw validation('没有进行中的会议')
        if (open.status !== 'open') throw validation('会议已关闭')
        const decision = ctx.payload.decision.trim().length > 0
          ? ctx.payload.decision.trim()
          : '未形成新方案（自动关闭，无新决策）'
        const events: import('../contracts/events.js').UnsequencedEvent[] = [{
          type: 'meeting.closed',
          payload: { meetingId: open.id, decision, closedAt: ctx.now },
          actor: ctx.actor,
        }]
        if (ctx.payload.action !== 'none') {
          if (ctx.payload.taskId.length === 0) throw validation('会议动作必须指定 taskId')
          const task = this.env.store.state.tasks.get(ctx.payload.taskId)
          if (task === undefined) throw validation('会议动作的 Task 不存在')
          if (ctx.payload.action === 'reopen') events.push({ type: 'task.reopened', payload: { taskId: task.id, by: ctx.actor.name, reason: `meeting:${open.id}` }, actor: ctx.actor })
          else if (ctx.payload.action === 'cancel') events.push({ type: 'task.canceled', payload: { taskId: task.id, reason: `meeting:${open.id}` }, actor: ctx.actor })
          else events.push({ type: 'task.failed', payload: { taskId: task.id, reason: `meeting:${open.id}` }, actor: ctx.actor })
        }
        return {
          data: { meetingId: open.id, decision, action: ctx.payload.action, taskId: ctx.payload.taskId },
          events,
          after: async () => {
            this.env.hooks.notifyCommander?.(`会议 ${open.id} 已关闭，决议：${decision}`)
            if (ctx.payload.action === 'cancel' && ctx.payload.taskId.length > 0) this.env.hooks.abortTask?.(ctx.payload.taskId, 'meeting_cancel')
          },
        }
      },
    })

    this.env.bus.register({
      op: 'meeting.status',
      capability: 'mission.read',
      write: false,
      schema: StatusSchema,
      execute: async () => {
        const meetings = [...this.env.store.state.meetings.values()].sort((a, b) => b.createdAt - a.createdAt)
        return { data: { open: this.openMeeting() ?? null, recent: meetings.slice(0, 10) }, events: [] }
      },
    })
  }

  openMeeting(): Meeting | undefined {
    for (const meeting of this.env.store.state.meetings.values()) {
      if (meeting.status === 'open') return meeting
    }
    return undefined
  }

  generateBriefs(meeting: Meeting, now: number): MeetingBrief[] {
    const state = this.env.store.state
    const tasks = tasksOfMission(state)
    const byStatus = new Map<string, number>()
    for (const task of tasks) byStatus.set(task.status, (byStatus.get(task.status) ?? 0) + 1)
    const statusText = [...byStatus.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([status, count]) => `${status}=${count}`).join(', ')
    const runningAgents = [...state.agents.values()].filter((agent) => agent.status === 'running')
    const reviewTasks = tasks.filter((task) => task.status === 'review')
    const blockedTasks = tasks.filter((task) => task.status === 'blocked')
    const frontier = state.exploration === null
      ? []
      : state.exploration.frontier
        .map((id) => state.exploration?.edges.find((edge) => edge.id === id))
        .filter((edge): edge is NonNullable<typeof edge> => edge !== undefined)
        .slice(0, 5)
    const topEdges = frontier.map((edge) => `${edge.action}@${edge.from} utility=${edge.utility.toFixed(2)} risk=${edge.risk}`).join('\n')
    const facts = {
      mission: state.mission?.id ?? '',
      tasks: tasks.length,
      review: reviewTasks.map((task) => task.id),
      blocked: blockedTasks.map((task) => task.id),
      running: runningAgents.map((agent) => `${agent.id}(${agent.currentTaskId ?? '-'})`),
      findings: [...state.findings.values()].map((finding) => `${finding.id}:${finding.severity}/${finding.status}`),
    }
    const clamp = (text: string): string => (text.length > MAX_BRIEF_CHARS ? `${text.slice(0, MAX_BRIEF_CHARS - 1)}…` : text)
    const briefs: MeetingBrief[] = [
      {
        role: 'commander',
        author: '总指挥',
        text: clamp([
          `事实：Mission=${facts.mission}，Task=${facts.tasks}（${statusText || '无'}）。`,
          `运行中：${facts.running.join(', ') || '无'}。`,
          `阻塞：${facts.blocked.join(', ') || '无'}；待验收：${facts.review.join(', ') || '无'}。`,
          `漏洞：${facts.findings.join(', ') || '无'}。`,
          `下一步建议：${facts.review.length > 0 ? '先完成 QA 复核' : blockedTasks.length > 0 ? '处理阻塞并决定重开或换路' : '推进前沿或补充任务'}。`,
        ].join('\n')),
        createdAt: now,
      },
      {
        role: 'staff',
        author: '参谋',
        text: clamp([
          `探索前沿前 5：\n${topEdges || '（空）'}`,
          `计划：${state.mission?.planId ?? '无'}；探索目标：${state.exploration?.goal.status ?? '无'}。`,
          `下一步建议：按 utility 从高到低扩展，并对 dead 边回退。`,
        ].join('\n')),
        createdAt: now,
      },
      {
        role: 'qa',
        author: 'QA',
        text: clamp([
          `待验收 Task：${facts.review.join(', ') || '无'}。`,
          `复核要求：无 commandId/节点/漏洞/path 证据不得通过；驳回必须给出缺口。`,
          `下一步建议：${facts.review.length > 0 ? '逐个核对证据链并给出 accept/reject' : '等待专员提交'}。`,
        ].join('\n')),
        createdAt: now,
      },
    ]
    void meeting
    return briefs
  }
}
