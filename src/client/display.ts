/** Human-readable projections for every clickable cockpit entity. */
import type {
  AgentSpecView, Asset, AssetEdge, BoardEntry, CommandSummaryView,
  ExplorationEdge, Finding, Task, TraceView,
} from '../shared/entities.js'
import type { UiState } from './store/ui-store.js'
import {
  ASSET_KIND_LABEL, BOARD_KIND_LABEL, EXPLORATION_STATUS_LABEL, ROLE_LABEL,
  SEVERITY_LABEL, TASK_STATUS_LABEL, TRACE_KIND_LABEL, roleLabel,
} from './labels.js'
import { agentRoleDisplayLabel } from './specialist-display.js'

export type DisplayKind = 'asset' | 'edge' | 'task' | 'finding' | 'trace' | 'command' | 'agent' | 'board'
export interface EntityDisplay {
  kind: DisplayKind
  id: string
  icon: string
  typeLabel: string
  title: string
  subtitle: string
  statusLabel: string
  statusTone: 'info' | 'success' | 'warning' | 'danger' | 'neutral' | 'human'
  facts: Array<{ label: string; value: string }>
  actionLabel: string
}

export const ACTION_LABEL: Record<string, string> = {
  resolve_dns: '解析 DNS', subdomain_enum: '子域名枚举', port_scan: '端口扫描',
  tech_fingerprint: '技术指纹识别', http_probe: 'HTTP 探测', dir_scan: '目录扫描',
  js_extract: '提取 JS 资源', auth_check: '鉴权检查', param_check: '参数检查',
  cve_lookup: 'CVE 查询', vuln_verify: '漏洞验证', exploit_verify: '漏洞可利用性验证',
  impact_validate: '影响验证', reproduce: '复现验证', js_audit: 'JS 静态审计',
  sample_audit: '样本/流量审计', local_enum: '本地环境枚举', privesc_check: '本地提权检查',
  trust_map: '信任关系测绘', lateral_verify: '横向路径验证', cred_reuse: '凭据复用验证',
  evidence_report: '证据汇总报告',
}

export function actionText(edge: { label: string; action: string }): string {
  return edge.label.trim().length > 0 ? edge.label : (ACTION_LABEL[edge.action] ?? '未知探索动作')
}

export function truncateText(text: string, maxChars: number): string {
  const chars = Array.from(text.trim())
  return chars.length <= maxChars ? chars.join('') : `${chars.slice(0, maxChars).join('')}…`
}

