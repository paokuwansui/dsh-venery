import { describe, expect, it } from 'vitest'
import type { Asset, AutomationRule, Memory, Task } from '../../src/shared/entities.js'
import { createHarness, dispatch, actorFor, coreAgent, expectReject, flush, planAndApprove, seedCommand, waitFor, type Harness } from '../helpers.js'

async function pausedPlan(h: Harness, titles: string[]): Promise<Task[]> {
  await dispatch(h, 'runtime.pause', { reason: 'test' }, h.human)
  const tasks = await planAndApprove(h, titles.map((title) => ({ title })))
  await flush()
  return tasks
}

describe('command bus: idempotency, permissions, binding', () => {
  it('executes a write once per idempotency key and replays the same result', async () => {
    const h = await createHarness()
    try {
      const staff = coreAgent(h, 'staff')
      const before = h.session.store.state.seq
      const payload = { title: '幂等 Task', goal: 'g', acceptance: 'a', role: 'web' }
      const first = await h.session.bus.dispatch<Task>('task.create', {
        actor: actorFor(h, staff), projectId: h.projectId, missionId: h.missionId, payload, idempotencyKey: 'same-key',
      })
      const afterFirst = h.session.store.state.seq
      expect(afterFirst).toBeGreaterThan(before)
      const second = await h.session.bus.dispatch<Task>('task.create', {
        actor: actorFor(h, staff), projectId: h.projectId, missionId: h.missionId, payload, idempotencyKey: 'same-key',
      })
      expect(second.data.id).toBe(first.data.id)
      expect(second.replayed).toBe(true)
      expect(h.session.store.state.seq).toBe(afterFirst)
      expect(await expectReject(h.session.bus.dispatch('task.create', {
        actor: actorFor(h, staff), projectId: h.projectId, missionId: h.missionId,
        payload: { ...payload, title: '不同 payload' }, idempotencyKey: 'same-key',
      }))).toBe('CONFLICT')
      expect(await expectReject(h.session.bus.dispatch('task.create', {
        actor: actorFor(h, staff), projectId: h.projectId, missionId: h.missionId, payload,
      }))).toBe('VALIDATION')
    } finally {
      await h.close()
    }
  })

  it('rejects stale expectedSeq, cross-project binding, and unauthorized roles without writing', async () => {
    const h = await createHarness()
    try {
      const staff = coreAgent(h, 'staff')
      const specialistless = h.session.store.state.agents.size
      const seqBefore = h.session.store.state.seq
      expect(await expectReject(h.session.bus.dispatch('task.create', {
        actor: actorFor(h, staff), projectId: h.projectId, missionId: h.missionId,
        payload: { title: 'x', goal: 'g', acceptance: 'a', role: 'web' },
        idempotencyKey: 'k1', expectedSeq: seqBefore - 1,
      }))).toBe('CONFLICT')
      expect(await expectReject(h.session.bus.dispatch('task.create', {
        actor: actorFor(h, staff), projectId: 'p_other', missionId: h.missionId,
        payload: { title: 'x', goal: 'g', acceptance: 'a', role: 'web' }, idempotencyKey: 'k2',
      }))).toBe('FORBIDDEN')
      const qa = coreAgent(h, 'qa')
      expect(await expectReject(h.session.bus.dispatch('config.set', {
        actor: actorFor(h, qa), projectId: h.projectId, missionId: h.missionId,
        payload: { board: { limit: 100 } }, idempotencyKey: 'k3',
      }))).toBe('FORBIDDEN')
      expect(h.session.store.state.seq).toBe(seqBefore)
      expect(h.session.store.state.agents.size).toBe(specialistless)
    } finally {
      await h.close()
    }
  })
})

