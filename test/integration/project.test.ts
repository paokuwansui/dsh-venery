import { describe, expect, it } from 'vitest'
import { pathExists } from '../../src/host/storage/util.js'
import { createHarness, dispatch, expectReject } from '../helpers.js'

describe('project lifecycle (acceptance A)', () => {
  it('creates Project + Mission + root asset + core agents atomically', async () => {
    const h = await createHarness()
    try {
      const state = h.session.store.state
      expect(state.project?.name).toBe('example.com')
      expect(state.project?.scope).toEqual(['example.com'])
      expect(state.mission?.status).toBe('planning')
      expect(state.assets.size).toBe(1)
      const root = [...state.assets.values()][0]
      expect(root?.kind).toBe('root')
      expect(root?.value).toBe('example.com')
      const coreRoles = [...state.agents.values()].filter((agent) => agent.core).map((agent) => agent.role).sort()
      expect(coreRoles).toEqual(['commander', 'qa', 'staff'])
      expect(state.exploration?.nodes).toHaveLength(1)
      expect(state.exploration?.budget.maxTokens).toBe(0)
      expect(h.settings.get().operator.autoAuthorizeAll).toBe(true)
      expect(state.seq).toBe(7)
      expect(h.registry.list()).toHaveLength(1)
    } finally {
      await h.close()
    }
  })

  it('rejects duplicate project names and supports scope changes', async () => {
    const h = await createHarness()
    try {
      await expect(h.manager.createProject(h.human, { name: 'example.com', scope: ['example.com'] }))
        .rejects.toThrowError(/已存在/)
      await dispatch(h, 'project.setScope', { scope: ['example.com', 'api.example.com'] }, h.human)
      expect(h.session.store.state.mission?.scope).toEqual(['example.com', 'api.example.com'])
      expect(h.registry.get(h.projectId)?.scope).toEqual(['example.com', 'api.example.com'])
    } finally {
      await h.close()
    }
  })

  it('deletes project data and leaves a tombstone', async () => {
    const h = await createHarness()
    const dir = h.registry.projectDir(h.projectId)
    try {
      expect(await pathExists(dir)).toBe(true)
      await h.manager.deleteProject(h.human, h.projectId)
      expect(await pathExists(dir)).toBe(false)
      expect(h.registry.list()).toHaveLength(0)
      expect(h.registry.isTombstoned(h.projectId)).toBe(true)
      await expect(h.manager.sessionFor(h.projectId)).rejects.toThrowError(/已删除|不存在/)
    } finally {
      await h.close()
    }
  })

  it('forbids non-human project operations', async () => {
    const h = await createHarness()
    try {
      const commander = [...h.session.store.state.agents.values()].find((agent) => agent.role === 'commander')
      expect(commander).toBeDefined()
      await expect(h.manager.createProject({ kind: 'commander', id: 'c', name: 'x', projectId: 'p' }, { name: 'x.test', scope: ['x.test'] }))
        .rejects.toThrowError(/只有人类/)
      expect(await expectReject(dispatch(h, 'project.delete', { projectId: h.projectId, confirmText: 'example.com' }, h.human)))
        .toBe('VALIDATION')
    } finally {
      await h.close()
    }
  })
})
