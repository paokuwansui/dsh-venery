/**
 * Project registry: index of projects plus deletion tombstones.
 *
 * The index is a rebuildable accelerator, never the fact source. If it is
 * missing or stale, `init()` scans mission logs and repairs it.
 */

import { readdir, readFile, rm } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import type { MissionId, ProjectId, ProjectSummary } from '../../shared/entities.js'
import { SCHEMA_VERSION } from '../../shared/entities.js'
import type { Clock, IdGenerator } from '../contracts/ids.js'
import { ensureDir, pathExists, readTextIfExists, writeFileAtomic } from './util.js'
import { missionPaths } from './mission-store.js'
import { VeneryError } from '../contracts/errors.js'

export interface ProjectRecord {
  id: ProjectId
  name: string
  scope: string[]
  activeMissionId: MissionId | null
  createdAt: number
  deletedAt: number | null
}

interface ProjectIndexFile {
  schemaVersion: number
  projects: ProjectRecord[]
}

interface TombstoneFile {
  schemaVersion: number
  projects: string[]
}

export class ProjectRegistry {
  readonly root: string
  private readonly clock: Clock
  private readonly ids: IdGenerator
  private records = new Map<string, ProjectRecord>()
  private tombstones = new Set<string>()
  private loaded = false

  constructor(root: string, clock: Clock, ids: IdGenerator) {
    this.root = root
    this.clock = clock
    this.ids = ids
  }

  get indexPath(): string {
    return join(this.root, 'projects.index.json')
  }

  get tombstonesPath(): string {
    return join(this.root, 'tombstones.json')
  }

  projectDir(projectId: string): string {
    if (!/^[A-Za-z0-9_-]{1,80}$/.test(projectId)) throw new VeneryError('FORBIDDEN', '非法 projectId')
    return join(this.root, 'projects', projectId)
  }

  pathsFor(projectId: string, missionId: string) {
    return missionPaths(this.projectDir(projectId), missionId)
  }

  async init(): Promise<void> {
    if (this.loaded) return
    await ensureDir(join(this.root, 'projects'))
    await ensureDir(join(this.root, 'logs'))
    await this.loadTombstones()
    const raw = await readTextIfExists(this.indexPath)
    let parsed: ProjectIndexFile | null = null
    if (raw !== null) {
      try {
        const candidate = JSON.parse(raw) as ProjectIndexFile
        if (candidate.schemaVersion === SCHEMA_VERSION && Array.isArray(candidate.projects)) parsed = candidate
      } catch {
        parsed = null
      }
    }
    if (parsed !== null) {
      for (const record of parsed.projects) {
        if (this.tombstones.has(record.id)) continue
        this.records.set(record.id, record)
      }
    }
    await this.scanRepair()
    this.loaded = true
  }

  private async loadTombstones(): Promise<void> {
    const raw = await readTextIfExists(this.tombstonesPath)
    if (raw === null) return
    try {
      const parsed = JSON.parse(raw) as TombstoneFile
      if (parsed.schemaVersion === SCHEMA_VERSION && Array.isArray(parsed.projects)) {
        for (const id of parsed.projects) this.tombstones.add(String(id))
      }
    } catch {
      throw new VeneryError('SCHEMA_INCOMPATIBLE', 'tombstones.json 损坏，拒绝静默重置')
    }
  }

