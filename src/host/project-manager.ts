/** Project lifecycle: creation, selection, deletion, and session ownership. */

import type { Actor, ProjectId, ProjectSummary, Task } from '../shared/entities.js'
import type { DshContext } from './contracts/dsh.js'
import type { PluginConfig } from './contracts/config.js'
import type { Clock, IdGenerator } from './contracts/ids.js'
import type { ProjectRegistry, ProjectRecord } from './storage/project-registry.js'
import type { SettingsStore } from './storage/settings-store.js'
import { MissionStore } from './storage/mission-store.js'
import { ProjectSession } from './project-session.js'
import type { AgentRunner } from './agent/adapter.js'
import { ProjectionHub } from './http/sse.js'
import { DEFAULT_PROJECT_GOAL } from './constants.js'
import { CORE_AGENT_DEFS } from './agent/roles.js'
import { makeTask } from './services/task-factory.js'
import { createInitialExploration } from './domain/exploration.js'
import { SCHEMA_VERSION } from '../shared/entities.js'
import { asAppError, conflict, forbidden, validation } from './contracts/errors.js'
import { ensureDir } from './storage/util.js'
import { WECHAT_HELP } from './wechat/wechat-help.js'
import { capabilitiesOf } from './contracts/permissions.js'

const ENVIRONMENT_TASK_TITLE = '环境初始化：探测本机、DSH、Docker 与技能工具'
const ENVIRONMENT_TASK_GOAL = '在派发任何目标任务前探测当前执行环境：宿主/DSH、Docker/沙箱、已装工具、技能来源与能力缺口，生成全局环境清单并写入记忆。'
const ENVIRONMENT_TASK_ACCEPTANCE = '调用 venery_environment_probe 和 venery_environment_declare，提交有效的全局环境清单（执行后端、沙箱、工具、技能、能力、安装策略、缺口）和 memoryId/commandId；不得扫描目标。'
const ENVIRONMENT_TASK_PROMPT = `## 环境初始化首任务

你是本轮 Mission 的**环境专员**，第一个任务必须在任何目标侦察之前完成。

1. 调用 venery_environment_probe，获取并保存当前环境清单。
2. 检查执行后端（host / dsh-sandbox / docker）、Docker 可用性、沙箱状态、工具、技能、能力和安装策略。
3. 如果清单提示 Docker 后端但沙箱尚未就绪，按允许的策略准备任务沙箱；不要扫描目标。
4. 如果环境能力缺失且允许安装/生成，优先安装或生成所需工具；宿主系统级安装需遵守 allowHostInstall 和审批策略。
5. 再次 probe 刷新清单，然后调用 venery_environment_declare 写入全局声明和记忆。
6. 用 venery_task_submit 提交环境清单版本、memoryId 和探测 commandId。
7. 不登记漏洞、不执行目标扫描、不越出安装策略。`

export interface ProjectManagerOptions {
  ctx?: DshContext
  runner?: AgentRunner
  config: PluginConfig
  clock: Clock
  ids: IdGenerator
  registry: ProjectRegistry
  settings: SettingsStore
  wechat?: import('./wechat/wechat-bridge.js').WeChatBridge
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
  /** Product default is true; test harnesses can disable the environment first task for unrelated suites. */
  environmentBootstrap?: boolean
}

export class ProjectManager {
  private readonly options: ProjectManagerOptions
  private readonly sessions = new Map<string, ProjectSession>()
  private selected: string | null = null
  private lastWechatClaim = 0
  private disposed = false

  constructor(options: ProjectManagerOptions) {
    this.options = options
  }

  get registry(): ProjectRegistry {
    return this.options.registry
  }

  get settings(): SettingsStore {
    return this.options.settings
  }

  /** The single project this browser session has selected; cross-project requests are refused. */
  selectedProjectId(): string | null {
    return this.selected
  }

