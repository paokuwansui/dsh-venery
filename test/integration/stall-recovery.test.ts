import { describe, expect, it } from 'vitest'
import type { Actor } from '../../src/shared/entities.js'
import { actorFor, coreAgent, createHarness, dispatch, expectReject, flush, planAndApprove, waitFor } from '../helpers.js'

function recoveryOf(h: Awaited<ReturnType<typeof createHarness>>) {
  return h.session.store.state.runtime.recovery
}

function pendingInputs(h: Awaited<ReturnType<typeof createHarness>>, match: (input: Awaited<ReturnType<typeof createHarness>>['runner']['inputs'][number]) => boolean) {
  return h.runner.pendingRunIds()
    .map((runId) => h.runner.inputs.find((input) => input.binding.runId === runId))
    .filter((input): input is NonNullable<typeof input> => input !== undefined && match(input))
}

async function blockOnlyTask(h: Awaited<ReturnType<typeof createHarness>>): Promise<string> {
  const tasks = await planAndApprove(h, [{ title: '恢复守卫任务', role: 'recon' }])
  const task = tasks[0]
  if (task === undefined) throw new Error('task missing')
  await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
  const current = h.session.store.state.tasks.get(task.id)
  const owner = current?.owner
  if (owner === null || owner === undefined) throw new Error('owner missing')
  const agent = h.session.store.state.agents.get(owner)
  if (agent === undefined) throw new Error('agent missing')
  const runId = agent.currentRunId
  await dispatch(h, 'task.block', { taskId: task.id, reason: '测试卡壳' }, actorFor(h, agent, task.id, runId ?? undefined))
  if (runId !== null) h.runner.complete(runId, 'blocked by test')
  await flush()
  await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'blocked', 'task blocked')
  return task.id
}

