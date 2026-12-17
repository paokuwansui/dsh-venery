/** Goal consumer: writes exploration outcomes from QA facts, never from model claims. */

import type { ServiceEnv } from '../services/types.js'
import type { AnyEvent } from '../contracts/events.js'
import type { RuntimeKernel } from '../runtime/kernel.js'
import type { ExplorationService } from '../services/exploration-service.js'
import { isEnvironmentBootstrapTask } from '../domain/queries.js'

export class GoalService {
  private readonly env: ServiceEnv
  private readonly kernel: RuntimeKernel
  private readonly exploration: ExplorationService

  constructor(env: ServiceEnv, kernel: RuntimeKernel, exploration: ExplorationService) {
    this.env = env
    this.kernel = kernel
    this.exploration = exploration
  }

  async handleEvent(event: AnyEvent): Promise<void> {
    if (event.type === 'task.accepted') {
      const task = this.env.store.state.tasks.get(event.payload.taskId)
      if (task !== undefined && isEnvironmentBootstrapTask(this.env.store.state, task) && this.env.store.state.mission?.status === 'bootstrapping' && this.env.store.state.environment?.initialized === true) {
        try {
          await this.env.bus.dispatch('mission.bootstrapComplete', {
            actor: this.system(),
            projectId: this.env.store.projectId,
            missionId: this.env.store.missionId,
            payload: {},
            idempotencyKey: `sys:bootstrap-complete:${this.env.store.state.seq}`,
          })
        } catch (error) {
          this.env.log('warn', 'mission bootstrap completion failed', { error: (error as Error).message })
        }
      }
      await this.kernel.onTaskAccepted(event.payload.taskId)
      return
    }
    if (event.type === 'task.rejected') {
      if (event.payload.reworkTaskId === null) {
        const task = this.env.store.state.tasks.get(event.payload.taskId)
        if (task?.explorationEdgeId !== null && task?.explorationEdgeId !== undefined) {
          await this.exploration.markOutcome(task.explorationEdgeId, 'dead', this.system(), `QA rejected without rework: ${event.payload.reason}`)
        }
      }
      return
    }
    if (event.type === 'task.failed') {
      const task = this.env.store.state.tasks.get(event.payload.taskId)
      if (task?.explorationEdgeId !== null && task?.explorationEdgeId !== undefined) {
        await this.exploration.markOutcome(task.explorationEdgeId, 'dead', this.system(), `Task failed: ${event.payload.reason}`)
      }
      return
    }
    if (event.type === 'task.blocked') {
      const reason = event.payload.reason
      if (reason === 'paused') return
      const task = this.env.store.state.tasks.get(event.payload.taskId)
      if (task?.explorationEdgeId !== null && task?.explorationEdgeId !== undefined) {
        // A blocked task was interrupted before it could produce evidence. It
        // must remain reopenable; only an actual QA rejection or task failure
        // is evidence that the action is a dead end.
        await this.exploration.markOutcome(task.explorationEdgeId, 'blocked', this.system(), reason)
      }
      return
    }
    if (event.type === 'task.canceled') {
      const task = this.env.store.state.tasks.get(event.payload.taskId)
      if (task?.explorationEdgeId !== null && task?.explorationEdgeId !== undefined) {
        await this.exploration.markOutcome(task.explorationEdgeId, 'candidate', this.system(), 'Task canceled; edge returned to candidates')
      }
    }
  }

  private system(): import('../../shared/entities.js').Actor {
    return {
      kind: 'system',
      id: 'system',
      name: 'runtime',
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
    }
  }
}
