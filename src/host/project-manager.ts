/** Project lifecycle: creation, selection, deletion, and session ownership. */

import type { Actor, ProjectId, ProjectSummary } from '../shared/entities.js'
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
import { createInitialExploration } from './domain/exploration.js'
import { SCHEMA_VERSION } from '../shared/entities.js'
import { conflict, forbidden, validation } from './contracts/errors.js'
import { ensureDir } from './storage/util.js'
import { capabilitiesOf } from './contracts/permissions.js'

export interface ProjectManagerOptions {
  ctx?: DshContext
  runner?: AgentRunner
  config: PluginConfig
  clock: Clock
  ids: IdGenerator
  registry: ProjectRegistry
  settings: SettingsStore
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
}

export class ProjectManager {
  private readonly options: ProjectManagerOptions
  private readonly sessions = new Map<string, ProjectSession>()
  private selected: string | null = null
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

  selectProject(projectId: string): void {
    this.options.registry.require(projectId)
    this.selected = projectId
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
    const exploration = createInitialExploration({
      scope,
      now,
      budget: { maxSteps: 500, maxMinutes: 1440, maxCommands: 2000, maxTokens: 5_000_000 },
    })
    // No preset actions: the graph stays at the root until a plan defines tasks.
    const indexedExploration = {
      ...exploration,
      nodes: exploration.nodes.map((node) => ({ ...node, assetId: rootAssetId })),
      edges: [],
      frontier: [],
    }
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
            status: 'planning',
            planId: null,
            createdAt: now,
            updatedAt: now,
          },
        },
        actor: actorBound,
      },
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
      eventSeq: 7,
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
