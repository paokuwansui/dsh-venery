import { describe, expect, it } from 'vitest'
import { actorFor, coreAgent, createHarness, dispatch, expectReject, flush, planAndApprove, seedCommand, waitFor } from '../helpers.js'

async function dockerNode(h: Awaited<ReturnType<typeof createHarness>>) {
  const tasks = await planAndApprove(h, [{ title: '检查 Docker', role: 'recon' }])
  const task = tasks[0]
  if (task === undefined) throw new Error('task missing')
  await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
  const owner = h.session.store.state.tasks.get(task.id)?.owner
  const agent = owner === null || owner === undefined ? undefined : h.session.store.state.agents.get(owner)
  if (agent === undefined) throw new Error('agent missing')
  const commandId = await seedCommand(h, task.id)
  await dispatch(h, 'asset.upsert', {
    kind: 'tech', value: 'Docker 28.5.2+dfsg4 / containerd.service active', label: 'Docker 引擎',
    tags: ['installed'], commandId,
  }, actorFor(h, agent, task.id))
  await waitFor(() => h.session.store.state.exploration?.nodes.some((node) => node.kind === 'tech') === true, 'tech node')
  const node = h.session.store.state.exploration?.nodes.find((candidate) => candidate.kind === 'tech')
  if (node === undefined) throw new Error('tech node missing')
  return node
}

describe('staff-generated candidate actions', () => {
  it('supplements targets with custom proposals and carries goal into the created task', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => { current.exploration.autoExpand = false })
      const node = await dockerNode(h)
      const staff = coreAgent(h, 'staff')
      const invalid = dispatch(h, 'exploration.propose', {
        nodeId: node.id,
        rationale: '错误动作不得进入候选',
        actions: [{
          action: 'js_audit', label: 'JS 静态审计', role: 'reverse', goal: '审计 JS',
          acceptance: '给出 JS 证据', risk: 1, cost: 2, infoGain: 3, confidence: 0.6,
        }],
      }, actorFor(h, staff))
      expect(await expectReject(invalid)).toBe('VALIDATION')

      const result = await dispatch<{ created: string[]; skipped: string[] }>(h, 'exploration.propose', {
        nodeId: node.id,
        rationale: 'Docker 目标应审计运行时权限与 daemon 配置',
        actions: [{
          action: 'runtime_permission_review', label: '运行时权限审计', role: 'vuln',
          goal: '检查 Docker daemon 配置、socket 权限与运行用户',
          acceptance: '给出配置、socket 权限和运行用户的可复核证据',
          requiredEvidence: ['daemon 配置', 'socket 权限', '命令输出'],
          risk: 1, cost: 1, infoGain: 5, confidence: 1,
        }],
      }, actorFor(h, staff))
      expect(result.created).toEqual(['runtime_permission_review'])
      const edge = h.session.store.state.exploration?.edges.find((candidate) => candidate.action === 'runtime_permission_review')
      expect(edge?.origin).toBe('staff')
      expect(edge?.goal).toContain('Docker daemon')
      const reviewed = h.session.store.state.exploration?.nodes.find((candidate) => candidate.id === node.id)
      expect(reviewed?.staffReviewHash).toBeDefined()
      expect(reviewed?.staffReviewActionCount).toBe(1)

      const duplicate = await dispatch<{ created: string[]; skipped: string[] }>(h, 'exploration.propose', {
        nodeId: node.id,
        actions: [{
          action: 'runtime_permission_review', label: '运行时权限审计', role: 'vuln',
          goal: '重复动作', acceptance: '重复动作', risk: 1, cost: 1, infoGain: 5, confidence: 1,
        }],
      }, actorFor(h, staff))
      expect(duplicate.created).toEqual([])
      expect(duplicate.skipped).toContain('runtime_permission_review')
      expect(h.session.store.state.exploration?.edges.filter((candidate) => candidate.action === 'runtime_permission_review')).toHaveLength(1)

      const next = await dispatch<{ done: boolean; edgeId?: string; taskId?: string }>(h, 'exploration.next', {}, actorFor(h, staff))
      expect(next.done).toBe(false)
      expect(next.taskId).toBeDefined()
      if (next.taskId !== undefined) {
        const task = h.session.store.state.tasks.get(next.taskId)
        expect(task?.goal).toContain('Docker daemon')
        expect(task?.acceptance).toContain('daemon 配置')
        expect(task?.role).toBe('vuln')
      }
    } finally {
      await h.close()
    }
  })

  it('automatically queues a staff review for a complex target and does not repeat after empty review', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => {
        current.exploration.autoExpand = false
        current.exploration.staffReviewEnabled = true
      })
      const node = await dockerNode(h)
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'staff'), 'staff review run')
      const reviewInput = h.runner.inputs.find((input) => input.binding.role === 'staff')
      if (reviewInput === undefined) throw new Error('staff run missing')
      const runId = reviewInput.binding.runId
      const staff = coreAgent(h, 'staff')
      expect(reviewInput.binding.role).toBe('staff')
      expect(reviewInput?.prompt).toContain('venery_candidate_propose')
      expect(reviewInput?.prompt).toContain(node.id)

      const reviewed = await dispatch<{ created: string[] }>(h, 'exploration.propose', {
        nodeId: node.id,
        rationale: '已有通用候选动作，参谋本次不追加',
        actions: [],
      }, actorFor(h, staff, null, runId))
      expect(reviewed.created).toEqual([])
      h.runner.complete(runId, 'done')
      await flush()
      await waitFor(() => !h.runner.pendingRunIds().includes(runId), 'staff run complete')
      await flush()
      expect(h.runner.inputs.filter((input) => input.binding.role === 'staff')).toHaveLength(1)
      expect(h.session.store.state.exploration?.nodes.find((candidate) => candidate.id === node.id)?.staffReviewHash).toBeDefined()
    } finally {
      await h.close()
    }
  })

  it('auto-approves an exploration task that was waiting in proposed when authorization-all is enabled', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => {
        current.exploration.autoExpand = false
        current.exploration.staffReviewEnabled = false
        current.operator.autoAuthorizeAll = false
      })
      const node = await dockerNode(h)
      const staff = coreAgent(h, 'staff')
      await dispatch(h, 'exploration.propose', {
        nodeId: node.id,
        actions: [{
          action: 'runtime_permission_review', label: '运行时权限审计', role: 'vuln',
          goal: '检查 Docker daemon 配置与 socket 权限', acceptance: '给出可复核证据',
          risk: 2, cost: 1, infoGain: 5, confidence: 1,
        }],
      }, actorFor(h, staff))
      const next = await dispatch<{ done: boolean; taskId?: string }>(h, 'exploration.next', {}, actorFor(h, staff))
      expect(next.done).toBe(false)
      if (next.taskId === undefined) throw new Error('task missing')
      expect(h.session.store.state.tasks.get(next.taskId)?.status).toBe('proposed')
      await h.settings.update((current) => { current.operator.autoAuthorizeAll = true })
      h.session.kernel.schedule()
      await waitFor(() => h.session.store.state.tasks.get(next.taskId!)?.status !== 'proposed', 'auto-approved')
      expect(h.session.store.state.tasks.get(next.taskId)?.status).not.toBe('proposed')
    } finally {
      await h.close()
    }
  })
})
