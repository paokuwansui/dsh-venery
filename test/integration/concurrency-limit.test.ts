import { describe, expect, it } from 'vitest'
import { asAppError } from '../../src/host/contracts/errors.js'
import { actorFor, coreAgent, createHarness, dispatch, flush, planAndApprove, seedCommand, waitFor } from '../helpers.js'

describe('specialist concurrency limit', () => {
  it('does not start a replacement while a submitted specialist run is still finishing', async () => {
    const h = await createHarness({ maxConcurrent: 4 })
    try {
      await h.settings.update((current) => { current.agents.maxConcurrentSpecialists = 4 })
      const tasks = await planAndApprove(h, Array.from({ length: 6 }, (_, index) => ({
        title: `并发任务 ${index + 1}`,
        role: 'vuln',
      })))
      const pendingSpecialistRunIds = (): string[] => {
        const pending = new Set(h.runner.pendingRunIds())
        return h.runner.inputs
          .filter((input) => input.binding.role === 'specialist' && pending.has(input.binding.runId))
          .map((input) => input.binding.runId)
      }
      await waitFor(() => pendingSpecialistRunIds().length === 4, 'four specialist runs')
      const running = [...h.session.store.state.tasks.values()].filter((task) => task.status === 'running')
      expect(running.length).toBe(4)

      const submittedTask = running[0]
      if (submittedTask === undefined) throw new Error('running task missing')
      const agent = h.session.store.state.agents.get(submittedTask.owner ?? '')
      if (agent === undefined || agent.currentRunId === null) throw new Error('owner agent missing')
      const runId = agent.currentRunId
      const commandId = await seedCommand(h, submittedTask.id)
      await dispatch(h, 'task.submit', {
        taskId: submittedTask.id,
        evidence: { commandIds: [commandId], sourceTaskIds: [], nodeIds: [], vulnIds: [], paths: [] },
        summary: 'submitted but run still finishing',
      }, actorFor(h, agent, submittedTask.id, runId))
      await flush(30)

      // Task is now review, but its run is still pending. The kernel must NOT
      // assign a 5th task yet.
      expect(h.session.store.state.tasks.get(submittedTask.id)?.status).toBe('review')
      expect(pendingSpecialistRunIds().length).toBe(4)
      expect([...h.session.store.state.tasks.values()].filter((task) => task.status === 'running').length).toBe(3)

      // Finishing the review run frees the real slot, then the 4th running task
      // is allowed to start (and only one replacement).
      h.runner.complete(runId, 'turn finished')
      await waitFor(() => [...h.session.store.state.tasks.values()].filter((task) => task.status === 'running').length === 4, 'replacement assigned')
      expect(pendingSpecialistRunIds().length).toBe(4)
      expect(tasks.length).toBe(6)
    } finally {
      await h.close()
    }
  })

  it('serializes two concurrent task.assign writes so maxConcurrent=1 is never exceeded', async () => {
    const h = await createHarness({ maxConcurrent: 1 })
    try {
      await h.settings.update((current) => {
        current.agents.enableAgents = false
        current.agents.maxConcurrentSpecialists = 1
      })
      const tasks = await planAndApprove(h, [
        { title: '并发 A', role: 'vuln' },
        { title: '并发 B', role: 'vuln' },
      ])
      await waitFor(() => h.session.store.state.tasks.get(tasks[0]!.id)?.status === 'ready', 'tasks ready')
      const commander = coreAgent(h, 'commander')
      const results = await Promise.allSettled([
        dispatch(h, 'task.assign', { taskId: tasks[0]!.id, agentId: '' }, actorFor(h, commander), `concurrent-a-${h.ids.next('k')}`),
        dispatch(h, 'task.assign', { taskId: tasks[1]!.id, agentId: '' }, actorFor(h, commander), `concurrent-b-${h.ids.next('k')}`),
      ])
      const fulfilled = results.filter((result) => result.status === 'fulfilled')
      const rejected = results.filter((result): result is PromiseRejectedResult => result.status === 'rejected')
      expect(fulfilled.length).toBe(1)
      expect(rejected.length).toBe(1)
      expect(asAppError(rejected[0]!.reason).code).toBe('CONFLICT')
      expect([...h.session.store.state.tasks.values()].filter((task) => task.status === 'running').length).toBe(1)
    } finally {
      await h.close()
    }
  })
})
