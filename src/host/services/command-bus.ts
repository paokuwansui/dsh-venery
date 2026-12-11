/**
 * CommandBus: the single write entry point.
 *
 * Validation, authorization, project binding, state guards, idempotency, and
 * durable append all happen here. Handlers never write state themselves.
 */

import type { Actor, Capability, IdempotencyRecord } from '../../shared/entities.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import type { Clock, IdGenerator } from '../contracts/ids.js'
import type { VenerySettings } from '../contracts/config.js'
import type { MissionStore } from '../storage/mission-store.js'
import type { Schema } from '../validation/v.js'
import { ValidationError } from '../validation/v.js'
import { authorize, assertProjectBinding } from '../contracts/permissions.js'
import { VeneryError, asAppError, conflict, validation } from '../contracts/errors.js'
import { sha256Hex, stableStringify } from '../storage/util.js'
import { buildCommandTrace } from './trace-text.js'

export interface CommandContext<P> {
  actor: Actor
  payload: P
  requestId: string
  idempotencyKey: string
  now: number
}

export interface CommandOutcome<R> {
  data: R
  events: UnsequencedEvent[]
  /** Side effects that only run after the frame is durably persisted. */
  after?: () => Promise<void>
  /** Settings commands write their own audit trace. */
  suppressTrace?: boolean
}

export interface CommandDefinition<P, R> {
  op: string
  capability: Capability
  write: boolean
  schema: Schema<P>
  execute(ctx: CommandContext<P>): Promise<CommandOutcome<R>>
}

export interface DispatchInput {
  actor: Actor
  projectId: string
  missionId?: string
  payload: unknown
  idempotencyKey?: string
  expectedSeq?: number
}

export interface DispatchResult<R = unknown> {
  data: R
  eventSeq: number
  replayed: boolean
}

type AnyDefinition = CommandDefinition<unknown, unknown>

const DONE_WRITABLE = new Set([
  'mission.close', 'board.post', 'trace.record',
  'memory.add', 'memory.update', 'memory.remove',
  'config.set', 'automation.upsert', 'automation.toggle',
  'runtime.pause', 'runtime.resume', 'runtime.deadline',
  'chat.send', 'chat.stop', 'chat.clear', 'agent.stop',
])

export class CommandBus {
  private readonly registry = new Map<string, AnyDefinition>()
  private readonly pendingWrites = new Map<string, Promise<DispatchResult<unknown>>>()
  private readonly store: MissionStore
  private readonly clock: Clock
  private readonly ids: IdGenerator
  private readonly settings: () => VenerySettings
  private readonly onAfterError: (error: unknown, op: string) => void

  constructor(options: {
    store: MissionStore
    clock: Clock
    ids: IdGenerator
    settings: () => VenerySettings
    onAfterError?: (error: unknown, op: string) => void
  }) {
    this.store = options.store
    this.clock = options.clock
    this.ids = options.ids
    this.settings = options.settings
    this.onAfterError = options.onAfterError ?? (() => undefined)
  }

  register<P, R>(definition: CommandDefinition<P, R>): void {
    if (this.registry.has(definition.op)) throw new Error(`duplicate op registration: ${definition.op}`)
    this.registry.set(definition.op, definition as unknown as AnyDefinition)
  }

  has(op: string): boolean {
    return this.registry.has(op)
  }

  isWrite(op: string): boolean {
    return this.registry.get(op)?.write ?? false
  }

  ops(): string[] {
    return [...this.registry.keys()].sort()
  }

