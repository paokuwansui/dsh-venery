import type {
  AgentAuditResponse, AgentAuditRun, AgentRunLaunchMeta, AgentRunTranscriptResponse, AgentTranscriptEntry,
  AuditLifecycleItem, TranscriptBlock,
} from '../shared/audit-types.js'
import type { TokenUsageTotals } from '../shared/entities.js'

export interface AuditPromptBundle {
  injectedSystemPrompt: string
  actualSystemPrompt: string
  actualUserPrompt: string
  runtimeContext: string
  agentPrompt: string
  modelLine: string
  toolNames: string[]
  launch: AgentRunLaunchMeta | null
}

export type AuditChatItem =
  | { id: string; kind: 'divider'; ts: number; label: string }
  | { id: string; kind: 'create'; ts: number; dossier: AgentAuditResponse }
  | { id: string; kind: 'prompt'; ts: number; runId: string; taskId: string | null; title: string; prompt: AuditPromptBundle; incomplete: boolean }
  | { id: string; kind: 'user-message'; ts: number; runId: string; text: string; source: string; taskId: string | null }
  | { id: string; kind: 'assistant-message'; ts: number; runId: string; blocks: TranscriptBlock[]; usage?: TokenUsageTotals; final?: boolean }
  | { id: string; kind: 'tool'; ts: number; runId: string; taskId: string | null; toolName: string; callId?: string; args?: string; resultText: string; commandId?: string; command?: string; purpose?: string; exitCode?: number | null; durationMs?: number; outputPath?: string; status: 'running' | 'ok' | 'error'; truncated?: boolean }
  | { id: string; kind: 'outcome'; ts: number; runId?: string; taskId?: string; status: 'passed' | 'failed' | 'blocked' | 'info'; title: string; detail: string; meta: string[] }
  | { id: string; kind: 'notice'; ts: number; text: string }
  | { id: string; kind: 'trace'; ts: number; runId?: string; taskId?: string; title: string; detail: string }

interface Sortable { item: AuditChatItem; order: number; index: number }

export function extractCommandFromToolResult(entry: AgentTranscriptEntry): { commandId?: string; exitCode?: number | null; outputPath?: string; durationMs?: number; text?: string } | null {
  let candidate: unknown = entry.resultJson
  if (candidate === undefined) {
    try { candidate = JSON.parse(entry.resultText ?? '') } catch { candidate = undefined }
  }
  if (typeof candidate !== 'object' || candidate === null) return null
  const obj = candidate as Record<string, unknown>
  return {
    ...(typeof obj.commandId === 'string' ? { commandId: obj.commandId } : {}),
    ...(typeof obj.exitCode === 'number' ? { exitCode: obj.exitCode } : {}),
    ...(obj.exitCode === null ? { exitCode: null } : {}),
    ...(typeof obj.outputPath === 'string' ? { outputPath: obj.outputPath } : {}),
    ...(typeof obj.durationMs === 'number' ? { durationMs: obj.durationMs } : {}),
    ...(typeof obj.stdoutTail === 'string' ? { text: obj.stdoutTail } : {}),
  }
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString('zh-CN', { hour12: false })
}

function lifecycleOutcome(item: AuditLifecycleItem): { status: 'passed' | 'failed' | 'blocked' | 'info'; title: string } | null {
  switch (item.kind) {
    case 'task-submitted': return { status: 'info', title: 'Task 已提交' }
    case 'task-accepted': return { status: 'passed', title: 'QA 通过' }
    case 'task-rejected': return { status: 'failed', title: 'QA 驳回' }
    case 'task-blocked': return { status: 'blocked', title: 'Task 阻塞' }
    case 'task-reopened': return { status: 'info', title: 'Task 重开' }
    case 'task-canceled': return { status: 'blocked', title: 'Task 取消' }
    case 'task-failed': return { status: 'failed', title: 'Task 失败' }
    case 'agent-offboarded': return { status: 'blocked', title: '专员已离岗' }
    case 'run-failed': return { status: 'failed', title: '运行失败' }
    case 'run-timeout': return { status: 'failed', title: '运行超时' }
    case 'task-qa-attempted': return item.detail.length > 0 ? { status: 'blocked', title: 'QA 复核未完成' } : null
    default: return null
  }
}

