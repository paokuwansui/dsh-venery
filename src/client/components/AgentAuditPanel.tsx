import { h, useEffect, useMemo, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { AgentSpecView } from '../../shared/entities.js'
import type { AgentAuditResponse, AgentRunTranscriptResponse } from '../../shared/audit-types.js'
import type { AuditChatItem, AuditPromptBundle } from '../audit-timeline.js'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { specialistHandLabel, specialistRoleOfAgent } from '../specialist-display.js'
import { roleLabel } from '../labels.js'
import { formatTime } from '../store/selectors.js'
import { renderAuditMarkdown } from '../audit-markdown.js'
import { buildAuditItems, buildAuditSummary } from '../audit-timeline.js'

export interface AgentAuditPanelProps { state: UiState; store: UiStore; t: Translator; onClose: () => void }

function auditableAgents(state: UiState): AgentSpecView[] {
  const rank: Record<string, number> = { running: 0, idle: 1, blocked: 2, offboarded: 3 }
  const roleOrder = ['commander', 'staff', 'qa', 'recon', 'vuln', 'exploit', 'reverse', 'privesc', 'lateral', 'report']
  return [...state.agents.values()].filter((agent) => agent.role !== 'system')
    .sort((a, b) => (rank[a.status] ?? 9) - (rank[b.status] ?? 9)
      || roleOrder.indexOf(specialistRoleOfAgent(state, a) ?? '') - roleOrder.indexOf(specialistRoleOfAgent(state, b) ?? '')
      || a.id.localeCompare(b.id))
}

function pickDefaultAgent(state: UiState): string | null {
  const agents = auditableAgents(state)
  if (agents.length === 0) return null
  if (state.selected?.kind === 'agent') {
    const selected = agents.find((agent) => agent.id === state.selected?.id)
    if (selected !== undefined) return selected.id
  }
  try {
    const stored = window.localStorage.getItem('venery.audit.agentId')
    if (stored !== null && agents.some((agent) => agent.id === stored)) return stored
  } catch { /* best effort */ }
  const running = agents.find((agent) => agent.currentTaskId !== null)
  return (running ?? agents[0])?.id ?? null
}

function agentLabel(state: UiState, agent: AgentSpecView): string {
  const role = specialistRoleOfAgent(state, agent)
  const roleName = role === null ? roleLabel(agent.role) : specialistHandLabel(role)
  const task = agent.currentTaskId !== null ? state.tasks.get(agent.currentTaskId) : agent.lastTaskId !== null ? state.tasks.get(agent.lastTaskId) : undefined
  const status = agent.status === 'running' ? '运行中' : agent.status === 'offboarded' ? '已离岗' : agent.status === 'blocked' ? '阻塞' : '空闲'
  return `${roleName} · ${agent.name} · ${status}${task === undefined ? '' : ` · ${task.title.slice(0, 28)}`}`
}

export function AgentAuditPanel({ state, store, t, onClose }: AgentAuditPanelProps): ReactNode {
  const agents = useMemo(() => auditableAgents(state), [state.agents])
  const [agentId, setAgentId] = useState<string | null>(() => pickDefaultAgent(state))
  const [dossier, setDossier] = useState<AgentAuditResponse | null>(null)
  const [transcripts, setTranscripts] = useState<Record<string, AgentRunTranscriptResponse>>({})
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ code: string; message: string } | null>(null)
  const [commandOutputs, setCommandOutputs] = useState<Record<string, { loading?: boolean; text?: string; truncated?: boolean; error?: string; open?: boolean }>>({})
  const [expandedPrompts, setExpandedPrompts] = useState<Record<string, boolean>>({})
  const [atBottom, setAtBottom] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [copied, setCopied] = useState(false)
  const requestRef = useRef<number>(0)
  const streamRef = useRef<HTMLDivElement>(null)
  const openOutput = async (commandId: string): Promise<void> => {
    const current = commandOutputs[commandId]
    if (current?.text !== undefined) {
      setCommandOutputs((prev) => ({ ...prev, [commandId]: { ...prev[commandId], open: !prev[commandId]?.open } }))
      return
    }
    setCommandOutputs((prev) => ({ ...prev, [commandId]: { loading: true, open: true } }))
    try {
      const output = await store.readCommandOutput(commandId)
      if (output === null) throw new Error('命令输出不可用')
      setCommandOutputs((prev) => ({ ...prev, [commandId]: { loading: false, open: true, text: output.text, truncated: output.truncated } }))
    } catch (e) {
      setCommandOutputs((prev) => ({ ...prev, [commandId]: { loading: false, open: true, error: e instanceof Error ? e.message : String(e) } }))
    }
  }

  const load = async (id: string, mode: 'reset' | 'refresh'): Promise<void> => {
    const request = (requestRef.current ?? 0) + 1
    requestRef.current = request
    if (mode === 'reset') { setLoading(true); setDossier(null); setTranscripts({}); setError(null); setCommandOutputs({}) }
    try {
      const next = await store.auditAgent(id)
      if (request !== requestRef.current) return
      setDossier(next)
      const wanted = next.runs.filter((run) => run.hasTranscript)
      const nextTranscripts: Record<string, AgentRunTranscriptResponse> = mode === 'refresh' ? { ...transcripts } : {}
      const todo = wanted.filter((run) => nextTranscripts[run.runId] === undefined || run.status === 'running')
      for (let index = 0; index < todo.length; index += 3) {
        const batch = todo.slice(index, index + 3)
        const results = await Promise.all(batch.map(async (run) => {
          try { return await store.auditRunTranscript(run.runId) } catch { return null }
        }))
        if (request !== requestRef.current) return
        for (const result of results) if (result !== null) nextTranscripts[result.runId] = result
      }
      setTranscripts(nextTranscripts)
      if (mode === 'reset' && streamRef.current !== null) streamRef.current.scrollTop = 0
    } catch (e) {
      if (request !== requestRef.current) return
      const err = e as { code?: string; message?: string }
      setError({ code: err.code ?? 'INTERNAL', message: err.message ?? String(e) })
    } finally {
      if (request === requestRef.current) setLoading(false)
    }
  }

  useEffect(() => {
    if (agentId === null) return
    try { window.localStorage.setItem('venery.audit.agentId', agentId) } catch { /* best effort */ }
    void load(agentId, 'reset')
  }, [agentId])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    const previousFocus = document.activeElement
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previousOverflow
      if (previousFocus instanceof HTMLElement && document.contains(previousFocus)) previousFocus.focus()
    }
  }, [])

  useEffect(() => {
    if (agentId === null) return
    const timer = window.setTimeout(() => { void load(agentId, 'refresh') }, 500)
    return () => window.clearTimeout(timer)
  }, [state.seq])

  const items = useMemo(() => dossier === null ? [] : buildAuditItems(dossier, transcripts), [dossier, transcripts])
  const promptFor = (agent: AgentSpecView | undefined, runId: string): AuditPromptBundle | null => items.find((item): item is Extract<AuditChatItem, { kind: 'prompt' }> => item.kind === 'prompt' && item.runId === runId)?.prompt ?? null

  const scroll = (): void => {
    const element = streamRef.current
    if (element === null) return
    const bottom = element.scrollTop + element.clientHeight >= element.scrollHeight - 32
    setAtBottom(bottom)
    if (bottom) setShowNew(false)
  }

  const copySummary = async (): Promise<void> => {
    if (dossier === null) return
    try {
      await navigator.clipboard.writeText(buildAuditSummary(dossier))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1500)
    } catch { setCopied(false) }
  }

  const renderPrompt = (item: Extract<AuditChatItem, { kind: 'prompt' }>): ReactNode => {
    const prompt = item.prompt
    const brief = (label: string, content: string, id: string, fallback = '（未记录）'): ReactNode => {
      const expanded = expandedPrompts[`${item.runId}:${id}`] === true
      return h('details', {
        key: id, className: 'v-audit-prompt-block',
        open: expanded,
        onToggle: (event: { target: { open: boolean } }) => setExpandedPrompts((prev) => ({ ...prev, [`${item.runId}:${id}`]: event.target.open })),
      }, h('summary', null, label), h('pre', { className: 'v-audit-pre' }, content.trim().length === 0 ? fallback : content))
    }
    return h('section', { key: item.id, className: 'v-audit-prompt-card' },
      h('header', null, item.title, ' · ', item.runId),
      item.incomplete ? h('div', { className: 'v-audit-banner', 'data-kind': 'info' }, '逐轮提示词未采集，以下为启动时注入参数') : null,
      brief('① 系统提示词（实际下发）', prompt.actualSystemPrompt || prompt.injectedSystemPrompt, 'system'),
      brief('② 任务上下文（实际 user prompt）', prompt.actualUserPrompt || prompt.launch?.prompt.userPrompt || '', 'user'),
      brief('③ 运行时上下文 / 模型 / 工具', [prompt.runtimeContext, prompt.modelLine, prompt.toolNames.length > 0 ? `工具：${prompt.toolNames.join(', ')}` : '工具：—'].filter(Boolean).join('\n\n'), 'runtime'),
      brief('④ 创建时角色提示词', prompt.agentPrompt, 'agent', '（未单独配置）'))
  }

  const renderTool = (item: Extract<AuditChatItem, { kind: 'tool' }>): ReactNode => {
    const commandId = item.commandId
    const output = commandId === undefined ? undefined : commandOutputs[commandId]
    return h('article', { key: item.id, className: 'v-audit-tool', 'data-status': item.status },
      h('header', null,
        h('span', { className: 'v-audit-tool-name' }, item.toolName),
        h('span', { className: 'v-audit-tool-purpose' }, item.purpose ?? (item.args ?? '').slice(0, 120)),
        h('span', { className: 'v-audit-tool-status' }, item.status === 'error' ? '失败' : item.status === 'running' ? '运行中' : '完成')),
      item.command !== undefined ? h('pre', { className: 'v-audit-command' }, `$ ${item.command}`) : null,
      item.resultText.trim().length > 0 ? h('pre', { className: 'v-audit-result' }, item.resultText.slice(0, 3000)) : null,
      commandId === undefined ? null : h('div', { className: 'v-audit-tool-actions' },
        h('button', { type: 'button', className: 'v-btn', 'data-variant': 'ghost', onClick: () => { void openOutput(commandId) } }, output?.open === true ? '收起输出' : '展开输出'),
        item.outputPath === undefined ? null : h('span', { className: 'v-audit-path' }, `完整输出：${item.outputPath}`)),
      output?.open === true && commandId !== undefined ? h('div', { className: 'v-audit-output' },
        output.loading === true ? h('span', { className: 'v-muted' }, '读取中…') : output.error !== undefined ? h('span', { className: 'v-error-text' }, output.error) : h('pre', { className: 'v-audit-result' }, `${output.text ?? ''}${output.truncated === true ? '\n…[truncated]' : ''}`)) : null)
  }

  const renderItem = (item: AuditChatItem): ReactNode => {
    switch (item.kind) {
      case 'divider': return h('div', { key: item.id, className: 'v-audit-divider' }, item.label)
      case 'create': {
        const agent = item.dossier.agent
        return h('section', { key: item.id, className: 'v-audit-create-card' },
          h('header', null, '专员创建'),
          h('dl', { className: 'v-audit-kv' },
            h('dt', null, 'Agent'), h('dd', null, agent.name),
            h('dt', null, '状态'), h('dd', null, agent.status),
            h('dt', null, '角色'), h('dd', null, agent.roleKey === null ? roleLabel(agent.role) : specialistHandLabel(agent.roleKey)),
            h('dt', null, '创建者'), h('dd', null, agent.createdBy === null ? '—' : `${agent.createdBy.kind}:${agent.createdBy.name}`),
            h('dt', null, '创建时间'), h('dd', null, formatTime(agent.createdAt)),
            h('dt', null, '技能'), h('dd', null, agent.skills.join(', ') || '—'),
            h('dt', null, 'MCP'), h('dd', null, agent.mcp.join(', ') || '—'),
            h('dt', null, '模型档位'), h('dd', null, agent.modelTier || '—'),
            h('dt', null, '关联 Task'), h('dd', null, item.dossier.tasks.map((task) => `${task.id} · ${task.title}`).join('；') || '—')))
      }
      case 'prompt': return renderPrompt(item)
      case 'user-message': return h('div', { key: item.id, className: 'v-audit-bubble', 'data-role': 'user' }, h('div', { className: 'v-audit-bubble-meta' }, `用户 · ${formatTime(item.ts)}`), h('div', { className: 'v-audit-bubble-body' }, item.text))
      case 'assistant-message': return h('div', { key: item.id, className: 'v-audit-bubble', 'data-role': 'assistant' },
        h('div', { className: 'v-audit-bubble-meta' }, `${dossier?.agent.roleKey === null || dossier?.agent.roleKey === undefined ? (dossier === null ? '专员' : roleLabel(dossier.agent.role)) : specialistHandLabel(dossier.agent.roleKey)} · ${formatTime(item.ts)}${item.final === true ? ' · FINAL' : ''}`),
        h('div', { className: 'v-audit-bubble-body' },
          (item.blocks ?? []).map((block, index) => block.type === 'reasoning'
            ? h('details', { key: index, className: 'v-audit-reasoning' }, h('summary', null, `思考过程（${(block.text ?? '').length} 字）`), h('pre', { className: 'v-audit-pre' }, block.text ?? ''))
            : block.type === 'text' ? h('div', { key: index, className: 'v-audit-text' }, renderAuditMarkdown(block.text ?? '')) : null)))
      case 'tool': return renderTool(item)
      case 'outcome': return h('div', { key: item.id, className: 'v-audit-outcome', 'data-status': item.status },
        h('strong', null, item.title), h('p', null, item.detail), h('div', { className: 'v-audit-meta' }, item.meta.join(' · ')))
      case 'notice': return h('div', { key: item.id, className: 'v-audit-banner', 'data-kind': 'info' }, item.text)
      case 'trace': return h('details', { key: item.id, className: 'v-audit-trace' }, h('summary', null, item.title), h('pre', { className: 'v-audit-pre' }, item.detail))
      default: return null
    }
  }

  return h('div', { className: 'v-audit-backdrop', role: 'presentation', onClick: (event: { target: unknown; currentTarget: unknown }) => { if (event.target === event.currentTarget) onClose() } },
    h('section', { className: 'v-audit-panel', role: 'dialog', 'aria-label': '角色审计', 'aria-modal': 'true' },
      h('header', { className: 'v-audit-header' },
        h('div', { className: 'v-audit-title' }, '◉ 角色审计'),
        h('div', { className: 'v-audit-picker' },
          h('span', { className: 'v-label' }, '角色'),
          h('select', { className: 'v-select v-audit-select', value: agentId ?? '', disabled: agents.length === 0, 'aria-label': '选择审计角色', onChange: (event: { target: { value: string } }) => setAgentId(event.target.value) },
            agents.length === 0 ? h('option', { value: '' }, '暂无可审计角色') : null,
            agents.map((agent) => h('option', { key: agent.id, value: agent.id }, agentLabel(state, agent))))),
        h('button', { type: 'button', className: 'v-btn', 'data-variant': 'ghost', onClick: () => { if (agentId !== null) void load(agentId, 'refresh') } }, '刷新'),
        h('button', { type: 'button', className: 'v-btn', 'data-variant': 'ghost', 'aria-label': '关闭审计', onClick: onClose }, '✕')),
      dossier === null ? null : h('div', { className: 'v-audit-summary' },
        h('span', null, `● ${dossier.agent.status}`), h('span', null, dossier.agent.roleKey === null ? roleLabel(dossier.agent.role) : specialistHandLabel(dossier.agent.roleKey)),
        h('span', null, `运行 ${dossier.stats.runCount}`), h('span', null, `命令 ${dossier.stats.commandCount}`), h('span', null, `${dossier.stats.tokenInput + dossier.stats.tokenOutput} tokens`),
        h('span', { className: 'v-spacer' }), h('button', { type: 'button', className: 'v-btn', 'data-variant': 'ghost', onClick: () => { void copySummary() } }, copied ? '已复制' : '复制摘要')),
      error === null ? null : h('div', { className: 'v-audit-error', role: 'alert' }, `${error.code}: ${error.message}`),
      loading ? h('div', { className: 'v-audit-loading' }, '正在读取审计上下文…') : null,
      h('div', { className: 'v-audit-stream', ref: streamRef, onScroll: scroll },
        dossier === null ? null : items.length === 0 ? h('div', { className: 'v-audit-empty' }, '该专员尚未开始执行。') : items.map(renderItem)),
      showNew ? h('button', { type: 'button', className: 'v-audit-new', onClick: () => { const element = streamRef.current; if (element !== null) element.scrollTop = element.scrollHeight; setShowNew(false) } }, '有新内容，点击查看最新') : null,
      h('footer', { className: 'v-audit-footer' }, h('span', null, '只读审计 · 不能向专员发送消息'))))
}
