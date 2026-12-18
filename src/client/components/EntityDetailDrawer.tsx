/** Unified right-side entity detail drawer: every selection explains itself. */
import { h, useEffect, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import type { DisplayKind, EntityDisplay } from '../display.js'
import type { Task } from '../../shared/entities.js'
import { fullTime, humanTime, resolveEntity } from '../display.js'
import { ASSET_KIND_LABEL, ROLE_LABEL, TASK_STATUS_LABEL, TRACE_KIND_LABEL, roleLabel } from '../labels.js'
import { Button } from './ui.js'
import { agentRoleDisplayLabel } from '../specialist-display.js'

interface Props { state: UiState; store: UiStore; t: Translator }

const KIND_LABEL: Record<DisplayKind, string> = {
  asset: '资产', edge: '探索 / 关系', task: '任务', finding: '漏洞',
  trace: '轨迹', command: '执行命令', agent: '成员', board: '看板条目',
}

const TRACE_WHY: Record<string, string> = {
  decision: '这条记录代表系统做出了一个会影响后续执行的决定。',
  execution: '这条记录代表系统实际执行了操作或命令，是后续结论的证据来源。',
  discovery: '这条记录代表发现了新的资产、关系或漏洞，会改变探索图和任务规划。',
  qa: '这条记录代表一次质量验收结论，决定证据是否足够可信。',
  exception: '这条记录代表执行失败、阻塞或异常，需要检查关联任务和证据。',
  system: '这条记录由系统自动写入，用于保持状态和审计链完整。',
}

const TRACE_NEXT: Record<string, string> = {
  decision: '确认该决定对应的任务是否已进入正确状态。',
  execution: '查看关联命令和输出，确认执行是否成功。',
  discovery: '打开关联资产/漏洞，决定是否派发下一步任务。',
  qa: '查看证据是否完整；通过或驳回会改变任务状态。',
  exception: '检查阻塞原因，必要时重开任务或补充授权范围。',
  system: '通常无需操作；若状态异常，检查前后轨迹。',
}

export function EntityDetailDrawer({ state, store, t }: Props): ReactNode {
  const selected = state.selected
  const [copied, setCopied] = useState(false)
  const closeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (selected !== null) closeRef.current?.focus()
  }, [selected?.id, selected?.kind])
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && selected !== null) store.select(null)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selected, store])
  if (selected === null) return null
  const display = resolveEntity(state, selected.kind, selected.id)
  const title = display?.title ?? '该关联对象已被删除'
  const copy = (): void => {
    void navigator.clipboard?.writeText(selected.id).then(() => {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    }).catch(() => undefined)
  }
  return h('div', null,
    h('div', { className: 'v-entity-drawer-backdrop', onClick: () => store.select(null) }),
    h('aside', { className: 'v-entity-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': title },
      h('header', { className: 'v-entity-drawer-head' },
        h('span', { className: 'v-entity-icon' }, display?.icon ?? '◇'),
        h('div', { className: 'v-entity-heading' },
          h('span', { className: 'v-entity-kind' }, KIND_LABEL[selected.kind]),
          h('strong', { className: 'v-entity-title', title }, title)),
        h('button', { ref: closeRef, type: 'button', className: 'v-entity-close', title: '关闭', 'aria-label': '关闭', onClick: () => store.select(null) }, '✕')),
      display === null
        ? h('div', { className: 'v-entity-body' }, h('p', { className: 'v-detail-summary' }, '该关联对象已被删除。'))
        : h(EntityBody, { state, store, display }),
      display === null ? null : h('footer', { className: 'v-entity-actions' },
        h(Button, { label: '关闭', variant: 'ghost', onClick: () => store.select(null) }),
        h(Button, {
          label: copied ? '已复制' : '复制内部 ID',
          title: '内部 ID 只用于排查和审计，不应当作业务标题',
          onClick: copy,
        }))))
}

