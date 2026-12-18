import { describe, expect, it } from 'vitest'
import {
  actorFor, coreAgent, createHarness, dispatch, expectReject, flush, seedCommand, waitFor,
} from '../helpers.js'

describe('environment bootstrap first task', () => {
  it('runs environment init first, records the global manifest, and gates planning until accepted', async () => {
    const h = await createHarness({ environmentBootstrap: true })
    try {
      const mission = h.session.store.state.mission
      expect(mission?.status).toBe('bootstrapping')
      // Creating the project must not auto-dispatch the environment task.
      expect([...h.session.store.state.tasks.values()]).toHaveLength(0)
      const staff = coreAgent(h, 'staff')
      const forbiddenStart = await expectReject(dispatch(h, 'environment.taskStart', {}, actorFor(h, staff)))
      expect(forbiddenStart).toBe('FORBIDDEN')
      const earlyPlanBeforeStart = dispatch(h, 'plan.write', {
        summary: '环境检查前计划', phases: [{ title: 'x', intent: 'x' }], tasks: [{ title: 'x', goal: 'x', acceptance: 'x', role: 'recon', dependsOnTitles: [], assetIds: [], priority: 50 }], assumptions: [], risks: [],
      }, actorFor(h, staff))
      expect(await expectReject(earlyPlanBeforeStart)).toBe('CONFLICT')
      const commander = coreAgent(h, 'commander')
      await dispatch(h, 'environment.taskStart', {}, actorFor(h, commander))
      await flush()
      const tasks = [...h.session.store.state.tasks.values()]
      const envTask = tasks.find((task) => task.createdBy === 'environment')
      expect(envTask).toBeDefined()
      expect(envTask?.title).toContain('环境初始化')
      expect(envTask?.role).toBe('recon')
      expect(envTask?.agent.name).toBe('环境专员')

      const earlyPlan = dispatch(h, 'plan.write', {
        summary: '过早计划', phases: [{ title: 'x', intent: 'x' }], tasks: [{ title: 'x', goal: 'x', acceptance: 'x', role: 'recon', dependsOnTitles: [], assetIds: [], priority: 50 }], assumptions: [], risks: [],
      }, actorFor(h, staff))
      expect(await expectReject(earlyPlan)).toBe('CONFLICT')

      await waitFor(() => envTask !== undefined && h.session.store.state.tasks.get(envTask.id)?.status === 'running', 'environment task running')
      const task = h.session.store.state.tasks.get(envTask?.id ?? '')
      if (task === undefined) throw new Error('environment task missing')
      const owner = task.owner === null ? undefined : h.session.store.state.agents.get(task.owner)
      if (owner === undefined) throw new Error('environment owner missing')
      const runId = owner.currentRunId
      if (runId === null) throw new Error('environment run missing')
      const envAgentId = owner.id
      const actor = actorFor(h, owner, task.id, runId)
      await dispatch(h, 'environment.probe', {}, actor)
      await dispatch(h, 'environment.declare', {}, actor)
      await flush()
      const manifest = h.session.store.state.environment
      expect(manifest?.initialized).toBe(true)
      expect(manifest?.controlPlane.os.length).toBeGreaterThan(0)
      expect(manifest?.installPolicy.allowToolInstall).toBe(true)
      expect(manifest?.memoryId).not.toBeNull()
      expect([...h.session.store.state.memories.values()].some((memory) => memory.title === '全局环境声明')).toBe(true)
      expect(h.session.store.state.board.some((entry) => entry.summary.includes('全局环境声明'))).toBe(true)

      const registered = await dispatch<import('../../src/shared/environment.js').EnvironmentManifest>(h, 'environment.registerTool', {
        name: 'subfinder', kind: 'installed', capabilityIds: ['subdomain_enum'], path: '/opt/subfinder',
        version: 'test', notes: '环境初始化测试登记',
      }, actor)
      expect(registered.tools.some((tool) => tool.name === 'subfinder' && tool.kind === 'installed' && tool.status === 'available')).toBe(true)
      expect(registered.capabilities.find((capability) => capability.id === 'subdomain_enum')?.providers).toContain('subfinder')

      const commandId = await seedCommand(h, task.id, 'environment probe')
      await dispatch(h, 'task.submit', {
        taskId: task.id,
        evidence: { commandIds: [commandId], nodeIds: [], vulnIds: [], paths: [] },
        summary: '环境初始化完成',
      }, actor)
      h.runner.complete(runId, 'environment ready')
      await flush()
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'review', 'environment review')
      const qa = coreAgent(h, 'qa')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
      const qaRunId = h.runner.pendingRunIds()[0]
      await dispatch(h, 'task.qaAccept', { taskId: task.id, note: '环境清单有效' }, actorFor(h, qa, task.id))
      if (qaRunId !== undefined) h.runner.complete(qaRunId, 'accepted')
      await flush()
      await waitFor(() => h.session.store.state.mission?.status === 'planning', 'mission planning after bootstrap')
      expect(h.session.store.state.exploration?.goal.status).toBe('open')
      expect(h.session.store.state.exploration?.termination ?? null).toBe(null)
      const acceptedTask = h.session.store.state.tasks.get(task.id)
      expect(acceptedTask?.lastAcceptanceNote).toContain('环境清单有效')
      expect(acceptedTask?.lastSubmissionSummary).toContain('环境初始化')
      await waitFor(
        () => h.runner.inputs.some((input) => input.binding.role === 'commander' && input.prompt.includes('环境初始化结论') && input.prompt.includes('venery_environment_get')),
        'commander environment handoff',
      )
      const handoff = h.runner.inputs.find((input) => input.binding.role === 'commander' && input.prompt.includes('环境初始化结论'))
      expect(handoff?.prompt).toContain('memoryId=')
      expect(handoff?.prompt).toContain('venery_memory_add')
      const handoffRunId = handoff?.binding.runId
      if (handoffRunId !== undefined) h.runner.complete(handoffRunId, '环境结果已处理')
      await flush()
      await waitFor(
        () => h.runner.inputs.some((input) => input.binding.role === 'commander' && input.prompt.includes('环境初始化交接尚未完成')),
        'commander environment memory reminder',
      )

      // After bootstrap the normal plan can be written.
      const plan = await dispatch<{ planId: string }>(h, 'plan.write', {
        summary: '正常计划', phases: [{ title: '执行', intent: 'x' }],
        tasks: [{ title: '侦察', goal: 'g', acceptance: 'a', role: 'recon', dependsOnTitles: [], assetIds: [], priority: 50 }],
        assumptions: [], risks: [],
      }, actorFor(h, staff))
      expect(plan.planId).toBeTruthy()

      await dispatch(h, 'plan.approve', {}, actorFor(h, commander))
      await flush()
      await waitFor(() => {
        const target = [...h.session.store.state.tasks.values()].find((candidate) => candidate.title === '侦察')
        return target?.status === 'running'
      }, 'first normal recon running')
      const target = [...h.session.store.state.tasks.values()].find((candidate) => candidate.title === '侦察')
      if (target === undefined || target.owner === null) throw new Error('target task owner missing')
      const targetOwner = h.session.store.state.agents.get(target.owner)
      if (targetOwner === undefined) throw new Error('target owner missing')
      expect(targetOwner.id).not.toBe(envAgentId)
      expect(targetOwner.name).toBe('专员·recon')
      expect(targetOwner.systemRole).toBeUndefined()
      expect(h.session.store.state.agents.get(envAgentId)?.status).toBe('idle')
      expect(owner.systemRole).toBe('environment')
    } finally {
      await h.close()
    }
  })

  it('keeps bootstrapping open across environment QA rework and continues after the rework passes', async () => {
    const h = await createHarness({ environmentBootstrap: true })
    try {
      const commander = coreAgent(h, 'commander')
      await dispatch(h, 'environment.taskStart', {}, actorFor(h, commander))
      await flush()
      const envTask = [...h.session.store.state.tasks.values()].find((task) => task.createdBy === 'environment')
      if (envTask === undefined) throw new Error('environment task missing')
      await waitFor(() => h.session.store.state.tasks.get(envTask.id)?.status === 'running', 'environment task running')
      const task = h.session.store.state.tasks.get(envTask.id)
      if (task === undefined) throw new Error('environment task disappeared')
      const owner = task.owner === null ? undefined : h.session.store.state.agents.get(task.owner)
      const runId = owner?.currentRunId ?? null
      if (owner === undefined || runId === null) throw new Error('environment owner missing')
      const actor = actorFor(h, owner, task.id, runId)
      await dispatch(h, 'environment.probe', {}, actor)
      await dispatch(h, 'environment.declare', {}, actor)
      const commandId = await seedCommand(h, task.id, 'environment probe')
      await dispatch(h, 'task.submit', { taskId: task.id, evidence: { commandIds: [commandId], nodeIds: [], vulnIds: [], paths: [] }, summary: 'first attempt' }, actor)
      h.runner.complete(runId, 'first attempt')
      await flush()
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'review', 'environment review')
      const qa = coreAgent(h, 'qa')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
      const qaRunId = h.runner.pendingRunIds()[0]
      await dispatch(h, 'task.qaReject', { taskId: task.id, reason: '补充沙箱检查', requiredEvidence: ['manifest replay'] }, actorFor(h, qa, task.id))
      if (qaRunId !== undefined) h.runner.complete(qaRunId, 'rework requested')
      await flush()
      const rework = [...h.session.store.state.tasks.values()].find((candidate) => candidate.reworkOf === task.id)
      expect(rework).toBeDefined()
      await waitFor(() => rework !== undefined && h.session.store.state.tasks.get(rework.id)?.status === 'running', 'environment rework running')
      const current = h.session.store.state.tasks.get(rework?.id ?? '')
      const reworkOwner = current?.owner === null || current?.owner === undefined ? undefined : h.session.store.state.agents.get(current.owner)
      const reworkRunId = reworkOwner?.currentRunId ?? null
      if (rework === undefined || reworkOwner === undefined || reworkRunId === null) throw new Error('rework owner missing')
      const reworkActor = actorFor(h, reworkOwner, rework.id, reworkRunId)
      const secondCommand = await seedCommand(h, rework.id, 'environment rework probe')
      await dispatch(h, 'task.submit', { taskId: rework.id, evidence: { commandIds: [secondCommand], nodeIds: [], vulnIds: [], paths: [] }, summary: 'rework done' }, reworkActor)
      h.runner.complete(reworkRunId, 'rework done')
      await flush()
      await waitFor(() => h.session.store.state.tasks.get(rework.id)?.status === 'review', 'rework review')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa rework run')
      const qaReworkRunId = h.runner.pendingRunIds()[0]
      await dispatch(h, 'task.qaAccept', { taskId: rework.id, note: 'rework accepted' }, actorFor(h, qa, rework.id))
      if (qaReworkRunId !== undefined) h.runner.complete(qaReworkRunId, 'accepted')
      await flush()
      await waitFor(() => h.session.store.state.mission?.status === 'planning', 'mission planning after environment rework')
    } finally {
      await h.close()
    }
  })
})
