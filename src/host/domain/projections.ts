/**
 * Domain event -> UI projection.
 *
 * Exactly one projection is emitted per persisted event, carrying the same
 * sequence number, so the browser can detect gaps without ambiguous batching.
 */

import type {
  Agent,
  BoardEntry,
  Meeting,
  ProjectionChanges,
  ProjectionMessage,
  ProjectionType,
  Task,
  Trace,
  TraceView,
  AgentSpecView,
  MeetingView,
} from '../../shared/entities.js'
import type { AnyEvent } from '../contracts/events.js'
import type { VeneryState } from './state.js'

export function toAgentView(agent: Agent): AgentSpecView {
  return {
    id: agent.id,
    role: agent.role,
    name: agent.name,
    status: agent.status,
    modelTier: agent.modelTier,
    skills: agent.skills,
    mcp: agent.mcp,
    currentTaskId: agent.currentTaskId,
    lastTaskId: agent.lastTaskId,
    core: agent.core,
    ...(agent.systemRole === undefined ? {} : { systemRole: agent.systemRole }),
  }
}

export function toTraceView(trace: Trace): TraceView {
  const view: TraceView = {
    id: trace.id,
    kind: trace.kind,
    actor: trace.actor,
    title: trace.title,
    detail: trace.detail,
    refs: trace.refs,
    ts: trace.ts,
  }
  if (trace.commandId !== undefined) view.commandId = trace.commandId
  if (trace.taskId !== undefined) view.taskId = trace.taskId
  return view
}

export function toMeetingView(meeting: Meeting): MeetingView {
  return {
    id: meeting.id,
    trigger: meeting.trigger,
    agenda: meeting.agenda,
    participants: meeting.participants,
    briefs: meeting.briefs,
    decision: meeting.decision,
    status: meeting.status,
    createdAt: meeting.createdAt,
    closedAt: meeting.closedAt,
    ...(meeting.kind === undefined ? {} : { kind: meeting.kind }),
    ...(meeting.phase === undefined ? {} : { phase: meeting.phase }),
    ...(meeting.participantAgents === undefined ? {} : { participantAgents: meeting.participantAgents }),
    ...(meeting.deadlineAt === undefined ? {} : { deadlineAt: meeting.deadlineAt }),
  }
}

function agentChanges(state: VeneryState, agentIds: Array<string | null>): AgentSpecView[] {
  const seen = new Set<string>()
  const views: AgentSpecView[] = []
  for (const id of agentIds) {
    if (id === null || seen.has(id)) continue
    seen.add(id)
    const agent = state.agents.get(id)
    if (agent !== undefined) views.push(toAgentView(agent))
  }
  return views
}

function changes(state: VeneryState, tasks: Task[] = [], agentIds: Array<string | null> = []): ProjectionChanges {
  const result: ProjectionChanges = {}
  if (tasks.length > 0) result.tasks = tasks
  const agents = agentChanges(state, agentIds)
  if (agents.length > 0) result.agents = agents
  return result
}

function message(seq: number, type: ProjectionType, payload: ProjectionMessage['payload'] = {}): ProjectionMessage {
  return { seq, type, payload }
}

