/**
 * Pure event reducer.
 *
 * Contract: no clock, no randomness, no environment access. Time only comes
 * from `event.occurredAt`. Illegal transitions throw, which makes a corrupt
 * event log fail loudly instead of silently diverging.
 */

import type {
  AnyEvent,
  EventPayloads,
} from '../contracts/events.js'
import type { VeneryState } from './state.js'
import { cloneState, freezeEntity } from './state.js'
import {
  assertMissionTransition,
  assertTaskStatus,
  requireAgent,
  requireAsset,
  requireCommand,
  requireFinding,
  requireMission,
  requireTask,
  requirePlan,
  taskAssetIds,
} from './queries.js'
import { conflict } from '../contracts/errors.js'
import type { FindingStatus, Task, TimerRecord } from '../../shared/entities.js'
import { SCHEMA_VERSION } from '../../shared/entities.js'

export const MEETING_TIMEOUT_MS = 2 * 60 * 1000
export const RECOVERY_MEETING_TIMEOUT_MS = 15 * 60 * 1000
const MAX_FIRED_TIMER_MEMORY = 2000

function applyMissionPatch(state: VeneryState, event: AnyEvent): void {
  if (event.type !== 'mission.updated') return
  const mission = requireMission(state)
  const patch = event.payload.patch
  if (patch.status !== undefined) assertMissionTransition(mission.status, patch.status)
  const next = { ...mission, updatedAt: event.occurredAt }
  if (patch.status !== undefined) next.status = patch.status
  if (patch.name !== undefined) next.name = patch.name
  if (patch.scope !== undefined) next.scope = [...patch.scope]
  if (patch.goals !== undefined) next.goals = [...patch.goals]
  if (patch.constraints !== undefined) next.constraints = [...patch.constraints]
  if (patch.planId !== undefined) next.planId = patch.planId
  state.mission = freezeEntity(next)
  if (next.status === 'done') {
    state.runtime = { ...state.runtime, status: 'done' }
  }
}

const FINDING_STATUS_ORDER: FindingStatus[] = ['open', 'verified', 'false-positive', 'fixed']

function assertFindingTransition(from: FindingStatus, to: FindingStatus): void {
  if (from === to) return
  const fromIndex = FINDING_STATUS_ORDER.indexOf(from)
  const toIndex = FINDING_STATUS_ORDER.indexOf(to)
  if (toIndex > fromIndex) return
  if (from === 'verified' && to === 'false-positive') return
  if (from === 'false-positive' && to === 'verified') return
  throw conflict(`漏洞状态不能从 ${from} 转移到 ${to}`)
}

function releaseAgent(state: VeneryState, task: Task, at: number): void {
  // Submission clears Task.owner while the QA verdict is pending; the executing
  // specialist is still linked by currentTaskId until rejected or accepted.
  const agentId = task.owner ?? [...state.agents.values()].find((candidate) => candidate.currentTaskId === task.id)?.id
  if (agentId === undefined) return
  const agent = state.agents.get(agentId)
  if (agent === undefined) return
  state.agents.set(agent.id, freezeEntity({
    ...agent,
    status: 'idle',
    currentTaskId: null,
    lastTaskId: task.id,
    currentRunId: null,
    updatedAt: at,
  }))
}

function findAgentByRun(state: VeneryState, runId: string): string | null {
  const run = state.runs.get(runId)
  if (run !== undefined) return run.agentId
  for (const agent of state.agents.values()) {
    if (agent.currentRunId === runId) return agent.id
  }
  return null
}

function closeRun(state: VeneryState, runId: string, status: 'completed' | 'failed' | 'timeout', at: number, text?: string, artifact?: import('../../shared/entities.js').AgentRunArtifactMeta): void {
  const run = state.runs.get(runId)
  if (run !== undefined) {
    state.runs.set(runId, freezeEntity({
      ...run,
      status,
      endedAt: at,
      text: text ?? run.text,
      ...(artifact === undefined ? {} : { artifact }),
    }))
  }
  const agentId = findAgentByRun(state, runId)
  if (agentId === null) return
  const agent = state.agents.get(agentId)
  if (agent === undefined) return
  state.agents.set(agentId, freezeEntity({
    ...agent,
    status: agent.status === 'offboarded' ? 'offboarded' : 'idle',
    currentTaskId: null,
    lastTaskId: agent.currentTaskId ?? agent.lastTaskId,
    currentRunId: null,
    updatedAt: at,
  }))
}