describe('stall recovery guard and all-hands', () => {
  it('arms after dispatch, asks the commander after idle, and runs a real all-hands recovery', async () => {
    const h = await createHarness()
    try {
      expect(recoveryOf(h)?.marker ?? 0).toBe(0)
      await h.settings.update((current) => {
        current.exploration.stallIdleWaitMs = 1_000
        current.exploration.stallCheckTimeoutMs = 60_000
        current.exploration.allHandsReportTimeoutMs = 60_000
        current.exploration.allHandsStaffTimeoutMs = 60_000
        current.exploration.allHandsDecisionTimeoutMs = 60_000
      })
      const taskId = await blockOnlyTask(h)
      expect(recoveryOf(h)?.marker).toBe(1)
      expect(recoveryOf(h)?.phase).toBe('idle')

      h.clock.advance(1_000)
      await flush()
      await waitFor(() => pendingInputs(h, (input) => input.binding.role === 'commander' && input.prompt.includes('系统恢复检查')).length === 1, 'commander recovery check')
      const check = pendingInputs(h, (input) => input.binding.role === 'commander' && input.prompt.includes('系统恢复检查'))[0]
      if (check === undefined) throw new Error('check run missing')
      const commander = coreAgent(h, 'commander')
      await dispatch(h, 'recovery.answer', {
        decision: 'not_finished',
        summary: 'T1 阻塞，必须让专员补充卡壳点',
        allHandsRequested: true,
      }, actorFor(h, commander, null, check.binding.runId))
      h.runner.complete(check.binding.runId, 'checked')
      await flush()
      await waitFor(() => {
        const meeting = [...h.session.store.state.meetings.values()].find((item) => item.kind === 'recovery')
        return meeting !== undefined && meeting.status === 'open'
      }, 'recovery meeting open')
      const meeting = [...h.session.store.state.meetings.values()].find((item) => item.kind === 'recovery')
      if (meeting === undefined) throw new Error('meeting missing')
      expect(meeting.participantAgents?.length ?? 0).toBeGreaterThanOrEqual(3)
      expect(meeting.participantAgents?.some((id) => h.session.store.state.agents.get(id)?.role === 'specialist')).toBe(true)
      expect(meeting.participantAgents?.some((id) => h.session.store.state.agents.get(id)?.role === 'qa')).toBe(true)

      await waitFor(() => pendingInputs(h, (input) => input.prompt.includes('全员恢复会议：专员报告')).length >= 1, 'report runs')
      const reportRuns = pendingInputs(h, (input) => input.prompt.includes('全员恢复会议：专员报告'))
      expect(reportRuns.length).toBeGreaterThanOrEqual(1)
      expect(reportRuns.every((input) => input.allowedTools?.includes('venery_meeting_report') === true)).toBe(true)
      for (const run of reportRuns) h.runner.complete(run.binding.runId, `卡壳汇报 ${run.binding.agent.name}`)
      await flush()

      await waitFor(() => pendingInputs(h, (input) => input.prompt.includes('全员恢复会议：参谋综合')).length === 1, 'staff synthesis report')
      const staffRun = pendingInputs(h, (input) => input.prompt.includes('全员恢复会议：参谋综合'))[0]
      if (staffRun === undefined) throw new Error('staff run missing')
      h.runner.complete(staffRun.binding.runId, '参谋方案：重开 T1 并补充证据')
      await flush()

      await waitFor(() => pendingInputs(h, (input) => input.prompt.includes('全员恢复会议：总指挥决议')).length === 1, 'commander decision')
      const decisionRun = pendingInputs(h, (input) => input.prompt.includes('全员恢复会议：总指挥决议'))[0]
      if (decisionRun === undefined) throw new Error('decision run missing')
      await dispatch(h, 'task.reopen', { taskId, reason: '全员大会后恢复' }, actorFor(h, commander, null, decisionRun.binding.runId))
      h.runner.complete(decisionRun.binding.runId, '总指挥决议：重开 T1')
      await flush()

      await waitFor(() => h.session.store.state.meetings.get(meeting.id)?.status === 'closed', 'meeting closed')
      await waitFor(() => recoveryOf(h)?.phase === 'idle' && recoveryOf(h)?.meetingId === null, 'recovery idle after meeting')
      expect(h.session.store.state.tasks.get(taskId)?.status).not.toBe('blocked')
      const closed = h.session.store.state.meetings.get(meeting.id)
      expect(closed?.briefs.some((brief) => brief.stage === 'report')).toBe(true)
      expect(closed?.briefs.some((brief) => brief.stage === 'solution')).toBe(true)
      expect(closed?.phase).toBe('closed')
    } finally {
      await h.close()
    }
  })

  it('re-arms a waiting-human recovery guard when the human acts', async () => {
    const h = await createHarness()
    try {
      const taskId = await blockOnlyTask(h)
      await dispatch(h, 'recovery.update', {
        marker: 1,
        phase: 'waiting_human',
        waitingForHuman: true,
        lastDecision: '等待人类确认',
      }, h.system)
      await flush()
      expect(recoveryOf(h)?.phase).toBe('waiting_human')
      await dispatch(h, 'task.reopen', { taskId, reason: '人类确认继续' }, h.human)
      await flush()
      await waitFor(() => recoveryOf(h)?.phase === 'idle', 'human input re-arms recovery')
      expect(recoveryOf(h)?.waitingForHuman).toBe(false)
      expect(h.session.store.state.tasks.get(taskId)?.status).not.toBe('blocked')
    } finally {
      await h.close()
    }
  })

  it('refuses a commander finished answer before the goal is reached', async () => {
    const h = await createHarness()
    try {
      const taskId = await blockOnlyTask(h)
      const commander = coreAgent(h, 'commander')
      await dispatch(h, 'recovery.update', {
        marker: 1,
        phase: 'commander_check',
        checkRunId: 'test-check',
      }, h.system)
      const rejected = dispatch(h, 'recovery.answer', {
        decision: 'finished',
        summary: '假装完成',
        allHandsRequested: false,
      }, actorFor(h, commander, null, 'test-check'))
      expect(await expectReject(rejected)).toBe('CONFLICT')
      expect(h.session.store.state.tasks.get(taskId)?.status).toBe('blocked')
    } finally {
      await h.close()
    }
  })

  it('keeps transient agent failures reopenable and does not trigger recovery while other runs are active', async () => {
    const h = await createHarness()
    try {
      await h.settings.update((current) => {
        current.exploration.stallIdleWaitMs = 3_600_000
        current.exploration.stallFailureThreshold = 2
        current.exploration.stallCheckTimeoutMs = 60_000
      })
      await planAndApprove(h, [
        { title: '失败任务 A', role: 'recon' },
        { title: '失败任务 B', role: 'recon' },
        { title: '失败任务 C', role: 'recon' },
        { title: '失败任务 D', role: 'recon' },
      ])
      await waitFor(() => recoveryOf(h)?.marker === 1, 'recovery armed')
      await waitFor(() => pendingInputs(h, (input) => input.binding.role === 'specialist').length >= 4, 'specialist runs')
      let failedTaskId: string | null = null
      const checkInputs = () => pendingInputs(h, (input) => input.binding.role === 'commander' && input.prompt.includes('系统恢复检查'))
      for (let index = 0; index < 2; index++) {
        const input = pendingInputs(h, (candidate) => candidate.binding.role === 'specialist')[0]
        if (input === undefined) throw new Error('specialist run missing')
        if (failedTaskId === null) failedTaskId = input.binding.taskId
        h.runner.fail(input.binding.runId, 'turn_error')
        await flush()
        const taskId = input.binding.taskId
        if (taskId !== null) await waitFor(() => h.session.store.state.tasks.get(taskId)?.status === 'blocked', 'task blocked after agent failure')
      }
      // The failure threshold is already reached, but two other specialists
      // are still running. No commander "is it over?" check may start yet.
      expect(checkInputs()).toHaveLength(0)
      expect(recoveryOf(h)?.phase).toBe('idle')
      expect(pendingInputs(h, (input) => input.binding.role === 'specialist').length).toBeGreaterThanOrEqual(2)

      const failedTask = failedTaskId === null ? undefined : h.session.store.state.tasks.get(failedTaskId)
      expect(failedTask?.blockedReason).toBe('agent_failed: turn_error')
      await waitFor(() => h.session.store.state.exploration?.edges.some((candidate) => candidate.id === failedTask?.explorationEdgeId && candidate.status === 'blocked') === true, 'exploration edge blocked')
      const edge = h.session.store.state.exploration?.edges.find((candidate) => candidate.id === failedTask?.explorationEdgeId)
      expect(edge?.status).toBe('blocked')
      expect(edge?.status).not.toBe('dead')
      expect(edge?.note).toContain('agent_failed: turn_error')
    } finally {
      await h.close()
    }
  })
})
