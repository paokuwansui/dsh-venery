import { describe, expect, it } from 'vitest'
import type { Finding, Task } from '../../src/shared/entities.js'
import {
  actorFor,
  coreAgent,
  createHarness,
  dispatch,
  expectReject,
  finishQaRun,
  flush,
  planAndApprove,
  seedCommand,
  waitFor,
  type Harness,
} from '../helpers.js'

async function startAndSubmit(h: Harness, taskId: string, options: { withFinding?: boolean; outcome?: 'completed' | 'unobtainable' } = {}): Promise<{ commandId: string; finding?: Finding; runId: string }> {
  await waitFor(() => h.runner.pendingRunIds().length > 0, 'specialist run pending')
  const task = h.session.store.state.tasks.get(taskId)
  if (task === undefined) throw new Error('task missing')
  const agent = task.owner === null ? undefined : h.session.store.state.agents.get(task.owner)
  if (agent === undefined) throw new Error('owner missing')
  const runId = agent.currentRunId
  if (runId === null) throw new Error('run missing')
  const commandId = await seedCommand(h, taskId)
  let finding: Finding | undefined
  const vulnIds: string[] = []
  if (options.withFinding === true) {
    finding = await dispatch<Finding>(h, 'finding.upsert', {
      assetId: '',
      title: 'Reflected XSS',
      severity: 'high',
      type: 'xss',
      endpoint: 'https://api.example.com/search',
      param: 'q',
      payload: '<svg/onload=alert(1)>',
      description: 'QA 需要证据链',
      commandIds: [commandId],
    }, actorFor(h, agent, taskId))
    vulnIds.push(finding.id)
  }
  await dispatch(h, 'task.submit', {
    taskId,
    evidence: { commandIds: [commandId], nodeIds: [], vulnIds, paths: [] },
    summary: options.outcome === 'unobtainable' ? '已尝试但目标不可达，无法完成' : '证据已提交',
    ...(options.outcome === undefined ? {} : { outcome: options.outcome }),
  }, actorFor(h, agent, taskId, runId))
  h.runner.complete(runId, 'submitted')
  await flush()
  return { commandId, ...(finding === undefined ? {} : { finding }), runId }
}

async function acceptAsQa(h: Harness, taskId: string): Promise<void> {
  const qa = coreAgent(h, 'qa')
  await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run pending')
  const qaRunId = h.runner.pendingRunIds()[0]
  await dispatch(h, 'task.qaAccept', { taskId, note: '证据充分' }, actorFor(h, qa, taskId))
  await flush()
  if (qaRunId !== undefined) {
    h.runner.complete(qaRunId, 'accepted')
    await flush()
  }
}

async function rejectAsQa(h: Harness, taskId: string, reason = '缺少返回头证据'): Promise<void> {
  const qa = coreAgent(h, 'qa')
  await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run pending')
  const qaRunId = h.runner.pendingRunIds()[0]
  await dispatch(h, 'task.qaReject', { taskId, reason, requiredEvidence: ['补充成功条件'] }, actorFor(h, qa, taskId))
  await flush()
  if (qaRunId !== undefined) {
    h.runner.complete(qaRunId, 'rejected')
    await flush()
  }
}