function refreshTimers(state: VeneryState): void {
  const timers = new Map<string, TimerRecord>()
  const mission = state.mission
  if (mission === null) {
    state.timers = timers
    return
  }
  const missionId = mission.id
  const missionDone = mission.status === 'done'
  const add = (record: TimerRecord): void => {
    if (state.firedTimers.has(record.timerId)) return
    timers.set(record.timerId, record)
  }
  if (!missionDone) {
    for (const task of state.tasks.values()) {
      const finalStatus = task.status === 'passed' || task.status === 'failed' || task.status === 'canceled'
      if (finalStatus) continue
      if (task.status === 'running' && task.leaseUntil > 0) {
        add({
          timerId: `timer_task_lease_${task.id}_${task.leaseUntil}`,
          missionId,
          kind: 'task_lease',
          entityId: task.id,
          dueAt: task.leaseUntil,
        })
      }
      if (task.status === 'running' || task.status === 'review') {
        // Pre-upgrade running tasks have no startedAt; their last state change
        // is the best available execution-start estimate.
        const startedAt = task.startedAt ?? task.updatedAt
        const dueAt = startedAt + task.budget.maxMinutes * 60_000
        add({
          timerId: `timer_task_deadline_${task.id}_${dueAt}`,
          missionId,
          kind: 'task_deadline',
          entityId: task.id,
          dueAt,
        })
      }
    }
    if (state.runtime.deadline !== null) {
      add({
        timerId: `timer_mission_deadline_${state.runtime.deadline}`,
        missionId,
        kind: 'mission_deadline',
        entityId: missionId,
        dueAt: state.runtime.deadline,
      })
    }
    for (const meeting of state.meetings.values()) {
      if (meeting.status !== 'open') continue
      const dueAt = meeting.createdAt + (meeting.kind === 'recovery' ? RECOVERY_MEETING_TIMEOUT_MS : MEETING_TIMEOUT_MS)
      add({
        timerId: `timer_meeting_timeout_${meeting.id}_${meeting.createdAt}`,
        missionId,
        kind: 'meeting_timeout',
        entityId: meeting.id,
        dueAt,
      })
    }
  }
  state.timers = timers
  if (state.firedTimers.size > MAX_FIRED_TIMER_MEMORY) {
    const keep = [...state.firedTimers].slice(-MAX_FIRED_TIMER_MEMORY)
    state.firedTimers = new Set(keep)
  }
}

