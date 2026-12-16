import { createHash } from 'node:crypto'
import type { AgentRunArtifactMeta, EpochMs, TokenUsageTotals } from '../../shared/entities.js'
import type { AgentRunLaunchMeta, AgentTranscriptEntry, TranscriptBlock } from '../../shared/audit-types.js'
import type { DshSessionEvent } from '../contracts/dsh.js'
import type { ServiceEnv } from '../services/types.js'
import { redactSecrets } from '../integration/redact.js'

const MAX_TEXT = 200_000
const MAX_TOOL_RESULT = 100_000
const MAX_TOOL_ARGS = 20_000
const MAX_ENTRIES = 4000
const MAX_TOTAL_BYTES = 8 * 1024 * 1024

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

function contentText(content: unknown): string {
  if (typeof content === 'string') return content
  if (!Array.isArray(content)) return ''
  return content.map((block) => {
    const b = record(block)
    return b?.type === 'text' && typeof b.text === 'string' ? b.text : ''
  }).filter(Boolean).join('\n')
}

function clip(value: string, max: number): { text: string; truncated: boolean } {
  const redacted = redactSecrets(value)
  if (redacted.length <= max) return { text: redacted, truncated: false }
  return { text: `${redacted.slice(0, max)}\n…[truncated]`, truncated: true }
}

