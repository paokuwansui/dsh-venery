/**
 * Durable mission store: append-only frame log as the single source of truth,
 * a snapshot used only as a cache, and deterministic replay.
 */

import { open, readFile, stat, truncate } from 'node:fs/promises'
import { join } from 'node:path'
import type { Actor, EventId, EpochMs, ProjectId } from '../../shared/entities.js'
import { SCHEMA_VERSION } from '../../shared/entities.js'
import type { AnyEvent, DomainEvent, EventFrame, UnsequencedEvent } from '../contracts/events.js'
import type { Clock, IdGenerator } from '../contracts/ids.js'
import type { VeneryState } from '../domain/state.js'
import { createEmptyState, deserializeState, serializeState } from '../domain/state.js'
import { reduceAll, reduceEvent } from '../domain/reducer.js'
import { MissionLock } from './lock.js'
import {
  appendLineDurable,
  ensureDir,
  pathExists,
  readTextIfExists,
  sha256Hex,
  stableStringify,
  writeFileAtomic,
} from './util.js'
import { VeneryError, conflict } from '../contracts/errors.js'

export interface MissionPaths {
  missionDir: string
  events: string
  snapshot: string
  consumers: string
  blobs: string
  commands: string
  browser: string
  artifacts: string
  runs: string
  work: string
  lock: string
}

export function missionPaths(projectDir: string, missionId: string): MissionPaths {
  const missionDir = join(projectDir, 'missions', missionId)
  const blobs = join(missionDir, 'blobs')
  return {
    missionDir,
    events: join(missionDir, 'events.jsonl'),
    snapshot: join(missionDir, 'snapshot.json'),
    consumers: join(missionDir, 'consumers.json'),
    blobs,
    commands: join(blobs, 'commands'),
    browser: join(blobs, 'browser'),
    artifacts: join(blobs, 'artifacts'),
    runs: join(blobs, 'runs'),
    work: join(missionDir, 'work'),
    lock: join(missionDir, 'locks', 'mission.lock'),
  }
}

export interface SnapshotFile {
  schemaVersion: number
  lastSeq: number
  projectId: string
  missionId: string
  checksum: string
  state: unknown
}

export interface MissionStoreOptions {
  projectId: ProjectId
  missionId: string
  paths: MissionPaths
  clock: Clock
  ids: IdGenerator
  snapshotEvery?: number
}

type StoreListener = (events: AnyEvent[], state: VeneryState) => void

interface ParsedLog {
  frames: EventFrame[]
  /** Byte length of the prefix that parses as complete, valid frames. */
  validBytes: number
  fileBytes: number
}

export class MissionStore {
  readonly projectId: ProjectId
  readonly missionId: string
  readonly paths: MissionPaths
  private readonly clock: Clock
  private readonly ids: IdGenerator
  private readonly snapshotEvery: number
  private readonly lock: MissionLock
  private readonly listeners = new Set<StoreListener>()
  private current: VeneryState
  private frames: EventFrame[] = []
  private historyFrames: EventFrame[] = []
  private historyEventList: AnyEvent[] = []
  private lastSeq = 0
  private writeChain: Promise<void> = Promise.resolve()
  private snapshotChain: Promise<void> = Promise.resolve()
  private sinceSnapshot = 0
  private opened = false
  private closed = false

  constructor(options: MissionStoreOptions) {
    this.projectId = options.projectId
    this.missionId = options.missionId
    this.paths = options.paths
    this.clock = options.clock
    this.ids = options.ids
    this.snapshotEvery = options.snapshotEvery ?? 100
    this.lock = new MissionLock(options.paths.lock, this.ids.next('lock'))
    this.current = createEmptyState(options.projectId)
  }

  get state(): VeneryState {
    return this.current
  }

  get seq(): number {
    return this.lastSeq
  }

  get isOpen(): boolean {
    return this.opened && !this.closed
  }

