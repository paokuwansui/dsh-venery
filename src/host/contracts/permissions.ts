/** Role capability matrix. Authorization always runs on the server. */

import type { ActorKind, Capability } from '../../shared/entities.js'
import { CAPABILITIES } from '../../shared/entities.js'
import { forbidden } from './errors.js'
import type { Actor } from '../../shared/entities.js'

const ALL = new Set<Capability>(CAPABILITIES)

function set(...capabilities: Capability[]): ReadonlySet<Capability> {
  for (const capability of capabilities) {
    if (!ALL.has(capability)) throw new Error(`unknown capability ${capability}`)
  }
  return new Set(capabilities)
}

export const CAPABILITY_TABLE: Record<ActorKind, ReadonlySet<Capability>> = {
  human: set(
    'project.create', 'project.read', 'project.setScope', 'project.delete',
    'mission.read', 'mission.updateGoal', 'mission.close',
    'plan.approve',
    'task.create', 'task.reopen', 'task.cancel',
    'asset.read', 'asset.delete',
    'finding.read', 'finding.status',
    'board.read', 'board.post',
    'trace.read', 'trace.record',
    'memory.read', 'memory.write',
    'exploration.read',
    'environment.read', 'environment.write',
    'meeting.request', 'meeting.report', 'meeting.close',
    'runtime.pause', 'runtime.resume', 'runtime.deadline',
    'recovery.update', 'recovery.answer',
    'config.read', 'config.write', 'automation.read', 'automation.write',
    'agent.read', 'agent.stop',
    'chat.commander',
  ),
  commander: set(
    'project.read', 'mission.read', 'mission.updateGoal', 'mission.close',
    'plan.approve',
    'task.create', 'task.approve', 'task.ready', 'task.assign', 'task.reopen', 'task.cancel',
    'asset.read', 'finding.read', 'finding.status',
    'board.read', 'board.post',
    'trace.read', 'trace.record',
    'memory.read', 'memory.write',
    'exploration.read', 'exploration.next', 'exploration.mark',
    'environment.read', 'environment.write',
    'meeting.request', 'meeting.report', 'meeting.close',
    'runtime.pause', 'runtime.resume',
    'recovery.update', 'recovery.answer',
    'agent.read', 'agent.stop',
  ),
  staff: set(
    'project.read', 'mission.read',
    'plan.write', 'task.create',
    'asset.read', 'finding.read', 'finding.status',
    'board.read', 'board.post',
    'trace.read', 'trace.record',
    'memory.read', 'memory.write',
    'exploration.read', 'exploration.next', 'exploration.mark',
    'environment.read',
    'meeting.report',
  ),
  specialist: set(
    'project.read', 'mission.read',
    'task.submit', 'task.block',
    'asset.read', 'asset.write', 'asset.delete',
    'finding.read', 'finding.write',
    'environment.read', 'environment.write',
    'board.read', 'board.post',
    'trace.read', 'trace.record',
    'memory.read',
    'meeting.report',
  ),
  qa: set(
    'project.read', 'mission.read',
    'task.qaAccept', 'task.qaReject', 'task.qa_attempt',
    'asset.read', 'finding.read',
    'environment.read',
    'board.read', 'board.post',
    'trace.read', 'trace.record',
    'memory.read',
    'meeting.report',
  ),
  system: set(
    'mission.read', 'mission.bootstrapComplete',
    'task.create', 'task.approve', 'task.ready', 'task.assign', 'task.failed', 'task.block',
    'task.reopen', 'task.cancel', 'task.qa_attempt',
    'agent.read', 'agent.write', 'agent.stop',
    'asset.read', 'finding.read',
    'environment.read',
    'board.read', 'board.post',
    'trace.read', 'trace.record',
    'exploration.read', 'exploration.next', 'exploration.mark',
    'environment.read', 'environment.write',
    'meeting.request', 'meeting.report', 'meeting.close',
    'runtime.pause', 'runtime.resume',
    'recovery.update', 'recovery.answer',
  ),
}

export function can(kind: ActorKind, capability: Capability): boolean {
  return CAPABILITY_TABLE[kind].has(capability)
}

export function authorize(actor: Actor, capability: Capability): void {
  if (!CAPABILITY_TABLE[actor.kind].has(capability)) {
    throw forbidden(`角色 ${actor.kind} 无权限执行 ${capability}`, { capability, actor: actor.kind })
  }
}

export function capabilitiesOf(kind: ActorKind): Capability[] {
  return [...CAPABILITY_TABLE[kind]].sort()
}

/** Asserts the actor is bound to the project it asks about. */
export function assertProjectBinding(actor: Actor, projectId: string | undefined): void {
  if (projectId !== undefined && actor.projectId !== projectId) {
    throw forbidden('跨项目访问被拒绝', { actorProject: actor.projectId, requested: projectId })
  }
}

/** Human and system share the same authority to reopen only paused work. */
export function isSystemPauseReopen(actor: Actor, pausedFromStatus: string | null): boolean {
  return actor.kind === 'system' && pausedFromStatus === 'running'
}