  /** Discover committed projects from mission logs and merge them into the index. */
  async scanRepair(): Promise<void> {
    const projectsDir = join(this.root, 'projects')
    let entries: string[] = []
    try {
      entries = (await readdir(projectsDir, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory() && !entry.name.startsWith('.'))
        .map((entry) => entry.name)
    } catch {
      return
    }
    let changed = false
    for (const projectId of entries) {
      if (this.tombstones.has(projectId)) continue
      const record = await this.reconstructProject(projectId, true)
      if (record === null) continue
      const existing = this.records.get(record.id)
      if (existing === undefined || JSON.stringify(existing) !== JSON.stringify(record)) {
        this.records.set(record.id, record)
        changed = true
      }
    }
    // Drop records whose directory disappeared without a tombstone.
    for (const id of [...this.records.keys()]) {
      const dir = this.projectDir(id)
      if (!(await pathExists(dir))) {
        this.records.delete(id)
        changed = true
      }
    }
    if (changed) await this.save()
  }

  private async reconstructProject(projectId: string, preferEvents = false): Promise<ProjectRecord | null> {
    const projectJsonPath = join(this.projectDir(projectId), 'project.json')
    const cached = preferEvents ? null : await readTextIfExists(projectJsonPath)
    if (cached !== null) {
      try {
        const parsed = JSON.parse(cached) as ProjectRecord
        if (typeof parsed.id === 'string' && Array.isArray(parsed.scope)) return parsed
      } catch {
        // fall through to mission scan
      }
    }
    const missionsDir = join(this.projectDir(projectId), 'missions')
    let missions: string[] = []
    try {
      missions = (await readdir(missionsDir, { withFileTypes: true }))
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    } catch {
      return null
    }
    let latest: ProjectRecord | null = null
    let latestAt = -1
    for (const missionId of missions) {
      const eventsPath = join(missionsDir, missionId, 'events.jsonl')
      const raw = await readTextIfExists(eventsPath)
      if (raw === null) continue
      for (const line of raw.split('\n')) {
        if (line.trim().length === 0) continue
        let parsed: { events?: Array<{ type?: string; occurredAt?: number; payload?: Record<string, unknown> }> }
        try { parsed = JSON.parse(line) } catch { continue }
        for (const event of parsed.events ?? []) {
          if (event.type === 'project.created' || event.type === 'project.updated') {
            const project = event.payload?.project as ProjectRecord | undefined
            if (project !== undefined && project.id === projectId && (event.occurredAt ?? 0) >= latestAt) {
              const previous: ProjectRecord | null = latest
              latest = {
                id: project.id, name: project.name, scope: project.scope,
                activeMissionId: project.activeMissionId ?? (previous as ProjectRecord | null)?.activeMissionId ?? missionId,
                createdAt: project.createdAt, deletedAt: project.deletedAt ?? (previous as ProjectRecord | null)?.deletedAt ?? null,
              }
              latestAt = event.occurredAt ?? 0
            }
          } else if (event.type === 'project.deleted') {
            const deletedAt = typeof event.payload?.deletedAt === 'number' ? event.payload.deletedAt : event.occurredAt ?? 0
            if (latest !== null && deletedAt >= latestAt) { latest = { ...latest, deletedAt } as ProjectRecord; latestAt = deletedAt }
          }
        }
      }
    }
    if (latest !== null) return latest
    return null
  }

  list(includeDeleted = false): ProjectSummary[] {
    return [...this.records.values()]
      .filter((record) => !this.tombstones.has(record.id))
      .filter((record) => includeDeleted || record.deletedAt === null)
      .sort((a, b) => a.createdAt - b.createdAt)
      .map((record) => ({
        id: record.id,
        name: record.name,
        scope: [...record.scope],
        active: record.deletedAt === null,
        activeMissionId: record.activeMissionId,
        createdAt: record.createdAt,
        deletedAt: record.deletedAt,
      }))
  }

  get(projectId: string): ProjectRecord | undefined {
    if (this.tombstones.has(projectId)) return undefined
    return this.records.get(projectId)
  }

  require(projectId: string): ProjectRecord {
    if (this.tombstones.has(projectId)) {
      throw new VeneryError('NOT_FOUND', `项目已删除：${projectId}`)
    }
    const record = this.records.get(projectId)
    if (record === undefined || record.deletedAt !== null) {
      throw new VeneryError('NOT_FOUND', `项目不存在或已删除：${projectId}`)
    }
    return record
  }

  newIdentity(): { projectId: ProjectId; missionId: MissionId; now: number } {
    return { projectId: this.ids.project(), missionId: this.ids.mission(), now: this.clock.now() }
  }

  async add(record: ProjectRecord): Promise<void> {
    this.records.set(record.id, record)
    await ensureDir(this.projectDir(record.id))
    await writeFileAtomic(join(this.projectDir(record.id), 'project.json'), JSON.stringify(record))
    await this.save()
  }

  async update(projectId: string, patch: Partial<Pick<ProjectRecord, 'name' | 'scope' | 'activeMissionId' | 'deletedAt'>>): Promise<ProjectRecord> {
    const record = this.records.get(projectId)
    if (record === undefined) throw new VeneryError('NOT_FOUND', `项目不存在：${projectId}`)
    const next: ProjectRecord = { ...record, ...patch }
    this.records.set(projectId, next)
    await writeFileAtomic(join(this.projectDir(projectId), 'project.json'), JSON.stringify(next))
    await this.save()
    return next
  }

  async markDeleted(projectId: string, deletedAt = this.clock.now()): Promise<void> {
    this.tombstones.add(projectId)
    await this.saveTombstones()
    const record = this.records.get(projectId)
    if (record !== undefined) {
      const next: ProjectRecord = { ...record, deletedAt }
      this.records.set(projectId, next)
      await writeFileAtomic(join(this.projectDir(projectId), 'project.json'), JSON.stringify(next))
    }
    await this.save()
  }

  async forget(projectId: string): Promise<void> {
    this.records.delete(projectId)
    await this.save()
  }

  isTombstoned(projectId: string): boolean {
    return this.tombstones.has(projectId)
  }

  /** Deletes all project data. Must be safe to call repeatedly. */
  async removeProjectData(projectId: string): Promise<void> {
    const dir = this.projectDir(projectId)
    const root = join(this.root, 'projects')
    const resolved = resolve(dir)
    if (!resolved.startsWith(`${resolve(root)}${sep}`)) throw new VeneryError('FORBIDDEN', '项目目录越界')
    await rm(resolved, { recursive: true, force: true })
  }

  async writeCleanupProgress(projectId: string, stage: string): Promise<void> {
    await writeFileAtomic(join(this.root, 'cleanup.json'), JSON.stringify({ schemaVersion: SCHEMA_VERSION, projectId, stage, updatedAt: this.clock.now() }))
  }

  async clearCleanupProgress(): Promise<void> {
    await rm(join(this.root, 'cleanup.json'), { force: true })
  }

  async readCleanupProgress(): Promise<{ projectId: string; stage: string } | null> {
    const raw = await readTextIfExists(join(this.root, 'cleanup.json'))
    if (raw === null) return null
    try {
      return JSON.parse(raw) as { projectId: string; stage: string }
    } catch {
      return null
    }
  }

  private async save(): Promise<void> {
    const body: ProjectIndexFile = {
      schemaVersion: SCHEMA_VERSION,
      projects: [...this.records.values()].sort((a, b) => a.createdAt - b.createdAt),
    }
    await writeFileAtomic(this.indexPath, JSON.stringify(body))
  }

  private async saveTombstones(): Promise<void> {
    const body: TombstoneFile = { schemaVersion: SCHEMA_VERSION, projects: [...this.tombstones].sort() }
    await writeFileAtomic(this.tombstonesPath, JSON.stringify(body))
  }

  /** Exposed for tests that need the current wall clock. */
  now(): number {
    return this.clock.now()
  }

  /** Read a project's raw project.json (diagnostics only). */
  async readProjectJson(projectId: string): Promise<string | null> {
    return readTextIfExists(join(this.projectDir(projectId), 'project.json'))
  }

  async readEventsLine(projectId: string, missionId: string, line: number): Promise<string | null> {
    const raw = await readTextIfExists(join(this.pathsFor(projectId, missionId).missionDir, 'events.jsonl'))
    if (raw === null) return null
    const lines = raw.split('\n')
    return lines[line] ?? null
  }

  async readProjectById(projectId: string): Promise<ProjectRecord | undefined> {
    const record = this.records.get(projectId)
    return record
  }

  async readFileForTest(path: string): Promise<string> {
    return readFile(path, 'utf8')
  }
}