function EntityBody({ state, store, display }: { state: UiState; store: UiStore; display: EntityDisplay }): ReactNode {
  return h('div', { className: 'v-entity-body' },
    h('p', { className: 'v-detail-summary' }, display.subtitle || '暂无补充说明'),
    h('div', { className: 'v-entity-status' },
      h('span', { className: 'v-badge', 'data-tone': display.statusTone }, display.statusLabel),
      h('span', { className: 'v-entity-type' }, display.typeLabel),
      h('span', { className: 'v-card-meta' }, display.facts.find((fact) => fact.label === '时间')?.value ?? '')),
    h('section', { className: 'v-detail-section' },
      h('h4', null, '关键信息'),
      h('dl', { className: 'v-detail-kv' },
        display.facts.map((fact) => h('div', { key: fact.label, style: { display: 'contents' } },
          h('dt', null, fact.label), h('dd', null, fact.value))))),
    display.kind === 'task' ? h(TaskDetail, { state, store, id: display.id }) : null,
    display.kind === 'asset' ? h(AssetDetail, { state, store, id: display.id }) : null,
    display.kind === 'finding' ? h(FindingDetail, { state, store, id: display.id }) : null,
    display.kind === 'trace' ? h(TraceDetail, { state, store, id: display.id }) : null,
    display.kind === 'command' ? h(CommandDetail, { state, store, id: display.id }) : null,
    display.kind === 'agent' ? h(AgentDetail, { state, store, id: display.id }) : null,
    display.kind === 'board' ? h(BoardDetail, { state, store, id: display.id }) : null,
    display.kind === 'edge' ? h(EdgeDetail, { state, store, id: display.id }) : null,
    h('details', { className: 'v-technical' },
      h('summary', null, '技术详情'),
      h('code', null, `内部 ID：${display.id}`),
      h('div', { style: { marginTop: '6px' } }, h('code', null, `对象类型：${display.kind}`))))
}

function Ref({ state, store, kind, id, fallback }: { state: UiState; store: UiStore; kind: DisplayKind; id: string; fallback?: string }): ReactNode {
  const target = resolveEntity(state, kind, id)
  if (target === null) return h('span', { className: 'v-entity-ref', 'data-deleted': 'true' }, fallback ?? '该关联对象已被删除')
  return h('button', {
    type: 'button', className: 'v-entity-ref', title: target.title,
    onClick: () => store.select({ kind, id }),
  }, `${KIND_LABEL[kind]}：${target.title}`)
}

function EnvironmentResultCard({ state, store, task }: { state: UiState; store: UiStore; task: Task }): ReactNode {
  const manifest = state.environment
  if (manifest === null) return null
  const isEnvironmentTask = task.createdBy === 'environment' || task.agent.systemRole === 'environment' || manifest.taskId === task.id
  if (!isEnvironmentTask) return null
  const available = manifest.capabilities.filter((capability) => capability.status !== 'unavailable').length
  const gaps = manifest.gaps.length === 0 ? '无' : manifest.gaps.map((gap) => gap.capability).join('、')
  const sandbox = manifest.sandbox === null ? '无' : `${manifest.sandbox.engine} ${manifest.sandbox.image} (${manifest.sandbox.status})`
  const boardEntry = [...state.board].reverse().find((entry) => entry.summary.includes('全局环境声明'))
  return h('section', { className: 'v-detail-section v-environment-result' },
    h('h4', null, '环境初始化结果'),
    h('dl', { className: 'v-detail-kv' },
      h('dt', null, '执行后端'), h('dd', null, manifest.backend),
      h('dt', null, '沙箱'), h('dd', null, sandbox),
      h('dt', null, '能力'), h('dd', null, `${available}/${manifest.capabilities.length}`),
      h('dt', null, '缺口'), h('dd', null, gaps),
      h('dt', null, '记忆 ID'), h('dd', null, manifest.memoryId ?? '无'),
      h('dt', null, '清单版本'), h('dd', null, `v${manifest.version}`)),
    h('div', { className: 'v-entity-refs' },
      h(Button, { label: '环境与能力', onClick: () => { store.openSettings('environment') } }),
      h(Button, { label: '记忆', onClick: () => { store.openSettings('memory') } }),
      boardEntry === undefined
        ? h(Button, { label: '看板', onClick: () => { store.openSettings('board') } })
        : h(Button, { label: '查看环境看板', onClick: () => { store.select({ kind: 'board', id: boardEntry.id }) } })))
}

function TaskDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const task = state.tasks.get(id)
  if (task === undefined) return null
  const owner = task.owner === null ? undefined : state.agents.get(task.owner)
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '目标'), h('p', { className: 'v-detail-para' }, task.goal || '暂无目标')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '验收标准'), h('p', { className: 'v-detail-para' }, task.acceptance || '暂无验收标准')),
    task.blockedReason === null ? null : h('section', { className: 'v-detail-section' }, h('h4', null, '阻塞原因'), h('p', { className: 'v-danger-text' }, task.blockedReason)),
    task.lastSubmissionOutcome === 'unobtainable' ? h('section', { className: 'v-detail-section' }, h('h4', null, '提交结论'), h('p', { className: 'v-detail-para' }, '专员已提交目标不可达/实在无法完成的结论，等待 QA 判断是否按通过处理。')) : null,
    task.lastSubmissionSummary === undefined || task.lastSubmissionSummary.trim().length === 0
      ? null
      : h('section', { className: 'v-detail-section' }, h('h4', null, '提交摘要'),
        h('p', { className: 'v-detail-para', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, task.lastSubmissionSummary)),
    task.lastAcceptanceOutcome === 'unobtainable' ? h('section', { className: 'v-detail-section' }, h('h4', null, 'QA 验收结论'), h('p', { className: 'v-detail-para' }, '目标不可达/无法完成，QA 已按通过处理，下游串行任务可以继续。')) : null,
    task.lastAcceptanceNote === undefined || task.lastAcceptanceNote === null || task.lastAcceptanceNote.trim().length === 0
      ? null
      : h('section', { className: 'v-detail-section' }, h('h4', null, 'QA 验收说明'),
        h('p', { className: 'v-detail-para', style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' } }, task.lastAcceptanceNote)),
    h(EnvironmentResultCard, { state, store, task }),
    h('section', { className: 'v-detail-section' }, h('h4', null, '执行者'), h('p', null,
      owner === undefined ? '尚未分配' : h(Ref, { state, store, kind: 'agent', id: owner.id }))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '证据'),
      task.evidence.commandIds.length + task.evidence.nodeIds.length + task.evidence.vulnIds.length === 0
        ? h('p', { className: 'v-muted' }, '还没有提交证据')
        : h('div', { className: 'v-entity-refs' },
          task.evidence.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: 'command', id: commandId })),
          task.evidence.nodeIds.map((nodeId) => h(Ref, { key: nodeId, state, store, kind: 'asset', id: nodeId })),
          task.evidence.vulnIds.map((vulnId) => h(Ref, { key: vulnId, state, store, kind: 'finding', id: vulnId })))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '时间'),
      h('dl', { className: 'v-detail-kv' },
        h('dt', null, '创建'), h('dd', null, fullTime(task.createdAt)),
        h('dt', null, '更新'), h('dd', null, fullTime(task.updatedAt)),
        h('dt', null, '开始'), h('dd', null, task.startedAt === null || task.startedAt === undefined ? '尚未开始' : fullTime(task.startedAt)),
        h('dt', null, '执行时限'), h('dd', null, `${task.budget.maxMinutes} 分钟`))),
    h('div', { className: 'v-entity-refs' },
      task.status === 'proposed' && state.capabilities.includes('task.approve')
        ? h(Button, { label: '批准任务', variant: 'primary', onClick: () => { void store.approveTask(task.id) } }) : null,
      task.status === 'ready' && state.capabilities.includes('task.assign')
        ? h(Button, { label: '派发任务', variant: 'primary', onClick: () => { void store.dispatchTask(task.id) } }) : null,
      (task.status === 'blocked' || task.status === 'failed') && state.capabilities.includes('task.reopen')
        ? h(Button, { label: '重开任务', variant: 'primary', onClick: () => { void store.reopenTask(task.id, 'human_reopen') } }) : null))
}

function AssetDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const asset = state.assets.get(id)
  if (asset === undefined) return null
  const relations = [...state.edges.values()].filter((edge) => edge.from === id || edge.to === id)
  const findings = [...state.findings.values()].filter((finding) => finding.assetId === id)
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '关联关系'),
      relations.length === 0 ? h('p', { className: 'v-muted' }, '没有关联关系') : h('div', { className: 'v-entity-refs' },
        relations.map((relation) => h(Ref, { key: relation.id, state, store, kind: 'edge', id: relation.id })))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '关联漏洞'),
      findings.length === 0 ? h('p', { className: 'v-muted' }, '暂无关联漏洞') : h('div', { className: 'v-entity-refs' },
        findings.map((finding) => h(Ref, { key: finding.id, state, store, kind: 'finding', id: finding.id })))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '执行依据'),
      asset.commandIds.length === 0 ? h('p', { className: 'v-muted' }, '没有关联执行记录') : h('div', { className: 'v-entity-refs' },
        asset.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: 'command', id: commandId })))))
}

function FindingDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const finding = state.findings.get(id)
  const [status, setStatus] = useState('fixed')
  if (finding === undefined) return null
  const canStatus = state.capabilities.includes('finding.status')
  const asset = finding.assetId.length > 0 ? state.assets.get(finding.assetId) : undefined
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '影响面'),
      h('dl', { className: 'v-detail-kv' },
        h('dt', null, '影响资产'), h('dd', null, asset === undefined ? '未绑定资产' : h(Ref, { state, store, kind: 'asset', id: asset.id })),
        finding.endpoint.length === 0 ? null : h('dt', null, '端点'), finding.endpoint.length === 0 ? null : h('dd', null, finding.endpoint),
        finding.param.length === 0 ? null : h('dt', null, '参数'), finding.param.length === 0 ? null : h('dd', null, finding.param),
        finding.cve.length === 0 ? null : h('dt', null, 'CVE'), finding.cve.length === 0 ? null : h('dd', null, finding.cve))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '问题说明'), h('p', { className: 'v-detail-para' }, finding.description || '暂无补充说明')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '处置状态'),
      h('div', { className: 'v-inline' },
        h('span', { className: 'v-badge' }, finding.status),
        h('select', { className: 'v-select', value: status, disabled: !canStatus, onChange: (event: { target: { value: string } }) => setStatus(event.target.value) },
          h('option', { value: 'fixed' }, '已修复'), h('option', { value: 'false-positive' }, '误报'), h('option', { value: 'open' }, '重新打开')),
        h(Button, { label: '更新状态', variant: 'primary', disabled: !canStatus || status === finding.status, disabledReason: canStatus ? '状态未变化' : '当前角色无 finding.status 权限', onClick: () => { if (status !== 'fixed' && !window.confirm(`确认把漏洞状态改为「${status}」？`)) return; void store.updateFindingStatus(finding.id, status, '驾驶舱手动处置') } }))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '复现证据'),
      h('p', { className: 'v-detail-para' }, finding.evidence || '尚未填写证据说明'),
      finding.payload.length === 0 ? null : h('pre', { className: 'v-code-block' }, finding.payload),
      h('div', { className: 'v-entity-refs' },
        finding.commandIds.length === 0 ? h('span', { className: 'v-danger-text' }, '还没有关联执行记录，无法复核。') : null,
        finding.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: 'command', id: commandId })))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '时间'),
      h('dl', { className: 'v-detail-kv' },
        h('dt', null, '创建'), h('dd', null, fullTime(finding.createdAt)),
        h('dt', null, '更新'), h('dd', null, fullTime(finding.updatedAt)))))
}

function TraceDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const trace = state.traces.find((candidate) => candidate.id === id)
  if (trace === undefined) return null
  const refs = trace.refs
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '发生了什么'), h('p', { className: 'v-detail-para' }, trace.detail || '暂无补充说明')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '为什么重要'), h('p', { className: 'v-detail-para' }, TRACE_WHY[trace.kind] ?? '')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '关联对象'),
      h('div', { className: 'v-entity-refs' },
        trace.taskId === undefined ? null : h(Ref, { state, store, kind: 'task', id: trace.taskId }),
        trace.commandId === undefined ? null : h(Ref, { state, store, kind: 'command', id: trace.commandId }),
        (refs.nodeIds ?? []).map((nodeId) => h(Ref, { key: nodeId, state, store, kind: 'asset', id: nodeId })),
        (refs.vulnIds ?? []).map((vulnId) => h(Ref, { key: vulnId, state, store, kind: 'finding', id: vulnId })),
        (refs.taskIds ?? []).map((taskId) => h(Ref, { key: taskId, state, store, kind: 'task', id: taskId })))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '下一步建议'), h('p', { className: 'v-detail-para' }, TRACE_NEXT[trace.kind] ?? '')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '时间'), h('p', null, fullTime(trace.ts))))
}

function CommandDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const command = state.commands?.get(id)
  const [output, setOutput] = useState<{ text: string; truncated: boolean } | null>(null)
  const [loading, setLoading] = useState(false)
  if (command === undefined) return h('p', { className: 'v-muted' }, '执行记录尚未同步，请稍后重试。')
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '命令'), h('pre', { className: 'v-code-block' }, command.command)),
    h('section', { className: 'v-detail-section' }, h('h4', null, '用途'), h('p', { className: 'v-detail-para' }, command.purpose || '未填写用途')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '执行结果'),
      h('dl', { className: 'v-detail-kv' },
        h('dt', null, '状态'), h('dd', null, command.status === 'running' ? '执行中…' : command.timedOut ? '执行超时' : '已结束'),
        h('dt', null, '退出码'), h('dd', null, command.exitCode === null ? '未知' : String(command.exitCode)),
        h('dt', null, '耗时'), h('dd', null, `${(command.durationMs / 1000).toFixed(1)} 秒`),
        h('dt', null, '开始'), h('dd', null, fullTime(command.startedAt)),
        h('dt', null, '结束'), h('dd', null, command.finishedAt === null ? '仍在运行' : fullTime(command.finishedAt)))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '输出'),
      h(Button, { label: loading ? '读取中…' : output === null ? '查看输出（脱敏）' : '刷新输出', loading, disabled: command.status === 'running', disabledReason: '命令仍在运行' , onClick: () => {
        setLoading(true)
        void store.readCommandOutput(command.id).then((result) => { if (result !== null) setOutput({ text: result.text, truncated: result.truncated }) }).finally(() => setLoading(false))
      } }),
      output === null ? h('p', { className: 'v-muted' }, '输出按需读取，避免大文件进入浏览器。') : h('pre', { className: 'v-code-block', style: { maxHeight: '300px', overflow: 'auto' } }, `${output.truncated ? '（已截断，仅显示末尾 20KB）\n' : ''}${output.text || '（无输出）'}`)))
}

function AgentDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const agent = state.agents.get(id)
  if (agent === undefined) return null
  const current = agent.currentTaskId === null ? undefined : state.tasks.get(agent.currentTaskId)
  const last = agent.lastTaskId === null ? undefined : state.tasks.get(agent.lastTaskId)
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '职责'), h('p', { className: 'v-detail-para' }, `${agentRoleDisplayLabel(state, agent)} · ${agent.skills.length > 0 ? agent.skills.join('、') : '未配置技能'}`)),
    h('section', { className: 'v-detail-section' }, h('h4', null, '当前任务'), h('p', null, current?.title ?? '当前没有任务')),
    last === undefined ? null : h('section', { className: 'v-detail-section' }, h('h4', null, '上一任务'), h('p', null, last.title)),
    h('section', { className: 'v-detail-section' }, h('h4', null, '模型档位'), h('p', null, agent.modelTier || '跟随角色档位')),
    state.capabilities.includes('agent.stop') && !agent.core
      ? h(Button, { label: '停止该成员', variant: 'danger', title: '停止后不会接受新任务；记录仍保留', onClick: () => { void store.stopAgent(agent.id, 'human_stop') } })
      : null)
}

function BoardDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const entry = state.board.find((candidate) => candidate.id === id)
  if (entry === undefined) return null
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '正文'), h('p', { className: 'v-detail-para' }, entry.detail || '暂无正文')),
    h('section', { className: 'v-detail-section' }, h('h4', null, '作者与时间'),
      h('dl', { className: 'v-detail-kv' },
        h('dt', null, '作者'), h('dd', null, `${entry.author.name}（${entry.author.kind === 'human' ? '人类' : '协作成员'}）`),
        h('dt', null, '时间'), h('dd', null, fullTime(entry.createdAt)))),
    entry.author.kind === 'human' ? h('p', { className: 'v-muted' }, '这是人类发言，系统不会压缩或修改。') : null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '关联对象'),
      h('div', { className: 'v-entity-refs' },
        entry.refs.taskIds.map((taskId) => h(Ref, { key: taskId, state, store, kind: 'task', id: taskId })),
        entry.refs.nodeIds.map((nodeId) => h(Ref, { key: nodeId, state, store, kind: 'asset', id: nodeId })),
        entry.refs.vulnIds.map((vulnId) => h(Ref, { key: vulnId, state, store, kind: 'finding', id: vulnId })),
        entry.refs.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: 'command', id: commandId })))))
}

function EdgeDetail({ state, store, id }: { state: UiState; store: UiStore; id: string }): ReactNode {
  const edge = state.exploration?.edges.find((candidate) => candidate.id === id)
  if (edge === undefined) {
    const relation = state.edges.get(id)
    if (relation === undefined) return null
    return h('div', null,
      h('section', { className: 'v-detail-section' }, h('h4', null, '关联对象'),
        h('div', { className: 'v-entity-refs' },
          h(Ref, { state, store, kind: 'asset', id: relation.from }),
          h(Ref, { state, store, kind: 'asset', id: relation.to }))),
      h('section', { className: 'v-detail-section' }, h('h4', null, '证据'),
        h('p', { className: 'v-detail-para' }, relation.note || '没有备注'),
        relation.commandId.length === 0 ? h('p', { className: 'v-muted' }, '没有关联执行记录') : h(Ref, { state, store, kind: 'command', id: relation.commandId })))
  }
  const task = [...state.tasks.values()].find((candidate) => candidate.explorationEdgeId === edge.id)
  const from = state.exploration?.nodes.find((node) => node.id === edge.from)
  const to = state.exploration?.nodes.find((node) => node.id === edge.to)
  const action = edge.label || edge.action
  return h('div', null,
    h('section', { className: 'v-detail-section' }, h('h4', null, '推荐说明'),
      h('p', { className: 'v-detail-para' }, `该动作在当前探索队列中效用 ${edge.utility.toFixed(2)}，风险 ${edge.risk}/5，置信度 ${Math.round(edge.confidence * 100)}%。`)),
    h('section', { className: 'v-detail-section' }, h('h4', null, '评分依据'),
      h('dl', { className: 'v-detail-kv' },
        h('dt', null, '起点'), h('dd', null, from?.label ?? edge.from),
        h('dt', null, '终点'), h('dd', null, to?.label ?? '待发现目标'),
        h('dt', null, '成本/风险'), h('dd', null, `${edge.cost}/5 · ${edge.risk}/5`),
        h('dt', null, '信息收益'), h('dd', null, `${edge.infoGain}/5`),
        h('dt', null, '置信度'), h('dd', null, `${Math.round(edge.confidence * 100)}%`))),
    h('section', { className: 'v-detail-section' }, h('h4', null, '关联任务'),
      task === undefined ? h('p', { className: 'v-muted' }, '尚未派发任务。') : h(Ref, { state, store, kind: 'task', id: task.id })),
    h('section', { className: 'v-detail-section' }, h('h4', null, '执行证据'),
      edge.commandIds.length === 0 ? h('p', { className: 'v-muted' }, '还没有执行记录。') : h('div', { className: 'v-entity-refs' },
        edge.commandIds.map((commandId) => h(Ref, { key: commandId, state, store, kind: 'command', id: commandId })))),
    h('p', { className: 'v-muted' }, `动作：${action}`))
}
