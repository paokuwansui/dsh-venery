/**
 * Shared specialist role / trace-lane display rules.
 *
 * The host stores every specialist agent with agent.role = "specialist"; the
 * business role (recon / vuln / reverse / report ...) lives in task.role,
 * agent.skills and the default agent name. The cockpit must never show a flat
 * "专员" label when a concrete specialist role is known.
 */
import type { AgentSpecView, Task, TraceView } from '../shared/entities.js'
import { SPECIALIST_ROLE_KEYS, canonicalSpecialistRole, type SpecialistRoleKey } from '../shared/specialist-roles.js'
import { roleLabel } from './labels.js'

export interface SpecialistDisplayState {
  readonly agents: ReadonlyMap<string, AgentSpecView>
  readonly tasks: ReadonlyMap<string, Task>
}

/** Human-facing lane / badge names for the seven specialist roles. */
export const SPECIALIST_HAND_LABEL: Record<SpecialistRoleKey, string> = {
  recon: '信息收集手',
  vuln: '漏洞探测手',
  exploit: '漏洞利用手',
  reverse: '逆向审计手',
  privesc: '内网提权手',
  lateral: '内网横向手',
  report: '报告手',
}

export function specialistHandLabel(role: string): string {
  const canonical = canonicalSpecialistRole(role)
  if (canonical !== null) return SPECIALIST_HAND_LABEL[canonical]
  return role.length > 0 ? role : '专员'
}

function roleFromFreeText(value: string): SpecialistRoleKey | null {
  const text = value.trim()
  if (text.length === 0) return null
  const canonical = canonicalSpecialistRole(text)
  if (canonical !== null) return canonical
  const lower = text.toLowerCase()
  for (const key of SPECIALIST_ROLE_KEYS) {
    const label = roleLabel(key)
    if (lower.includes(key) || text.includes(label) || (label.length > 0 && text.includes(`${label}手`))) return key
  }
  return null
}

function latestOwnedTask(state: SpecialistDisplayState, agentId: string): Task | undefined {
  let running: Task | undefined
  let latest: Task | undefined
  for (const task of state.tasks.values()) {
    if (task.owner !== agentId) continue
    if (latest === undefined || task.updatedAt > latest.updatedAt) latest = task
    if (task.status === 'running' || task.status === 'review') {
      if (running === undefined || task.updatedAt > running.updatedAt) running = task
    }
  }
  return running ?? latest
}

/** Resolve the concrete specialist role represented by an agent roster entry. */
export function specialistRoleOfAgent(state: SpecialistDisplayState, agent: AgentSpecView): SpecialistRoleKey | null {
  if (agent.role !== 'specialist') return null
  const task = latestOwnedTask(state, agent.id)
  if (task !== undefined) {
    const taskRole = canonicalSpecialistRole(task.role)
    if (taskRole !== null) return taskRole
  }
  for (const skill of agent.skills) {
    const skillRole = canonicalSpecialistRole(skill)
    if (skillRole !== null) return skillRole
  }
  return roleFromFreeText(agent.name)
}

function genericAgentName(agent: AgentSpecView, role: SpecialistRoleKey | null): boolean {
  const raw = agent.name.trim()
  if (raw.length === 0) return true
  const clean = raw.replace(/^(?:专员|specialist)[·\s_-]*/i, '').trim()
  if (clean.length === 0) return true
  if (role === null) return clean === agent.name && /^(?:专员|specialist)/i.test(raw)
  const roleTitle = specialistHandLabel(role)
  const roleLabelText = roleLabel(role)
  const generic = new Set([role, roleTitle, roleLabelText, `${roleLabelText}专员`])
  return generic.has(clean)
}

function agentTaskLabel(state: SpecialistDisplayState, agent: AgentSpecView): string {
  const task = latestOwnedTask(state, agent.id)
  return task?.title.trim() ?? ''
}

function compactActionLabel(title: string): string {
  const normalized = title.replace(/\s+/g, ' ').trim()
  if (normalized.length === 0) return ''
  const colon = normalized.search(/[：:]/)
  if (colon > 0 && colon <= 24) return normalized.slice(0, colon).trim()
  return normalized
}

/** Human-facing action label for an individual agent's lane. */
export function specialistActionLabel(state: SpecialistDisplayState, agent: AgentSpecView): string {
  const taskTitle = agentTaskLabel(state, agent)
  if (taskTitle.length > 0) return compactActionLabel(taskTitle)
  const role = specialistRoleOfAgent(state, agent)
  if (!genericAgentName(agent, role)) return agent.name.replace(/^(?:专员|specialist)[·\s_-]*/i, '').trim()
  if (role !== null) return specialistHandLabel(role)
  return agent.name.trim() || '专员'
}

/** Full task/codename label for the lane chip tooltip. */
export function specialistActionDetail(state: SpecialistDisplayState, agent: AgentSpecView): string {
  const taskTitle = agentTaskLabel(state, agent)
  if (taskTitle.length > 0) return taskTitle
  return specialistActionLabel(state, agent)
}

function findAgentForTrace(state: SpecialistDisplayState, trace: TraceView): AgentSpecView | undefined {
  if (trace.actor.agentId !== undefined) {
    const byId = state.agents.get(trace.actor.agentId)
    if (byId !== undefined) return byId
  }
  for (const agent of state.agents.values()) {
    if (agent.role === trace.actor.kind && agent.name === trace.actor.name) return agent
  }
  return undefined
}

