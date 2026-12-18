/** SSE client with bounded reconnect, gap detection, and reset handling. */

import type { ProjectionMessage } from '../shared/entities.js'
import type { AssistantStreamEvent } from '../shared/streaming.js'
import { ROUTES } from '../shared/protocol.js'

export interface SseHandlers {
  onProjection(message: ProjectionMessage): void
  onAssistantStream(event: AssistantStreamEvent): void
  onReset(reason: string): void
  onState(state: 'connecting' | 'open' | 'closed'): void
}

const RECONNECT_MAX_MS = 15_000

export class SseClient {
  private source: EventSource | null = null
  private projectId: string | null = null
  private lastSeq = 0
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private attempts = 0
  private closed = false
  private watchdog: ReturnType<typeof setTimeout> | null = null
  private readonly handlers: SseHandlers

  constructor(handlers: SseHandlers) {
    this.handlers = handlers
  }

  connect(projectId: string, lastSeq: number): void {
    this.close()
    this.closed = false
    this.projectId = projectId
    this.lastSeq = lastSeq
    this.open()
  }

  private open(): void {
    if (this.closed || this.projectId === null) return
    this.handlers.onState('connecting')
    const url = `${ROUTES.stream}?projectId=${encodeURIComponent(this.projectId)}&lastEventId=${this.lastSeq}`
    let source: EventSource
    try {
      source = new EventSource(url, { withCredentials: true })
    } catch {
      this.scheduleReconnect()
      return
    }
    this.source = source
    source.addEventListener('open', () => {
      this.attempts = 0
      this.handlers.onState('open')
      this.armWatchdog()
    })
    source.addEventListener('projection', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data as string) as ProjectionMessage
        if (typeof data.seq === 'number' && data.seq > this.lastSeq) this.lastSeq = data.seq
        this.armWatchdog()
        this.handlers.onProjection(data)
      } catch {
        // Malformed frames are ignored; the next gap triggers a snapshot.
      }
    })
    source.addEventListener('assistant-stream', (event) => {
      try {
        const data = JSON.parse((event as MessageEvent).data as string) as AssistantStreamEvent
        this.armWatchdog()
        this.handlers.onAssistantStream(data)
      } catch {
        // Transient frames are best-effort; durable chat messages remain authoritative.
      }
    })
    source.addEventListener('heartbeat', () => {
      this.armWatchdog()
    })
    source.addEventListener('reset', (event) => {
      this.armWatchdog()
      try {
        const data = JSON.parse((event as MessageEvent).data as string) as { reason?: string }
        this.handlers.onReset(data.reason ?? 'reset')
      } catch {
        this.handlers.onReset('reset')
      }
    })
    source.onerror = () => {
      this.handlers.onState('closed')
      try {
        source.close()
      } catch {
        // Already closed.
      }
      this.source = null
      this.scheduleReconnect()
    }
  }

  private armWatchdog(): void {
    if (this.watchdog !== null) clearTimeout(this.watchdog)
    this.watchdog = setTimeout(() => {
      this.watchdog = null
      // No projection for 60s: treat a half-open stream as dead and reconnect.
      this.handlers.onState('closed')
      try {
        this.source?.close()
      } catch {
        // Already closed.
      }
      this.source = null
      this.scheduleReconnect()
    }, 60_000)
  }

  private scheduleReconnect(): void {
    if (this.closed || this.reconnectTimer !== null) return
    this.attempts++
    const delay = Math.min(RECONNECT_MAX_MS, 600 * 2 ** Math.min(5, this.attempts - 1))
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null
      this.open()
    }, delay)
  }

  updateLastSeq(seq: number): void {
    if (seq > this.lastSeq) this.lastSeq = seq
  }

  close(): void {
    this.closed = true
    if (this.watchdog !== null) {
      clearTimeout(this.watchdog)
      this.watchdog = null
    }
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
    if (this.source !== null) {
      try {
        this.source.close()
      } catch {
        // Already closed.
      }
      this.source = null
    }
  }

  isOpen(): boolean {
    return this.source !== null && this.source.readyState === 1
  }
}
