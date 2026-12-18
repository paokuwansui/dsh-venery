/**
 * SSE projection hub: seq-ordered messages, bounded backlog, reconnect replay,
 * gap reset, and a bounded per-client queue.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import type { ProjectionMessage } from '../../shared/entities.js'
import type { Clock } from '../contracts/ids.js'

const BACKLOG_LIMIT = 5000

export interface SseHubOptions {
  heartbeatMs: number
  queueLimit: number
  clock: Clock
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
}

interface SseClient {
  id: number
  res: ServerResponse
  queue: string[]
  backpressured: boolean
  heartbeat: number | null
  closed: boolean
}

export class ProjectionHub {
  private readonly options: SseHubOptions
  private messages: ProjectionMessage[] = []
  private lastSeq = 0
  private readonly clients = new Set<SseClient>()
  private nextClientId = 1
  private disposed = false

  constructor(options: SseHubOptions) {
    this.options = options
  }

  /** Live-only frames (assistant stream). Never sequenced, never retained in backlog. */
  publishTransient(event: string, data: unknown): void {
    if (this.disposed) return
    const frame = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
    for (const client of this.clients) this.send(client, frame)
  }

  publish(message: ProjectionMessage): void {
    if (this.disposed) return
    if (message.seq <= this.lastSeq) return
    this.lastSeq = message.seq
    this.messages.push(message)
    if (this.messages.length > BACKLOG_LIMIT) {
      this.messages.splice(0, this.messages.length - BACKLOG_LIMIT)
    }
    const frame = formatMessage(message)
    for (const client of this.clients) this.send(client, frame)
  }

  subscribe(input: {
    req: IncomingMessage
    res: ServerResponse
    lastSeq: number
    backlog?: ProjectionMessage[]
    reset?: boolean
  }): void {
    const { req, res } = input
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-store, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    })
    const client: SseClient = {
      id: this.nextClientId++,
      res,
      queue: [],
      backpressured: false,
      heartbeat: null,
      closed: false,
    }
    this.clients.add(client)
    // Flush headers immediately: an SSE client must be able to resolve its fetch
    // before any business event exists.
    this.send(client, ': connected\n\n')
    const oldest = this.messages[0]?.seq ?? this.lastSeq + 1
    if (input.reset === true || (input.lastSeq > 0 && input.lastSeq + 1 < oldest)) {
      this.send(client, `event: reset\ndata: ${JSON.stringify({ reason: 'gap', latestSeq: this.lastSeq })}\n\n`)
    } else {
      let sent = input.lastSeq
      for (const message of input.backlog ?? []) {
        if (message.seq > sent) {
          this.send(client, formatMessage(message))
          sent = message.seq
        }
      }
      for (const message of this.messages) {
        if (message.seq > sent) this.send(client, formatMessage(message))
      }
    }
    const scheduleHeartbeat = (): void => {
      if (client.closed || this.disposed) return
      client.heartbeat = this.options.clock.setTimeout(this.options.heartbeatMs, () => {
        this.send(client, 'event: heartbeat\ndata: {}\n\n')
        scheduleHeartbeat()
      })
    }
    scheduleHeartbeat()
    const close = (): void => {
      if (client.closed) return
      client.closed = true
      this.clients.delete(client)
      if (client.heartbeat !== null) this.options.clock.clearTimeout(client.heartbeat)
      try {
        res.end()
      } catch {
        // Already closed.
      }
    }
    req.on('close', close)
    res.on('close', close)
    res.on('error', close)
  }

  private send(client: SseClient, frame: string): void {
    if (client.closed) return
    if (client.backpressured) {
      client.queue.push(frame)
      if (client.queue.length > this.options.queueLimit) this.closeClient(client, 'slow_consumer')
      return
    }
    try {
      if (!client.res.write(frame)) {
        client.backpressured = true
        client.res.once('drain', () => {
          client.backpressured = false
          this.flushQueue(client)
        })
      }
    } catch {
      this.closeClient(client, 'write_failed')
    }
  }

  private flushQueue(client: SseClient): void {
    if (client.closed) return
    const pending = client.queue.splice(0)
    try {
      for (const queued of pending) {
        if (client.closed) return
        if (!client.res.write(queued)) {
          client.queue.push(...pending.slice(pending.indexOf(queued) + 1))
          client.backpressured = true
          client.res.once('drain', () => {
            client.backpressured = false
            this.flushQueue(client)
          })
          return
        }
      }
    } catch {
      this.closeClient(client, 'write_failed')
    }
  }

  private closeClient(client: SseClient, reason: string): void {
    client.closed = true
    this.clients.delete(client)
    if (client.heartbeat !== null) this.options.clock.clearTimeout(client.heartbeat)
    this.options.log('warn', 'sse client closed', { reason, clientId: client.id })
    try {
      client.res.end()
    } catch {
      // Already closed.
    }
  }

  stats(): { clients: number; lastSeq: number; buffered: number } {
    return { clients: this.clients.size, lastSeq: this.lastSeq, buffered: this.messages.length }
  }

  reset(): void {
    this.messages = []
    this.lastSeq = 0
    for (const client of [...this.clients]) this.closeClient(client, 'hub_reset')
  }

  dispose(): void {
    this.disposed = true
    for (const client of [...this.clients]) this.closeClient(client, 'hub_disposed')
    this.messages = []
  }
}

function formatMessage(message: ProjectionMessage): string {
  return `id: ${message.seq}\nevent: projection\ndata: ${JSON.stringify(message)}\n\n`
}
