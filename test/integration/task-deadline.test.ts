import { describe, expect, it } from 'vitest'
import { createHarness, flush, planAndApprove, waitFor } from '../helpers.js'

describe('task execution deadline', () => {
  it('starts when the task is assigned, not when it was created', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => {
        current.agents.enableAgents = false
        current.agents.maxMinutesPerSpecialist = 1
      })
      const [task] = await planAndApprove(h, [{ title: '等待后执行的任务', role: 'recon' }])
      if (task === undefined) throw new Error('task missing')
      expect(h.session.store.state.tasks.get(task.id)?.status).toBe('ready')

      // Waiting in ready for longer than the task budget must not expire it.
      h.clock.advance(120_000)
      await flush()
      expect(h.session.store.state.tasks.get(task.id)?.status).toBe('ready')

      await h.settings.update((current) => { current.agents.enableAgents = true })
      await flush()
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const assigned = h.session.store.state.tasks.get(task.id)
      expect(assigned?.startedAt).toBe(h.clock.now())

      // The execution budget only starts now; 30s later the task is still alive.
      h.clock.advance(30_000)
      await flush()
      expect(h.session.store.state.tasks.get(task.id)?.status).toBe('running')
    } finally {
      await h.close()
    }
  })
})