  subscribe(listener: StoreListener): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  async open(): Promise<void> {
    if (this.opened) return
    await ensureDir(this.paths.missionDir)
    await ensureDir(this.paths.commands)
    await ensureDir(this.paths.browser)
    await ensureDir(this.paths.artifacts)
    await ensureDir(this.paths.work)
    await ensureDir(join(this.paths.missionDir, 'locks'))
    await this.lock.acquire()
    try {
      const snapshot = await this.loadSnapshot()
      const parsed = await this.parseLog()
      this.assertSequence(parsed.frames)
      if (parsed.fileBytes > parsed.validBytes) {
        // Torn tail from a crash mid-write: keep the last complete frame only.
        await truncate(this.paths.events, parsed.validBytes)
      }
      if (snapshot !== null) {
        const logLast = parsed.frames[parsed.frames.length - 1]?.events.at(-1)?.seq ?? 0
        if (parsed.frames.length > 0 && logLast < snapshot.lastSeq) {
          throw new VeneryError('SCHEMA_INCOMPATIBLE', `快照 seq ${snapshot.lastSeq} 超过日志末帧 ${logLast}`)
        }
        this.current = snapshot.state
        this.lastSeq = snapshot.lastSeq
        this.frames = parsed.frames.filter((frame) => (frame.events[0]?.seq ?? 0) > snapshot.lastSeq)
      } else {
        this.current = createEmptyState(this.projectId)
        this.lastSeq = 0
        this.frames = parsed.frames
      }
      this.historyFrames = parsed.frames
      this.historyEventList = parsed.frames.flatMap((frame) => frame.events)
      const replay = this.frames.flatMap((frame) => frame.events)
      try {
        this.current = reduceAll(this.current, replay)
      } catch (error) {
        throw new VeneryError('SCHEMA_INCOMPATIBLE', `事件重放失败：${(error as Error).message}`)
      }
      this.lastSeq = Math.max(this.lastSeq, ...parsed.frames.map((frame) => frame.events[frame.events.length - 1]?.seq ?? 0), 0)
      this.sinceSnapshot = replay.length
      this.opened = true
      if (this.sinceSnapshot >= this.snapshotEvery) await this.snapshot()
    } catch (error) {
      await this.lock.release()
      throw error
    }
  }

  private assertSequence(frames: EventFrame[]): void {
    let expected = 1
    for (const frame of frames) {
      for (const event of frame.events) {
        if (event.seq !== expected) {
          throw new VeneryError('SCHEMA_INCOMPATIBLE', `事件日志 seq 不连续：期望 ${expected}，实际 ${event.seq}`)
        }
        expected++
      }
    }
  }

  private async loadSnapshot(): Promise<{ state: VeneryState; lastSeq: number } | null> {
    const raw = await readTextIfExists(this.paths.snapshot)
    if (raw === null) return null
    try {
      const parsed = JSON.parse(raw) as SnapshotFile
      if (parsed.schemaVersion !== SCHEMA_VERSION) return null
      if (parsed.projectId !== this.projectId || parsed.missionId !== this.missionId) return null
      if (typeof parsed.lastSeq !== 'number' || parsed.lastSeq < 0) return null
      const expected = sha256Hex(stableStringify({
        schemaVersion: parsed.schemaVersion,
        lastSeq: parsed.lastSeq,
        projectId: parsed.projectId,
        missionId: parsed.missionId,
        state: parsed.state,
      }))
      if (parsed.checksum !== expected) return null
      const state = deserializeState(parsed.state)
      if (state.schemaVersion !== SCHEMA_VERSION) return null
      if (state.projectId !== this.projectId) return null
      if (state.seq !== parsed.lastSeq) return null
      return { state, lastSeq: parsed.lastSeq }
    } catch {
      return null
    }
  }

  private async parseLog(): Promise<ParsedLog> {
    if (!(await pathExists(this.paths.events))) {
      return { frames: [], validBytes: 0, fileBytes: 0 }
    }
    const fileBytes = (await stat(this.paths.events)).size
    const buffer = await readFile(this.paths.events)
    const text = buffer.toString('utf8')
    const endsWithNewline = text.endsWith('\n')
    const rawLines = text.split('\n')
    if (endsWithNewline) rawLines.pop()
    const frames: EventFrame[] = []
    let validBytes = 0
    for (let index = 0; index < rawLines.length; index++) {
      const line = rawLines[index] ?? ''
      const isLastLine = index === rawLines.length - 1
      // A frame must end with a newline. A JSON-looking final fragment without one is a torn write.
      if (isLastLine && !endsWithNewline) break
      const lineBytes = Buffer.byteLength(`${line}\n`, 'utf8')
      if (line.length === 0) { validBytes += lineBytes; continue }
      let frame: EventFrame
      try {
        frame = JSON.parse(line) as EventFrame
        validateFrame(frame)
        if (frame.checksum !== frameChecksum(frame.events)) throw new Error('checksum mismatch')
      } catch (error) {
        if (isLastLine) break
        throw new VeneryError('SCHEMA_INCOMPATIBLE', `事件日志第 ${index + 1} 帧损坏：${(error as Error).message}`)
      }
      for (const event of frame.events) {
        if (event.schemaVersion !== SCHEMA_VERSION) {
          throw new VeneryError('SCHEMA_INCOMPATIBLE', `事件 ${event.eventId} 的 schemaVersion 不兼容`)
        }
      }
      frames.push(frame)
      validBytes += lineBytes
    }
    return { frames, validBytes, fileBytes }
  }

