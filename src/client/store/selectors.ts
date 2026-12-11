/** Pure selectors and button-state derivation. */

import type { BoardEntry, Finding, Task, TraceView } from '../../shared/entities.js'
import type { UiState } from './ui-store.js'
import type { LocaleKey } from '../locales.js'
import type { Translator } from '../locales.js'

export interface ButtonState {
  visible: boolean
  enabled: boolean
  loading: boolean
  disabledReason: string | null
}

type T = Translator

function reason(t: T, key: LocaleKey): string {
  return t(key)
}

export function selectPauseButton(state: UiState, t: T): ButtonState {
  const paused = state.runtime.status === 'paused'
  const running = state.mission?.status === 'running'
  return {
    visible: state.project !== null,
    enabled: state.project !== null && running && !paused && state.runtime.status !== 'deadline',
    loading: state.pending.has('runtime.pause'),
    disabledReason: state.project === null ? reason(t, 'reason.noProject') : paused ? reason(t, 'reason.paused') : !running ? reason(t, 'reason.notRunning') : null,
  }
}

export function selectResumeButton(state: UiState, t: T): ButtonState {
  const paused = state.runtime.status === 'paused'
  return {
    visible: paused,
    enabled: paused && state.runtime.status !== 'deadline',
    loading: state.pending.has('runtime.resume'),
    disabledReason: !paused ? reason(t, 'reason.notPaused') : null,
  }
}

export function selectDeleteProjectButton(state: UiState, t: T): ButtonState {
  return {
    visible: state.project !== null,
    enabled: state.project !== null,
    loading: false,
    disabledReason: state.project === null ? reason(t, 'reason.noProject') : null,
  }
}

export function selectConveneButton(state: UiState, t: T): ButtonState {
  const openMeeting = state.meetings.find((meeting) => meeting.status === 'open')
  return {
    visible: state.mission !== null,
    enabled: state.mission !== null && openMeeting === undefined,
    loading: state.pending.has('meeting.convene'),
    disabledReason: state.mission === null ? reason(t, 'reason.noMission') : openMeeting !== undefined ? reason(t, 'reason.meetingOpen') : null,
  }
}

export function selectCloseMissionButton(state: UiState, t: T): ButtonState {
  const tasks = [...state.tasks.values()]
  return {
    visible: state.mission !== null && state.mission.status === 'running',
    enabled: state.mission !== null,
    loading: state.pending.has('mission.close'),
    disabledReason: state.mission === null ? reason(t, 'reason.noMission') : null,
  }
}

export function selectQaAccept(task: Task, state: UiState, t: T): ButtonState {
  return {
    visible: true,
    enabled: task.status === 'review' && (task.evidence.commandIds.length + task.evidence.nodeIds.length + task.evidence.vulnIds.length + task.evidence.paths.length) > 0,
    loading: state.pending.has('task.qaAccept'),
    disabledReason: task.status !== 'review' ? reason(t, 'reason.needReview') : reason(t, 'reason.noEvidence'),
  }
}

export function selectQaReject(task: Task, state: UiState, t: T): ButtonState {
  return {
    visible: true,
    enabled: task.status === 'review',
    loading: state.pending.has('task.qaReject'),
    disabledReason: task.status !== 'review' ? reason(t, 'reason.needReview') : null,
  }
}

export function selectDispatchTask(task: Task, state: UiState, t: T): ButtonState {
  return {
    visible: task.status === 'ready' || task.status === 'approved',
    enabled: task.status === 'ready',
    loading: state.pending.has('task.assign'),
    disabledReason: task.status !== 'ready' ? '只有 ready 任务可以派发；approved 需先批准' : null,
  }
}

export function selectStopAgent(agent: { core: boolean; status: string }, state: UiState, t: T): ButtonState {
  return {
    visible: !agent.core,
    enabled: !agent.core && agent.status !== 'offboarded',
    loading: state.pending.has('agent.stop'),
    disabledReason: agent.core ? reason(t, 'reason.permission') : agent.status === 'offboarded' ? reason(t, 'reason.permission') : null,
  }
}

