/**
 * Human-readable trace text for every write command. Pure and secret-free.
 */

import type { Actor, BoardAuthor, Trace, TraceKind } from '../../shared/entities.js'

interface CommandTraceText {
  kind: TraceKind
  title: string
}

const BASE: Record<string, CommandTraceText> = {
  'project.create': { kind: 'decision', title: '创建项目' },
  'project.setScope': { kind: 'decision', title: '修改授权范围' },
  'project.delete': { kind: 'decision', title: '删除项目' },
  'mission.updateGoal': { kind: 'decision', title: '更新目标' },
  'mission.close': { kind: 'decision', title: '收尾 Mission' },
  'plan.propose': { kind: 'decision', title: '提出计划' },
  'plan.write': { kind: 'decision', title: '提交计划' },
  'plan.supersede': { kind: 'decision', title: '废止计划' },
  'plan.approve': { kind: 'decision', title: '批准计划' },
  'task.create': { kind: 'decision', title: '创建 Task' },
  'task.approve': { kind: 'decision', title: '批准 Task' },
  'task.assign': { kind: 'execution', title: '派发 Task' },
  'task.ready': { kind: 'decision', title: 'Task 进入队列' },
  'task.submit': { kind: 'execution', title: '提交 Task 证据' },
  'task.block': { kind: 'exception', title: '阻塞 Task' },
  'task.reopen': { kind: 'decision', title: '重开 Task' },
  'task.cancel': { kind: 'exception', title: '取消 Task' },
  'task.qaAccept': { kind: 'qa', title: 'QA 通过' },
  'task.qaReject': { kind: 'qa', title: 'QA 驳回' },
  'task.qaAttempt': { kind: 'exception', title: 'QA 无结论' },
  'task.qa_attempt': { kind: 'exception', title: 'QA 无结论' },
  'task.failed': { kind: 'exception', title: '标记 Task 失败' },
  'task.bind_exploration': { kind: 'decision', title: '绑定探索边' },
  'task.evidence': { kind: 'decision', title: '读取证据' },
  'asset.upsert': { kind: 'discovery', title: '登记资产' },
  'asset.archive': { kind: 'decision', title: '归档资产' },
  'asset.link': { kind: 'discovery', title: '登记关系' },
  'graph.delete': { kind: 'decision', title: '删除资产' },
  'finding.upsert': { kind: 'discovery', title: '登记漏洞' },
  'finding.updateStatus': { kind: 'qa', title: '更新漏洞状态' },
  'board.post': { kind: 'decision', title: '写看板' },
  'memory.add': { kind: 'decision', title: '写入记忆' },
  'memory.update': { kind: 'decision', title: '更新记忆' },
  'memory.remove': { kind: 'decision', title: '删除记忆' },
  'trace.record': { kind: 'system', title: '写入轨迹' },
  'meeting.convene': { kind: 'decision', title: '召开会议' },
  'meeting.brief': { kind: 'decision', title: '会议简报' },
  'meeting.close': { kind: 'decision', title: '关闭会议' },
  'meeting.phase': { kind: 'decision', title: '更新会议阶段' },
  'exploration.next': { kind: 'decision', title: '选择探索前沿' },
  'exploration.account': { kind: 'system', title: '记录探索预算' },
  'exploration.goal': { kind: 'decision', title: '更新探索目标' },
  'exploration.reopen': { kind: 'decision', title: '重开探索边' },
  'exploration.refresh': { kind: 'system', title: '更新探索图' },
  'exploration.mark': { kind: 'discovery', title: '标记探索边' },
  'exploration.finish': { kind: 'decision', title: '探索终止' },
  'runtime.pause': { kind: 'exception', title: '暂停团队' },
  'runtime.resume': { kind: 'decision', title: '继续团队' },
  'runtime.deadline': { kind: 'decision', title: '设置截止时间' },
  'recovery.update': { kind: 'system', title: '更新恢复守卫' },
  'recovery.answer': { kind: 'decision', title: '总指挥恢复检查' },
  'agent.upsert': { kind: 'system', title: '登记 Agent' },
  'agent.stop': { kind: 'decision', title: '停止 Agent' },
  'agent.run.complete': { kind: 'system', title: 'Agent 完成' },
  'chat.send': { kind: 'decision', title: '人类指令' },
  'chat.stop': { kind: 'exception', title: '停止总指挥' },
  'chat.clear': { kind: 'decision', title: '清空对话' },
  'automation.fire': { kind: 'decision', title: '自动化创建 Task' },
  'automation.seat': { kind: 'decision', title: '自动化唤醒核心席位' },
  'command.run': { kind: 'execution', title: '执行命令' },
  'config.set': { kind: 'decision', title: '修改设置' },
  'automation.upsert': { kind: 'decision', title: '保存自动化规则' },
  'automation.remove': { kind: 'decision', title: '删除自动化规则' },
  'automation.toggle': { kind: 'decision', title: '切换自动化规则' },
  'handoff.write': { kind: 'decision', title: '写交接' },
  'report.write': { kind: 'execution', title: '写入报告' },
  'board.compact': { kind: 'decision', title: '压缩看板' },
  'mcp.service.apply': { kind: 'decision', title: '应用 MCP 配置' },
  'mcp.service.restart': { kind: 'decision', title: '重启 MCP 服务' },
}

const SENSITIVE_KEYS = new Set(['prompt', 'content', 'detail', 'password', 'token', 'apiKey', 'secret'])

export function traceTextForOp(op: string): CommandTraceText {
  return BASE[op] ?? { kind: 'system', title: op }
}

export function actorDisplay(actor: Actor): string {
  switch (actor.kind) {
    case 'human': return '人类'
    case 'commander': return `总指挥 ${actor.name}`
    case 'staff': return `参谋 ${actor.name}`
    case 'specialist': return `专员 ${actor.name}`
    case 'qa': return `QA ${actor.name}`
    case 'system': return '系统'
  }
}

/** Short, redacted summary of a command payload for the trace body. */
export function summarizePayload(payload: unknown): string {
  if (typeof payload !== 'object' || payload === null) return ''
  const parts: string[] = []
  for (const [key, value] of Object.entries(payload as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key)) {
      parts.push(`${key}=<已省略>`)
      continue
    }
    let text: string
    if (typeof value === 'string') text = value
    else if (typeof value === 'number' || typeof value === 'boolean') text = String(value)
    else if (Array.isArray(value)) text = `${value.length} 项`
    else if (value !== null && typeof value === 'object') text = '对象'
    else continue
    if (text.length > 160) text = `${text.slice(0, 157)}…`
    parts.push(`${key}=${text}`)
  }
  return parts.join('; ')
}

export function buildCommandTrace(input: {
  traceId: string
  missionId: string
  actor: Actor
  op: string
  payload: unknown
  data: unknown
  now: number
}): Trace {
  const text = traceTextForOp(input.op)
  const author: BoardAuthor = { kind: input.actor.kind, name: input.actor.name }
  if (input.actor.kind !== 'human' && input.actor.kind !== 'system') author.agentId = input.actor.id
  const summary = summarizePayload(input.payload)
  const result = summarizePayload(input.data)
  const detail = [summary, result.length > 0 ? `结果：${result}` : ''].filter((part) => part.length > 0).join('\n')
  const trace: Trace = {
    id: input.traceId,
    missionId: input.missionId,
    kind: text.kind,
    actor: author,
    title: `${text.title}（${input.op}）`,
    detail,
    refs: {},
    ts: input.now,
  }
  if (input.actor.taskId !== undefined) trace.taskId = input.actor.taskId
  return trace
}
