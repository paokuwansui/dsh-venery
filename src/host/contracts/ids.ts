/** Identifier generation and time ports. Both are injectable for deterministic replay. */

import { randomUUID } from 'node:crypto'
import type {
  AgentId,
  AssetId,
  BoardId,
  CommandId,
  EdgeId,
  EventId,
  FindingId,
  MemoryId,
  MeetingId,
  MissionId,
  ProjectId,
  RunId,
  TaskId,
  TimerId,
  TraceId,
} from '../../shared/entities.js'

export interface IdGenerator {
  next(prefix: string): string
  project(): ProjectId
  mission(): MissionId
  task(): TaskId
  agent(slug: string): AgentId
  run(): RunId
  edge(): EdgeId
  asset(): AssetId
  finding(): FindingId
  command(): CommandId
  board(): BoardId
  trace(): TraceId
  event(): EventId
  timer(): TimerId
  meeting(): MeetingId
  memory(): MemoryId
}

export class CryptoIdGenerator implements IdGenerator {
  next(prefix: string): string {
    return `${prefix}_${randomUUID().replaceAll('-', '').slice(0, 24)}`
  }
  project(): ProjectId { return this.next('p') }
  mission(): MissionId { return this.next('m') }
  task(): TaskId { return this.next('t') }
  agent(slug: string): AgentId {
    const safe = slug.toLowerCase().replaceAll(/[^a-z0-9_]/g, '_').slice(0, 24)
    return `a_${safe}_${randomUUID().replaceAll('-', '').slice(0, 8)}`
  }
  run(): RunId { return this.next('run') }
  edge(): EdgeId { return this.next('x') }
  asset(): AssetId { return this.next('as') }
  finding(): FindingId { return this.next('v') }
  command(): CommandId { return this.next('cmd') }
  board(): BoardId { return this.next('b') }
  trace(): TraceId { return this.next('tr') }
  event(): EventId { return this.next('ev') }
  timer(): TimerId { return this.next('timer') }
  meeting(): MeetingId { return this.next('mt') }
  memory(): MemoryId { return this.next('mem') }
}

/** Deterministic generator used by tests: prefix_000001, prefix_000002, ... */
export class SeqIdGenerator implements IdGenerator {
  private counters = new Map<string, number>()

  next(prefix: string): string {
    const value = (this.counters.get(prefix) ?? 0) + 1
    this.counters.set(prefix, value)
    return `${prefix}_${String(value).padStart(6, '0')}`
  }
  project(): ProjectId { return this.next('p') }
  mission(): MissionId { return this.next('m') }
  task(): TaskId { return this.next('t') }
  agent(slug: string): AgentId { return this.next(`a_${slug}`) }
  run(): RunId { return this.next('run') }
  edge(): EdgeId { return this.next('x') }
  asset(): AssetId { return this.next('as') }
  finding(): FindingId { return this.next('v') }
  command(): CommandId { return this.next('cmd') }
  board(): BoardId { return this.next('b') }
  trace(): TraceId { return this.next('tr') }
  event(): EventId { return this.next('ev') }
  timer(): TimerId { return this.next('timer') }
  meeting(): MeetingId { return this.next('mt') }
  memory(): MemoryId { return this.next('mem') }
}

export interface Clock {
  now(): number
  setTimeout(ms: number, callback: () => void): number
  clearTimeout(handle: number): void
}

export class SystemClock implements Clock {
  now(): number {
    return Date.now()
  }
  setTimeout(ms: number, callback: () => void): number {
    return Number(setTimeout(callback, ms))
  }
  clearTimeout(handle: number): void {
    clearTimeout(handle)
  }
}

/** Virtual clock: timers only fire when a test advances time explicitly. */
export class FakeClock implements Clock {
  nowMs: number
  private nextHandle = 1
  private timers: Array<{ handle: number; at: number; callback: () => void }> = []

  constructor(start = 1_700_000_000_000) {
    this.nowMs = start
  }

  now(): number {
    return this.nowMs
  }

  setTimeout(ms: number, callback: () => void): number {
    const handle = this.nextHandle++
    this.timers.push({ handle, at: this.nowMs + ms, callback })
    return handle
  }

  clearTimeout(handle: number): void {
    this.timers = this.timers.filter((timer) => timer.handle !== handle)
  }

  advance(ms: number): void {
    this.nowMs += ms
    for (;;) {
      const due = this.timers
        .filter((timer) => timer.at <= this.nowMs)
        .sort((a, b) => a.at - b.at || a.handle - b.handle)[0]
      if (due === undefined) return
      this.timers = this.timers.filter((timer) => timer.handle !== due.handle)
      due.callback()
    }
  }

  pending(): number {
    return this.timers.length
  }
}
