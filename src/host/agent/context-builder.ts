/**
 * Context builder: role whitelist, hard budget, mandatory content first.
 */

import type { Task } from '../../shared/entities.js'
import type { ServiceEnv } from '../services/types.js'
import { ROLE_CONTEXT_BUDGET, type ExecRole } from './roles.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import { VeneryError } from '../contracts/errors.js'
import { requireMission, taskAssetIds } from '../domain/queries.js'
import { actionDefinition } from '../domain/exploration.js'

export interface BuiltContext {
  text: string
  chars: number
  truncatedSections: string[]
  overBudget: boolean
}

interface ContextSection {
  name: string
  text: string
  /** 1 = mandatory, 5 = first to trim. */
  priority: number
}

export class ContextBuilder {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  build(input: {
    role: ExecRole
    rolePrompt: string
    task?: Task
    boardDigest: string
    memoryDigest: string
    traceDigest: string
  }): BuiltContext {
    const state = this.env.store.state
    const mission = requireMission(state)
    const budget = ROLE_CONTEXT_BUDGET[input.role]
    const operator = this.env.settings.get().operator
    const prompts = this.env.settings.get().prompts.templates
    const render = (template: string, variables: Record<string, string>): string => {
      if (template.trim().length === 0) return ''
      const unknown: string[] = []
      const output = template.replace(/\{\{([A-Za-z0-9_]+)\}\}/g, (_match, name: string) => {
        if (variables[name] === undefined) { unknown.push(name); return '' }
        return variables[name]
      })
      if (unknown.length > 0) throw new Error(`提示词占位符未定义：${[...new Set(unknown)].join('、')}`)
      return output
    }
    const mandatory: string[] = []
    const missionText = render(prompts.missionContext, {
      operatorName: operator.displayName,
      organization: operator.organization || '（未填写）',
      missionStatus: mission.status,
      goals: mission.goals.map((goal) => `${goal.status}:${goal.text}`).join('；') || '未设置',
      scope: operator.autoAuthorizeAll
        ? `全部授权（任务下发即授权；记录 scope: ${mission.scope.join(', ') || '未填写'}）`
        : mission.scope.join(', '),
      constraints: mission.constraints.map((constraint) => `[${constraint.type}] ${constraint.text}`).join('；') || '无',
      authorizationNote: operator.autoAuthorizeAll
        ? `全部授权已开启；总指挥下发的 Task 均视为已授权。${operator.authorizationNote}`
        : operator.authorizationNote,
    })
    if (missionText.length > 0) mandatory.push(missionText)
    if (input.task !== undefined) {
      const taskAssets = taskAssetIds(state, input.task).map((id) => {
        const asset = state.assets.get(id)
        return asset === undefined ? id : `${asset.kind}:${asset.value}#${asset.id}`
      })
      const edge = input.task.explorationEdgeId === null ? undefined : state.exploration?.edges.find((candidate) => candidate.id === input.task?.explorationEdgeId)
      const evidence = input.task.evidence
      const taskText = render(prompts.taskContext, {
        taskId: input.task.id, taskTitle: input.task.title, taskGoal: input.task.goal,
        taskAcceptance: input.task.acceptance, taskRole: canonicalSpecialistRole(input.task.role) ?? input.task.role,
        taskStatus: input.task.status, taskPriority: String(input.task.priority),
        dependsOn: input.task.dependsOn.join(', ') || '无',
        assetRefs: taskAssets.join(', ') || '无', edgeRefs: edge === undefined ? '无' : `${edge.action} ${edge.from}→${edge.to}`,
        maxSteps: String(input.task.budget.maxSteps), maxCommands: String(input.task.budget.maxCommands),
        maxMinutes: String(input.task.budget.maxMinutes),
        evidenceSummary: `commands=${evidence.commandIds.length}, nodes=${evidence.nodeIds.length}, vulns=${evidence.vulnIds.length}, paths=${evidence.paths.length}`,
        blockedReason: input.task.blockedReason ?? '无',
      })
      if (taskText.length > 0) mandatory.push(taskText)
    }
    if (input.role === 'qa') {
      const qaText = render(prompts.qaReview, { taskTitle: input.task?.title ?? '（未知）', evidenceSummary: input.task === undefined ? '（无证据摘要）' : `commands=${input.task.evidence.commandIds.length}, nodes=${input.task.evidence.nodeIds.length}, vulns=${input.task.evidence.vulnIds.length}, paths=${input.task.evidence.paths.length}`,
        taskAcceptance: input.task?.acceptance ?? '（未知）' })
      if (qaText.length > 0) mandatory.push(qaText)
    }
    const sections: ContextSection[] = [
      { name: 'mandatory', text: mandatory.join('\n\n'), priority: 1 },
      { name: 'board', text: render(prompts.boardContext, { content: truncate(input.boardDigest, 8000, input.role === 'commander' || input.role === 'staff' ? 8000 : 4000) }), priority: 2 },
      { name: 'assets', text: render(prompts.assetContext, { content: this.assetDigest(input.role, input.task, 6000) }), priority: 2 },
      { name: 'exploration', text: render(prompts.explorationContext, { content: this.explorationDigest(input.role, input.task, 4000) }), priority: 3 },
      { name: 'traces', text: render(prompts.traceContext, { content: truncate(input.traceDigest, 4000, 4000) }), priority: 4 },
      { name: 'memory', text: render(prompts.memoryContext, { content: truncate(input.memoryDigest, 4000, 4000) }), priority: 5 },
    ]
    const mandatoryChars = sections[0]?.text.length ?? 0
    if (mandatoryChars > budget) {
      throw new VeneryError('CONTEXT_OVER_BUDGET', '强制上下文超过硬上限，任务已暂停', {
        budget,
        mandatoryChars,
        role: input.role,
      })
    }
    const kept = [...sections]
    const truncatedSections: string[] = []
    let total = kept.reduce((sum, section) => sum + section.text.length, 0)
    let attempts = 0
    while (total > budget && attempts < 20) {
      attempts++
      const trimmable = kept.filter((section) => section.priority > 1).sort((a, b) => b.priority - a.priority || b.text.length - a.text.length)
      const victim = trimmable[0]
      if (victim === undefined) break
      kept.splice(kept.indexOf(victim), 1)
      truncatedSections.push(victim.name)
      total -= victim.text.length
    }
    const text = kept.map((section) => section.text).join('\n\n')
    if (text.length > budget) {
      throw new VeneryError('CONTEXT_OVER_BUDGET', '上下文裁剪后仍超过硬上限', { budget, chars: text.length })
    }
    return { text, chars: text.length, truncatedSections, overBudget: false }
  }

