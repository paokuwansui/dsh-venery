/** Durable timers: persisted intent + one live timeout, firing `timer.due` events only. */

import type { TimerRecord } from '../../shared/entities.js'
import type { ServiceEnv } from '../services/types.js'

export class TimerRegistry {
  private readonly env: ServiceEnv
  private readonly onDue: (record: TimerRecord) => Promise<void>
  private handle: number | null = null
  private disposed = false

  constructor(env: ServiceEnv, onDue: (record: TimerRecord) => Promise<void>) {
    this.env = env
    this.onDue = onDue
  }

  resync(): void {
    if (this.disposed) return
    if (this.handle !== null) {
      this.env.clock.clearTimeout(this.handle)
      this.handle = null
    }
    const timers = [...this.env.store.state.timers.values()].sort((a, b) => a.dueAt - b.dueAt)
    const next = timers[0]
    if (next === undefined) return
    const delay = Math.max(0, next.dueAt - this.env.clock.now())
    this.handle = this.env.clock.setTimeout(delay, () => {
      this.handle = null
      void this.fire(next)
    })
  }

  private async fire(record: TimerRecord): Promise<void> {
    if (this.disposed) return
    if (!this.env.store.state.timers.has(record.timerId)) {
      this.resync()
      return
    }
    try {
      await this.env.store.append([{
        type: 'timer.due',
        payload: { timerId: record.timerId, kind: record.kind, entityId: record.entityId, dueAt: record.dueAt },
        actor: {
          kind: 'system',
          id: 'system',
          name: 'timer',
          projectId: this.env.store.projectId,
          missionId: this.env.store.missionId,
        },
      }])
      await this.onDue(record)
    } catch {
      // A timer failure must not stop the runtime; the next resync re-arms remaining timers.
    } finally {
      this.resync()
    }
  }

  dispose(): void {
    this.disposed = true
    if (this.handle !== null) this.env.clock.clearTimeout(this.handle)
    this.handle = null
  }
}
