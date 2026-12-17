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

/** The environment specialist is dedicated to the bootstrap/rework task and must not enter the normal role pool. */
export function isEnvironmentSpecialist(agent: Agent): boolean {
  return agent.systemRole === 'environment' || agent.skills.includes('venery-core-environment')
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

/** True for the environment first task and every rework in that task's chain. */
export function isEnvironmentBootstrapTask(state: VeneryState, task: Task): boolean {
  let current: Task | undefined = task
  const seen = new Set<string>()
  while (current !== undefined && current.reworkOf !== null && !seen.has(current.id)) {
    seen.add(current.id)
    current = state.tasks.get(current.reworkOf)
  }
  return current?.createdBy === 'environment'
}

export function assertMissionTransition(from: Mission['status'], to: Mission['status']): void {
  if (from === to) return
  if (from === 'bootstrapping' && (to === 'planning' || to === 'done')) return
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

/** A rework chain is still being worked on (running/ready/review), not yet conclusively failed. */
export function reworkChainInProgress(state: VeneryState, task: Task, seen = new Set<string>()): boolean {
  if (seen.has(task.id)) return false
  seen.add(task.id)
  if (task.reworkTaskId === null) return false
  const rework = state.tasks.get(task.reworkTaskId)
  if (rework === undefined) return false
  if (['proposed', 'approved', 'ready', 'running', 'review'].includes(rework.status)) return true
  if (rework.status === 'failed' && rework.reworkTaskId !== null) return reworkChainInProgress(state, rework, seen)
  return false
}

export function computeReworkDepth(task: Task): number {
  return task.reworkDepth
}

export function evidenceCount(evidence: TaskEvidence): number {
  return evidence.commandIds.length + (evidence.sourceTaskIds ?? []).length + evidence.nodeIds.length + evidence.vulnIds.length + evidence.paths.length
}

export function assertEvidenceReferences(state: VeneryState, evidence: TaskEvidence): void {
  if (evidenceCount(evidence) === 0) {
    throw new VeneryError('EVIDENCE_REQUIRED', '提交必须至少包含一种证据：commandId / sourceTaskId / nodeId / vulnId / path')
  }
  for (const id of evidence.sourceTaskIds ?? []) {
    const source = state.tasks.get(id)
    if (source === undefined || state.mission === null || source.missionId !== state.mission.id) {
      throw validation(`上游 Task 不存在或不属于当前 Mission：${id}`, { taskId: id })
    }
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
  return /^(commands|browser|artifacts|runs)\/[A-Za-z0-9._-]+$/.test(path)
}

/**
 * Assets visible to a task: explicit assets plus assets discovered or referenced by
 * all upstream dependency tasks. This makes a dependent exploit/report task see
 * the recon/vuln assets without requiring the planner to enumerate them manually.
 */
export function taskAssetIds(state: VeneryState, task: Task): string[] {
  const visited = new Set<string>()
  const queue: Task[] = [task]
  const assetIds = new Set<string>(task.assetIds)
  const commandIds = new Set<string>(task.evidence.commandIds)
  const findingIds = new Set<string>(task.evidence.vulnIds)
  for (const id of task.evidence.nodeIds) assetIds.add(id)
  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined || visited.has(current.id)) continue
    visited.add(current.id)
    for (const assetId of current.assetIds) assetIds.add(assetId)
    for (const nodeId of current.evidence.nodeIds) assetIds.add(nodeId)
    for (const commandId of current.evidence.commandIds) commandIds.add(commandId)
    for (const findingId of current.evidence.vulnIds) findingIds.add(findingId)
    for (const dependency of current.dependsOn) {
      const upstream = state.tasks.get(dependency)
      if (upstream !== undefined && !visited.has(upstream.id)) queue.push(upstream)
    }
  }
  for (const command of state.commands.values()) {
    if (command.taskId !== null && visited.has(command.taskId)) commandIds.add(command.id)
  }
  for (const asset of state.assets.values()) {
    if (asset.commandIds.some((commandId) => commandIds.has(commandId))) assetIds.add(asset.id)
  }
  for (const finding of state.findings.values()) {
    if (finding.assetId.length === 0) continue
    if (findingIds.has(finding.id) || finding.commandIds.some((commandId) => commandIds.has(commandId))) assetIds.add(finding.assetId)
  }
  return [...assetIds]
}

export function tasksOfMission(state: VeneryState): Task[] {
  const mission = state.mission
  if (mission === null) return []
  return [...state.tasks.values()].filter((task) => task.missionId === mission.id)
}

/**
 * Number of specialist execution slots that are actually occupied right now.
 *
 * We intentionally count BOTH:
 * - tasks in `running` whose owner is a specialist;
 * - specialist agents whose agent.status is `running` or still carry a run id,
 *   which covers the window after a task is submitted (task is `review`) but
 *   before its Agent run has finished. Counting only `task.status === 'running'`
 *   allowed a 5th specialist to start while the 4th was still completing its
 *   turn after `venery_task_submit`.
 */
export function activeSpecialistCount(state: VeneryState): number {
  const active = new Set<string>()
  const missionId = state.mission?.id
  for (const task of state.tasks.values()) {
    if (missionId !== undefined && task.missionId !== missionId) continue
    if (task.status === 'running' && task.owner !== null) active.add(task.owner)
  }
  for (const agent of state.agents.values()) {
    if (agent.core || agent.role !== 'specialist') continue
    if (agent.status === 'running' || agent.currentRunId !== null) active.add(agent.id)
  }
  return active.size
}

export function allTasksPassed(state: VeneryState): boolean {
  const tasks = tasksOfMission(state)
  return tasks.length > 0 && tasks.every((task) => task.status === 'passed')
}


/** True only when every root task is passed or its failure was resolved by a passing rework chain. */
export function allDeliverableChainsResolved(state: VeneryState): boolean {
  const tasks = tasksOfMission(state)
  if (tasks.length === 0) return false
  const roots = tasks.filter((task) => task.reworkOf === null)
  if (roots.length === 0) return false
  return roots.every((root) => root.status === 'passed' || root.status === 'canceled' || (root.status === 'failed' && !reworkChainInProgress(state, root)))
}

export interface DeliveryState {
  status: 'in_progress' | 'ready_to_close' | 'blocked'
  unresolvedFailed: Task[]
  unresolvedBlocked: Task[]
  unresolvedCanceled: Task[]
  active: Task[]
}

export function computeDeliveryState(state: VeneryState): DeliveryState {
  const tasks = tasksOfMission(state)
  const roots = tasks.filter((task) => task.reworkOf === null)
  const unresolvedFailed = roots.filter((task) => task.status === 'failed' && !reworkChainResolved(state, task))
  const unresolvedBlocked = roots.filter((task) => task.status === 'blocked')
  const unresolvedCanceled = roots.filter((task) => task.status === 'canceled')
  const active = tasks.filter((task) => ['proposed', 'approved', 'ready', 'running', 'review'].includes(task.status))
  return {
    status: unresolvedFailed.length > 0 || unresolvedBlocked.length > 0 || unresolvedCanceled.length > 0
      ? 'blocked'
      : active.length > 0 ? 'in_progress' : 'ready_to_close',
    unresolvedFailed,
    unresolvedBlocked,
    unresolvedCanceled,
    active,
  }
}

export function hasOpenTask(state: VeneryState, statuses: TaskStatus[]): boolean {
  return tasksOfMission(state).some((task) => statuses.includes(task.status))
}
