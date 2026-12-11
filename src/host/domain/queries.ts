/** State queries and legality helpers. Pure functions over materialized state. */

import type {
  Agent,
  Asset,
  BoardEntry,
  CommandRecord,
  Finding,
  Memory,
  Meeting,
  Mission,
  Plan,
  Project,
  Task,
  TaskEvidence,
  TaskStatus,
} from '../../shared/entities.js'
import type { VeneryState } from './state.js'
import { conflict, notFound, validation, VeneryError } from '../contracts/errors.js'

export function requireProject(state: VeneryState): Project {
  if (state.project === null) throw notFound('项目', state.projectId)
  return state.project
}

export function requireMission(state: VeneryState): Mission {
  if (state.mission === null) throw notFound('Mission', state.projectId)
  return state.mission
}

export function requireTask(state: VeneryState, taskId: string): Task {
  const task = state.tasks.get(taskId)
  if (task === undefined) throw notFound('Task', taskId)
  return task
}

export function requireAgent(state: VeneryState, agentId: string): Agent {
  const agent = state.agents.get(agentId)
  if (agent === undefined) throw notFound('Agent', agentId)
  return agent
}

export function requireAsset(state: VeneryState, assetId: string): Asset {
  const asset = state.assets.get(assetId)
  if (asset === undefined) throw notFound('资产', assetId)
  return asset
}

export function requireFinding(state: VeneryState, findingId: string): Finding {
  const finding = state.findings.get(findingId)
  if (finding === undefined) throw notFound('漏洞', findingId)
  return finding
}

export function requireCommand(state: VeneryState, commandId: string): CommandRecord {
  const command = state.commands.get(commandId)
  if (command === undefined) throw notFound('命令', commandId)
  return command
}

export function requirePlan(state: VeneryState, planId: string): Plan {
  const plan = state.plans.get(planId)
  if (plan === undefined) throw notFound('计划', planId)
  return plan
}

export function requireBoardEntry(state: VeneryState, entryId: string): BoardEntry {
  const entry = state.board.find((item) => item.id === entryId)
  if (entry === undefined) throw notFound('看板条目', entryId)
  return entry
}

export function requireMeeting(state: VeneryState, meetingId: string): Meeting {
  const meeting = state.meetings.get(meetingId)
  if (meeting === undefined) throw notFound('会议', meetingId)
  return meeting
}

export function requireMemory(state: VeneryState, memoryId: string): Memory {
  const memory = state.memories.get(memoryId)
  if (memory === undefined) throw notFound('记忆', memoryId)
  return memory
}

export function findMissionById(state: VeneryState, missionId: string): Mission {
  const mission = requireMission(state)
  if (mission.id !== missionId) throw notFound('Mission', missionId)
  return mission
}

/* ------------------------------------------------------------------ legality */

export function assertMissionTransition(from: Mission['status'], to: Mission['status']): void {
  if (from === to) return
  if (from === 'planning' && (to === 'running' || to === 'done')) return
  if (from === 'running' && to === 'done') return
  throw conflict(`Mission 不能从 ${from} 转移到 ${to}`)
}

export function assertTaskStatus(task: Task, allowed: TaskStatus[], action: string): void {
  if (!allowed.includes(task.status)) {
    throw conflict(`Task ${task.id} 当前为 ${task.status}，不能${action}`, {
      taskId: task.id,
      status: task.status,
      allowed,
    })
  }
}

export function assertTaskOwner(task: Task, actorAgentId: string | undefined): void {
  if (actorAgentId === undefined || task.owner !== actorAgentId) {
    throw conflict('只有当前 owner 可以提交该 Task', { taskId: task.id, owner: task.owner })
  }
}

export function dependenciesSatisfied(state: VeneryState, task: Task): boolean {
  return task.dependsOn.every((dependencyId) => {
    const dependency = state.tasks.get(dependencyId)
    if (dependency === undefined) return false
    if (dependency.status === 'passed') return true
    if (dependency.status === 'failed') return reworkChainResolved(state, dependency)
    return false
  })
}

/** A failed task is resolved once a descendant Rework task passed. */
export function reworkChainResolved(state: VeneryState, task: Task, seen = new Set<string>()): boolean {
  if (seen.has(task.id)) return false
  seen.add(task.id)
  const rework = task.reworkTaskId === null ? undefined : state.tasks.get(task.reworkTaskId)
  if (rework === undefined) return false
  if (rework.status === 'passed') return true
  if (rework.status === 'failed' || rework.status === 'canceled') return reworkChainResolved(state, rework, seen)
  return false
}

export function computeReworkDepth(task: Task): number {
  return task.reworkDepth
}

export function evidenceCount(evidence: TaskEvidence): number {
  return evidence.commandIds.length + evidence.nodeIds.length + evidence.vulnIds.length + evidence.paths.length
}

export function assertEvidenceReferences(state: VeneryState, evidence: TaskEvidence): void {
  if (evidenceCount(evidence) === 0) {
    throw new VeneryError('EVIDENCE_REQUIRED', '提交必须至少包含一种证据：commandId / nodeId / vulnId / path')
  }
  for (const id of evidence.commandIds) {
    if (!state.commands.has(id)) throw validation(`命令不存在：${id}`, { commandId: id })
  }
  for (const id of evidence.nodeIds) {
    if (!state.assets.has(id)) throw validation(`资产不存在：${id}`, { assetId: id })
  }
  for (const id of evidence.vulnIds) {
    if (!state.findings.has(id)) throw validation(`漏洞不存在：${id}`, { vulnId: id })
  }
  for (const path of evidence.paths) {
    if (!isSafeBlobPath(path)) throw validation(`证据路径非法：${path}`, { path })
  }
}

export function isSafeBlobPath(path: string): boolean {
  if (path.length === 0 || path.startsWith('/') || path.includes('\\') || path.includes('\0')) return false
  if (path.includes('..')) return false
  return /^(commands|browser|artifacts)\/[A-Za-z0-9._-]+$/.test(path)
}

export function tasksOfMission(state: VeneryState): Task[] {
  const mission = state.mission
  if (mission === null) return []
  return [...state.tasks.values()].filter((task) => task.missionId === mission.id)
}

export function allTasksPassed(state: VeneryState): boolean {
  const tasks = tasksOfMission(state)
  return tasks.length > 0 && tasks.every((task) => task.status === 'passed')
}

export function hasOpenTask(state: VeneryState, statuses: TaskStatus[]): boolean {
  return tasksOfMission(state).some((task) => statuses.includes(task.status))
}
