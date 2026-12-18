import { describe, expect, it } from 'vitest'
import { DshAgentRunner } from '../../src/host/agent/adapter.js'
import type { AssistantStreamEvent } from '../../src/shared/streaming.js'

describe('DSH live stream mapping', () => {
  it('forwards commander assistant stream frames to the SSE sink', () => {
    const handlers = new Map<string, (payload: unknown) => void>()
    const ctx = {
      on: (name: string, handler: (payload: unknown) => void) => {
        handlers.set(name, handler)
        return () => undefined
      },
      get: () => undefined,
    }
    const published: Array<{ event: string; data: AssistantStreamEvent }> = []
    const runner = new DshAgentRunner(ctx as never, {} as never, {} as never, {
      publishTransient: (event, data) => { published.push({ event, data: data as AssistantStreamEvent }) },
    })
    runner.install()
    const internals = runner as unknown as {
      runs: Map<string, Record<string, unknown>>
      bySession: Map<string, string>
    }
    internals.runs.set('run_1', { runId: 'run_1', agentId: 'agent_1', role: 'commander', done: false, text: 'base', reasoning: '旧思考' })
    internals.bySession.set('session_1', 'run_1')
    const handle = handlers.get('agent/assistant-stream')
    expect(handle).toBeDefined()
    handle?.({ agent: { id: 'session_1' }, frame: { type: 'start', attemptId: 'att_1', revision: 1 } })
    handle?.({ agent: { id: 'session_1' }, frame: { type: 'chunk', attemptId: 'att_1', revision: 1, chunk: { type: 'text-delta', text: '你好' } } })
    handle?.({ agent: { id: 'session_1' }, frame: { type: 'chunk', attemptId: 'att_1', revision: 1, chunk: { type: 'reasoning-delta', text: '思考' } } })
    handle?.({ agent: { id: 'session_1' }, frame: { type: 'end', attemptId: 'att_1', revision: 1, outcome: { kind: 'committed' } } })
    expect(published).toEqual([
      { event: 'assistant-stream', data: expect.objectContaining({ type: 'start', role: 'commander', baseContent: 'base', baseReasoning: '旧思考' }) },
      { event: 'assistant-stream', data: expect.objectContaining({ type: 'text', delta: '你好', role: 'commander' }) },
      { event: 'assistant-stream', data: expect.objectContaining({ type: 'reasoning', delta: '思考', role: 'commander' }) },
      { event: 'assistant-stream', data: expect.objectContaining({ type: 'end', outcome: 'committed', role: 'commander' }) },
    ])
  })

  it('does not forward non-commander streams', () => {
    const handlers = new Map<string, (payload: unknown) => void>()
    const ctx = {
      on: (name: string, handler: (payload: unknown) => void) => {
        handlers.set(name, handler)
        return () => undefined
      },
      get: () => undefined,
    }
    const published: unknown[] = []
    const runner = new DshAgentRunner(ctx as never, {} as never, {} as never, {
      publishTransient: (_event, data) => { published.push(data) },
    })
    runner.install()
    const internals = runner as unknown as {
      runs: Map<string, Record<string, unknown>>
      bySession: Map<string, string>
    }
    internals.runs.set('run_2', { runId: 'run_2', agentId: 'agent_2', role: 'staff', done: false, text: '', reasoning: '' })
    internals.bySession.set('session_2', 'run_2')
    handlers.get('agent/assistant-stream')?.({ agent: { id: 'session_2' }, frame: { type: 'start', attemptId: 'a', revision: 1 } })
    expect(published).toHaveLength(0)
  })
})