export function reduceEvent(state: VeneryState, event: AnyEvent): VeneryState {
  if (state.seenEventIds.has(event.eventId)) return state
  if (event.schemaVersion !== SCHEMA_VERSION) {
    throw conflict(`不支持的 schemaVersion：${String(event.schemaVersion)}`)
  }
  const next = cloneState(state)
  next.seenEventIds.add(event.eventId)
  next.seq = Math.max(next.seq, event.seq)
  next.updatedAt = event.occurredAt
  const at = event.occurredAt

  switch (event.type) {
    case 'project.created': {
      const payload = event.payload as EventPayloads['project.created']
      next.project = freezeEntity({ ...payload.project })
      break
    }
    case 'project.updated': {
      const payload = event.payload as EventPayloads['project.updated']
      next.project = freezeEntity({ ...payload.project })
      break
    }
    case 'project.deleted': {
      if (next.project !== null) {
        next.project = freezeEntity({ ...next.project, deletedAt: at, active: false })
      }
      next.tombstones.projects.add(event.payload.projectId)
      next.runtime = { ...next.runtime, status: 'done' }
      break
    }
    case 'mission.created': {
      const payload = event.payload as EventPayloads['mission.created']
      next.mission = freezeEntity({ ...payload.mission })
      next.runtime = { ...next.runtime, status: 'idle' }
      break
    }
    case 'mission.updated': {
      applyMissionPatch(next, event)
      break
    }
    case 'plan.proposed': {
      const payload = event.payload as EventPayloads['plan.proposed']
      const mission = requireMission(next)
      if (mission.planId !== null) throw conflict('Mission 已经存在计划，不能重复提出')
      next.plans.set(payload.plan.id, freezeEntity({ ...payload.plan }))
      next.mission = freezeEntity({ ...mission, planId: payload.plan.id, updatedAt: at })
      break
    }
    case 'plan.presented': {
      const payload = event.payload as EventPayloads['plan.presented']
      const plan = requirePlan(next, payload.planId)
      next.plans.set(plan.id, freezeEntity({ ...plan, presentedAt: payload.presentedAt }))
      break
    }
    case 'plan.superseded': {
      const payload = event.payload as EventPayloads['plan.superseded']
      const plan = requirePlan(next, payload.planId)
      next.plans.set(plan.id, freezeEntity({ ...plan, status: 'superseded' }))
      const mission = requireMission(next)
      if (mission.planId === plan.id) next.mission = freezeEntity({ ...mission, planId: null, updatedAt: at })
      break
    }
    case 'plan.approved': {
      const payload = event.payload as EventPayloads['plan.approved']
      const plan = requirePlan(next, payload.planId)
      const mission = requireMission(next)
      if (mission.status !== 'planning') throw conflict('只有 planning 状态的 Mission 可以批准计划')
      const approvedPlan: import('../../shared/entities.js').Plan = {
        ...plan, status: 'approved', approvedBy: payload.approvedBy, approvedAt: payload.approvedAt,
      }
      next.plans.set(plan.id, freezeEntity(approvedPlan))
      const runningMission: import('../../shared/entities.js').Mission = {
        ...mission, status: 'running', planId: plan.id, updatedAt: at,
      }
      next.mission = freezeEntity(runningMission)
      next.runtime = { ...next.runtime, status: next.runtime.status === 'paused' ? 'paused' : 'running' }
      break
    }
    case 'task.created': {
      const payload = event.payload as EventPayloads['task.created']
      if (next.tasks.has(payload.task.id)) throw conflict(`Task 已存在：${payload.task.id}`)
      if (payload.task.status !== 'proposed' && payload.task.status !== 'approved') {
        throw conflict('新建 Task 只能处于 proposed 或 approved')
      }
      next.tasks.set(payload.task.id, freezeEntity({ ...payload.task }))
      break
    }
    case 'task.approved': {
      const payload = event.payload as EventPayloads['task.approved']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['proposed'], '批准')
      next.tasks.set(task.id, freezeEntity({
        ...task, status: 'approved', updatedAt: at,
        ...(payload.explorationEdgeId === undefined ? {} : { explorationEdgeId: payload.explorationEdgeId }),
      }))
      break
    }
    case 'task.exploration_bound': {
      const payload = event.payload as EventPayloads['task.exploration_bound']
      const task = requireTask(next, payload.taskId)
      next.tasks.set(task.id, freezeEntity({ ...task, explorationEdgeId: payload.edgeId, updatedAt: at }))
      break
    }
    case 'task.ready': {
      const payload = event.payload as EventPayloads['task.ready']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['approved'], '进入 ready')
      next.tasks.set(task.id, freezeEntity({ ...task, status: 'ready', assetIds: taskAssetIds(next, task), startedAt: null, updatedAt: at }))
      break
    }
    case 'task.assigned': {
      const payload = event.payload as EventPayloads['task.assigned']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['ready'], '领取')
      if (task.owner !== null) throw conflict('Task 已有 owner')
      if (payload.from !== 'ready' || payload.to !== 'running') throw conflict('非法领取事件')
      const agent = requireAgent(next, payload.owner)
      if (agent.status !== 'idle') throw conflict('Agent 不空闲，不能领取 Task', { agentId: agent.id, status: agent.status })
      if (agent.currentTaskId !== null) throw conflict('Agent 已有运行中的 Task', { agentId: agent.id, taskId: agent.currentTaskId })
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'running',
        owner: agent.id,
        leaseUntil: payload.leaseUntil,
        startedAt: at,
        updatedAt: at,
      }))
      next.agents.set(agent.id, freezeEntity({
        ...agent,
        status: 'running',
        currentTaskId: task.id,
        currentRunId: payload.runId,
        updatedAt: at,
      }))
      break
    }
    case 'task.submitted': {
      const payload = event.payload as EventPayloads['task.submitted']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['running'], '提交')
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'review',
        owner: null,
        evidence: payload.evidence,
        lastSubmissionSummary: payload.summary,
        lastSubmissionOutcome: payload.outcome ?? 'completed',
        qaAttempts: 0,
        updatedAt: at,
      }))
      break
    }
    case 'task.accepted': {
      const payload = event.payload as EventPayloads['task.accepted']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['review'], '通过验收')
      releaseAgent(next, task, at)
      next.tasks.set(task.id, freezeEntity({ ...task, status: 'passed', owner: null, lastAcceptanceNote: payload.note ?? null, lastAcceptanceOutcome: payload.outcome ?? 'completed', updatedAt: at }))
      break
    }
    case 'task.rejected': {
      const payload = event.payload as EventPayloads['task.rejected']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['review'], '驳回')
      releaseAgent(next, task, at)
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'failed',
        reworkTaskId: payload.reworkTaskId,
        owner: null,
        lastRejectionReason: payload.reason,
        lastRejectionRequiredEvidence: payload.requiredEvidence ?? [],
        lastRejectionSuggestedRole: payload.suggestedRole ?? null,
        lastRejectionRecoverable: payload.recoverableBySameRole ?? true,
        lastRejectionEscalated: payload.escalated ?? false,
        lastRejectedAt: at,
        updatedAt: at,
      }))
      break
    }
    case 'task.failed': {
      const payload = event.payload as EventPayloads['task.failed']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['running', 'blocked', 'review'], '标记失败')
      releaseAgent(next, task, at)
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'failed',
        owner: null,
        updatedAt: at,
      }))
      break
    }
    case 'task.blocked': {
      const payload = event.payload as EventPayloads['task.blocked']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['proposed', 'approved', 'ready', 'running'], '阻塞')
      releaseAgent(next, task, at)
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'blocked',
        owner: null,
        blockedReason: payload.reason,
        pausedFromStatus: payload.pausedFromStatus,
        updatedAt: at,
      }))
      break
    }
    case 'task.reopened': {
      const payload = event.payload as EventPayloads['task.reopened']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['failed', 'blocked'], '重开')
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'approved',
        owner: null,
        blockedReason: null,
        pausedFromStatus: null,
        startedAt: null,
        qaAttempts: 0,
        updatedAt: at,
      }))
      break
    }
    case 'task.canceled': {
      const payload = event.payload as EventPayloads['task.canceled']
      const task = requireTask(next, payload.taskId)
      assertTaskStatus(task, ['proposed', 'approved', 'ready', 'running', 'blocked'], '取消')
      releaseAgent(next, task, at)
      next.tasks.set(task.id, freezeEntity({
        ...task,
        status: 'canceled',
        owner: null,
        updatedAt: at,
      }))
      break
    }
    case 'task.qa_attempted': {
      const payload = event.payload as EventPayloads['task.qa_attempted']
      const task = requireTask(next, payload.taskId)
      next.tasks.set(task.id, freezeEntity({ ...task, qaAttempts: task.qaAttempts + 1, updatedAt: at }))
      break
    }
    case 'agent.upserted': {
      const payload = event.payload as EventPayloads['agent.upserted']
      const existing = next.agents.get(payload.agent.id)
      if (existing !== undefined && existing.status === 'offboarded') {
        throw conflict('已离岗的 Agent 不能复活，请重新创建')
      }
      next.agents.set(payload.agent.id, freezeEntity({ ...payload.agent }))
      break
    }
    case 'agent.offboarded': {
      const payload = event.payload as EventPayloads['agent.offboarded']
      const agent = requireAgent(next, payload.agentId)
      if (agent.core) throw conflict('常设席位不能离岗')
      next.agents.set(agent.id, freezeEntity({
        ...agent,
        status: 'offboarded',
        currentTaskId: null,
        currentRunId: null,
        updatedAt: at,
      }))
      break
    }
    case 'agent.run.started': {
      const payload = event.payload as EventPayloads['agent.run.started']
      next.runs.set(payload.runId, freezeEntity({
        runId: payload.runId,
        agentId: payload.agentId,
        role: payload.role as import('../../shared/entities.js').ActorKind,
        taskId: payload.taskId,
        modelTier: payload.modelTier,
        status: 'running',
        text: '',
        usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 },
        startedAt: at,
        endedAt: null,
      }))
      const agent = next.agents.get(payload.agentId)
      if (agent !== undefined && agent.status !== 'offboarded') {
        next.agents.set(agent.id, freezeEntity({
          ...agent,
          status: 'running',
          currentRunId: payload.runId,
          updatedAt: at,
        }))
      }
      break
    }
    case 'agent.run.completed': {
      const payload = event.payload as EventPayloads['agent.run.completed']
      next.usage = {
        input: next.usage.input + payload.usage.input,
        output: next.usage.output + payload.usage.output,
        cacheRead: next.usage.cacheRead + payload.usage.cacheRead,
        cacheWrite: next.usage.cacheWrite + payload.usage.cacheWrite,
        reasoning: next.usage.reasoning + payload.usage.reasoning,
      }
      closeRun(next, payload.runId, 'completed', at, payload.text, payload.artifact)
      break
    }
    case 'agent.run.failed': {
      const payload = event.payload as EventPayloads['agent.run.failed']
      closeRun(next, payload.runId, 'failed', at, undefined, payload.artifact)
      break
    }
    case 'agent.run.timeout': {
      const payload = event.payload as EventPayloads['agent.run.timeout']
      closeRun(next, payload.runId, 'timeout', at, undefined, payload.artifact)
      break
    }
    case 'command.started': {
      const payload = event.payload as EventPayloads['command.started']
      if (next.commands.has(payload.commandId)) throw conflict('命令已存在')
      next.commands.set(payload.commandId, freezeEntity({
        id: payload.commandId,
        taskId: payload.taskId,
        agentId: payload.agentId,
        command: payload.command,
        purpose: payload.purpose,
        status: 'running',
        exitCode: null,
        signal: null,
        timedOut: false,
        durationMs: 0,
        outputPath: '',
        outputSha256: '',
        stdoutBytes: 0,
        stderrBytes: 0,
        startedAt: payload.startedAt,
        finishedAt: null,
      }))
      break
    }
    case 'command.finished': {
      const payload = event.payload as EventPayloads['command.finished']
      const command = requireCommand(next, payload.commandId)
      next.commands.set(command.id, freezeEntity({
        ...command,
        status: 'finished',
        exitCode: payload.exitCode,
        signal: payload.signal,
        timedOut: payload.timedOut,
        durationMs: payload.durationMs,
        outputPath: payload.outputPath,
        outputSha256: payload.outputSha256,
        stdoutBytes: payload.stdoutBytes,
        stderrBytes: payload.stderrBytes,
        finishedAt: at,
      }))
      break
    }
    case 'node.created': {
      const payload = event.payload as EventPayloads['node.created']
      if (next.tombstones.assets.has(payload.asset.id)) throw conflict('已删除的资产不能被重新创建')
      if (next.tombstones.assetValues.has(`${payload.asset.kind}:${payload.asset.value.toLowerCase()}`)) {
        throw conflict('同值资产已被删除，不能以新 ID 复活')
      }
      if (next.assets.has(payload.asset.id)) throw conflict(`资产已存在：${payload.asset.id}`)
      next.assets.set(payload.asset.id, freezeEntity({ ...payload.asset }))
      break
    }
    case 'node.updated': {
      const payload = event.payload as EventPayloads['node.updated']
      const existing = requireAsset(next, payload.asset.id)
      next.assets.set(existing.id, freezeEntity({ ...payload.asset, createdAt: existing.createdAt, updatedAt: at }))
      break
    }
    case 'node.removed': {
      const payload = event.payload as EventPayloads['node.removed']
      if (!next.assets.has(payload.assetId)) throw conflict('资产不存在或已删除')
      next.assets.delete(payload.assetId)
      next.tombstones.assets.add(payload.assetId)
      if (payload.kind !== undefined && payload.value !== undefined) {
        next.tombstones.assetValues.add(`${payload.kind}:${payload.value.toLowerCase()}`)
      }
      for (const [edgeId, edge] of next.assetEdges) {
        if (edge.from === payload.assetId || edge.to === payload.assetId) {
          next.assetEdges.delete(edgeId)
          next.tombstones.edges.add(edgeId)
        }
      }
      for (const [findingId, finding] of next.findings) {
        if (finding.assetId === payload.assetId) next.findings.delete(findingId)
      }
      break
    }
    case 'edge.created': {
      const payload = event.payload as EventPayloads['edge.created']
      if (next.tombstones.edges.has(payload.assetEdge.id)) throw conflict('已删除的关系不能被重新创建')
      if (next.assetEdges.has(payload.assetEdge.id)) throw conflict('关系已存在')
      if (!next.assets.has(payload.assetEdge.from) || !next.assets.has(payload.assetEdge.to)) {
        throw conflict('关系两端的资产必须存在')
      }
      next.assetEdges.set(payload.assetEdge.id, freezeEntity({ ...payload.assetEdge }))
      break
    }
    case 'edge.updated': {
      const payload = event.payload as EventPayloads['edge.updated']
      const existing = next.assetEdges.get(payload.assetEdge.id)
      if (existing === undefined) throw conflict('关系不存在')
      next.assetEdges.set(existing.id, freezeEntity({ ...payload.assetEdge, createdAt: existing.createdAt }))
      break
    }
    case 'edge.removed': {
      const payload = event.payload as EventPayloads['edge.removed']
      if (!next.assetEdges.has(payload.edgeId)) throw conflict('关系不存在或已删除')
      next.assetEdges.delete(payload.edgeId)
      next.tombstones.edges.add(payload.edgeId)
      break
    }
    case 'vuln.created': {
      const payload = event.payload as EventPayloads['vuln.created']
      if (next.findings.has(payload.finding.id)) throw conflict('漏洞已存在')
      if (payload.finding.status !== 'open') throw conflict('专员只能登记 open 状态的漏洞')
      next.findings.set(payload.finding.id, freezeEntity({ ...payload.finding }))
      break
    }
    case 'vuln.updated': {
      const payload = event.payload as EventPayloads['vuln.updated']
      const existing = requireFinding(next, payload.finding.id)
      assertFindingTransition(existing.status, payload.finding.status)
      next.findings.set(existing.id, freezeEntity({
        ...payload.finding,
        createdAt: existing.createdAt,
        status: payload.finding.status,
        updatedAt: at,
      }))
      break
    }
    case 'board.posted': {
      const payload = event.payload as EventPayloads['board.posted']
      if (next.board.some((entry) => entry.id === payload.entry.id)) throw conflict('看板条目已存在')
      next.board.push(freezeEntity({ ...payload.entry }))
      break
    }
    case 'board.compacted': {
      const payload = event.payload as EventPayloads['board.compacted']
      const removed = new Set(payload.removedIds)
      for (const entry of next.board) {
        if (removed.has(entry.id) && entry.immutable) {
          throw conflict('人类看板发言不可压缩')
        }
      }
      next.board = next.board.filter((entry) => !removed.has(entry.id))
      next.board.push(freezeEntity({ ...payload.summaryEntry }))
      break
    }
    case 'memory.added': {
      const payload = event.payload as EventPayloads['memory.added']
      next.memories.set(payload.memory.id, freezeEntity({ ...payload.memory }))
      break
    }
    case 'memory.updated': {
      const payload = event.payload as EventPayloads['memory.updated']
      const existing = next.memories.get(payload.memory.id)
      if (existing === undefined) throw conflict('记忆不存在')
      next.memories.set(existing.id, freezeEntity({ ...payload.memory, createdAt: existing.createdAt, updatedAt: at }))
      break
    }
    case 'memory.removed': {
      const payload = event.payload as EventPayloads['memory.removed']
      if (!next.memories.has(payload.memoryId)) throw conflict('记忆不存在')
      next.memories.delete(payload.memoryId)
      break
    }
    case 'trace.recorded': {
      const payload = event.payload as EventPayloads['trace.recorded']
      next.traces.push(freezeEntity({ ...payload.trace }))
      break
    }
    case 'meeting.opened': {
      const payload = event.payload as EventPayloads['meeting.opened']
      if (next.meetings.has(payload.meeting.id)) throw conflict('会议已存在')
      for (const meeting of next.meetings.values()) {
        if (meeting.status === 'open') throw conflict('已有进行中的会议')
      }
      next.meetings.set(payload.meeting.id, freezeEntity({ ...payload.meeting }))
      break
    }
    case 'meeting.briefed': {
      const payload = event.payload as EventPayloads['meeting.briefed']
      const meeting = next.meetings.get(payload.meetingId)
      if (meeting === undefined) throw conflict('会议不存在')
      if (meeting.status !== 'open') throw conflict('会议已关闭')
      next.meetings.set(meeting.id, freezeEntity({ ...meeting, briefs: [...meeting.briefs, payload.brief] }))
      break
    }
    case 'meeting.phase': {
      const payload = event.payload as EventPayloads['meeting.phase']
      const meeting = next.meetings.get(payload.meetingId)
      if (meeting === undefined) throw conflict('会议不存在')
      next.meetings.set(meeting.id, freezeEntity({ ...meeting, phase: payload.phase }))
      break
    }
    case 'meeting.closed': {
      const payload = event.payload as EventPayloads['meeting.closed']
      const meeting = next.meetings.get(payload.meetingId)
      if (meeting === undefined) throw conflict('会议不存在')
      next.meetings.set(meeting.id, freezeEntity({
        ...meeting,
        status: 'closed',
        phase: 'closed',
        decision: payload.decision,
        closedAt: payload.closedAt,
      }))
      break
    }
    case 'exploration.budgeted': {
      const payload = event.payload as EventPayloads['exploration.budgeted']
      if (next.exploration === null) throw conflict('探索图不存在')
      const exploration = next.exploration
      next.exploration = freezeEntity({
        ...exploration,
        budget: {
          ...exploration.budget,
          commands: exploration.budget.commands + payload.commands,
          tokens: exploration.budget.tokens + payload.tokens,
          steps: exploration.budget.steps + payload.steps,
        },
        updatedAt: at,
        version: (exploration.version ?? 0) + 1,
      })
      break
    }
    case 'exploration.patched': {
      const payload = event.payload as EventPayloads['exploration.patched']
      const current = next.exploration
      if (current === null) throw conflict('探索图不存在')
      const patch = payload.patch
      if (patch.updatedAt < current.updatedAt) throw conflict('探索图补丁已过期')
      if (payload.baseVersion !== undefined && payload.baseVersion !== (current.version ?? 0)) throw conflict('探索图版本冲突，拒绝旧补丁', { baseVersion: payload.baseVersion, currentVersion: current.version ?? 0 })
      const nodeMap = new Map(current.nodes.map((node) => [node.id, node]))
      for (const node of patch.nodes ?? []) nodeMap.set(node.id, node)
      for (const id of patch.removedNodeIds ?? []) nodeMap.delete(id)
      const edgeMap = new Map(current.edges.map((edge) => [edge.id, edge]))
      for (const edge of patch.edges ?? []) edgeMap.set(edge.id, edge)
      for (const id of patch.removedEdgeIds ?? []) edgeMap.delete(id)
      next.exploration = freezeEntity({
        ...current,
        nodes: [...nodeMap.values()],
        edges: [...edgeMap.values()],
        ...(patch.frontier === undefined ? {} : { frontier: patch.frontier }),
        ...(patch.cursor === undefined ? {} : { cursor: patch.cursor }),
        ...(patch.bestPath === undefined ? {} : { bestPath: patch.bestPath }),
        ...(patch.deadEnds === undefined ? {} : { deadEnds: patch.deadEnds }),
        ...(patch.budget === undefined ? {} : { budget: patch.budget }),
        ...(patch.termination === undefined ? {} : { termination: patch.termination }),
        ...(patch.goal === undefined ? {} : { goal: patch.goal }),
        updatedAt: patch.updatedAt,
        version: (current.version ?? 0) + 1,
      })
      break
    }
    case 'exploration.updated': {
      const payload = event.payload as EventPayloads['exploration.updated']
      if (next.exploration !== null && payload.exploration.updatedAt < next.exploration.updatedAt) throw conflict('探索图快照已过期，拒绝旧状态覆盖')
      next.exploration = freezeEntity({ ...payload.exploration, version: (next.exploration?.version ?? 0) + 1 })
      break
    }
    case 'environment.updated': {
      const payload = event.payload as EventPayloads['environment.updated']
      next.environment = freezeEntity({ ...payload.environment, updatedAt: payload.environment.updatedAt || at })
      break
    }
    case 'automation.task_created':
    case 'automation.seat_triggered': {
      const payload = event.payload as EventPayloads['automation.task_created'] | EventPayloads['automation.seat_triggered']
      next.automationFired.set(payload.dedupeKey, payload.firedAt)
      if (payload.cooldownKey.length > 0) next.automationFired.set(payload.cooldownKey, payload.firedAt)
      break
    }
    case 'runtime.recovery': {
      const payload = event.payload as EventPayloads['runtime.recovery']
      next.runtime = { ...next.runtime, recovery: payload.recovery }
      break
    }
    case 'runtime.paused': {
      const payload = event.payload as EventPayloads['runtime.paused']
      next.runtime = {
        ...next.runtime,
        status: payload.reason === 'mission_deadline' ? 'deadline' : 'paused',
        pausedAt: payload.pausedAt,
        pauseReason: payload.reason,
        generation: next.runtime.generation + 1,
      }
      break
    }
    case 'runtime.resumed': {
      next.runtime = {
        ...next.runtime,
        status: 'running',
        pausedAt: null,
        pauseReason: null,
        generation: next.runtime.generation + 1,
      }
      break
    }
    case 'runtime.deadline_set': {
      const payload = event.payload as EventPayloads['runtime.deadline_set']
      next.runtime = { ...next.runtime, deadline: payload.deadline }
      break
    }
    case 'timer.due': {
      const payload = event.payload as EventPayloads['timer.due']
      next.firedTimers.add(payload.timerId)
      next.timers.delete(payload.timerId)
      break
    }
    case 'handoff.created': {
      const payload = event.payload as EventPayloads['handoff.created']
      next.handoffs.set(payload.handoff.id, freezeEntity({ ...payload.handoff }))
      break
    }
    case 'ledger.recorded': {
      const payload = event.payload as EventPayloads['ledger.recorded']
      next.usage = {
        input: next.usage.input + payload.usage.input,
        output: next.usage.output + payload.usage.output,
        cacheRead: next.usage.cacheRead + payload.usage.cacheRead,
        cacheWrite: next.usage.cacheWrite + payload.usage.cacheWrite,
        reasoning: next.usage.reasoning + payload.usage.reasoning,
      }
      break
    }
    case 'chat.message': {
      const payload = event.payload as EventPayloads['chat.message']
      next.chat.push(freezeEntity({ ...payload.message }))
      break
    }
    case 'chat.cleared': {
      next.chat = []
      break
    }
    default: {
      const exhaustive: never = event
      throw conflict(`未知事件类型：${String((exhaustive as { type?: string }).type)}`)
    }
  }

  if (event.idempotency !== undefined) {
    next.idempotency.set(event.idempotency.key, freezeEntity({
      key: event.idempotency.key,
      requestHash: event.idempotency.requestHash,
      eventSeq: event.seq,
      result: event.idempotency.result ?? null,
      createdAt: at,
      expiresAt: null,
    }))
  }

  refreshTimers(next)
  return next
}

export function reduceAll(state: VeneryState, events: AnyEvent[]): VeneryState {
  return events.reduce((current, event) => reduceEvent(current, event), state)
}