  private assetDigest(role: ExecRole, task: Task | undefined, maxChars: number): string {
    const state = this.env.store.state
    if (role === 'specialist' || role === 'qa') {
      const ids = new Set(task === undefined ? [] : taskAssetIds(state, task))
      if (role === 'qa') for (const id of task?.evidence.nodeIds ?? []) ids.add(id)
      for (const edge of state.assetEdges.values()) {
        if (ids.has(edge.from)) ids.add(edge.to)
        if (ids.has(edge.to)) ids.add(edge.from)
      }
      const lines: string[] = []
      for (const id of ids) {
        const asset = state.assets.get(id)
        if (asset === undefined) continue
        lines.push(`- ${asset.id} [${asset.kind}] ${asset.value}${asset.label.length > 0 ? `（${asset.label}）` : ''}`)
        if (lines.join('\n').length > maxChars) break
      }
      return lines.length === 0 ? '（当前 Task 无关联资产）' : lines.join('\n')
    }
    const counts = new Map<string, number>()
    for (const asset of state.assets.values()) counts.set(asset.kind, (counts.get(asset.kind) ?? 0) + 1)
    const summary = [...counts.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([kind, count]) => `${kind}=${count}`).join(', ')
    const recent = [...state.assets.values()].sort((a, b) => b.updatedAt - a.updatedAt).slice(0, 40)
      .map((asset) => `- [${asset.kind}] ${asset.value}`)
    return truncate(`总量：${summary || '空'}\n最近资产：\n${recent.join('\n')}`, maxChars, maxChars)
  }

  private explorationDigest(role: ExecRole, task: Task | undefined, maxChars: number): string {
    const exploration = this.env.store.state.exploration
    if (exploration === null) return '（探索图未建立）'
    if (role === 'specialist') {
      const edgeId = task?.explorationEdgeId ?? null
      const edge = edgeId === null ? undefined : exploration.edges.find((candidate) => candidate.id === edgeId)
      if (edge === undefined) return '（当前 Task 无探索边）'
      return [
        `边：${edge.id} ${edge.action} ${edge.from} → edge role=${edge.role} risk=${edge.risk} cost=${edge.cost}`,
        `动作定义：${edge.action} label=${actionDefinition(edge.action)?.label ?? edge.label}`,
        `路径：${exploration.bestPath.join(' → ') || '无'}`,
      ].join('\n')
    }
    const top = exploration.frontier.slice(0, 10)
      .map((id) => exploration.edges.find((edge) => edge.id === id))
      .filter((edge): edge is NonNullable<typeof edge> => edge !== undefined)
      .map((edge) => `- ${edge.action}@${edge.from} utility=${edge.utility.toFixed(2)} risk=${edge.risk} cost=${edge.cost}`)
    return truncate([
      `目标：${exploration.goal.text}（${exploration.goal.status}）`,
      `frontier=${exploration.frontier.length} candidate=${exploration.edges.filter((edge) => edge.status === 'candidate').length} active=${exploration.edges.filter((edge) => edge.status === 'active').length}`,
      `前沿前 10：\n${top.join('\n') || '（空）'}`,
      `bestPath：${exploration.bestPath.join(' → ') || '无'}`,
      `终止：${exploration.termination ?? '未终止'}`,
    ].join('\n'), maxChars, maxChars)
  }
}

function truncate(text: string, limit: number, preferred: number): string {
  const cap = Math.min(limit, preferred)
  if (text.length <= cap) return text
  return `${text.slice(0, cap - 1)}…`
}
