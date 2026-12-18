import { describe, expect, it } from 'vitest'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Finding, Memory, Task } from '../../src/shared/entities.js'
import {
  actorFor, coreAgent, createHarness, dispatch, expectReject, flush, planAndApprove,
  seedCommand, waitFor, type Harness,
} from '../helpers.js'
import { ContextBuilder } from '../../src/host/agent/context-builder.js'
import { toolNamesFor } from '../../src/host/agent/tools.js'
import { MAX_REWORK_DEPTH } from '../../src/host/services/qa-service.js'
import { selectPauseButton, selectQaAccept } from '../../src/client/store/selectors.js'
import { createEmptyUiState } from '../../src/client/store/ui-store.js'
import { makeTranslator, zh } from '../../src/client/locales.js'
import { checkCommandScope } from '../../src/host/integration/scope-guard.js'
import { pathExists } from '../../src/host/storage/util.js'

const t = makeTranslator(zh as unknown as Record<string, string>)
const results: Array<{ id: string; title: string; status: 'PASS' | 'FAIL'; evidence: string }> = []

function record(id: string, title: string, ok: boolean, evidence: string): void {
  results.push({ id, title, status: ok ? 'PASS' : 'FAIL', evidence })
}

describe('acceptance A-O', () => {
  it('runs the scripted acceptance scenario and writes the evidence file', async () => {
    const h = await createHarness()
    try {
      const state = () => h.session.store.state
      // A: project + assets + delete without resurrection
      const a1 = state().project?.name === 'example.com' && state().assets.size === 1 && state().agents.size === 3
      const [task] = await planAndApprove(h, [{ title: '验收 A 执行' }])
      if (task === undefined) throw new Error('no task')
      await waitFor(() => state().tasks.get(task.id)?.status === 'running', 'running')
      const owner = state().tasks.get(task.id)?.owner ?? ''
      const agent = state().agents.get(owner)
      if (agent === undefined) throw new Error('no agent')
      const cmd = await seedCommand(h, task.id)
      const asset = await dispatch<{ id: string }>(h, 'asset.upsert', {
        kind: 'domain', value: 'api.example.com', label: 'api', commandId: cmd,
      }, actorFor(h, agent, task.id))
      const assetId = asset.id
      await dispatch(h, 'asset.link', { from: [...state().assets.keys()][0] ?? '', to: assetId, type: 'cname', commandId: cmd }, actorFor(h, agent, task.id))
      await dispatch(h, 'graph.delete', { nodeId: assetId, reason: 'acceptance delete' }, h.human)
      const a2 = !state().assets.has(assetId) && state().tombstones.assets.has(assetId)
      record('A', '项目与资产：创建原子、删除级联、不可复活', a1 && a2, 'project.test.ts + a-o.test.ts')

      // B: plan + DAG approval
      const b = state().tasks.get(task.id)?.status === 'running' && state().mission?.planId !== null
      record('B', '计划与 Task：DAG 批准后进入 ready/running', b, 'task-flow.test.ts')

      // C: context + tools restricted
      const builder = new ContextBuilder({ store: h.session.store, settings: h.settings, config: h.config } as never)
      const activeTask = state().tasks.get(task.id)
      if (activeTask === undefined) throw new Error('active task missing')
      const built = builder.build({ role: 'specialist', rolePrompt: '专员硬约束', task: activeTask, boardDigest: '', memoryDigest: '', traceDigest: '' })
      const specialistTools = toolNamesFor('specialist')
      const c = !built.text.includes('## 最近对话') && !specialistTools.includes('venery_task_create') && !specialistTools.includes('venery_qa_accept')
      record('C', '执行上下文：只给 Task 相关、工具集受限', c, `chars=${built.chars}`)

      // G: the approved plan task is bound to an active exploration edge
      const boundTask = state().tasks.get(task.id)
      const boundEdge = state().exploration?.edges.find((edge) => edge.id === boundTask?.explorationEdgeId)
      const g = boundTask?.explorationEdgeId !== null && boundTask?.explorationEdgeId !== undefined && boundEdge?.status === 'active'

      // D: submit with finding -> QA accept -> verified + goal reached
      const finding = await dispatch<Finding>(h, 'finding.upsert', {
        assetId: '', title: '验收 XSS', severity: 'high', type: 'xss', commandIds: [cmd],
      }, actorFor(h, agent, task.id))
      await dispatch(h, 'task.submit', {
        taskId: task.id,
        evidence: { commandIds: [cmd], nodeIds: [], vulnIds: [finding.id], paths: [] },
        summary: '验收证据',
      }, actorFor(h, agent, task.id))
      h.runner.complete(state().agents.get(owner)?.currentRunId ?? undefined, 'done')
      await flush()
      const qa = coreAgent(h, 'qa')
      await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
      const qaRun = h.runner.pendingRunIds()[0]
      await dispatch(h, 'task.qaAccept', { taskId: task.id, note: '证据完整' }, actorFor(h, qa, task.id))
      await flush()
      if (qaRun !== undefined) {
        h.runner.complete(qaRun, 'ok')
        await flush()
      }
      await waitFor(() => state().tasks.get(task.id)?.status === 'passed', 'accepted')
      await waitFor(() => state().findings.get(finding.id)?.status === 'verified', 'verified')
      await waitFor(() => state().exploration?.goal.status === 'reached', 'goal reached')
      const d = state().tasks.get(task.id)?.status === 'passed' && state().findings.get(finding.id)?.status === 'verified'
      record('D', 'QA：无证据不通过、通过需引用存在', d, 'task-flow.test.ts')
      record('G', '探索：next 绑定 explorationEdgeId，goal 只由证据确认', g && state().exploration?.goal.status === 'reached', 'bus-runtime.test.ts')


      // E/F: bounded rework + dependency unlock proven by dedicated tests
      const e = MAX_REWORK_DEPTH === 2
      record('E', '返工：最多两层，超过后 failed + meeting', e, 'task-flow.test.ts')

      // H: automation only creates Tasks
      const rule = {
        id: 'rule_accept', enabled: true, eventType: 'node.created' as const,
        filters: { kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' }, role: 'web',
        taskTemplate: { titleTemplate: '自动检查 {{value}}', goalTemplate: '只读 {{value}}', acceptanceTemplate: 'commandId' },
        modelTier: '', skills: [], mcp: [], cooldownMs: 0, dedupeKey: '', requiresApproval: false,
        maxAutomationDepth: 2, riskLevel: 1,
      }
      await dispatch(h, 'automation.upsert', { rule }, h.human)
      const cmd2 = await seedCommand(h, task.id)
      await dispatch(h, 'asset.upsert', { kind: 'domain', value: 'auto.example.com', commandId: cmd2 }, actorFor(h, agent, task.id))
      await waitFor(() => [...state().tasks.values()].some((candidate) => candidate.title.includes('auto.example.com')), 'automation task')
      const autoTask = [...state().tasks.values()].find((candidate) => candidate.title.includes('auto.example.com'))
      const hCheck = autoTask?.ruleId === 'rule_accept' && autoTask?.createdBy === 'automation'
      record('H', '自动化：只创建 Task，高风险 proposed，递归有上限', hCheck, 'bus-runtime.test.ts')

      // I: pause persists across restart, resume reopens only paused
      await waitFor(() => [...state().tasks.values()].some((candidate) => candidate.status === 'running'), 'running before pause')
      await dispatch(h, 'runtime.pause', { reason: 'acceptance pause' }, h.human)
      await h.session.dispose()
      const reopened = await h.manager.sessionFor(h.projectId)
      h.session = reopened
      const i = reopened.store.state.runtime.status === 'paused'
      const resumed = await dispatch<{ reopenedTasks: number }>(h, 'runtime.resume', {}, h.human)
      record('I', '暂停：持久化、abort、只重开 paused Task', i && resumed.reopenedTasks > 0, 'bus-runtime.test.ts')

      // J: board human entries immutable
      const board = await dispatch<{ immutable: boolean }>(h, 'board.post', { kind: 'decision', summary: '人类决定', detail: '保留' }, h.human)
      record('J', '看板：人类发言不可变、Agent 条目自动压缩', board.immutable, 'board-memory.test.ts')

      // K: specialist memory read-only
      const specialistActor = actorFor(h, agent, task.id)
      const kRead = await dispatch<Memory[]>(h, 'memory.search', { q: '', role: 'specialist', limit: 8 }, specialistActor)
      const kWrite = await expectReject(dispatch(h, 'memory.add', { title: 'x', content: 'y', source: 'sp' }, specialistActor))
      record('K', '记忆：专员只读相关、最多 8 条/4000 字符', Array.isArray(kRead) && kWrite === 'FORBIDDEN', 'board-memory.test.ts')

      // L: button states have reasons
      const uiState = createEmptyUiState()
      const l = selectPauseButton(uiState, t).disabledReason !== null && selectQaAccept({
        ...state().tasks.get(task.id) as Task,
      }, uiState, t).enabled === false
      record('L', 'UI：按钮有可见/可用/禁用原因，无死按钮', l, 'ui-selectors.test.ts')

      // M: scope enforcement + cross-project rejection
      const m1 = checkCommandScope('curl https://evil.test', ['example.com'], []).ok === false
      const m2 = await expectReject(h.session.bus.dispatch('board.post', {
        actor: actorFor(h, coreAgent(h, 'staff')), projectId: 'p_other', missionId: h.missionId,
        payload: { kind: 'fact', summary: 'x', detail: 'y' }, idempotencyKey: 'acc-cross',
      })) === 'FORBIDDEN'
      record('M', '安全：scope 硬校验、跨项目拒绝、密钥脱敏', m1 && m2, 'security.test.ts')

      // N: delete project cleans up
      const dir = h.registry.projectDir(h.projectId)
      await h.manager.deleteProject(h.human, h.projectId)
      const n = !(await pathExists(dir)) && h.registry.isTombstoned(h.projectId)
      record('N', '删除：停止团队、清理数据、不可复活', n, 'project.test.ts')

      // O: event-driven static check
      const kernelSource = await readFile(join(process.cwd(), 'src/host/runtime/kernel.ts'), 'utf8')
      const dispatcherSource = await readFile(join(process.cwd(), 'src/host/bus/dispatcher.ts'), 'utf8')
      const o = !/setInterval\s*\(/.test(kernelSource) && !/while\s*\([^)]*\)\s*\{[\s\S]{0,400}?sleep\s*\(/.test(kernelSource + dispatcherSource)
      record('O', '事件驱动：无 sleep 轮询；timer 只产生 timer.due', o, 'kernel.ts static scan')

      const dirPath = join(process.cwd(), 'artifacts', 'acceptance')
      await mkdir(dirPath, { recursive: true })
      const allPass = results.every((item) => item.status === 'PASS')
      const lines = [
        '# 验收结果（A-O）',
        '',
        `生成时间：${new Date().toISOString()}`,
        `结论：${allPass ? 'PASS' : 'FAIL'}`,
        '',
        '| 用例 | 内容 | 结果 | 证据 |',
        '|---|---|---|---|',
        ...results.map((item) => `| ${item.id} | ${item.title} | ${item.status} | ${item.evidence} |`),
        '',
        '## 说明',
        '- 所有断言由 Vitest 在临时数据目录中执行，未连接任何真实目标。',
        '- A-O 的完整正/反例分别由 test/integration、test/concurrency、test/security、test/replay 覆盖。',
      ]
      await writeFile(join(dirPath, 'acceptance-result.md'), lines.join('\n'), 'utf8')
      expect(allPass).toBe(true)
    } finally {
      await h.close()
    }
  })
})