  append(events: UnsequencedEvent[]): Promise<AnyEvent[]> {
    const run = this.writeChain.then(() => this.doAppend(events))
    this.writeChain = run.then(() => undefined, () => undefined)
    return run
  }

  private async doAppend(inputs: UnsequencedEvent[]): Promise<AnyEvent[]> {
    this.assertWritable()
    if (inputs.length === 0) return []
    await this.lock.assertHeld()
    const diskLast = await this.readDiskLastSeq()
    if (diskLast !== this.lastSeq && !(diskLast === 0 && this.frames.length === 0)) {
      throw new VeneryError('CONFLICT', `磁盘事件尾 seq ${diskLast} 与内存 ${this.lastSeq} 不一致，拒绝双写`)
    }
    const occurredAt = this.clock.now()
    let seq = this.lastSeq
    const events: AnyEvent[] = inputs.map((input) => {
      seq += 1
      const event: DomainEvent = {
        eventId: this.ids.event() as EventId,
        seq,
        type: input.type,
        occurredAt,
        projectId: this.projectId,
        missionId: this.missionId,
        actor: input.actor,
        schemaVersion: SCHEMA_VERSION,
        payload: input.payload,
      }
      if (input.causationId !== undefined) event.causationId = input.causationId
      if (input.correlationId !== undefined) event.correlationId = input.correlationId
      if (input.automationDepth !== undefined) event.automationDepth = input.automationDepth
      if (input.idempotency !== undefined) event.idempotency = input.idempotency
      return event as AnyEvent
    })

    // Validate against a clone first: an invalid command must never touch the log.
    let candidate: VeneryState
    try {
      candidate = reduceAll(this.current, events)
    } catch (error) {
      throw error instanceof VeneryError ? error : new VeneryError('CONFLICT', (error as Error).message)
    }

    const frame: EventFrame = {
      frameId: this.ids.next('fr'),
      checksum: frameChecksum(events),
      events,
    }
    await appendLineDurable(this.paths.events, `${stableStringify(frame)}\n`)

    this.current = candidate
    this.frames.push(frame)
    this.historyFrames.push(frame)
    this.historyEventList.push(...events)
    this.lastSeq = seq
    this.sinceSnapshot += events.length
    for (const listener of this.listeners) {
      try {
        listener(events, this.current)
      } catch {
        // A subscriber must never break the durable write; failures are reported by the dispatcher.
      }
    }
    if (this.sinceSnapshot >= this.snapshotEvery) {
      this.snapshotChain = this.snapshotChain.then(async () => { await this.snapshot() }).catch(() => undefined)
    }
    return events
  }