export function buildAuditItems(dossier: AgentAuditResponse, transcripts: Record<string, AgentRunTranscriptResponse>): AuditChatItem[] {
  const sortable: Sortable[] = []
  let order = 0
  const add = (item: AuditChatItem, sortOrder = 0): void => { sortable.push({ item, order: sortOrder, index: order++ }) }

  add({ id: 'create', kind: 'create', ts: dossier.agent.createdAt, dossier }, -100)
  const runs = [...dossier.runs].sort((a, b) => a.startedAt - b.startedAt)
  const coveredCommands = new Set<string>()
  runs.forEach((run, index) => {
    add({ id: `run:${run.runId}`, kind: 'divider', ts: run.startedAt, label: `第 ${index + 1} 次运行 · ${run.runId} · ${formatTime(run.startedAt)}` }, 0)
    const transcript = transcripts[run.runId]
    const entries = transcript?.entries ?? []
    const firstSystem = entries.find((entry) => entry.kind === 'system-message')
    const userMessages = entries.filter((entry) => entry.kind === 'user-message')
    const runtimeContext = userMessages.filter((entry) => entry.source === 'runtime-context').map((entry) => entry.text ?? '').join('\n\n')
    const actualUser = userMessages.find((entry) => entry.source !== 'runtime-context')
    const metadata = entries.find((entry) => entry.kind === 'metadata')
    const launch = transcript?.launch ?? null
    const modelLine = metadata?.model === undefined
      ? launch?.modelRoute === null || launch?.modelRoute === undefined ? dossier.agent.modelTier : `${launch.modelRoute.provider}/${launch.modelRoute.model} ${launch.modelRoute.reasoningEffort ?? ''}`.trim()
      : `${metadata.model.provider ?? ''}/${metadata.model.model ?? ''} ${metadata.model.reasoningEffort ?? ''}`.trim()
    const prompt: AuditPromptBundle = {
      injectedSystemPrompt: launch?.prompt.injectedSystemPrompt ?? '',
      actualSystemPrompt: firstSystem?.text ?? '',
      actualUserPrompt: actualUser?.text ?? '',
      runtimeContext,
      agentPrompt: dossier.agent.prompt,
      modelLine,
      toolNames: metadata?.toolNames ?? [],
      launch,
    }
    add({ id: `prompt:${run.runId}`, kind: 'prompt', ts: run.startedAt, runId: run.runId, taskId: run.taskId, title: '本次运行提示词', prompt, incomplete: transcript === undefined }, 50)

    if (transcript === undefined) {
      add({ id: `notice:${run.runId}`, kind: 'notice', ts: run.startedAt, text: '该运行早于逐轮采集：已根据事件日志重建命令/轨迹/汇报；逐轮对话内容不可用。' }, 60)
      const end = run.endedAt ?? Number.POSITIVE_INFINITY
      for (const item of dossier.lifecycle) {
        if (item.ts < run.startedAt || item.ts > end) continue
        if (item.kind === 'command') {
          add({ id: `legacy-cmd:${item.seq}`, kind: 'tool', ts: item.ts, runId: run.runId, taskId: run.taskId, toolName: 'venery_run_command', resultText: '', ...(item.commandId === undefined ? {} : { commandId: item.commandId }), ...(item.command === undefined ? {} : { command: item.command }), ...(item.purpose === undefined ? {} : { purpose: item.purpose }), ...(item.exitCode === undefined ? {} : { exitCode: item.exitCode }), ...(item.durationMs === undefined ? {} : { durationMs: item.durationMs }), ...(item.outputPath === undefined ? {} : { outputPath: item.outputPath }), status: item.exitCode === 0 ? 'ok' : 'error' }, 100)
        } else if (item.kind === 'trace' && item.traceKind !== 'execution') {
          add({ id: `legacy-trace:${item.seq}`, kind: 'trace', ts: item.ts, runId: run.runId, ...(item.taskId === undefined ? {} : { taskId: item.taskId }), title: item.title, detail: item.detail }, 150)
        }
      }
      if (run.finalText.trim().length > 0) add({ id: `final:${run.runId}`, kind: 'assistant-message', ts: run.endedAt ?? run.startedAt, runId: run.runId, blocks: [{ type: 'text', text: run.finalText }], final: true }, 100)
      return
    }

    const toolCalls = new Map<string, { name: string; args: string }>()
    let firstSystemUsed = false
    let firstUserUsed = false
    let metadataUsed = false
    let lastAssistantText = ''
    for (const [entryIndex, entry] of transcript.entries.entries()) {
      if (entry.kind === 'system-message') { if (!firstSystemUsed) { firstSystemUsed = true } continue }
      if (entry.kind === 'user-message') {
        if (entry.source === 'runtime-context') continue
        if (!firstUserUsed) { firstUserUsed = true; continue }
        add({ id: entry.id, kind: 'user-message', ts: entry.ts, runId: run.runId, taskId: run.taskId, text: entry.text ?? '', source: entry.source ?? 'user' }, 100 + entryIndex)
        continue
      }
      if (entry.kind === 'metadata') { if (!metadataUsed) { metadataUsed = true }; continue }
      if (entry.kind === 'assistant-message') {
        const blocks = entry.blocks ?? []
        for (const block of blocks) if (block.type === 'tool-call' && block.callId !== undefined) toolCalls.set(block.callId, { name: block.name ?? 'tool', args: block.arguments ?? '' })
        lastAssistantText = blocks.filter((block) => block.type === 'text').map((block) => block.text ?? '').join('').trim()
        add({ id: entry.id, kind: 'assistant-message', ts: entry.ts, runId: run.runId, blocks, ...(entry.usage === undefined ? {} : { usage: entry.usage }) }, 100 + entryIndex)
        continue
      }
      if (entry.kind === 'tool-result') {
        const callId = entry.toolCallId ?? ''
        const call = toolCalls.get(callId)
        const command = entry.toolName === 'venery_run_command' ? extractCommandFromToolResult(entry) : null
        const commandId = command?.commandId
        if (commandId !== undefined) coveredCommands.add(commandId)
        const lifecycle = commandId === undefined ? undefined : dossier.lifecycle.find((item) => item.kind === 'command' && item.commandId === commandId)
        const exitCode = lifecycle?.exitCode ?? command?.exitCode
        add({
          id: entry.id, kind: 'tool', ts: entry.ts, runId: run.runId, taskId: run.taskId,
          toolName: entry.toolName ?? call?.name ?? 'tool', ...(callId.length > 0 ? { callId } : {}),
          ...(call?.args === undefined ? {} : { args: call.args }), resultText: entry.resultText ?? '',
          ...(commandId === undefined ? {} : { commandId }), ...(lifecycle?.command === undefined ? {} : { command: lifecycle.command }),
          ...(lifecycle?.purpose === undefined ? {} : { purpose: lifecycle.purpose }),
          ...(exitCode === undefined ? {} : { exitCode }),
          ...(lifecycle?.durationMs === undefined ? {} : { durationMs: lifecycle.durationMs }),
          ...(lifecycle?.outputPath === undefined ? {} : { outputPath: lifecycle.outputPath }),
          ...(entry.truncated === true ? { truncated: true } : {}),
          status: exitCode === undefined ? (entry.resultText?.includes('"error"') === true ? 'error' : 'ok') : exitCode === 0 ? 'ok' : 'error',
        }, 100 + entryIndex)
      }
    }
    const final = run.finalText.trim()
    if (final.length > 0 && lastAssistantText !== final && !lastAssistantText.includes(final)) {
      add({ id: `final:${run.runId}`, kind: 'assistant-message', ts: run.endedAt ?? run.startedAt, runId: run.runId, blocks: [{ type: 'text', text: run.finalText }], final: true }, 190)
    }
  })

  for (const item of dossier.lifecycle) {
    const outcome = lifecycleOutcome(item)
    if (outcome !== null) {
      add({
        id: `outcome:${item.seq}`, kind: 'outcome', ts: item.ts,
        ...(item.runId === undefined ? {} : { runId: item.runId }), ...(item.taskId === undefined ? {} : { taskId: item.taskId }),
        status: outcome.status, title: outcome.title, detail: item.detail,
        meta: [item.taskId ?? '', formatTime(item.ts)].filter((value) => value.length > 0),
      }, 200)
      continue
    }
    if (item.kind === 'command' && item.commandId !== undefined) {
      if (coveredCommands.has(item.commandId)) continue
      add({ id: `cmd:${item.seq}`, kind: 'tool', ts: item.ts, runId: item.runId ?? '', taskId: item.taskId ?? null, toolName: 'venery_run_command', resultText: '', ...(item.commandId === undefined ? {} : { commandId: item.commandId }), ...(item.command === undefined ? {} : { command: item.command }), ...(item.purpose === undefined ? {} : { purpose: item.purpose }), ...(item.exitCode === undefined ? {} : { exitCode: item.exitCode }), ...(item.durationMs === undefined ? {} : { durationMs: item.durationMs }), ...(item.outputPath === undefined ? {} : { outputPath: item.outputPath }), status: item.exitCode === 0 ? 'ok' : 'error' }, 210)
    } else if (item.kind === 'trace' && item.traceKind !== 'execution') {
      add({ id: `trace:${item.seq}`, kind: 'trace', ts: item.ts, ...(item.runId === undefined ? {} : { runId: item.runId }), ...(item.taskId === undefined ? {} : { taskId: item.taskId }), title: item.title, detail: item.detail }, 210)
    }
  }

  sortable.sort((a, b) => a.item.ts - b.item.ts || a.order - b.order || a.index - b.index)
  return sortable.map((entry) => entry.item)
}