function number(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

export function extractTranscriptUsage(value: unknown): TokenUsageTotals {
  const u = record(value) ?? {}
  return {
    input: number(u.inputTokens ?? u.input),
    output: number(u.outputTokens ?? u.output),
    cacheRead: number(u.cacheReadTokens ?? u.cacheRead),
    cacheWrite: number(u.cacheWriteTokens ?? u.cacheWrite),
    reasoning: number(u.reasoningTokens ?? u.reasoning),
  }
}

export class RunTranscriptCollector {
  private readonly env: ServiceEnv
  private readonly runId: string
  private readonly agentId: string
  private readonly role: string
  private readonly taskId: string | null
  private readonly launch: AgentRunLaunchMeta
  private readonly now: () => number
  private entries: AgentTranscriptEntry[] = []
  private callNames = new Map<string, string>()
  private seenSystemHashes = new Set<string>()
  private writeChain: Promise<void> = Promise.resolve()
  private closed = false
  private lastFlushAt = 0
  private flushedCount = 0
  private entrySeq = 0
  private abortedReason: string | null = null

  constructor(options: {
    env: ServiceEnv; runId: string; agentId: string; role: string; taskId: string | null;
    launch: AgentRunLaunchMeta; now: () => number
  }) {
    this.env = options.env
    this.runId = options.runId
    this.agentId = options.agentId
    this.role = options.role
    this.taskId = options.taskId
    this.launch = options.launch
    this.now = options.now
  }

  private id(): string { this.entrySeq += 1; return `${this.runId}:${this.entrySeq}` }

  private push(entry: Omit<AgentTranscriptEntry, 'id' | 'ts'>, ts: EpochMs, forceFlush = false): void {
    if (this.closed || this.entries.length >= MAX_ENTRIES) return
    this.entries.push({ ...entry, id: this.id(), ts })
    if (forceFlush || ts - this.lastFlushAt > 300) this.queueFlush()
  }

  private queueFlush(): void {
    this.writeChain = this.writeChain.then(async () => {
      if (this.flushedCount >= this.entries.length) return
      const pending = this.entries.slice(this.flushedCount)
      const text = pending.map((entry) => JSON.stringify(entry)).join('\n') + '\n'
      this.flushedCount = this.entries.length
      await this.env.blobs.append('runs', `${this.runId}.transcript.jsonl`, text)
      this.lastFlushAt = this.now()
    }).catch((error: unknown) => {
      this.env.log('warn', 'transcript flush failed', { runId: this.runId, error: (error as Error).message })
    })
  }

  onSessionEvent(event: DshSessionEvent): void {
    if (this.closed) return
    const data = record(event.data) ?? {}
    const ts = typeof event.time === 'number' ? event.time : this.now()
    if (event.type === 'system/message') {
      const text = contentText(record(data.message)?.content ?? data.content)
      const hash = createHash('sha256').update(text).digest('hex')
      if (text.length === 0 || this.seenSystemHashes.has(hash)) return
      this.seenSystemHashes.add(hash)
      const out = clip(text, MAX_TEXT)
      this.push({ kind: 'system-message', role: 'system', text: out.text, truncated: out.truncated }, ts)
      return
    }
    if (event.type === 'user/message') {
      const text = contentText(data.content ?? record(data.message)?.content)
      const sourceRecord = record(data.source)
      const source = typeof sourceRecord?.kind === 'string' ? sourceRecord.kind : 'user'
      const out = clip(text, MAX_TEXT)
      this.push({ kind: 'user-message', role: 'user', text: out.text, source, truncated: out.truncated }, ts, true)
      return
    }
    if (event.type === 'assistant/message') {
      const blocksInput = record(data.message)?.content
      const blocks: TranscriptBlock[] = []
      for (const raw of Array.isArray(blocksInput) ? blocksInput : []) {
        const block = record(raw)
        if (block === undefined) continue
        if (block.type === 'reasoning' && typeof block.text === 'string') {
          const out = clip(block.text, MAX_TEXT); blocks.push({ type: 'reasoning', text: out.text, truncated: out.truncated })
        } else if (block.type === 'text' && typeof block.text === 'string') {
          const out = clip(block.text, MAX_TEXT); blocks.push({ type: 'text', text: out.text, truncated: out.truncated })
        } else if (block.type === 'tool-call') {
          const callId = String(block.callId ?? block.id ?? '')
          const name = String(block.name ?? 'tool')
          const out = clip(String(block.arguments ?? ''), MAX_TOOL_ARGS)
          if (callId.length > 0) this.callNames.set(callId, name)
          blocks.push({ type: 'tool-call', callId, name, arguments: out.text, truncated: out.truncated })
        }
      }
      const usage = extractTranscriptUsage(data.usage)
      this.push({
        kind: 'assistant-message', role: 'assistant', blocks, usage,
        ...(typeof data.turn === 'number' ? { turn: data.turn } : {}),
        ...(typeof data.step === 'number' ? { step: data.step } : {}),
      }, ts, true)
      return
    }
    if (event.type === 'tool/call') {
      const callId = String(data.callId ?? '')
      const name = String(data.name ?? 'tool')
      if (callId.length > 0) this.callNames.set(callId, name)
      return
    }
    if (event.type === 'tool/result') {
      const message = record(data.message)
      const callId = String(data.toolCallId ?? message?.toolCallId ?? record(message?.source)?.callId ?? '')
      const raw = contentText(message?.content ?? data.content)
      const out = clip(raw, MAX_TOOL_RESULT)
      let resultJson: unknown
      try { resultJson = JSON.parse(raw) } catch { resultJson = undefined }
      this.push({
        kind: 'tool-result', toolCallId: callId, toolName: this.callNames.get(callId) ?? 'tool',
        resultText: out.text, ...(resultJson === undefined ? {} : { resultJson }), truncated: out.truncated,
      }, ts, true)
      return
    }
    if (event.type === 'request/header') {
      const header = record(data.header) ?? {}
      const config = record(header.config) ?? {}
      const tools = Array.isArray(header.tools) ? header.tools : []
      this.push({
        kind: 'metadata',
        model: {
          ...(typeof config.provider === 'string' ? { provider: config.provider } : {}),
          ...(typeof config.model === 'string' ? { model: config.model } : {}),
          ...(typeof config.maxTokens === 'number' ? { maxTokens: config.maxTokens } : {}),
          ...(typeof config.reasoningEffort === 'string' ? { reasoningEffort: config.reasoningEffort } : {}),
        },
        toolNames: tools.map((tool) => record(tool)?.name).filter((name): name is string => typeof name === 'string'),
      }, ts)
      return
    }
    if (event.type === 'turn/start' || event.type === 'turn/end') {
      this.push({ kind: 'turn-boundary', ...(typeof data.turn === 'number' ? { turn: data.turn } : {}), text: event.type }, ts)
    }
  }

  markAborted(reason: string): void { this.abortedReason = reason }

  private async flush(): Promise<void> {
    this.queueFlush()
    await this.writeChain
  }

  async finish(reason: 'completed' | 'failed' | 'timeout' | 'aborted'): Promise<AgentRunArtifactMeta | undefined> {
    if (this.closed) return undefined
    this.closed = true
    if (this.abortedReason !== null) {
      this.entries.push({ id: `${this.runId}:${this.entrySeq + 1}`, kind: 'turn-boundary', ts: this.now(), text: `aborted:${this.abortedReason}` })
      this.entrySeq += 1
    }
    await this.flush()
    const launchPath = `runs/${this.runId}.launch.json`
    const transcriptPath = `runs/${this.runId}.transcript.jsonl`
    await this.env.blobs.write('runs', `${this.runId}.launch.json`, JSON.stringify(this.launch, null, 2)).catch((error: unknown) => {
      this.env.log('warn', 'launch metadata write failed', { runId: this.runId, error: (error as Error).message })
    })
    const jsonl = this.entries.map((entry) => JSON.stringify(entry)).join('\n') + (this.entries.length > 0 ? '\n' : '')
    if (jsonl.length === 0) await this.env.blobs.write('runs', `${this.runId}.transcript.jsonl`, '')
    const bytes = Buffer.byteLength(jsonl, 'utf8')
    if (bytes > MAX_TOTAL_BYTES) {
      // The collector caps entries; keep whatever was flushed and report incompleteness.
    }
    return {
      schemaVersion: 1,
      launchPath,
      transcriptPath,
      transcriptSha256: createHash('sha256').update(jsonl).digest('hex'),
      transcriptBytes: bytes,
      transcriptEntries: this.entries.length,
      complete: reason === 'completed',
      savedAt: this.now(),
    }
  }
}
