import { describe, expect, it } from 'vitest'
import { extractAssistantReasoning, extractAssistantText, extractUsage, turnEndKind } from '../../src/host/agent/adapter.js'
import type { DshSessionEvent } from '../../src/host/contracts/dsh.js'

/** Real DSH frame shape (session events nest business fields under `data`). */
const assistant = {
  type: 'assistant/message',
  seq: 15,
  time: 1,
  data: {
    turn: 1,
    step: 1,
    message: {
      role: 'assistant',
      content: [{ type: 'reasoning', text: '' }, { type: 'text', text: '收到。' }],
    },
    usage: { inputTokens: 12, outputTokens: 3, cacheReadTokens: 4, cacheWriteTokens: 5, reasoningTokens: 1 },
  },
} as unknown as DshSessionEvent

describe('DSH session event mapping', () => {
  it('reads assistant text from event.data.message.content', () => {
    expect(extractAssistantText(assistant)).toBe('收到。')
  })

  it('reads token usage with DSH key names and no bitwise fallback', () => {
    expect(extractUsage(assistant)).toEqual({ input: 12, output: 3, cacheRead: 4, cacheWrite: 5, reasoning: 1 })
  })

  it('reads turn/end reason from event.data.reason', () => {
    expect(turnEndKind({ type: 'turn/end', data: { reason: { kind: 'completed' } } } as unknown as DshSessionEvent)).toBe('completed')
    expect(turnEndKind({ type: 'turn/end', data: { reason: { kind: 'error', error: { message: 'x' } } } } as unknown as DshSessionEvent)).toBe('error')
  })

  it('returns no text for a reasoning-only payload', () => {
    expect(extractAssistantText({ type: 'assistant/message', data: { message: { content: [{ type: 'reasoning', text: 'hmm' }] } } } as unknown as DshSessionEvent)).toBe('')
  })

  it('extracts reasoning blocks separately from visible text', () => {
    const event = {
      type: 'assistant/message',
      data: { message: { content: [{ type: 'reasoning', text: '先检查资产。' }, { type: 'text', text: '结论。' }, { type: 'reasoning', text: '再验证。' }] } },
    } as unknown as DshSessionEvent
    expect(extractAssistantReasoning(event)).toBe('先检查资产。再验证。')
    expect(extractAssistantText(event)).toBe('结论。')
  })
})
