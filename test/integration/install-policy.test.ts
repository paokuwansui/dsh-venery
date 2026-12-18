import { describe, expect, it } from 'vitest'
import { actorFor, createHarness, planAndApprove, waitFor } from '../helpers.js'

describe('tool installation policy', () => {
  it('refuses automatic installation when allowToolInstall=false', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => { current.environment.allowToolInstall = false })
      const tasks = await planAndApprove(h, [{ title: 'no install', role: 'recon' }])
      const task = tasks.find((candidate) => candidate.title === 'no install')
      if (task === undefined) throw new Error('task missing')
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const current = h.session.store.state.tasks.get(task.id)
      const owner = current?.owner === null || current?.owner === undefined ? undefined : h.session.store.state.agents.get(current.owner)
      if (owner === undefined) throw new Error('owner missing')
      await expect(h.session.services.executor.run({
        taskId: task.id, actor: actorFor(h, owner, task.id), command: 'apt-get install -y jq', purpose: 'should be refused', timeoutMs: 5000,
      })).rejects.toMatchObject({ code: 'CONFLICT' })
    } finally {
      await h.close()
    }
  })

  it('refuses host system installation by default', async () => {
    const h = await createHarness()
    try {
      const tasks = await planAndApprove(h, [{ title: 'host policy', role: 'recon' }])
      const task = tasks.find((candidate) => candidate.title === 'host policy')
      if (task === undefined) throw new Error('task missing')
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const current = h.session.store.state.tasks.get(task.id)
      const owner = current?.owner === null || current?.owner === undefined ? undefined : h.session.store.state.agents.get(current.owner)
      if (owner === undefined) throw new Error('owner missing')
      await expect(h.session.services.executor.run({
        taskId: task.id, actor: actorFor(h, owner, task.id), command: 'apt-get install -y jq', purpose: 'host install refused', timeoutMs: 5000,
      })).rejects.toMatchObject({ code: 'CONFLICT' })
      expect(h.session.store.state.environment).toBeNull()
    } finally {
      await h.close()
    }
  })
})
