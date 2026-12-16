/** Agent administration: roster reads and stopping non-core specialists. */

import type { Agent } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str } from '../validation/v.js'
import { requireAgent, tasksOfMission } from '../domain/queries.js'
import { conflict } from '../contracts/errors.js'
import type { UnsequencedEvent } from '../contracts/events.js'

const ListSchema = obj({})
const StopSchema = obj({ agentId: str({ min: 1 }), reason: str({ min: 1, max: 500 }) })

export class AgentService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'agent.list',
      capability: 'agent.read',
      write: false,
      schema: ListSchema,
      execute: async () => {
        const agents = [...this.env.store.state.agents.values()]
          .sort((a, b) => a.createdAt - b.createdAt)
          .map(({ prompt, ...rest }) => ({ ...rest, prompt: prompt.length > 0 ? '<redacted>' : '' }))
        return { data: agents, events: [] }
      },
    })

    this.env.bus.register({
      op: 'agent.stop',
      capability: 'agent.stop',
      write: true,
      schema: StopSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        const agent = requireAgent(state, ctx.payload.agentId)
        if (agent.core) throw conflict('常设席位不能停止', { agentId: agent.id })
        if (agent.status === 'offboarded') throw conflict('Agent 已离岗')
        const events: UnsequencedEvent[] = []
        const runId = agent.currentRunId ?? undefined
        const task = agent.currentTaskId === null ? undefined : state.tasks.get(agent.currentTaskId)
        if (task !== undefined && task.status === 'running') {
          events.push({
            type: 'task.blocked',
            payload: { taskId: task.id, reason: 'agent_offboarded', pausedFromStatus: 'running' },
            actor: { kind: 'system', id: 'system', name: 'system', projectId: ctx.actor.projectId, missionId: this.env.store.missionId },
          })
        }
        events.push({
          type: 'agent.offboarded',
          payload: { agentId: agent.id, handoffId: null },
          actor: ctx.actor,
        })
        return { data: { agentId: agent.id, stopped: true }, events, after: async () => {
          this.env.hooks.stopAgent(agent.id, ctx.payload.reason, runId)
        } }
      },
    })
  }

  idleSpecialists(): Agent[] {
    return [...this.env.store.state.agents.values()].filter((agent) => !agent.core && agent.status === 'idle')
  }

  runningSpecialists(): Agent[] {
    return [...this.env.store.state.agents.values()].filter((agent) => !agent.core && agent.status === 'running')
  }

  specialistWorkload(taskStatus: string): number {
    return tasksOfMission(this.env.store.state).filter((task) => task.status === taskStatus).length
  }
}
