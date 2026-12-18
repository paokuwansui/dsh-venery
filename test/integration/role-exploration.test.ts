import { describe, expect, it } from 'vitest'
import type { Task } from '../../src/shared/entities.js'
import { actorFor, coreAgent, createHarness, dispatch, planAndApprove, seedCommand, waitFor } from '../helpers.js'

describe('role-aware exploration updates', () => {
  it('adds discovered assets and privesc candidates, then binds a manual privesc task', async () => {
    const h = await createHarness()
    try {
      expect(h.session.store.state.exploration?.edges).toHaveLength(0)
      expect(h.session.store.state.exploration?.frontier).toHaveLength(0)
      const tasks = await planAndApprove(h, [{ title: '资产收集', role: 'recon' }])
      expect(h.session.store.state.exploration?.nodes.some((node) => node.kind === 'task')).toBe(true)
      expect(h.session.store.state.exploration?.edges.some((edge) => edge.action === 'port_scan')).toBe(false)
      const recon = tasks.find((task) => task.title === '资产收集')
      if (recon === undefined) throw new Error('recon task missing')
      await waitFor(() => h.session.store.state.tasks.get(recon.id)?.status === 'running', 'recon running')
      const owner = h.session.store.state.tasks.get(recon.id)?.owner
      const agent = owner === null || owner === undefined ? undefined : h.session.store.state.agents.get(owner)
      if (agent === undefined) throw new Error('recon agent missing')
      const commander = coreAgent(h, 'commander')
      const created = await dispatch<Task>(h, 'task.create', {
        title: '本地提权验证', goal: '验证提权', acceptance: '命令证据', role: 'privesc',
      }, actorFor(h, commander))
      expect(created.role).toBe('privesc')
      expect(created.explorationEdgeId).not.toBeNull()
      const commandId = await seedCommand(h, recon.id)
      await dispatch(h, 'asset.upsert', {
        kind: 'service', value: 'api.example.com:22', label: 'ssh', ip: '10.0.0.5', port: '22', proto: 'tcp', commandId,
      }, actorFor(h, agent, recon.id))
      await dispatch(h, 'asset.upsert', {
        kind: 'asset', value: 'localhost:KALI', label: '本机主机基线', commandId,
      }, actorFor(h, agent, recon.id))
      await waitFor(() => h.session.store.state.exploration?.nodes.some((node) => node.kind === 'service') === true, 'service node')
      await waitFor(() => h.session.store.state.exploration?.edges.some((edge) => edge.action === 'local_enum') === true, 'privesc candidate')

      // The manual task is already visible as a task node; discovery adds a matching frontier action.
      const bound = h.session.store.state.tasks.get(created.id)
      const edge = h.session.store.state.exploration?.edges.find((candidate) => candidate.id === bound?.explorationEdgeId)
      expect(edge?.status).toBe('active')
      expect(edge?.action).toMatch(/^task:/)
      expect(h.session.store.state.exploration?.edges.some((candidate) => candidate.action === 'local_enum' && candidate.status === 'candidate')).toBe(true)
    } finally {
      await h.close()
    }
  })
})
