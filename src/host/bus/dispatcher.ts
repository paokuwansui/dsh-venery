/**
 * Durable dispatcher: at-least-once fan-out with retries and dead letters.
 * Consumers must be idempotent; offsets only move forward.
 */

import { appendFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AnyEvent } from '../contracts/events.js'
import type { Clock } from '../contracts/ids.js'
import type { MissionStore } from '../storage/mission-store.js'
import type { ConsumerOffsets } from '../storage/consumer-offset.js'
import { ensureDir, sha256Hex, stableStringify } from '../storage/util.js'
import { asAppError } from '../contracts/errors.js'

export interface DispatcherConsumer {
  id: string
  handle(event: AnyEvent): Promise<void>
}

export interface DispatcherOptions {
  store: MissionStore
  offsets: ConsumerOffsets
  consumers: DispatcherConsumer[]
  clock: Clock
  retryDelaysMs: number[]
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
}

export class Dispatcher {
  private readonly options: DispatcherOptions
  private running = false
  private pending = false
  private stopped = false
  private drainPromise: Promise<void> | null = null
  private readonly deadLetterKeys = new Set<string>()

  constructor(options: DispatcherOptions) {
    this.options = options
  }

  kick(): Promise<void> {
    if (this.stopped) return Promise.resolve()
    if (this.running) {
      this.pending = true
      return this.drainPromise ?? Promise.resolve()
    }
    this.running = true
    this.drainPromise = (async () => {
      try {
        do {
          this.pending = false
          await this.drain()
        } while (this.pending && !this.stopped)
      } finally {
        this.running = false
        this.drainPromise = null
      }
    })()
    return this.drainPromise
  }

  private async drain(): Promise<void> {
    for (;;) {
      let progressed = false
      for (const consumer of this.options.consumers) {
        if (this.stopped) return
        const offset = this.options.offsets.get(consumer.id, this.options.store.seq)
        const frames = this.options.store.readFramesAfter(offset)
        for (const frame of frames) {
          for (const event of frame.events) {
            if (event.seq <= offset) continue
            await this.deliver(consumer, event)
            await this.options.offsets.advance(consumer.id, event.seq)
            progressed = true
          }
        }
      }
      if (!progressed) return
    }
  }

  private async deliver(consumer: DispatcherConsumer, event: AnyEvent): Promise<void> {
    let lastError: unknown = null
    for (const delay of this.options.retryDelaysMs) {
      if (delay > 0) await this.wait(delay)
      try {
        await consumer.handle(event)
        return
      } catch (error) {
        lastError = error
      }
    }
    await this.deadLetter(consumer, event, lastError)
  }

  private wait(ms: number): Promise<void> {
    return new Promise((resolve) => {
      this.options.clock.setTimeout(ms, resolve)
    })
  }

  private async deadLetter(consumer: DispatcherConsumer, event: AnyEvent, error: unknown): Promise<void> {
    const appError = asAppError(error)
    const key = `${consumer.id}:${event.eventId}`
    if (this.deadLetterKeys.has(key)) return
    this.deadLetterKeys.add(key)
    const missionDir = this.options.store.paths.missionDir
    try {
      await ensureDir(missionDir)
      await appendFile(
        join(missionDir, 'deadletters.jsonl'),
        `${stableStringify({
          ts: this.options.clock.now(),
          consumerId: consumer.id,
          eventId: event.eventId,
          eventType: event.type,
          seq: event.seq,
          error: appError,
          digest: sha256Hex(stableStringify({ consumerId: consumer.id, eventId: event.eventId })),
        })}\n`,
        'utf8',
      )
    } catch {
      // Dead-letter file failure must not break other consumers.
    }
    this.options.log('error', 'consumer dead letter', { consumerId: consumer.id, eventId: event.eventId, code: appError.code })
  }

  async stop(): Promise<void> {
    this.stopped = true
    if (this.drainPromise !== null) await this.drainPromise.catch(() => undefined)
    await this.options.offsets.flush()
  }
}