  async dispatch<R = unknown>(op: string, input: DispatchInput): Promise<DispatchResult<R>> {
    const definition = this.registry.get(op)
    if (definition === undefined) throw validation(`未知 op：${op}`)
    authorize(input.actor, definition.capability)
    assertProjectBinding(input.actor, input.projectId)
    let payload: unknown
    try {
      payload = definition.schema.parse(input.payload, '')
    } catch (error) {
      if (error instanceof ValidationError) {
        throw new VeneryError('VALIDATION', error.message, { path: error.path, op })
      }
      throw error
    }
    if (input.projectId !== this.store.projectId) {
      throw new VeneryError('FORBIDDEN', '请求项目与当前 Mission 不匹配', {
        requested: input.projectId,
        current: this.store.projectId,
      })
    }
    if (input.missionId !== undefined && input.missionId !== this.store.missionId) {
      throw new VeneryError('FORBIDDEN', '请求 Mission 与当前 Mission 不匹配')
    }
    if (definition.write) {
      const mission = this.store.state.mission
      if (mission !== null && mission.status === 'done' && !DONE_WRITABLE.has(op)) {
        throw conflict('Mission 已结束，禁止写入', { op })
      }
    }
    if (input.expectedSeq !== undefined && input.expectedSeq !== this.store.state.seq) {
      throw conflict('状态已变化，请刷新后重试', { expectedSeq: input.expectedSeq, currentSeq: this.store.state.seq })
    }
    const requestId = this.ids.next('req')
    const clientKey = input.idempotencyKey ?? ''
    if (definition.write && clientKey.length === 0) {
      throw validation('写操作必须提供 idempotencyKey', { op })
    }
    const requestHash = sha256Hex(stableStringify({ op, payload }))
    const cacheKey = definition.write ? `${input.actor.kind}:${input.actor.id}:${op}:${clientKey}` : ''
    if (definition.write) {
      const cached = this.store.state.idempotency.get(cacheKey)
      if (cached !== undefined) {
        if (cached.requestHash !== requestHash) {
          throw conflict('幂等键已用于不同请求', { op })
        }
        return { data: cached.result as R, eventSeq: cached.eventSeq, replayed: true }
      }
    }
    const work = async (): Promise<DispatchResult<R>> => {
      const outcome = await definition.execute({
        actor: input.actor,
        payload: payload as never,
        requestId,
        idempotencyKey: clientKey,
        now: this.clock.now(),
      })
      if (!definition.write) {
        return { data: outcome.data as R, eventSeq: this.store.state.seq, replayed: false }
      }
      if (outcome.events.length === 0) {
        throw new VeneryError('INTERNAL', `写操作 ${op} 没有产生任何事件`)
      }
      const recorded: UnsequencedEvent[] = outcome.events.map((event, index) => {
        if (index !== 0) return event
        return {
          ...event,
          idempotency: {
            key: cacheKey,
            requestHash,
            result: toJsonSafe(outcome.data),
          },
        }
      })
      if (outcome.suppressTrace !== true) {
        recorded.push({
          type: 'trace.recorded',
          payload: {
            trace: buildCommandTrace({
              traceId: this.ids.trace(),
              missionId: this.store.missionId,
              actor: input.actor,
              op,
              payload,
              data: outcome.data,
              now: this.clock.now(),
            }),
          },
          actor: input.actor,
        })
      }
      const appended = await this.store.append(recorded)
      const eventSeq = appended[appended.length - 1]?.seq ?? this.store.state.seq
      if (outcome.after !== undefined) {
        try {
          await outcome.after()
        } catch (error) {
          this.onAfterError(error, op)
        }
      }
      return { data: outcome.data as R, eventSeq, replayed: false }
    }
    if (!definition.write) return work()
    const running = this.pendingWrites.get(cacheKey)
    if (running !== undefined) return running as Promise<DispatchResult<R>>
    const promise = work()
    this.pendingWrites.set(cacheKey, promise as Promise<DispatchResult<unknown>>)
    try {
      return await promise
    } finally {
      this.pendingWrites.delete(cacheKey)
    }
  }

  /** Idempotency diagnostics used by tests: returns the persisted record. */
  idempotencyRecord(actor: Actor, op: string, key: string): IdempotencyRecord | undefined {
    return this.store.state.idempotency.get(`${actor.kind}:${actor.id}:${op}:${key}`)
  }

  errorResponse(error: unknown): { code: ReturnType<typeof asAppError>['code']; message: string } {
    const appError = asAppError(error)
    return { code: appError.code, message: appError.message }
  }
}

function toJsonSafe(value: unknown): unknown {
  try {
    return JSON.parse(JSON.stringify(value ?? null)) as unknown
  } catch {
    return null
  }
}