export function humanTime(ts: number): string {
  const date = new Date(ts)
  const now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  const pad = (value: number): string => String(value).padStart(2, '0')
  if (sameDay) return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  if (date.getFullYear() === now.getFullYear()) return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function fullTime(ts: number): string {
  const d = new Date(ts)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}

const toneOfStatus: Record<string, EntityDisplay['statusTone']> = {
  proposed: 'warning', approved: 'info', ready: 'info', running: 'info', review: 'warning',
  passed: 'success', failed: 'danger', blocked: 'danger', canceled: 'neutral',
  open: 'warning', verified: 'success', 'false-positive': 'neutral', fixed: 'success',
  candidate: 'warning', active: 'info', known: 'success', dead: 'danger',
  idle: 'neutral', offboarded: 'neutral',
}

function taskStatus(task: Task): string { return TASK_STATUS_LABEL[task.status] ?? task.status }

export function taskDisplay(state: UiState, task: Task): EntityDisplay {
  const owner = task.owner === null ? undefined : state.agents.get(task.owner)
  return {
    kind: 'task', id: task.id, icon: '▣', typeLabel: `${roleLabel(task.role)}任务`,
    title: task.title || '未命名任务', subtitle: task.goal || '没有填写目标',
    statusLabel: taskStatus(task), statusTone: toneOfStatus[task.status] ?? 'neutral',
    facts: [
      { label: '执行者', value: owner?.name ?? '尚未分配' },
      { label: '证据', value: `${task.evidence.commandIds.length + task.evidence.nodeIds.length + task.evidence.vulnIds.length + task.evidence.paths.length} 项` },
      { label: '优先级', value: task.priority >= 70 ? '高' : task.priority >= 40 ? '中' : '低' },
      { label: '模型', value: task.agent.tier || '跟随角色档位' },
    ],
    actionLabel: '查看任务详情 →',
  }
}

export function assetDisplay(state: UiState, asset: Asset): EntityDisplay {
  const findings = [...state.findings.values()].filter((finding) => finding.assetId === asset.id)
  const relations = [...state.edges.values()].filter((edge) => edge.from === asset.id || edge.to === asset.id)
  return {
    kind: 'asset', id: asset.id, icon: '◆', typeLabel: ASSET_KIND_LABEL[asset.kind] ?? asset.kind,
    title: asset.label || asset.value || '未命名资产',
    subtitle: `${ASSET_KIND_LABEL[asset.kind] ?? asset.kind} · ${asset.value}`,
    statusLabel: asset.archived === true ? '已归档' : '图中可见', statusTone: asset.archived === true ? 'neutral' : 'success',
    facts: [
      { label: '关联关系', value: `${relations.length} 条` },
      { label: '关联漏洞', value: `${findings.length} 个` },
      { label: '执行记录', value: `${asset.commandIds.length} 条` },
    ],
    actionLabel: '查看资产详情 →',
  }
}

export function findingDisplay(state: UiState, finding: Finding): EntityDisplay {
  const asset = finding.assetId.length > 0 ? state.assets.get(finding.assetId) : undefined
  return {
    kind: 'finding', id: finding.id, icon: '⚠', typeLabel: `${SEVERITY_LABEL[finding.severity] ?? finding.severity}漏洞`,
    title: finding.title || '未命名漏洞',
    subtitle: asset === undefined ? '未绑定资产' : `${asset.label || asset.value} · ${finding.type}`,
    statusLabel: finding.status === 'open' ? '待验证' : finding.status === 'verified' ? '已验证' : finding.status === 'false-positive' ? '误报' : '已修复',
    statusTone: toneOfStatus[finding.status] ?? 'neutral',
    facts: [
      { label: '影响资产', value: asset?.value ?? '未绑定资产' },
      { label: '证据', value: `${finding.commandIds.length} 条命令` },
      { label: 'CVE', value: finding.cve || '未登记' },
    ],
    actionLabel: '查看漏洞详情 →',
  }
}

export function edgeDisplay(state: UiState, edge: ExplorationEdge): EntityDisplay {
  const from = state.exploration?.nodes.find((node) => node.id === edge.from)
  const to = state.exploration?.nodes.find((node) => node.id === edge.to)
  return {
    kind: 'edge', id: edge.id, icon: '⚡', typeLabel: '探索动作',
    title: actionText(edge),
    subtitle: `${from?.label ?? '未知起点'} → ${to?.label ?? '待发现目标'}`,
    statusLabel: EXPLORATION_STATUS_LABEL[edge.status] ?? edge.status,
    statusTone: toneOfStatus[edge.status] ?? 'neutral',
    facts: [
      { label: '风险', value: `${edge.risk}/5` },
      { label: '效用', value: edge.utility.toFixed(2) },
      { label: '信息收益', value: `${edge.infoGain}/5` },
      { label: '置信度', value: `${Math.round(edge.confidence * 100)}%` },
    ],
    actionLabel: '查看动作详情 →',
  }
}

export function traceDisplay(trace: TraceView): EntityDisplay {
  return {
    kind: 'trace', id: trace.id, icon: '◈', typeLabel: TRACE_KIND_LABEL[trace.kind] ?? '轨迹',
    title: trace.title || '未命名轨迹', subtitle: trace.detail || '系统记录',
    statusLabel: TRACE_KIND_LABEL[trace.kind] ?? trace.kind, statusTone: 'info',
    facts: [{ label: '执行者', value: trace.actor.name || '系统' }, { label: '时间', value: humanTime(trace.ts) }],
    actionLabel: '查看轨迹详情 →',
  }
}

export function commandDisplay(command: CommandSummaryView): EntityDisplay {
  return {
    kind: 'command', id: command.id, icon: '›_', typeLabel: '执行命令',
    title: command.purpose || command.command || '命令记录',
    subtitle: command.command,
    statusLabel: command.status === 'running' ? '执行中' : command.timedOut ? '执行超时' : '已结束',
    statusTone: command.status === 'running' ? 'info' : command.timedOut || command.exitCode !== 0 ? 'danger' : 'success',
    facts: [
      { label: '退出码', value: command.exitCode === null ? '未知' : String(command.exitCode) },
      { label: '耗时', value: `${(command.durationMs / 1000).toFixed(1)} 秒` },
      { label: '时间', value: humanTime(command.startedAt) },
    ],
    actionLabel: '查看命令详情 →',
  }
}

export function agentDisplay(state: UiState, agent: AgentSpecView): EntityDisplay {
  const task = agent.currentTaskId === null ? undefined : state.tasks.get(agent.currentTaskId)
  return {
    kind: 'agent', id: agent.id, icon: '⬢', typeLabel: agentRoleDisplayLabel(state, agent),
    title: agent.name || '未命名成员', subtitle: task?.title ?? '当前没有任务',
    statusLabel: agent.status === 'running' ? '执行中' : agent.status === 'idle' ? '空闲' : agent.status === 'blocked' ? '阻塞' : '已离岗',
    statusTone: toneOfStatus[agent.status] ?? 'neutral',
    facts: [
      { label: '当前任务', value: task?.title ?? '当前没有任务' },
      { label: '模型', value: agent.modelTier || '跟随角色档位' },
      { label: '技能', value: agent.skills.length > 0 ? agent.skills.join('、') : '未配置' },
    ],
    actionLabel: '查看成员详情 →',
  }
}

export function boardDisplay(state: UiState, entry: BoardEntry): EntityDisplay {
  return {
    kind: 'board', id: entry.id, icon: '▤', typeLabel: BOARD_KIND_LABEL[entry.kind] ?? entry.kind,
    title: entry.summary || '未命名看板条目', subtitle: entry.detail || '暂无正文',
    statusLabel: entry.author.kind === 'human' ? '人类发言' : '协作记录',
    statusTone: entry.author.kind === 'human' ? 'human' : 'info',
    facts: [
      { label: '作者', value: entry.author.name || '未知' },
      { label: '时间', value: humanTime(entry.createdAt) },
      { label: '关联', value: `${entry.refs.taskIds.length + entry.refs.nodeIds.length + entry.refs.vulnIds.length} 项` },
    ],
    actionLabel: '查看看板详情 →',
  }
}

export function resolveEntity(state: UiState, kind: DisplayKind, id: string): EntityDisplay | null {
  switch (kind) {
    case 'asset': { const asset = state.assets.get(id); return asset === undefined ? null : assetDisplay(state, asset) }
    case 'edge': {
      const exploration = state.exploration?.edges.find((candidate) => candidate.id === id)
      if (exploration !== undefined) return edgeDisplay(state, exploration)
      const relation = state.edges.get(id)
      if (relation === undefined) return null
      const from = state.assets.get(relation.from)?.label || state.assets.get(relation.from)?.value || '未知起点'
      const to = state.assets.get(relation.to)?.label || state.assets.get(relation.to)?.value || '未知终点'
      return {
        kind: 'edge', id, icon: '↗', typeLabel: '资产关系', title: `${from} → ${to}`,
        subtitle: relation.label || relation.type, statusLabel: '已登记', statusTone: 'info',
        facts: [{ label: '关系', value: relation.type }, { label: '创建', value: humanTime(relation.createdAt) }],
        actionLabel: '查看关系详情 →',
      }
    }
    case 'task': { const task = state.tasks.get(id); return task === undefined ? null : taskDisplay(state, task) }
    case 'finding': { const finding = state.findings.get(id); return finding === undefined ? null : findingDisplay(state, finding) }
    case 'trace': { const trace = state.traces.find((candidate) => candidate.id === id); return trace === undefined ? null : traceDisplay(trace) }
    case 'command': { const command = state.commands?.get(id); return command === undefined ? null : commandDisplay(command) }
    case 'agent': { const agent = state.agents.get(id); return agent === undefined ? null : agentDisplay(state, agent) }
    case 'board': { const entry = state.board.find((candidate) => candidate.id === id); return entry === undefined ? null : boardDisplay(state, entry) }
  }
}

export function statusTextFor(kind: 'task' | 'finding' | 'edge' | 'agent', status: string): string {
  if (kind === 'task') return TASK_STATUS_LABEL[status] ?? status
  if (kind === 'edge') return EXPLORATION_STATUS_LABEL[status] ?? status
  return status
}

export { roleLabel }