export function projectEvent(state: VeneryState, event: AnyEvent): ProjectionMessage {
  const seq = event.seq
  switch (event.type) {
    case 'project.created':
    case 'project.updated':
    case 'project.deleted': {
      const project = state.project
      if (project === null) return message(seq, 'noop')
      return message(seq, 'project.updated', {
        project: {
          id: project.id,
          name: project.name,
          scope: project.scope,
          active: project.active,
          activeMissionId: project.activeMissionId,
          createdAt: project.createdAt,
          deletedAt: project.deletedAt,
        },
      })
    }
    case 'mission.created':
    case 'mission.updated':
    case 'plan.proposed':
    case 'plan.approved':
    case 'plan.presented':
    case 'plan.superseded': {
      return message(seq, 'mission.updated', { mission: state.mission ?? undefined })
    }
    case 'task.created':
    case 'task.approved':
    case 'task.ready':
    case 'task.exploration_bound':
    case 'task.failed':
    case 'task.assigned':
    case 'task.submitted':
    case 'task.accepted':
    case 'task.rejected':
    case 'task.blocked':
    case 'task.reopened':
    case 'task.canceled':
    case 'task.qa_attempted': {
      const taskId = 'taskId' in event.payload ? event.payload.taskId : event.payload.task.id
      const task = state.tasks.get(taskId)
      if (task === undefined) return message(seq, 'noop')
      return message(seq, 'task.updated', { changes: changes(state, [task], [task.owner]) })
    }
    case 'agent.upserted': {
      const agent = state.agents.get(event.payload.agent.id)
      return message(seq, 'agent.updated', { changes: { agents: agent === undefined ? [] : [toAgentView(agent)] } })
    }
    case 'agent.offboarded': {
      const agent = state.agents.get(event.payload.agentId)
      return message(seq, 'agent.updated', { changes: { agents: agent === undefined ? [] : [toAgentView(agent)] } })
    }
    case 'agent.run.started': {
      const agent = state.agents.get(event.payload.agentId)
      return message(seq, 'agent.updated', { changes: { agents: agent === undefined ? [] : [toAgentView(agent)] } })
    }
    case 'agent.run.completed':
    case 'agent.run.failed':
    case 'agent.run.timeout': {
      const run = state.runs.get(event.payload.runId)
      const agentId = run?.agentId ?? null
      const agent = agentId === null ? undefined : state.agents.get(agentId)
      const task = run?.taskId === null || run?.taskId === undefined ? undefined : state.tasks.get(run.taskId)
      const payload: ProjectionMessage['payload'] = {
        changes: {
          agents: agent === undefined ? [] : [toAgentView(agent)],
          ...(task === undefined ? {} : { tasks: [task] }),
        },
      }
      return message(seq, 'agent.updated', payload)
    }
    case 'node.created':
    case 'node.updated': {
      const asset = state.assets.get(event.payload.asset.id)
      return message(seq, 'asset.updated', { changes: { assets: asset === undefined ? [] : [asset] } })
    }
    case 'node.removed':
      return message(seq, 'asset.updated', { changes: { removedAssetIds: [event.payload.assetId], ...(event.payload.removedEdgeIds === undefined ? {} : { removedEdgeIds: event.payload.removedEdgeIds }), ...(event.payload.removedFindingIds === undefined ? {} : { removedFindingIds: event.payload.removedFindingIds }) } })
    case 'edge.created':
    case 'edge.updated': {
      const edge = state.assetEdges.get(event.payload.assetEdge.id)
      return message(seq, 'edge.updated', { changes: { edges: edge === undefined ? [] : [edge] } })
    }
    case 'edge.removed':
      return message(seq, 'edge.updated', { changes: { removedEdgeIds: [event.payload.edgeId] } })
    case 'vuln.created':
    case 'vuln.updated': {
      const finding = state.findings.get(event.payload.finding.id)
      return message(seq, 'vuln.updated', { changes: { findings: finding === undefined ? [] : [finding] } })
    }
    case 'board.posted': {
      const entry = state.board.find((candidate: BoardEntry) => candidate.id === event.payload.entry.id)
      return message(seq, 'board.posted', { changes: { board: entry === undefined ? [event.payload.entry] : [entry] } })
    }
    case 'board.compacted': {
      const existing = state.board.find((candidate) => candidate.id === event.payload.summaryEntry.id)
      return message(seq, 'board.compacted', {
        changes: {
          removedBoardIds: event.payload.removedIds,
          board: existing === undefined ? [event.payload.summaryEntry] : [existing],
        },
        summaryEntry: event.payload.summaryEntry,
        retainedCount: event.payload.retainedCount,
      })
    }
    case 'trace.recorded': {
      const trace = state.traces.find((candidate) => candidate.id === event.payload.trace.id)
      return message(seq, 'trace.recorded', { changes: { traces: trace === undefined ? [] : [toTraceView(trace)] } })
    }
    case 'meeting.opened':
    case 'meeting.briefed':
    case 'meeting.phase':
    case 'meeting.closed': {
      const meetingId = event.type === 'meeting.opened' ? event.payload.meeting.id : event.payload.meetingId
      const meeting = state.meetings.get(meetingId)
      return message(seq, 'meeting.updated', { changes: { meetings: meeting === undefined ? [] : [toMeetingView(meeting)] } })
    }
    case 'exploration.budgeted':
    case 'exploration.patched':
    case 'exploration.updated':
      return message(seq, 'exploration.updated', { exploration: state.exploration ?? undefined })
    case 'runtime.paused':
    case 'runtime.resumed':
    case 'runtime.deadline_set':
    case 'runtime.recovery':
      return message(seq, 'runtime.updated', { runtime: { ...state.runtime } })
    case 'chat.message': {
      const chat = state.chat.find((candidate) => candidate.id === event.payload.message.id)
      return message(seq, 'chat.message', { chat: chat ?? event.payload.message })
    }
    case 'chat.cleared':
      return message(seq, 'chat.cleared', { cleared: { seq } })
    case 'command.started':
    case 'command.finished': {
      const command = state.commands.get(event.payload.commandId)
      return message(seq, 'command.updated', {
        changes: {
          commands: command === undefined ? [] : [{
            id: command.id, taskId: command.taskId, agentId: command.agentId, command: command.command,
            purpose: command.purpose, status: command.status, exitCode: command.exitCode,
            timedOut: command.timedOut, durationMs: command.durationMs, startedAt: command.startedAt,
            finishedAt: command.finishedAt,
          }],
        },
      })
    }
    case 'timer.due':
    case 'automation.task_created':
    case 'automation.seat_triggered':
    case 'memory.added':
    case 'memory.updated':
    case 'memory.removed':
    case 'environment.updated':
    case 'handoff.created':
    case 'ledger.recorded':
      return message(seq, 'noop')
    default: {
      const exhaustive: never = event
      void exhaustive
      return message(seq, 'noop')
    }
  }
}