  /** Route WeChat text. All commands are Chinese; normal text goes to the WeChat current project's commander. */
  async handleWeChatMessage(text: string, messageId: string, userId = ''): Promise<{ delivered: boolean; reply?: string }> {
    const projects = this.list()
    const normalized = text.trim()
    const help = WECHAT_HELP
    if (normalized === '/' || normalized === '/help') return { delivered: true, reply: help }
    if (normalized === '/create') {
      return { delivered: true, reply: '用法：/create 项目名 授权范围\n例如：/create cnvd cnvd.org.cn\n多个授权范围用逗号或空格分隔：/create demo example.com, 192.0.2.0/24' }
    }
    if (normalized.startsWith('/create ')) {
      const raw = normalized.slice('/create '.length).trim()
      const quoted = /^"([^"]+)"\s+([\s\S]+)$/.exec(raw)
      const parts = quoted === null ? /^(\S+)\s+([\s\S]+)$/.exec(raw) : null
      const name = quoted !== null ? (quoted[1] ?? '') : (parts?.[1] ?? '')
      const scopeText = quoted !== null ? (quoted[2] ?? '') : (parts?.[2] ?? '')
      const scope = scopeText.split(/[\s,，]+/).map((item) => item.trim()).filter(Boolean)
      if (name.length === 0 || scope.length === 0) return { delivered: true, reply: '用法：/create 项目名 授权范围\n例如：/create cnvd cnvd.org.cn' }
      try {
        const created = await this.createProject({ kind: 'human', id: 'wechat', name: '微信', projectId: '' }, { name, scope })
        await this.options.settings.update((current) => { current.wechat = { ...current.wechat, projectId: created.project.id } })
        return { delivered: true, reply: `项目已创建：${created.project.name}\n授权范围：${created.project.scope.join(', ')}\n\n已设为微信当前项目。直接发消息即可与该项目总指挥对话。` }
      } catch (error) {
        return { delivered: true, reply: `创建失败：${asAppError(error).message}` }
      }
    }
    if (normalized === '/project' || normalized === '/query') {
      if (projects.length === 0) return { delivered: true, reply: '还没有项目。\n\n可用 /create 项目名 授权范围 创建，例如：/create cnvd cnvd.org.cn' }
      const selected = this.wechatProject()?.id
      return { delivered: true, reply: ['项目列表', '', ...projects.map((project, index) => `${index + 1}. ${project.name} · 授权范围：${project.scope.join(', ')}${project.id === selected ? '  ← 微信当前' : ''}`), '', '用 /project 序号 或 /project 项目名 切换'].join('\n') }
    }
    if (normalized === '/current') {
      const project = this.wechatProject()
      if (project === undefined) return { delivered: true, reply: projects.length === 0 ? '还没有项目。\n\n可用 /create 项目名 授权范围 创建。' : '微信当前未选择项目。\n\n发送 /project 查看列表，再用 /project 序号 或 /project 项目名 选择。' }
      return { delivered: true, reply: `微信当前项目：${project.name}\n授权范围：${project.scope.join(', ') || '（空）'}\n\n直接发消息会发给该项目的总指挥。` }
    }
    if (normalized.startsWith('/project ')) {
      const arg = normalized.slice('/project '.length).trim()
      const project = this.resolveWeChatProject(projects, arg)
      if (project === undefined) return { delivered: true, reply: `找不到项目：${arg}\n\n发送 /project 查看列表。` }
      await this.options.settings.update((current) => { current.wechat = { ...current.wechat, projectId: project.id } })
      return { delivered: true, reply: `已切换到项目：${project.name}\n\n之后直接发消息会发给该项目的总指挥。` }
    }
    if (normalized.startsWith('/chat ')) {
      const raw = normalized.slice('/chat '.length).trim()
      const match = /^(\S+)\s+([\s\S]+)$/.exec(raw)
      if (match === null) return { delivered: true, reply: '用法：/chat 项目序号 内容\n或：/chat 项目名 内容' }
      const project = this.resolveWeChatProject(projects, match[1] ?? '')
      if (project === undefined) return { delivered: true, reply: `找不到项目：${match[1]}。\n\n发送 /project 查看列表。` }
      const content = (match[2] ?? '').trim()
      if (content.length === 0) return { delivered: true, reply: '内容不能为空。' }
      try {
        const session = await this.sessionFor(project.id)
        const delivered = await session.receiveHumanMessage(content, `${messageId}:${project.id}`, userId)
        return { delivered, ...(delivered ? { reply: `已发送给项目 ${project.name} 的总指挥。` } : { reply: '发送失败，请检查项目状态。' }) }
      } catch (error) {
        return { delivered: true, reply: `发送失败：${asAppError(error).message}` }
      }
    }
    const project = this.wechatProject()
    if (project === undefined) {
      return { delivered: false, reply: projects.length === 0 ? '还没有项目。\n\n可用 /create 项目名 授权范围 创建。' : '微信当前未选择项目。\n\n发送 /project 查看列表，再用 /project 序号 或 /project 项目名 选择。' }
    }
    try {
      const session = await this.sessionFor(project.id)
      return { delivered: await session.receiveHumanMessage(normalized, `${messageId}:${project.id}`, userId) }
    } catch (error) {
      return { delivered: false, reply: `项目 ${project.name} 当前不可用：${asAppError(error).message}` }
    }
  }

  private wechatProject(): import('../shared/entities.js').ProjectSummary | undefined {
    const projects = this.list()
    const stored = this.options.settings.get().wechat.projectId
    if (stored.length > 0) {
      const found = projects.find((project) => project.id === stored)
      if (found !== undefined) return found
    }
    if (this.selected !== null) {
      const selected = projects.find((project) => project.id === this.selected)
      if (selected !== undefined) return selected
    }
    if (projects.length === 1) return projects[0]
    return undefined
  }

  private resolveWeChatProject(projects: import('../shared/entities.js').ProjectSummary[], arg: string): import('../shared/entities.js').ProjectSummary | undefined {
    const value = arg.trim()
    if (/^\d+$/.test(value)) return projects[Number(value) - 1]
    const wanted = value.toLowerCase()
    return projects.find((project) => project.id.toLowerCase() === wanted || project.name.trim().toLowerCase() === wanted)
  }

  /** Let the DSH Web process that is actually viewing a project take over the WeChat bridge lock. */
  claimWeChatBridge(): void {
    const now = Date.now()
    if (now - this.lastWechatClaim < 5000) return
    this.lastWechatClaim = now
    void this.options.wechat?.claim()
  }

  selectProject(projectId: string): void {
    this.options.registry.require(projectId)
    this.selected = projectId
    void this.options.settings.update((current) => { current.wechat = { ...current.wechat, projectId } }).catch(() => undefined)
    this.claimWeChatBridge()
  }

  async init(): Promise<void> {
    await this.options.registry.init()
    await this.options.settings.load()
    await this.finishInterruptedCleanup()
    this.options.log('info', 'venery project registry ready', {
      root: this.options.config.root,
      projects: this.options.registry.list().length,
    })
  }

  list(): ProjectSummary[] {
    return this.options.registry.list()
  }

  requireProject(projectId: string): ProjectRecord {
    return this.options.registry.require(projectId)
  }

  async createProject(actor: Actor, payload: { name: string; scope: string[] }): Promise<{ project: ProjectSummary; missionId: string; eventSeq: number }> {
    if (this.disposed) throw conflict('插件正在销毁')
    if (actor.kind !== 'human') throw forbidden('只有人类可以创建项目')
    if (!capabilitiesOf(actor.kind).includes('project.create')) throw forbidden('无权限创建项目')
    const name = payload.name.trim()
    const scope = [...new Set(payload.scope.map((entry) => entry.trim()).filter((entry) => entry.length > 0))]
    if (name.length === 0) throw validation('项目名不能为空')
    if (scope.length === 0) throw validation('scope 不能为空')
    const existing = this.options.registry.list().find((project) => project.name === name)
    if (existing !== undefined) throw conflict(`项目名已存在：${name}`, { projectId: existing.id })

    const identity = this.options.registry.newIdentity()
    const projectId = identity.projectId
    const missionId = identity.missionId
    const now = identity.now
    const projectDir = this.options.registry.projectDir(projectId)
    await ensureDir(projectDir)
    const paths = this.options.registry.pathsFor(projectId, missionId)
    const store = new MissionStore({
      projectId,
      missionId,
      paths,
      clock: this.options.clock,
      ids: this.options.ids,
      snapshotEvery: 100,
    })
    await store.open()
    const actorBound: Actor = { kind: 'human', id: actor.id, name: actor.name, projectId, missionId }
    const rootAssetId = this.options.ids.asset()
    const explorationSettings = this.settings.get().exploration
    const exploration = createInitialExploration({
      scope,
      now,
      budget: {
        maxSteps: 500,
        maxMinutes: 1440,
        maxCommands: 2000,
        maxTokens: explorationSettings.unlimitedTokens ? 0 : explorationSettings.tokenBudget,
      },
    })
    // No preset actions: the graph stays at the root until a plan defines tasks.
    const indexedExploration = {
      ...exploration,
      nodes: exploration.nodes.map((node) => ({ ...node, assetId: rootAssetId })),
      edges: [],
      frontier: [],
    }
    const bootstrap = this.options.environmentBootstrap !== false
    const events: Parameters<MissionStore['append']>[0] = [
      {
        type: 'project.created',
        payload: {
          project: {
            id: projectId,
            name,
            scope,
            createdAt: now,
            active: true,
            activeMissionId: missionId,
            deletedAt: null,
            schemaVersion: SCHEMA_VERSION,
          },
        },
        actor: actorBound,
      },
      {
        type: 'mission.created',
        payload: {
          mission: {
            id: missionId,
            projectId,
            name,
            scope,
            goals: [{ id: 'g_default', text: DEFAULT_PROJECT_GOAL.text, condition: DEFAULT_PROJECT_GOAL.condition, status: 'open' }],
            constraints: [],
            status: bootstrap ? 'bootstrapping' : 'planning',
            planId: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        actor: actorBound,
      },
      ...(!bootstrap ? [] : (() => {
        const nowTask = now
        const task: Task = makeTask({
          id: this.options.ids.task(),
          missionId,
          planId: null,
          title: ENVIRONMENT_TASK_TITLE,
          goal: ENVIRONMENT_TASK_GOAL,
          acceptance: ENVIRONMENT_TASK_ACCEPTANCE,
          role: 'recon',
          dependsOn: [],
          assetIds: [],
          status: 'approved',
          explorationEdgeId: null,
          agent: { name: '环境专员', prompt: ENVIRONMENT_TASK_PROMPT, skills: ['venery-core-environment'], mcp: [], tier: '', systemRole: 'environment' },
          priority: 100,
          budget: {
            maxSteps: this.settings.get().agents.maxStepsPerSpecialist,
            maxMinutes: this.settings.get().agents.maxMinutesPerSpecialist,
            maxCommands: this.settings.get().agents.maxCommandsPerSpecialist,
            maxTokens: this.settings.get().agents.maxTokensPerSpecialist,
          },
          createdBy: 'environment',
          reworkOf: null,
          reworkDepth: 0,
          automationDepth: 0,
          ruleId: null,
          now: nowTask,
        })
        return [
          { type: 'task.created' as const, payload: { task }, actor: actorBound },
          { type: 'task.ready' as const, payload: { taskId: task.id }, actor: actorBound },
        ]
      })()),
      {
        type: 'node.created',
        payload: {
          asset: {
            id: rootAssetId,
            kind: 'root',
            value: scope[0] ?? name,
            label: name,
            tech: [],
            tags: [],
            note: '项目根节点',
            commandId: '',
            commandIds: [],
            createdAt: now,
            updatedAt: now,
          },
        },
        actor: actorBound,
      },
      ...CORE_AGENT_DEFS.map((definition) => ({
        type: 'agent.upserted' as const,
        payload: {
          agent: {
            id: this.options.ids.agent(definition.role),
            role: definition.role,
            name: definition.name,
            status: 'idle' as const,
            modelTier: '',
            skills: [],
            mcp: [],
            prompt: definition.prompt,
            currentTaskId: null,
            lastTaskId: null,
            core: true,
            currentRunId: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        actor: actorBound,
      })),
      {
        type: 'exploration.updated',
        payload: { exploration: indexedExploration },
        actor: actorBound,
      },
    ]
    try {
      await store.append(events)
      await store.snapshot()
    } finally {
      await store.close()
    }
    await this.options.registry.add({
      id: projectId,
      name,
      scope,
      activeMissionId: missionId,
      createdAt: now,
      deletedAt: null,
    })
    this.options.log('info', 'project created', { projectId, missionId, name })
    this.selected = projectId
    return {
      eventSeq: store.seq,
      project: {
        id: projectId,
        name,
        scope,
        active: true,
        activeMissionId: missionId,
        createdAt: now,
        deletedAt: null,
      },
      missionId,
    }
  }

  async sessionFor(projectId: string): Promise<ProjectSession> {
    if (this.disposed) throw conflict('插件正在销毁')
    const cached = this.sessions.get(projectId)
    if (cached !== undefined && !cached.isDisposed()) return cached
    const record = this.options.registry.require(projectId)
    if (this.options.registry.isTombstoned(projectId)) throw conflict('项目已删除')
    if (record.activeMissionId === null) throw conflict('项目缺少 active Mission')
    const session = new ProjectSession({
      ...(this.options.ctx === undefined ? {} : { ctx: this.options.ctx }),
      ...(this.options.runner === undefined ? {} : { runner: this.options.runner }),
      ...(this.options.wechat === undefined ? {} : { wechat: this.options.wechat }),
      config: this.options.config,
      clock: this.options.clock,
      ids: this.options.ids,
      registry: this.options.registry,
      settings: this.options.settings,
      record,
      log: this.options.log,
    })
    try {
      await session.open()
    } catch (error) {
      await session.dispose().catch(() => undefined)
      throw error
    }
    this.sessions.set(projectId, session)
    return session
  }

  async deleteProject(actor: Actor, projectId: string): Promise<{ deleted: boolean }> {
    if (actor.kind !== 'human') throw forbidden('只有人类可以删除项目')
    const record = this.options.registry.require(projectId)
    // Tombstone first: crash recovery must never touch a project that was not marked deleted.
    await this.options.registry.markDeleted(projectId)
    await this.options.registry.writeCleanupProgress(projectId, 'marked')
    const session = this.sessions.get(projectId)
    if (session !== undefined && session.store.isOpen) {
      try {
        await session.store.append([{
          type: 'project.deleted',
          payload: { projectId, deletedAt: this.options.clock.now() },
          actor,
        }])
      } catch {
        // The tombstone already prevents access; cleanup continues even if the audit event fails.
      }
    }
    if (session !== undefined) {
      await session.dispose()
      this.sessions.delete(projectId)
    }
    await this.options.registry.writeCleanupProgress(projectId, 'removing')
    await this.options.registry.removeProjectData(projectId)
    await this.options.registry.forget(projectId)
    await this.options.registry.clearCleanupProgress()
    if (this.selected === projectId) this.selected = null
    this.options.log('info', 'project deleted', { projectId, name: record.name })
    return { deleted: true }
  }

  private async finishInterruptedCleanup(): Promise<void> {
    const progress = await this.options.registry.readCleanupProgress()
    if (progress === null) return
    if (!this.options.registry.isTombstoned(progress.projectId)) {
      this.options.log('warn', 'ignored cleanup marker without tombstone', { projectId: progress.projectId })
      await this.options.registry.clearCleanupProgress()
      return
    }
    try {
      await this.options.registry.removeProjectData(progress.projectId)
      await this.options.registry.forget(progress.projectId)
      await this.options.registry.clearCleanupProgress()
      this.options.log('warn', 'resumed interrupted project cleanup', { projectId: progress.projectId })
    } catch (error) {
      this.options.log('error', 'interrupted cleanup failed again', { error: String(error) })
    }
  }

  /** SSE stats across sessions (diagnostics). */
  sessionStats(): Array<{ projectId: string; hub: ReturnType<ProjectionHub['stats']>; runs: { specialists: number; qa: number } }> {
    return [...this.sessions.entries()].map(([projectId, session]) => ({
      projectId,
      hub: session.hub.stats(),
      runs: session.runningRuns(),
    }))
  }

  async disposeAll(): Promise<void> {
    this.disposed = true
    for (const [projectId, session] of [...this.sessions.entries()]) {
      try {
        await session.dispose()
      } catch (error) {
        this.options.log('warn', 'session dispose failed', { projectId, error: String(error) })
      }
      this.sessions.delete(projectId)
    }
    await this.options.settings.flush()
  }

  openSessionCount(): number {
    return this.sessions.size
  }

  projectIdOf(session: ProjectSession): ProjectId {
    return session.projectId
  }
}