describe('task execution and QA (acceptance B/C/D/G/O)', () => {
  it('runs plan -> ready -> assigned -> review -> passed with evidence, and reaches the goal', async () => {
    const h = await createHarness()
    try {
      const tasks = await planAndApprove(h, [{ title: '检查 api', role: 'web' }])
      const task = tasks[0]
      expect(task).toBeDefined()
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const submitted = await startAndSubmit(h, task.id, { withFinding: true })
      expect(h.session.store.state.tasks.get(task.id)?.status).toBe('review')
      expect(submitted.finding).toBeDefined()
      await acceptAsQa(h, task.id)
      const state = h.session.store.state
      expect(state.tasks.get(task.id)?.status).toBe('passed')
      const finding = submitted.finding === undefined ? undefined : state.findings.get(submitted.finding.id)
      expect(finding?.status).toBe('verified')
      await waitFor(() => h.session.store.state.exploration?.goal.status === 'reached', 'goal reached')
      expect(h.session.store.state.exploration?.goal.status).toBe('reached')
      // Goal is reached, but auto-expanded tasks are still active; termination must wait for delivery.
      expect(h.session.store.state.exploration?.termination ?? null).toBe(null)
      const qaTraces = state.traces.filter((trace) => trace.kind === 'qa')
      expect(qaTraces.length).toBeGreaterThan(0)
    } finally {
      await h.close()
    }
  })

  it('reopens a frontier_empty exploration when a later plan adds task edges', async () => {
    const h = await createHarness()
    try {
      const initial = h.session.store.state.exploration
      if (initial === null) throw new Error('exploration missing')
      await dispatch(h, 'exploration.finish', { reason: 'frontier_empty', goalStatus: 'blocked', note: '模拟计划前的前沿为空' }, h.system)
      expect(h.session.store.state.exploration?.goal.status).toBe('blocked')
      expect(h.session.store.state.exploration?.termination).toBe('frontier_empty')
      const staff = coreAgent(h, 'staff')
      await dispatch(h, 'plan.write', {
        summary: '计划恢复探索', phases: [{ title: '执行', intent: '恢复' }],
        tasks: [{ title: '侦察', goal: 'g', acceptance: 'a', role: 'recon', dependsOnTitles: [], assetIds: [], priority: 50 }],
        assumptions: [], risks: [],
      }, actorFor(h, staff))
      const after = h.session.store.state.exploration
      expect(after?.goal.status).toBe('open')
      expect(after?.termination ?? null).toBe(null)
      expect(after?.edges.some((edge) => edge.status === 'active')).toBe(true)
    } finally {
      await h.close()
    }
  })

  it('keeps the goal open when frontier_empty is only waiting for evidence', async () => {
    const h = await createHarness()
    try {
      await dispatch(h, 'exploration.finish', { reason: 'frontier_empty' }, h.system)
      expect(h.session.store.state.exploration?.termination).toBe('frontier_empty')
      expect(h.session.store.state.exploration?.goal.status).toBe('open')
    } finally {
      await h.close()
    }
  })

  it('completes a turn/end without advancing the clock and without polling', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '时序任务' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const before = h.clock.now()
      await startAndSubmit(h, task.id)
      expect(h.clock.now()).toBe(before)
      expect(h.session.store.state.tasks.get(task.id)?.status).toBe('review')
      expect(h.clock.pending()).toBeGreaterThanOrEqual(0)
    } finally {
      await h.close()
    }
  })

  it('promotes an approved Task created during planning and can assign it', async () => {
    const h = await createHarness()
    try {
      const commander = coreAgent(h, 'commander')
      const created = await dispatch<Task>(h, 'task.create', {
        title: '计划前创建', goal: 'g', acceptance: 'a', role: 'web',
      }, actorFor(h, commander))
      const taskId = created.id
      expect(created.status).toBe('approved')
      await planAndApprove(h, [{ title: '计划内任务' }])
      await waitFor(() => h.session.store.state.tasks.get(taskId)?.status !== 'approved', 'promote approved')
      expect(['ready', 'running', 'review', 'passed']).toContain(h.session.store.state.tasks.get(taskId)?.status)
    } finally {
      await h.close()
    }
  })

  it('assigns specialists by the seven-role division', async () => {
    const h = await createHarness()
    try {
      const tasks = await planAndApprove(h, [{ title: '最终报告', role: '报告产出' }])
      const task = tasks.find((candidate) => candidate.title === '最终报告')
      if (task === undefined) throw new Error('task missing')
      expect(task.role).toBe('report')
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'report running')
      const running = h.session.store.state.tasks.get(task.id)
      const agent = running?.owner === null || running?.owner === undefined ? undefined : h.session.store.state.agents.get(running.owner)
      expect(agent?.skills).toContain('report')
      if (agent === undefined) throw new Error('report agent missing')
      const report = await dispatch<{ path: string; bytes: number }>(h, 'report.write', {
        title: '验收报告', markdown: '# 报告\n\n仅汇总已有证据。',
      }, actorFor(h, agent, task.id))
      expect(report.path).toMatch(/^artifacts\//)
      expect(report.bytes).toBeGreaterThan(0)
      const bad = await expectReject(dispatch(h, 'task.create', {
        title: '未知角色', goal: 'g', acceptance: 'a', role: 'not-a-role',
      }, actorFor(h, coreAgent(h, 'staff'))))
      expect(bad).toBe('VALIDATION')
    } finally {
      await h.close()
    }
  })

  it('refuses submission without evidence and with dangling references', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '无证据任务' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const agent = h.session.store.state.agents.get(h.session.store.state.tasks.get(task.id)?.owner ?? '')
      if (agent === undefined) throw new Error('agent missing')
      expect(await expectReject(dispatch(h, 'task.submit', {
        taskId: task.id,
        evidence: { commandIds: [], nodeIds: [], vulnIds: [], paths: [] },
        summary: 'empty',
      }, actorFor(h, agent, task.id)))).toBe('EVIDENCE_REQUIRED')
      expect(await expectReject(dispatch(h, 'task.submit', {
        taskId: task.id,
        evidence: { commandIds: ['cmd_missing'], nodeIds: [], vulnIds: [], paths: [] },
        summary: 'bad ref',
      }, actorFor(h, agent, task.id)))).toBe('VALIDATION')
    } finally {
      await h.close()
    }
  })

  it('requires at least one success condition for a QA rework rejection', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '必须写清成功条件' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      await startAndSubmit(h, task.id)
      const qa = coreAgent(h, 'qa')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
      const rejected = dispatch(h, 'task.qaReject', { taskId: task.id, reason: '缺少证据' }, actorFor(h, qa, task.id))
      expect(await expectReject(rejected)).toBe('VALIDATION')
      expect(h.session.store.state.tasks.get(task.id)?.status).toBe('review')
      expect(h.session.store.state.tasks.get(task.id)?.reworkTaskId).toBeNull()
    } finally {
      await h.close()
    }
  })

  it('lets QA accept an unobtainable task as passed and unblocks its serial dependency', async () => {
    const h = await createHarness()
    try {
      const tasks = await planAndApprove(h, [
        { title: '不可达目标', role: 'recon' },
        { title: '后继任务', role: 'vuln', dependsOnTitles: ['不可达目标'] },
      ])
      const first = tasks.find((task) => task.title === '不可达目标')
      const next = tasks.find((task) => task.title === '后继任务')
      if (first === undefined || next === undefined) throw new Error('plan tasks missing')
      await waitFor(() => h.session.store.state.tasks.get(first.id)?.status === 'running', 'first task running')
      await startAndSubmit(h, first.id, { outcome: 'unobtainable' })
      expect(h.session.store.state.tasks.get(first.id)?.lastSubmissionOutcome).toBe('unobtainable')
      const qa = coreAgent(h, 'qa')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
      const qaRunId = h.runner.pendingRunIds()[0]
      await dispatch(h, 'task.qaAccept', {
        taskId: first.id,
        note: '已核对 DNS 和端口尝试证据，目标不可达',
        outcome: 'unobtainable',
      }, actorFor(h, qa, first.id))
      await flush()
      if (qaRunId !== undefined) {
        h.runner.complete(qaRunId, 'accepted as unobtainable')
        await flush()
      }
      await waitFor(() => h.session.store.state.tasks.get(first.id)?.status === 'passed', 'unobtainable task passed')
      expect(h.session.store.state.tasks.get(first.id)?.lastAcceptanceOutcome).toBe('unobtainable')
      await waitFor(() => {
        const target = h.session.store.state.tasks.get(next.id)
        return target?.status === 'running' || target?.status === 'ready'
      }, 'dependent task unblocked')
    } finally {
      await h.close()
    }
  })

  it('generates bounded rework and escalates a meeting after two layers', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '返工任务' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      await startAndSubmit(h, task.id)
      await rejectAsQa(h, task.id, '第一层缺口')
      let current = h.session.store.state.tasks.get(task.id)
      expect(current?.status).toBe('failed')
      expect(current?.reworkTaskId).not.toBeNull()
      const rework1 = current?.reworkTaskId === null || current?.reworkTaskId === undefined ? undefined : h.session.store.state.tasks.get(current.reworkTaskId)
      expect(rework1?.reworkDepth).toBe(1)
      expect(rework1?.goal).toContain('本次错误/疏漏')
      expect(rework1?.goal).toContain('成功条件')
      expect(rework1?.acceptance).toContain('成功条件')
      if (rework1 === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(rework1.id)?.status === 'running', 'rework1 running')
      await startAndSubmit(h, rework1.id)
      await rejectAsQa(h, rework1.id, '第二层缺口')
      const rework1State = h.session.store.state.tasks.get(rework1.id)
      expect(rework1State?.status).toBe('failed')
      const rework2 = rework1State?.reworkTaskId === null || rework1State?.reworkTaskId === undefined
        ? undefined
        : h.session.store.state.tasks.get(rework1State.reworkTaskId)
      expect(rework2?.reworkDepth).toBe(2)
      if (rework2 === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(rework2.id)?.status === 'running', 'rework2 running')
      await startAndSubmit(h, rework2.id)
      await rejectAsQa(h, rework2.id, '第三次驳回：超过两层')
      await waitFor(() => h.session.store.state.meetings.size > 0, 'escalation meeting')
      const finalState = h.session.store.state.tasks.get(rework2.id)
      expect(finalState?.status).toBe('failed')
      expect(finalState?.reworkTaskId).toBeNull()
      const meetings = [...h.session.store.state.meetings.values()]
      expect(meetings.length).toBeGreaterThan(0)
      expect(meetings.every((meeting) => meeting.status === 'closed' || meeting.status === 'open')).toBe(true)
      expect(h.session.store.state.traces.some((trace) => trace.title.includes('QA 驳回'))).toBe(true)
    } finally {
      await h.close()
    }
  })

  it('unlocks a dependent task when the dependency Rework passes', async () => {
    const h = await createHarness()
    try {
      const tasks = await planAndApprove(h, [
        { title: 'A 前置' },
        { title: 'B 后继', dependsOnTitles: ['A 前置'] },
      ])
      const a = tasks.find((task) => task.title === 'A 前置')
      const b = tasks.find((task) => task.title === 'B 后继')
      if (a === undefined || b === undefined) throw new Error('plan tasks missing')
      expect(b.status).toBe('approved')
      await waitFor(() => h.session.store.state.tasks.get(a.id)?.status === 'running', 'A running')
      await startAndSubmit(h, a.id)
      await rejectAsQa(h, a.id, '第一层缺口')
      const reworkId = h.session.store.state.tasks.get(a.id)?.reworkTaskId
      expect(reworkId).toBeTruthy()
      const rework = reworkId === null || reworkId === undefined ? undefined : h.session.store.state.tasks.get(reworkId)
      if (rework === undefined) throw new Error('rework missing')
      await waitFor(() => h.session.store.state.tasks.get(rework.id)?.status === 'running', 'rework running')
      await startAndSubmit(h, rework.id)
      const qa = coreAgent(h, 'qa')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
      const qaRunId = h.runner.pendingRunIds()[0]
      await dispatch(h, 'task.qaAccept', { taskId: rework.id, note: '返工通过' }, actorFor(h, qa, rework.id))
      await flush()
      if (qaRunId !== undefined) {
        h.runner.complete(qaRunId, 'ok')
        await flush()
      }
      await waitFor(() => h.session.store.state.tasks.get(b.id)?.status !== 'approved', 'B unlocked')
      expect(['ready', 'running', 'review', 'passed']).toContain(h.session.store.state.tasks.get(b.id)?.status)
    } finally {
      await h.close()
    }
  })

  it('keeps role capabilities closed (specialist cannot create, QA cannot submit)', async () => {
    const h = await createHarness()
    try {
      const staff = coreAgent(h, 'staff')
      const tasks = await planAndApprove(h, [{ title: '权限任务' }])
      const task = tasks[0]
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'running')
      const specialist = h.session.store.state.agents.get(h.session.store.state.tasks.get(task.id)?.owner ?? '')
      if (specialist === undefined) throw new Error('specialist missing')
      expect(await expectReject(dispatch(h, 'task.create', {
        title: 'x', goal: 'g', acceptance: 'a', role: 'web',
      }, actorFor(h, specialist)))).toBe('FORBIDDEN')
      const qa = coreAgent(h, 'qa')
      expect(await expectReject(dispatch(h, 'task.submit', {
        taskId: task.id,
        evidence: { commandIds: [], nodeIds: [], vulnIds: [], paths: ['commands/x.log'] },
        summary: 'qa cannot submit',
      }, actorFor(h, qa, task.id)))).toBe('FORBIDDEN')
      const staffTask = await dispatch<Task>(h, 'task.create', {
        title: '参谋 Task', goal: 'g', acceptance: 'a', role: 'web',
      }, actorFor(h, staff))
      expect(staffTask.status).toBe('proposed')
    } finally {
      await h.close()
    }
  })

  it('blocks a run that ends without submission instead of silently passing', async () => {
    const h = await createHarness()
    try {
      const [task] = await planAndApprove(h, [{ title: '不提交任务' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'running')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'run pending')
      const runId = h.runner.pendingRunIds()[0]
      if (runId === undefined) return
      h.runner.complete(runId, 'I forgot to submit')
      await flush()
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'blocked', 'blocked without submit')
      const blocked = h.session.store.state.tasks.get(task.id)
      expect(blocked?.status).toBe('blocked')
      expect(blocked?.blockedReason).toBe('agent_completed_without_submit')
    } finally {
      await h.close()
    }
  })
})

void finishQaRun
