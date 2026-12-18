/** Chinese labels for internal enums that must never leak raw onto the cockpit UI. */

import { ASSET_KIND_COLOR, EXPLORATION_STATUS_COLOR } from './theme.js'

export { ASSET_KIND_COLOR, EXPLORATION_STATUS_COLOR }

export const ASSET_ICON: Record<string, string> = {
  root: '◎', domain: '◈', ip: '⬡', cidr: '▦', service: '⚙', url: '↗', endpoint: '⌁',
  tech: '▤', cert: '✦', finding: '⚠', asset: '◆', action: '⚡', task: '▣',
}

export const ASSET_KIND_LABEL: Record<string, string> = {
  root: '根', domain: '域名', ip: 'IP', cidr: '网段', service: '服务', url: 'URL',
  endpoint: '端点', tech: '指纹', cert: '证书', finding: '漏洞', asset: '资产', task: '任务节点',
}

export const EXPLORATION_STATUS_LABEL: Record<string, string> = {
  known: '已知', candidate: '候选', active: '执行中', dead: '死路', blocked: '阻断',
}

export const TASK_STATUS_LABEL: Record<string, string> = {
  proposed: '待批准', approved: '已批准', ready: '待领取', running: '执行中',
  review: '待验收', passed: '已通过', failed: '失败', blocked: '阻塞', canceled: '已取消',
}

export const ROLE_LABEL: Record<string, string> = {
  human: '人类', commander: '总指挥', staff: '参谋', specialist: '专员', qa: 'QA', system: '系统',
  recon: '信息收集', vuln: '漏洞探测', exploit: '漏洞利用', reverse: '逆向审计',
  privesc: '内网提权', lateral: '内网横向', report: '报告产出',
  web: '漏洞探测', scout: '信息收集', audit: '逆向审计', privilege: '内网提权', pivot: '内网横向',
}

export const BOARD_KIND_LABEL: Record<string, string> = {
  plan: '计划', decision: '决策', finding: '发现', fact: '事实', technique: '技巧',
  blocker: '阻塞', handoff: '交接', question: '问题', answer: '回答', meeting: '会议', note: '备注',
}

export const TERMINATION_LABEL: Record<string, string> = {
  goal_reached: '目标达成', frontier_empty: '前沿为空', budget_exhausted: '预算耗尽',
  deadline: '到达截止时间', authorization_blocked: '授权阻断', risk_blocked: '风险上限', human_stop: '人类停止',
}

export const AUTOMATION_EVENT_LABEL: Record<string, string> = {
  'node.created': '资产新增', 'node.updated': '资产更新', 'vuln.created': '漏洞新增',
  'command.finished': '命令完成', 'interval.tick': '定时触发',
}

export const TIER_LABEL: Record<string, string> = {
  '': '跟随 DSH', deep: '深度', fast: '快速', vision: '视觉', dsh: 'DSH 默认',
}

export const SEVERITY_LABEL: Record<string, string> = {
  critical: '严重', high: '高危', medium: '中危', low: '低危', info: '信息',
}

export const TRACE_KIND_LABEL: Record<string, string> = {
  decision: '决策', execution: '执行', discovery: '发现', qa: '验收', exception: '异常', system: '系统',
}

export const REF_LABEL: Record<string, string> = {
  task: '任务', asset: '节点', vuln: '漏洞', command: '命令', edge: '探索边', trace: '轨迹',
}

export function roleLabel(role: string): string {
  return ROLE_LABEL[role] ?? role
}

export function assetKindLabel(kind: string): string {
  return ASSET_KIND_LABEL[kind] ?? kind
}

export function explorationStatusLabel(status: string): string {
  return EXPLORATION_STATUS_LABEL[status] ?? status
}
