import { describe, expect, it } from 'vitest'
import { readFile, stat, truncate, writeFile, unlink } from 'node:fs/promises'
import { createHarness, dispatch, coreAgent, actorFor } from '../helpers.js'
import { serializeState } from '../../src/host/domain/state.js'
import { reduceEvent } from '../../src/host/domain/reducer.js'
import { stableStringify } from '../../src/host/storage/util.js'
import { MissionStore } from '../../src/host/storage/mission-store.js'

async function rebuild(h: Awaited<ReturnType<typeof createHarness>>): Promise<string> {
  const state = await MissionStore.rebuildFromLog({
    projectId: h.projectId,
    missionId: h.missionId,
    paths: h.session.store.paths,
    clock: h.clock,
    ids: h.ids,
  })
  return stableStringify(serializeState(state))
}

describe('event log replay and recovery', () => {
  it('rebuilds the exact same state from the event log only', async () => {
    const h = await createHarness()
    try {
      const staff = coreAgent(h, 'staff')
      await dispatch(h, 'task.create', { title: 'A', goal: 'g', acceptance: 'a', role: 'web' }, actorFor(h, staff))
      await dispatch(h, 'task.create', { title: 'B', goal: 'g', acceptance: 'a', role: 'scout' }, actorFor(h, staff))
      await dispatch(h, 'board.post', { kind: 'fact', summary: 's', detail: 'd' }, h.human)
      const live = stableStringify(serializeState(h.session.store.state))
      expect(await rebuild(h)).toBe(live)
    } finally {
      await h.close()
    }
  })

  it('survives a torn tail frame and ignores a deleted snapshot', async () => {
    const h = await createHarness()
    try {
      const staff = coreAgent(h, 'staff')
      await dispatch(h, 'task.create', { title: 'A', goal: 'g', acceptance: 'a', role: 'web' }, actorFor(h, staff))
      await h.session.dispose()
      const expected = await rebuild(h)
      await unlink(h.session.store.paths.snapshot).catch(() => undefined)
      await writeFile(h.session.store.paths.events, `${await readFile(h.session.store.paths.events, 'utf8')}{"frameId":"fr_torn","checksum":"bad"`, 'utf8')
      const store = new MissionStore({
        projectId: h.projectId, missionId: h.missionId, paths: h.session.store.paths, clock: h.clock, ids: h.ids,
      })
      await store.open()
      expect(stableStringify(serializeState(store.state))).toBe(expected)
      await store.close()
    } finally {
      await h.close()
    }
  })

  it('refuses a corrupted middle frame instead of silently skipping it', async () => {
    const h = await createHarness()
    try {
      const staff = coreAgent(h, 'staff')
      await dispatch(h, 'task.create', { title: 'A', goal: 'g', acceptance: 'a', role: 'web' }, actorFor(h, staff))
      await h.session.dispose()
      const raw = await readFile(h.session.store.paths.events, 'utf8')
      const lines = raw.split('\n').filter((line) => line.length > 0)
      expect(lines.length).toBeGreaterThan(1)
      lines[0] = '{"frameId":"fr_bad","checksum":"sha256:bad","events":[]}'
      await writeFile(h.session.store.paths.events, `${lines.join('\n')}\n`, 'utf8')
      const store = new MissionStore({
        projectId: h.projectId, missionId: h.missionId, paths: h.session.store.paths, clock: h.clock, ids: h.ids,
      })
      await expect(store.open()).rejects.toThrowError(/损坏|没有事件|SCHEMA/)
    } finally {
      await h.close()
    }
  })

  it('is idempotent for duplicate event ids and keeps seq monotonic under concurrent appends', async () => {
    const h = await createHarness()
    try {
      const event = h.session.store.listEvents()[0]
      if (event === undefined) return
      const before = stableStringify(serializeState(h.session.store.state))
      expect(stableStringify(serializeState(reduceEvent(h.session.store.state, event)))).toBe(before)
      const commander = coreAgent(h, 'commander')
      const results = await Promise.all(Array.from({ length: 20 }, (_, index) => dispatch<{ id: string }>(h, 'board.post', {
        kind: 'fact', summary: `并发 ${index}`, detail: '并发写入',
      }, actorFor(h, commander))))
      expect(results).toHaveLength(20)
      expect(h.session.store.state.board).toHaveLength(20)
      const seqs = h.session.store.listEvents().map((item) => item.seq)
      expect(new Set(seqs).size).toBe(seqs.length)
      expect([...seqs].sort((a, b) => a - b)).toEqual(seqs)
    } finally {
      await h.close()
    }
  })

  it('rebuilds a corrupt consumers offset file instead of refusing the Mission', async () => {
    const h = await createHarness()
    try {
      await h.session.dispose()
      await writeFile(h.session.store.paths.consumers, '{not json', 'utf8')
      const store = new MissionStore({ projectId: h.projectId, missionId: h.missionId, paths: h.session.store.paths, clock: h.clock, ids: h.ids })
      await store.open()
      expect(store.state.project?.name).toBe('example.com')
      await store.close()
    } finally {
      await h.close()
    }
  })

  it('truncates a partial trailing line rather than failing to open', async () => {
    const h = await createHarness()
    try {
      await h.session.dispose()
      const { size } = await stat(h.session.store.paths.events)
      await truncate(h.session.store.paths.events, size - 5)
      const store = new MissionStore({
        projectId: h.projectId, missionId: h.missionId, paths: h.session.store.paths, clock: h.clock, ids: h.ids,
      })
      await store.open()
      expect(store.state.project?.name).toBe('example.com')
      expect(store.state.seq).toBeGreaterThan(0)
      await store.close()
    } finally {
      await h.close()
    }
  })
})