  /** Last complete frame seq on disk, used to detect a lost lock / competing writer. */
  private async readDiskLastSeq(): Promise<number> {
    try {
      const info = await stat(this.paths.events)
      if (info.size === 0) return 0
      const handle = await open(this.paths.events, 'r')
      try {
        let window = Math.min(info.size, 128 * 1024)
        while (true) {
          const start = Math.max(0, info.size - window)
          const buffer = Buffer.alloc(info.size - start)
          await handle.read(buffer, 0, buffer.length, start)
          const lines = buffer.toString('utf8').split('\n').filter((line) => line.trim().length > 0)
          for (let index = lines.length - 1; index >= 0; index--) {
            try {
              const frame = JSON.parse(lines[index] ?? '') as EventFrame
              const last = frame.events.at(-1)?.seq
              if (typeof last === 'number') return last
            } catch {
              // Partial tail/newline boundary; expand until the frame is complete.
            }
          }
          if (start === 0) return 0
          window = Math.min(info.size, window * 2)
        }
      } finally {
        await handle.close()
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return 0
      throw error
    }
  }

  /** Migration/test-only escape hatch. Production writes go through `append`. */
  async appendRaw(event: DomainEvent): Promise<DomainEvent> {
    const result = await this.append([{
      type: event.type,
      payload: event.payload,
      actor: event.actor,
    }])
    const appended = result[0]
    if (appended === undefined) throw conflict('appendRaw failed')
    return appended
  }

  readFramesAfter(seq: number): EventFrame[] {
    return this.frames.filter((frame) => (frame.events[frame.events.length - 1]?.seq ?? 0) > seq)
  }

  readAllFrames(): EventFrame[] {
    return [...this.frames]
  }

  listEvents(): AnyEvent[] {
    return this.frames.flatMap((frame) => frame.events)
  }

  readHistoryFrames(): EventFrame[] { return this.historyFrames }

  historyEvents(): readonly AnyEvent[] { return this.historyEventList }

  /** Test/inspection helper: force a stale snapshot to exercise startup replay. */
  async writeSnapshotAtSeqForTest(seq: number): Promise<void> {
    this.lastSeq = seq
    await this.snapshot()
  }

  eventsAfter(seq: number): AnyEvent[] {
    return this.readFramesAfter(seq).flatMap((frame) => frame.events).filter((event) => event.seq > seq)
  }

  async snapshot(): Promise<number> {
    this.assertWritable()
    const state = serializeState(this.current)
    const body: SnapshotFile = {
      schemaVersion: SCHEMA_VERSION,
      lastSeq: this.lastSeq,
      projectId: this.projectId,
      missionId: this.missionId,
      checksum: sha256Hex(stableStringify({
        schemaVersion: SCHEMA_VERSION,
        lastSeq: this.lastSeq,
        projectId: this.projectId,
        missionId: this.missionId,
        state,
      })),
      state,
    }
    await writeFileAtomic(this.paths.snapshot, stableStringify(body))
    this.sinceSnapshot = 0
    return this.lastSeq
  }

  /** Replay from the event log only, ignoring snapshots (recovery + tests). */
  static async rebuildFromLog(input: {
    projectId: ProjectId
    missionId: string
    paths: MissionPaths
    clock: Clock
    ids: IdGenerator
  }): Promise<VeneryState> {
    const raw = await readTextIfExists(input.paths.events)
    const state = createEmptyState(input.projectId)
    if (raw === null) return state
    const frames: EventFrame[] = []
    for (const line of raw.split('\n')) {
      if (line.trim().length === 0) continue
      const frame = JSON.parse(line) as EventFrame
      validateFrame(frame)
      if (frame.checksum !== frameChecksum(frame.events)) {
        throw new VeneryError('SCHEMA_INCOMPATIBLE', `事件帧校验和不匹配：${frame.frameId}`)
      }
      frames.push(frame)
    }
    return reduceAll(state, frames.flatMap((frame) => frame.events))
  }

  assertWritable(): void {
    if (this.closed) throw conflict('MissionStore 已关闭，禁止写入')
    if (!this.opened) throw conflict('MissionStore 尚未打开')
  }

  async close(): Promise<void> {
    if (this.closed) return
    this.closed = true
    await this.writeChain.catch(() => undefined)
    await this.snapshotChain.catch(() => undefined)
    await this.lock.release()
    this.listeners.clear()
    this.opened = false
  }

  /** Test hook: simulate a crash without releasing the lock or flushing. */
  abandonForTest(): void {
    this.closed = true
  }

  /** Test hook: access the last appended frame (diagnostics only). */
  lastFrame(): EventFrame | undefined {
    return this.frames[this.frames.length - 1]
  }

  /** Test hook: replay a single event (used by reducer-focused tests). */
  reduceOnce(event: AnyEvent): VeneryState {
    return reduceEvent(this.current, event)
  }
}

function frameChecksum(events: AnyEvent[]): string {
  return `sha256:${sha256Hex(stableStringify(events))}`
}

function validateFrame(frame: EventFrame): void {
  if (typeof frame !== 'object' || frame === null) throw new Error('frame is not an object')
  if (typeof frame.frameId !== 'string' || typeof frame.checksum !== 'string') throw new Error('frame envelope malformed')
  if (!Array.isArray(frame.events) || frame.events.length === 0) throw new Error('frame has no events')
  for (const event of frame.events) {
    if (typeof event.eventId !== 'string' || typeof event.seq !== 'number' || typeof event.type !== 'string') {
      throw new Error('event envelope malformed')
    }
    if (typeof event.payload !== 'object' || event.payload === null) throw new Error('event payload malformed')
    if (typeof event.actor !== 'object' || event.actor === null) throw new Error('event actor malformed')
  }
}

export type { Actor, EpochMs }