export function selectFullscreen(state: UiState): ButtonState {
  return { visible: true, enabled: state.project !== null, loading: false, disabledReason: state.project === null ? '没有打开项目' : null }
}

export function selectExport(state: UiState): ButtonState {
  return {
    visible: true,
    enabled: state.mission !== null,
    loading: state.pending.has('graph.export'),
    disabledReason: state.mission === null ? '没有 Mission' : null,
  }
}

export function selectSettings(state: UiState): ButtonState {
  return { visible: true, enabled: true, loading: false, disabledReason: null }
}

/* ------------------------------------------------------------------ data views */

export function tasksSorted(state: UiState): Task[] {
  return [...state.tasks.values()].sort((a, b) => a.createdAt - b.createdAt)
}

export function reviewTasks(state: UiState): Task[] {
  return tasksSorted(state).filter((task) => task.status === 'review')
}

export function runningTasks(state: UiState): Task[] {
  return tasksSorted(state).filter((task) => task.status === 'running')
}

export function openMeeting(state: UiState): UiState['meetings'][number] | undefined {
  return state.meetings.find((meeting) => meeting.status === 'open')
}

export function filteredTraces(state: UiState): TraceView[] {
  const filters = state.filters
  return state.traces.filter((trace) => {
    if (filters.traceKind !== 'all' && trace.kind !== filters.traceKind) return false
    if (filters.traceActor.length > 0 && trace.actor.name !== filters.traceActor && trace.actor.kind !== filters.traceActor) return false
    if (filters.hideLocalCommands && trace.kind === 'execution' && trace.actor.kind === 'human') return false
    return true
  })
}

export function filteredFindings(state: UiState): Finding[] {
  const filters = state.filters
  return [...state.findings.values()]
    .filter((finding) => filters.severity === 'all' || finding.severity === filters.severity)
    .filter((finding) => filters.findingStatus === 'all' || finding.status === filters.findingStatus)
    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity) || b.createdAt - a.createdAt)
}

export function severityRank(severity: Finding['severity']): number {
  switch (severity) {
    case 'critical': return 5
    case 'high': return 4
    case 'medium': return 3
    case 'low': return 2
    case 'info': return 1
  }
}

export function filteredBoard(state: UiState): BoardEntry[] {
  const kind = state.filters.boardKind ?? 'all'
  return state.board
    .filter((entry) => kind === 'all' || entry.kind === kind)
    .filter((entry) => (state.filters.boardAuthor ?? '').length === 0 || entry.author.name === state.filters.boardAuthor)
    .sort((a, b) => b.createdAt - a.createdAt)
}

export function taskProgress(state: UiState): { total: number; passed: number; running: number; review: number; blocked: number; proposed: number; ready: number } {
  const tasks = [...state.tasks.values()]
  return {
    total: tasks.length,
    passed: tasks.filter((task) => task.status === 'passed').length,
    running: tasks.filter((task) => task.status === 'running').length,
    review: tasks.filter((task) => task.status === 'review').length,
    blocked: tasks.filter((task) => task.status === 'blocked').length,
    proposed: tasks.filter((task) => task.status === 'proposed').length,
    ready: tasks.filter((task) => task.status === 'ready').length,
  }
}

export function agentLabel(role: string): string {
  return role
}

export function relativeTime(ts: number, now: number): string {
  const diff = Math.max(0, now - ts)
  if (diff < 60_000) return `${Math.floor(diff / 1000)}s`
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h`
  return `${Math.floor(diff / 86_400_000)}d`
}

export function formatTime(ts: number): string {
  try {
    const date = new Date(ts)
    const now = new Date()
    const sameDay = date.toDateString() === now.toDateString()
    const time = date.toLocaleTimeString('zh-CN', { hour12: false })
    if (sameDay) return time
    return `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${time}`
  } catch {
    return String(ts)
  }
}