describe('atomic claims, pause and resume (acceptance I)', () => {
  it('allows one owner per task and one running task per agent', async () => {
    const h = await createHarness({ maxConcurrent: 1 })
    try {
      const tasks = await pausedPlan(h, ['并发 A', '并发 B'])
      const [a, b] = tasks
      if (a === undefined || b === undefined) return
      await dispatch(h, 'runtime.resume', {}, h.human)
      await waitFor(() => h.session.store.state.tasks.get(a.id)?.status === 'running', 'kernel assigned A')
      const owner = h.session.store.state.tasks.get(a.id)?.owner
      expect(owner).toBeTruthy()
      expect(await expectReject(dispatch(h, 'task.assign', { taskId: a.id, agentId: '' }, h.system))).toBe('CONFLICT')
      expect(await expectReject(dispatch(h, 'task.assign', { taskId: b.id, agentId: owner ?? '' }, h.system))).toBe('CONFLICT')
      expect(h.session.store.state.tasks.get(b.id)?.status).toBe('ready')
    } finally {
      await h.close()
    }
  })

  it('stops claiming while paused and reopens only paused tasks on resume', async () => {
    const h = await createHarness({ maxConcurrent: 1 })
    try {
      const tasks = await pausedPlan(h, ['暂停前任务', '暂停后任务'])
      const [a, b] = tasks
      if (a === undefined || b === undefined) return
      expect(await expectReject(dispatch(h, 'task.assign', { taskId: a.id, agentId: '' }, h.system))).toBe('CONFLICT')
      await dispatch(h, 'runtime.resume', {}, h.human)
      await waitFor(() => h.session.store.state.tasks.get(a.id)?.status === 'running', 'running')
      await dispatch(h, 'runtime.pause', { reason: 'human_pause' }, h.human)
      await flush()
      expect(h.session.store.state.tasks.get(a.id)?.status).toBe('blocked')
      expect(h.session.store.state.tasks.get(a.id)?.blockedReason).toBe('paused')
      await dispatch(h, 'task.block', { taskId: b.id, reason: 'scope_denied' }, h.system)
      const resumed = await dispatch<{ reopenedTasks: number }>(h, 'runtime.resume', {}, h.human)
      await flush()
      expect(resumed.reopenedTasks).toBe(1)
      expect(['ready', 'running']).toContain(h.session.store.state.tasks.get(a.id)?.status)
      expect(h.session.store.state.tasks.get(b.id)?.status).toBe('blocked')
      expect(h.session.store.state.runtime.status).toBe('running')
    } finally {
      await h.close()
    }
  })
})

