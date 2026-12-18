import { describe, expect, it } from 'vitest'
import { createHarness, dispatch, waitFor } from '../helpers.js'

describe('commander chat streaming and reasoning', () => {
  it('persists the commander reasoning alongside the final chat message', async () => {
    const h = await createHarness()
    try {
      await dispatch(h, 'chat.send', { text: '检查当前状态' }, h.human)
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'commander'), 'commander run')
      const run = h.runner.inputs.find((input) => input.binding.role === 'commander')
      if (run === undefined) throw new Error('commander run missing')
      h.runner.complete(run.binding.runId, '当前状态正常。', '先看任务，再看资产；没有阻塞。')
      await waitFor(() => h.session.store.state.chat.some((message) => message.role === 'commander' && message.content === '当前状态正常。'), 'commander reply')
      const reply = [...h.session.store.state.chat].reverse().find((message) => message.role === 'commander')
      expect(reply?.reasoning).toBe('先看任务，再看资产；没有阻塞。')
    } finally {
      await h.close()
    }
  })
})
