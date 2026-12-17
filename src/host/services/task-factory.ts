/** Task construction shared by manual, exploration, and automation paths. */

import type { AgentSpec, Task, TaskBudget, TaskEvidence, TaskId, TaskStatus } from '../../shared/entities.js'
import { validation } from '../contracts/errors.js'
import { SPECIALIST_ROLE_KEYS, canonicalSpecialistRole, specialistRoleLabel } from '../../shared/specialist-roles.js'

export const FORBIDDEN_EXECUTION_ROLES = new Set(['commander', 'staff', 'qa', 'human', 'system'])

export interface TaskDraft {
  id: TaskId
  missionId: string
  planId: string | null
  title: string
  goal: string
  acceptance: string
  role: string
  dependsOn: TaskId[]
  assetIds: string[]
  status: 'proposed' | 'approved'
  explorationEdgeId: string | null
  agent: AgentSpec
  priority: number
  budget: TaskBudget
  createdBy: string
  reworkOf: TaskId | null
  reworkDepth: number
  automationDepth: number
  ruleId: string | null
  now: number
}

export function emptyEvidence(): TaskEvidence {
  return { commandIds: [], nodeIds: [], vulnIds: [], paths: [] }
}

export function defaultAgentSpec(role: string): AgentSpec {
  return { name: `专员·${specialistRoleLabel(role)}`, prompt: '', skills: [role], mcp: [], tier: '' }
}

export function normalizeAgentSpec(
  role: string,
  spec: AgentSpec | undefined,
  defaults?: AgentSpec,
): AgentSpec {
  const fallback = defaults ?? defaultAgentSpec(role)
  const base = spec ?? defaultAgentSpec(role)
  const skills = (base.skills.length > 0 ? base.skills : (fallback.skills.length > 0 ? fallback.skills : [role]))
    .map((skill) => canonicalSpecialistRole(skill) ?? skill)
  const systemRole = base.systemRole ?? fallback.systemRole
  return {
    name: base.name.length > 0 ? base.name : (fallback.name.length > 0 ? fallback.name : `专员·${specialistRoleLabel(role)}`),
    prompt: base.prompt.length > 0 ? base.prompt : fallback.prompt,
    skills,
    mcp: base.mcp.length > 0 ? base.mcp : fallback.mcp,
    tier: base.tier.length > 0 ? base.tier : fallback.tier,
    ...(systemRole === undefined ? {} : { systemRole }),
  }
}

export function assertExecutionRole(role: string): void {
  if (FORBIDDEN_EXECUTION_ROLES.has(role)) {
    throw validation(`角色 ${role} 不能作为执行角色；自动化与探索只能派给专员`, { role })
  }
}

export function makeTask(draft: TaskDraft): Task {
  assertExecutionRole(draft.role)
  const role = canonicalSpecialistRole(draft.role)
  if (role === null) {
    throw validation(`未知专员角色：${draft.role}`, { allowed: [...SPECIALIST_ROLE_KEYS] })
  }
  return {
    role,
    id: draft.id,
    missionId: draft.missionId,
    planId: draft.planId,
    title: draft.title,
    goal: draft.goal,
    acceptance: draft.acceptance,
    dependsOn: [...draft.dependsOn],
    assetIds: [...draft.assetIds],
    status: draft.status,
    owner: null,
    leaseUntil: 0,
    evidence: emptyEvidence(),
    explorationEdgeId: draft.explorationEdgeId,
    agent: normalizeAgentSpec(role, draft.agent),
    priority: draft.priority,
    budget: { ...draft.budget },
    reworkOf: draft.reworkOf,
    reworkTaskId: null,
    reworkDepth: draft.reworkDepth,
    blockedReason: null,
    pausedFromStatus: null,
    automationDepth: draft.automationDepth,
    ruleId: draft.ruleId,
    createdBy: draft.createdBy,
    qaAttempts: 0,
    createdAt: draft.now,
    updatedAt: draft.now,
  }
}

export function makeReworkTask(original: Task, id: TaskId, now: number, reason: string): Task {
  return makeTask({
    id,
    missionId: original.missionId,
    planId: original.planId,
    title: `返工：${original.title}`,
    goal: original.goal,
    acceptance: original.acceptance,
    role: original.role,
    dependsOn: [],
    assetIds: original.assetIds,
    status: 'approved',
    explorationEdgeId: original.explorationEdgeId,
    agent: original.agent,
    priority: Math.min(100, original.priority + 5),
    budget: original.budget,
    createdBy: 'qa',
    reworkOf: original.id,
    reworkDepth: original.reworkDepth + 1,
    automationDepth: original.automationDepth,
    ruleId: original.ruleId,
    now,
  })
}

export const TASK_STATUS_ORDER: TaskStatus[] = [
  'proposed', 'approved', 'ready', 'running', 'review', 'passed', 'failed', 'blocked', 'canceled',
]