describe('exploration, automation, board, memory, meetings', () => {
  it('binds an exploration Task to its edge and never re-selects dead edges', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => { current.exploration.autoExpand = false })
      const [task] = await planAndApprove(h, [{ title: '打开任务', role: 'recon' }])
      if (task === undefined) return
      const staff = coreAgent(h, 'staff')
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'running')
      const owner = h.session.store.state.tasks.get(task.id)?.owner
      const agent = owner === null || owner === undefined ? undefined : h.session.store.state.agents.get(owner)
      if (agent === undefined) throw new Error('agent missing')
      const commandId = await seedCommand(h, task.id)
      await dispatch(h, 'asset.upsert', {
        kind: 'service', value: 'api.example.com:22', label: 'ssh', port: '22', proto: 'tcp', tags: ['http', 'traffic'], commandId,
      }, actorFor(h, agent, task.id))
      await waitFor(() => (h.session.store.state.exploration?.frontier.length ?? 0) > 0, 'frontier exists')
      const parallel = await dispatch<{ done: boolean }>(h, 'exploration.next', {}, actorFor(h, staff))
      expect(parallel.done).toBe(false)
      await dispatch(h, 'task.block', { taskId: task.id, reason: 'scope_denied' }, h.system)
      const first = await dispatch<{ done: boolean; edgeId?: string; taskId?: string }>(h, 'exploration.next', {}, actorFor(h, staff))
      expect(first.done).toBe(false)
      expect(first.edgeId).toBeDefined()
      const edge = h.session.store.state.exploration?.edges.find((candidate) => candidate.id === first.edgeId)
      expect(edge?.status).toBe('active')
      const exploreTask = first.taskId === undefined ? undefined : h.session.store.state.tasks.get(first.taskId)
      expect(exploreTask?.explorationEdgeId).toBe(first.edgeId)
      await dispatch(h, 'exploration.mark', { edgeId: first.edgeId, status: 'dead', note: 'no path' }, actorFor(h, staff))
      if (first.taskId !== undefined) await dispatch(h, 'task.block', { taskId: first.taskId, reason: 'scope_denied' }, h.system)
      const next = await dispatch<{ done: boolean; edgeId?: string }>(h, 'exploration.next', {}, actorFor(h, staff))
      expect(next.done).toBe(false)
      expect(next.edgeId).not.toBe(first.edgeId)
      expect(h.session.store.state.exploration?.deadEnds).toContain(first.edgeId)
    } finally {
      await h.close()
    }
  })

  it('creates automation tasks only through the command surface, with approval and role limits', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '自动化前置' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'running')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'run')
      const owner = h.session.store.state.tasks.get(task.id)?.owner
      const specialist = owner === null || owner === undefined ? undefined : h.session.store.state.agents.get(owner)
      if (specialist === undefined) throw new Error('specialist missing')
      const commandId = await seedCommand(h, task.id)
      const rule = {
        id: 'rule_auto',
        enabled: true,
        eventType: 'node.created' as const,
        filters: { kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' },
        role: 'web',
        taskTemplate: { titleTemplate: '自动检查 {{value}}', goalTemplate: '只读检查 {{value}}', acceptanceTemplate: '给出 commandId' },
        modelTier: '', skills: [], mcp: [], cooldownMs: 0, dedupeKey: '', requiresApproval: false,
        maxAutomationDepth: 2, riskLevel: 1,
      }
      await dispatch(h, 'automation.upsert', { rule }, h.human)
      await dispatch(h, 'asset.upsert', {
        kind: 'domain', value: 'api.example.com', label: 'api', commandId,
      }, actorFor(h, specialist, task.id))
      await waitFor(() => [...h.session.store.state.tasks.values()].some((candidate) => candidate.title === '自动检查 api.example.com'), 'automation task')
      const auto = [...h.session.store.state.tasks.values()].find((candidate) => candidate.title === '自动检查 api.example.com')
      expect(['approved', 'ready']).toContain(auto?.status)
      expect(auto?.ruleId).toBe('rule_auto')
      expect(await expectReject(dispatch(h, 'automation.upsert', {
        rule: { ...rule, id: 'rule_bad', role: 'qa' },
      }, h.human))).toBe('VALIDATION')
      const highRisk: AutomationRule = { ...rule, id: 'rule_high', riskLevel: 3, requiresApproval: false }
      await dispatch(h, 'automation.upsert', { rule: highRisk }, h.human)
      const stored = h.settings.get().automation.rules.find((candidate) => candidate.id === 'rule_high')
      expect(stored?.requiresApproval).toBe(true)
    } finally {
      await h.close()
    }
  })

  it('wakes commander and staff from automation rules without creating specialist tasks', async () => {
    const h = await createHarness()
    try {
      const before = h.session.store.state.tasks.size
      const base: AutomationRule = {
        id: '', enabled: true, eventType: 'node.created',
        filters: { kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' },
        role: 'commander',
        taskTemplate: { titleTemplate: '定时巡检', goalTemplate: '请检查当前任务并派发', acceptanceTemplate: '由总指挥按当前授权推进' },
        modelTier: '', skills: [], mcp: [], cooldownMs: 0, dedupeKey: '', requiresApproval: false,
        maxAutomationDepth: 2, riskLevel: 1,
      }
      await dispatch(h, 'automation.upsert', { rule: { ...base, id: 'rule_cmd', role: 'commander' } }, h.human)
      await dispatch(h, 'automation.upsert', {
        rule: { ...base, id: 'rule_staff', role: 'staff', taskTemplate: { titleTemplate: '流程检查', goalTemplate: '请优化当前任务流程', acceptanceTemplate: '给出优化建议' } },
      }, h.human)
      const asset: Asset = {
        id: `as_core_${h.ids.next('n')}` as Asset['id'], kind: 'domain', value: 'core.example.com', label: 'core',
        tech: [], tags: [], note: '', commandId: '', commandIds: [], createdAt: h.clock.now(), updatedAt: h.clock.now(),
      }
      await h.session.store.append([{ type: 'node.created', payload: { asset }, actor: h.system }])
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'commander' && input.prompt.includes('请检查当前任务并派发')), 'commander automation run')
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'staff' && input.prompt.includes('请优化当前任务流程')), 'staff automation run')
      expect(h.session.store.state.tasks.size).toBe(before)
      expect([...h.session.store.state.tasks.values()].some((candidate) => candidate.createdBy === 'automation')).toBe(false)
      expect(h.session.store.state.automationFired.size).toBeGreaterThan(0)
      for (const runId of h.runner.pendingRunIds()) h.runner.complete(runId)
      await flush()
    } finally {
      await h.close()
    }
  })

  it('fires an interval automation rule into a core seat', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '定时核心席位前置' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'running')
      const rule: AutomationRule = {
        id: 'rule_interval_core', enabled: true, eventType: 'interval.tick',
        filters: { kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' },
        role: 'staff',
        taskTemplate: { titleTemplate: '每 10 分钟流程检查', goalTemplate: '请优化当前任务流程', acceptanceTemplate: '给出优化建议' },
        modelTier: '', skills: [], mcp: [], cooldownMs: 0, intervalMs: 1_000, dedupeKey: '',
        requiresApproval: false, maxAutomationDepth: 2, riskLevel: 0,
      }
      await dispatch(h, 'automation.upsert', { rule }, h.human)
      const automation = (h.session as unknown as { automation: { fireIntervals(): Promise<void> } }).automation
      await automation.fireIntervals()
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'staff' && input.prompt.includes('请优化当前任务流程')), 'interval staff run')
      const before = h.session.store.state.tasks.size
      await automation.fireIntervals()
      expect(h.session.store.state.tasks.size).toBe(before)
      expect(h.session.store.state.automationFired.size).toBeGreaterThan(0)
    } finally {
      await h.close()
    }
  })

  it('lets the commander request a staff flow review', async () => {
    const h = await createHarness()
    try {
      expect(h.session.requestStaffReview('重点检查长期阻塞')).toBe(true)
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'staff' && input.prompt.includes('重点检查长期阻塞')), 'staff review run')
    } finally {
      await h.close()
    }
  })

  it('enforces board immutability, memory permissions, and meeting closure', async () => {
    const h = await createHarness()
    try {
      const humanEntry = await dispatch<{ id: string; immutable: boolean }>(h, 'board.post', {
        kind: 'decision', summary: '人类决定', detail: '执行范围不变',
      }, h.human)
      expect(humanEntry.immutable).toBe(true)
      const commander = coreAgent(h, 'commander')
      const agentEntry = await dispatch<{ immutable: boolean }>(h, 'board.post', {
        kind: 'fact', summary: '发现', detail: 'api.example.com 存在',
      }, actorFor(h, commander))
      expect(agentEntry.immutable).toBe(false)
      const specialist = { kind: 'specialist' as const, id: 'a_x', name: 'spec', projectId: h.projectId, missionId: h.missionId }
      expect(await expectReject(dispatch(h, 'memory.add', {
        title: 'x', content: 'y', source: 'agent',
      }, specialist))).toBe('FORBIDDEN')
      const memory = await dispatch<Memory>(h, 'memory.add', {
        title: '环境', content: 'api.example.com 旧框架', source: 'human', scope: 'project',
      }, h.human)
      expect(memory.id.length).toBeGreaterThan(0)
      const found = await dispatch<Memory[]>(h, 'memory.search', { q: '旧框架', role: 'specialist', limit: 8 }, specialist)
      expect(found.map((item) => item.id)).toContain(memory.id)
      const meeting = await dispatch<{ id: string }>(h, 'meeting.convene', { reason: '阻塞升级' }, h.human)
      expect(await expectReject(dispatch(h, 'meeting.convene', { reason: 'again' }, h.human))).toBe('VALIDATION')
      await dispatch(h, 'meeting.close', { meetingId: meeting.id, decision: '决定换路径' }, h.human)
      const closed = h.session.store.state.meetings.get(meeting.id)
      expect(closed?.status).toBe('closed')
      expect(closed?.decision).toBe('决定换路径')
    } finally {
      await h.close()
    }
  })

  it('refuses Task writes after the Mission is done', async () => {
    const h = await createHarness()
    try {
      await dispatch(h, 'mission.close', { report: 'audit', force: true }, h.human)
      expect(h.session.store.state.mission?.status).toBe('done')
      const staff = coreAgent(h, 'staff')
      expect(await expectReject(dispatch(h, 'task.create', {
        title: 'done 之后', goal: 'g', acceptance: 'a', role: 'web',
      }, actorFor(h, staff)))).toBe('CONFLICT')
      expect(h.session.store.state.tasks.size).toBe(0)
    } finally {
      await h.close()
    }
  })

  it('can remove an automation rule and reports settings failures', async () => {
    const h = await createHarness()
    try {
      const rule = {
        id: 'rule_rm', enabled: true, eventType: 'node.created' as const,
        filters: { kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' }, role: 'web',
        taskTemplate: { titleTemplate: 'x', goalTemplate: 'y', acceptanceTemplate: 'z' },
        modelTier: '', skills: [], mcp: [], cooldownMs: 0, dedupeKey: '', requiresApproval: false,
        maxAutomationDepth: 2, riskLevel: 1,
      }
      await dispatch(h, 'automation.upsert', { rule }, h.human)
      expect(h.settings.get().automation.rules.some((candidate) => candidate.id === 'rule_rm')).toBe(true)
      await dispatch(h, 'automation.remove', { ruleId: 'rule_rm' }, h.human)
      expect(h.settings.get().automation.rules.some((candidate) => candidate.id === 'rule_rm')).toBe(false)
      expect(await expectReject(dispatch(h, 'automation.remove', { ruleId: 'missing' }, h.human))).toBe('VALIDATION')
    } finally {
      await h.close()
    }
  })

  it('applies settings revision control and keeps credentials out of config', async () => {
    const h = await createHarness()
    try {
      const baseRevision = h.settings.get().revision
      await dispatch(h, 'config.set', {
        board: { limit: 120 },
        expectedRevision: baseRevision,
      }, h.human)
      expect(h.settings.get().revision).toBe(baseRevision + 1)
      expect(await expectReject(dispatch(h, 'config.set', {
        board: { limit: 100 }, expectedRevision: baseRevision,
      }, h.human))).toBe('CONFLICT')
      const config = await dispatch<Record<string, unknown>>(h, 'config.get', {}, h.human)
      const defaults = config['promptDefaults'] as { coreRoles?: { commander?: string }; specialistRoles?: { recon?: string } } | undefined
      expect(defaults?.coreRoles?.commander?.length ?? 0).toBeGreaterThan(0)
      expect(defaults?.specialistRoles?.recon?.length ?? 0).toBeGreaterThan(0)
      expect(JSON.stringify(config)).not.toMatch(/"(?:apiKey|password|secret)"\s*:/i)

      await dispatch(h, 'config.set', {
        prompts: { common: 'PROMPT_ROUNDTRIP_MARKER' },
        replacePrompts: true,
        expectedRevision: baseRevision + 1,
      }, h.human)
      const afterPrompts = await dispatch<Record<string, unknown>>(h, 'config.get', {}, h.human)
      expect((afterPrompts.prompts as Record<string, unknown>).common).toBe('PROMPT_ROUNDTRIP_MARKER')
    } finally {
      await h.close()
    }
  })
})