/** Resolve the concrete specialist role of a trace row. */
export function specialistRoleOfTrace(state: SpecialistDisplayState, trace: TraceView): SpecialistRoleKey | null {
  if (trace.actor.kind !== 'specialist') return null
  const taskIds = [trace.taskId, ...(trace.refs.taskIds ?? [])].filter((id): id is string => typeof id === 'string' && id.length > 0)
  for (const taskId of taskIds) {
    const task = state.tasks.get(taskId)
    if (task === undefined) continue
    const taskRole = canonicalSpecialistRole(task.role)
    if (taskRole !== null) return taskRole
  }
  const agent = findAgentForTrace(state, trace)
  if (agent !== undefined) {
    const agentRole = specialistRoleOfAgent(state, agent)
    if (agentRole !== null) return agentRole
  }
  return roleFromFreeText(trace.actor.name)
}

/**
 * Stable trace lane key. Every specialist agent gets its own lane, even when
 * two agents share the same business role; the lane label comes from the
 * agent's current task/action instead of the role name.
 */
export function traceLaneKey(state: SpecialistDisplayState, trace: TraceView): string {
  if (trace.actor.kind !== 'specialist') {
    return `${trace.actor.kind}:${trace.actor.name || trace.actor.kind}`
  }
  const agent = findAgentForTrace(state, trace)
  if (agent !== undefined) return agentLaneKey(agent)
  return `specialist:name:${trace.actor.name || 'unknown'}`
}

export function agentLaneKey(agent: AgentSpecView): string {
  if (agent.role !== 'specialist') return `${agent.role}:${agent.name}`
  return `specialist:agent:${agent.id}`
}

/** Lane keys belonging to agents that have already left the roster. */
export function offboardedLaneKeys(state: SpecialistDisplayState): ReadonlySet<string> {
  const keys = new Set<string>()
  for (const agent of state.agents.values()) {
    if (agent.status === 'offboarded') keys.add(agentLaneKey(agent))
  }
  return keys
}

/**
 * Lanes that are actually executing right now.
 *
 * Important: a task in `review` still keeps `task.owner`, but that does NOT
 * mean its specialist is still running. Only `agent.status === 'running'`
 * (or a still-attached currentTaskId from an active run) may light a lane.
 */
export function activeTraceLanes(state: SpecialistDisplayState): ReadonlySet<string> {
  const active = new Set<string>()
  for (const agent of state.agents.values()) {
    if (agent.status === 'running' || agent.currentTaskId !== null) {
      active.add(agentLaneKey(agent))
    }
  }
  // Defensive: a running task must always light its owner lane even if the
  // agent projection arrived one tick earlier/later.
  for (const task of state.tasks.values()) {
    if (task.status !== 'running' || task.owner === null) continue
    const agent = state.agents.get(task.owner)
    if (agent !== undefined) active.add(agentLaneKey(agent))
  }
  return active
}

/** Target/legend display name for a lane key. */
export function laneDisplayName(key: string, state?: SpecialistDisplayState): string {
  if (key.startsWith('specialist:agent:')) {
    const agent = state?.agents.get(key.slice('specialist:agent:'.length))
    if (agent !== undefined) return specialistActionLabel(state as SpecialistDisplayState, agent)
    return '专员'
  }
  if (key.startsWith('specialist:role:')) return specialistHandLabel(key.slice('specialist:role:'.length))
  if (key.startsWith('specialist:name:')) return key.slice('specialist:name:'.length) || '专员'
  const separator = key.indexOf(':')
  const kind = separator < 0 ? key : key.slice(0, separator)
  const name = separator < 0 ? '' : key.slice(separator + 1)
  if (kind === 'system') return '系统'
  if (kind === 'human') return name || '人类'
  if (kind === 'commander' || kind === 'staff' || kind === 'qa') {
    const base = roleLabel(kind)
    return name.length === 0 || name === base ? base : `${base} · ${name}`
  }
  return name || kind || '未知'
}

function traceTaskTitle(state: SpecialistDisplayState, trace: TraceView): string {
  for (const taskId of [trace.taskId, ...(trace.refs.taskIds ?? [])]) {
    if (typeof taskId !== 'string' || taskId.length === 0) continue
    const task = state.tasks.get(taskId)
    if (task !== undefined && task.title.trim().length > 0) return task.title.trim()
  }
  const agent = findAgentForTrace(state, trace)
  if (agent !== undefined) return agentTaskLabel(state, agent)
  return ''
}

/** Trace-row actor label: concrete role plus the trace task/action (or codename when no task exists). */
export function traceActorLabel(state: SpecialistDisplayState, trace: TraceView): string {
  if (trace.actor.kind === 'system') return '系统'
  if (trace.actor.kind !== 'specialist') return trace.actor.name || roleLabel(trace.actor.kind)
  const role = specialistRoleOfTrace(state, trace)
  const agent = findAgentForTrace(state, trace)
  const rawName = (agent?.name ?? trace.actor.name).trim()
  if (role === null) return rawName || '专员'
  const title = specialistHandLabel(role)
  const action = compactActionLabel(traceTaskTitle(state, trace))
  if (action.length > 0 && action !== title) return `${title} · ${action}`
  const cleanName = rawName.replace(/^(?:专员|specialist)[·\s_-]*/i, '').trim()
  const genericNames = new Set([title, roleLabel(role), `${roleLabel(role)}专员`, role, ''])
  if (cleanName.length === 0 || genericNames.has(cleanName)) return title
  return `${title} · ${cleanName}`
}

/** Badge/type label for agent roster cards and agent detail drawers. */
export function agentRoleDisplayLabel(state: SpecialistDisplayState, agent: AgentSpecView): string {
  if (agent.role !== 'specialist') return roleLabel(agent.role)
  const role = specialistRoleOfAgent(state, agent)
  return role === null ? roleLabel(agent.role) : specialistHandLabel(role)
}
