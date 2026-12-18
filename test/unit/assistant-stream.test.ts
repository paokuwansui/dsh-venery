import { describe, expect, it } from 'vitest'
import { applyAssistantStream, type AssistantStreamEvent } from '../../src/shared/streaming.js'

const base = { runId: 'run_1', agentId: 'agent_1', role: 'commander' }

describe('live commander chat stream', () => {
  it('uses base content at attempt start and appends text and reasoning deltas', () => {
    let state = applyAssistantStream(null, { ...base, type: 'start', baseContent: '上一段', baseReasoning: '旧思考' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'text', delta: '你好' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'reasoning', delta: '推理中' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'text', delta: '！' } as AssistantStreamEvent)
    expect(state).toMatchObject({ content: '上一段你好！', reasoning: '旧思考推理中', status: 'streaming' })
  })

  it('discards an abandoned attempt but keeps committed text', () => {
    let state = applyAssistantStream(null, { ...base, type: 'start', baseContent: 'base' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'text', delta: '失败片段' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'end', outcome: 'abandoned' } as AssistantStreamEvent)
    expect(state).toMatchObject({ content: 'base', status: 'done' })
    state = applyAssistantStream(state, { ...base, type: 'start', baseContent: 'base' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'text', delta: '成功' } as AssistantStreamEvent)
    state = applyAssistantStream(state, { ...base, type: 'end', outcome: 'committed' } as AssistantStreamEvent)
    expect(state).toMatchObject({ content: 'base成功', status: 'done' })
  })

  it('ignores non-commander runs and late end frames without a live turn', () => {
    expect(applyAssistantStream(null, { ...base, role: 'staff', type: 'start', baseContent: 'x' } as AssistantStreamEvent)).toBeNull()
    expect(applyAssistantStream(null, { ...base, type: 'end', outcome: 'committed' } as AssistantStreamEvent)).toBeNull()
  })
})