describe('settings flexibility', () => {
  it('persists operator/agents/security/exploration/report/appearance settings', async () => {
    const h = await createHarness()
    try {
      const patch = {
        operator: { displayName: '测试指挥官', organization: 'RedTeam', authorizationNote: '已授权', defaultScope: 'test.local', confirmDestructive: false },
        modelTiers: { fast: { label: '快速', provider: 'p', model: 'm', reasoningEffort: 'low', maxTokens: 100 } },
        roleTiers: { commander: 'fast' },
        agents: { maxConcurrentSpecialists: 2, maxAutomationAgents: 1, enableAgents: true, timeoutMs: { commander: 120000, staff: 180000, specialist: 240000, qa: 90000 }, maxStepsPerSpecialist: 10, maxMinutesPerSpecialist: 15 },
        security: { commandMode: 'sandbox', commandTimeoutMs: 60000, allowDockerFull: false, allowSudoListing: false, extraExecutables: { recon: ['customtool'] } },
        exploration: { frontierLimit: 50, autoExpand: false, riskCeiling: 3 },
        memory: { maxEntries: 4, maxChars: 1200 },
        report: { titlePrefix: '测试报告', footer: 'internal', language: 'zh', includeEvidence: false },
        appearance: { accent: '#ff0000', accent2: '#00ff00', scanlines: false, radarScanline: true, verticalScanline: false, edgeFlowDots: false, grid: false, minimap: false, labels: false, density: 'compact' },
      }
      await dispatch(h, 'config.set', patch, h.human)
      const view = await dispatch<Record<string, unknown>>(h, 'config.get', {}, h.human)
      const operator = view.operator as Record<string, unknown>
      const security = view.security as Record<string, unknown>
      const appearance = view.appearance as Record<string, unknown>
      expect(operator.displayName).toBe('测试指挥官')
      expect((view.modelTiers as Record<string, unknown>).fast).toMatchObject({ provider: 'p', model: 'm' })
      expect((view.roleTiers as Record<string, unknown>).commander).toBe('fast')
      expect(security.commandMode).toBe('sandbox')
      expect(security.allowDockerFull).toBe(false)
      expect(appearance.accent).toBe('#ff0000')
      expect(appearance.radarScanline).toBe(true)
      expect(appearance.verticalScanline).toBe(false)
      expect(appearance.edgeFlowDots).toBe(false)
      expect(h.settings.get().agents.maxConcurrentSpecialists).toBe(2)
      expect(h.settings.get().exploration.autoExpand).toBe(false)
    } finally {
      await h.close()
    }
  })
})
