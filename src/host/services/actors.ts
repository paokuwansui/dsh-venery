/** Actor constructors. Actors are always bound server-side, never taken from request bodies. */

import type { Actor, ActorKind, Agent } from '../../shared/entities.js'

export const HUMAN_ACTOR_ID = 'local-human'
export const HUMAN_ACTOR_NAME = '本机用户'

export function humanActor(projectId: string, missionId?: string): Actor {
  const actor: Actor = { kind: 'human', id: HUMAN_ACTOR_ID, name: HUMAN_ACTOR_NAME, projectId }
  if (missionId !== undefined) actor.missionId = missionId
  return actor
}

export function systemActorFor(projectId: string, missionId: string): Actor {
  return { kind: 'system', id: 'system', name: 'runtime', projectId, missionId }
}

export function agentActor(agent: Agent, projectId: string, missionId: string, taskId: string | null, runId?: string): Actor {
  const kind: ActorKind = agent.role === 'commander' || agent.role === 'staff' || agent.role === 'qa' || agent.role === 'specialist'
    ? agent.role
    : 'specialist'
  const actor: Actor = { kind, id: agent.id, name: agent.name, projectId, missionId }
  if (taskId !== null) actor.taskId = taskId
  if (runId !== undefined) actor.runId = runId
  return actor
}

export function actorLabel(kind: ActorKind): string {
  switch (kind) {
    case 'human': return '人类'
    case 'commander': return '总指挥'
    case 'staff': return '参谋'
    case 'specialist': return '专员'
    case 'qa': return 'QA'
    case 'system': return '系统'
  }
}
