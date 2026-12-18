import { describe, expect, it } from 'vitest'
import type { Agent } from '../../src/shared/entities.js'
import { createHarness, dispatch, expectReject, planAndApprove, waitFor } from '../helpers.js'

function specialist(id: string, name: string, now: number): Agent {
  return {
    id, role: 'specialist', name, status: 'idle', modelTier: '', skills: ['web'], mcp: [], prompt: '',
    currentTaskId: null, lastTaskId: null, core: false, currentRunId: null, createdAt: now, updatedAt: now,
  }
}

describe('concurrency', () => {
  it('lets exactly one claimant win a Task race', async () => {
    const h = await createHarness({ maxConcurrent: 4 })
    try {
      h.session.kernel.dispose()
      const tasks = await planAndApprove(h, [{ title: '争抢任务' }])
      const task = tasks[0]
      if (task === undefined) return
      const now = h.clock.now()
      const a = specialist('a_race_1', '一号', now)
      const b = specialist('a_race_2', '二号', now)
      await h.session.store.append([
        { type: 'agent.upserted', payload: { agent: a }, actor: h.system },
        { type: 'agent.upserted', payload: { agent: b }, actor: h.system },
      ])
      const results = await Promise.allSettled([
        dispatch(h, 'task.assign', { taskId: task.id, agentId: a.id }, h.system),
        dispatch(h, 'task.assign', { taskId: task.id, agentId: b.id }, h.system),
      ])
      const fulfilled = results.filter((result) => result.status === 'fulfilled')
      const rejected = results.filter((result) => result.status === 'rejected')
      expect(fulfilled).toHaveLength(1)
      expect(rejected).toHaveLength(1)
      const task_ = h.session.store.state.tasks.get(task.id)
      expect(task_?.status).toBe('running')
      expect(task_?.owner).toBeTruthy()
      const running = [...h.session.store.state.agents.values()].filter((agent) => agent.status === 'running')
      expect(running).toHaveLength(1)
    } finally {
      await h.close()
    }
  })

  it('never assigns two Tasks to one agent', async () => {
    const h = await createHarness({ maxConcurrent: 2 })
    try {
      h.session.kernel.dispose()
      const tasks = await planAndApprove(h, [{ title: '独占 A' }, { title: '独占 B' }])
      const [a, b] = tasks
      if (a === undefined || b === undefined) return
      const agent = specialist('a_solo', '唯一', h.clock.now())
      await h.session.store.append([{ type: 'agent.upserted', payload: { agent }, actor: h.system }])
      await dispatch(h, 'task.assign', { taskId: a.id, agentId: agent.id }, h.system)
      expect(await expectReject(dispatch(h, 'task.assign', { taskId: b.id, agentId: agent.id }, h.system))).toBe('CONFLICT')
      expect(h.session.store.state.tasks.get(a.id)?.owner).toBe(agent.id)
      expect(h.session.store.state.tasks.get(b.id)?.status).toBe('ready')
    } finally {
      await h.close()
    }
  })

  it('applies one write for concurrent requests sharing an idempotency key', async () => {
    const h = await createHarness()
    try {
      const commander = [...h.session.store.state.agents.values()].find((agent) => agent.role === 'commander')
      if (commander === undefined) throw new Error('commander missing')
      const actor = { kind: 'commander' as const, id: commander.id, name: commander.name, projectId: h.projectId, missionId: h.missionId }
      const results = await Promise.all(Array.from({ length: 6 }, () => h.session.bus.dispatch<{ id: string }>('board.post', {
        actor, projectId: h.projectId, missionId: h.missionId,
        payload: { kind: 'fact', summary: '同键并发', detail: '只应生效一次' }, idempotencyKey: 'same-concurrent-key',
      })))
      expect(h.session.store.state.board).toHaveLength(1)
      expect(new Set(results.map((result) => result.data?.id)).size).toBe(1)
    } finally {
      await h.close()
    }
  })

  it('serializes concurrent appends without duplicate sequence numbers', async () => {
    const h = await createHarness()
    try {
      const commander = [...h.session.store.state.agents.values()].find((agent) => agent.role === 'commander')
      if (commander === undefined) throw new Error('commander missing')
      const actor = { kind: 'commander' as const, id: commander.id, name: commander.name, projectId: h.projectId, missionId: h.missionId }
      await Promise.all(Array.from({ length: 30 }, (_, index) => dispatch(h, 'trace.record', {
        kind: 'system', title: `并发轨迹 ${index}`, detail: 'x',
      }, actor).catch(() => null)))
      await waitFor(() => h.session.store.state.traces.length >= 30, 'traces')
      const seqs = h.session.store.listEvents().map((event) => event.seq)
      expect(new Set(seqs).size).toBe(seqs.length)
      expect(h.session.store.state.traces.length).toBeGreaterThanOrEqual(30)
    } finally {
      await h.close()
    }
  })
})