export function buildAuditSummary(dossier: AgentAuditResponse): string {
  const lines = [
    `# 专员审计摘要 · ${dossier.agent.name}`,
    `- Agent ID: ${dossier.agent.id}`,
    `- 状态: ${dossier.agent.status}`,
    `- 创建时间: ${new Date(dossier.agent.createdAt).toISOString()}`,
    `- 关联 Task: ${dossier.tasks.map((task) => task.id).join(', ') || '无'}`,
    `- 运行次数: ${dossier.stats.runCount} · 命令数: ${dossier.stats.commandCount} · Token: ${dossier.stats.tokenInput}/${dossier.stats.tokenOutput}`,
    '## 运行记录',
  ]
  for (const [index, run] of dossier.runs.entries()) {
    lines.push(`${index + 1}. ${run.runId} · ${run.status} · ${formatTime(run.startedAt)}–${run.endedAt === null ? '运行中' : formatTime(run.endedAt)} · 命令 ${run.transcriptEntries < 0 ? '—' : run.transcriptEntries}`)
  }
  lines.push('## 最近 QA')
  for (const item of dossier.lifecycle.filter((entry) => ['task-accepted', 'task-rejected'].includes(entry.kind)).slice(-5)) lines.push(`- ${item.taskId ?? ''}: ${item.title} · ${item.detail.slice(0, 200)}`)
  return lines.join('\n')
}
