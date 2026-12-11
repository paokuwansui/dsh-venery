/** Durable consumer offsets: at-least-once delivery with idempotent consumers. */

import { join } from 'node:path'
import { SCHEMA_VERSION } from '../../shared/entities.js'
import type { Clock } from '../contracts/ids.js'
import { readTextIfExists, writeFileAtomic } from './util.js'

interface OffsetEntry {
  lastSeq: number
  updatedAt: number
}

interface OffsetFile {
  schemaVersion: number
  consumers: Record<string, OffsetEntry>
}

export class ConsumerOffsets {
  private readonly path: string
  private readonly clock: Clock
  private offsets = new Map<string, OffsetEntry>()
  private chain: Promise<void> = Promise.resolve()
  private loaded = false
  private initialSeq = 0

  constructor(missionDir: string, clock: Clock) {
    this.path = join(missionDir, 'consumers.json')
    this.clock = clock
  }

  async load(initialSeq: number): Promise<void> {
    if (this.loaded) return
    this.initialSeq = initialSeq
    const raw = await readTextIfExists(this.path)
    if (raw === null) {
      this.loaded = true
      return
    }
    try {
      const parsed = JSON.parse(raw) as OffsetFile
      if (parsed.schemaVersion !== SCHEMA_VERSION) throw new Error('schema')
      for (const [id, entry] of Object.entries(parsed.consumers ?? {})) {
        if (typeof entry?.lastSeq === 'number') this.offsets.set(id, entry)
      }
    } catch {
      // Derived file: a corrupt offset is rebuilt from the beginning (consumers are idempotent).
      this.offsets.clear()
    }
    this.loaded = true
  }

  get(consumerId: string, _fallbackSeq: number): number {
    const entry = this.offsets.get(consumerId)
    return entry === undefined ? this.initialSeq : entry.lastSeq
  }

  async advance(consumerId: string, seq: number): Promise<void> {
    const current = this.offsets.get(consumerId)
    if (current !== undefined && current.lastSeq >= seq) return
    this.offsets.set(consumerId, { lastSeq: seq, updatedAt: this.clock.now() })
    this.chain = this.chain.then(() => this.persist()).catch(() => undefined)
    await this.chain
  }

  private async persist(): Promise<void> {
    const body: OffsetFile = {
      schemaVersion: SCHEMA_VERSION,
      consumers: Object.fromEntries([...this.offsets.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))),
    }
    await writeFileAtomic(this.path, JSON.stringify(body))
  }

  async flush(): Promise<void> {
    await this.chain
  }
}
