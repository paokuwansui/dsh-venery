/** Task-aware progressive skill catalog and per-run loader. */
import { readFile } from 'node:fs/promises'
import type { CapabilityRoleKey, ProgressiveSkillSettings, SkillSummary } from '../../shared/capability-types.js'

export interface SkillCatalogEntry { name: string; description: string; whenToUse: string; score: number; reason: string; modelInvocable: boolean; bytes: number; loaded: boolean }

export interface ExternalSkillSummary { name: string; description: string; whenToUse?: string; modelInvocable: boolean }

/** Read-only access to DSH's own skill catalog (native redteam / kali tool skills). */
export interface ExternalSkillSource {
  list(): Promise<readonly ExternalSkillSummary[]>
  load(name: string): Promise<{ name: string; content: string } | null>
}

function norm(text: string): string { return text.toLowerCase().replace(/[，。；：、/\\()[\]{}"'`~!@#$%^&*+=|<>?-]+/g, ' ').replace(/\s+/g, ' ').trim() }
function has(text: string, keyword: string): boolean { return keyword.length > 0 && text.includes(keyword.toLowerCase()) }

export function routeSkills(input: {
  candidates: SkillSummary[]
  allowed: Set<string>
  roleKey: CapabilityRoleKey
  taskText: string
  actionCode: string
  assetKinds: string[]
  settings: ProgressiveSkillSettings
}): SkillCatalogEntry[] {
  const text = norm(input.taskText)
  return input.candidates.filter((skill) => skill.modelInvocable).map((skill) => {
    let score = 0
    const reasons: string[] = []
    if (input.allowed.has(skill.name)) { score += 100; reasons.push('已分配') }
    if (skill.routing.roles.includes(input.roleKey)) { score += 50; reasons.push('角色匹配') }
    if (input.actionCode.length > 0 && skill.routing.actions.includes(input.actionCode)) { score += 40; reasons.push('动作匹配') }
    if (input.assetKinds.some((kind) => skill.routing.assetKinds.includes(kind))) { score += 25; reasons.push('资产匹配') }
    let hits = 0
    for (const keyword of skill.routing.keywords) if (has(text, keyword)) { hits++; reasons.push(`关键词:${keyword}`) }
    score += Math.min(60, hits * 15)
    if (skill.whenToUse.length > 0 && (has(text, norm(skill.whenToUse)) || has(norm(skill.whenToUse), text))) { score += 20; reasons.push('whenToUse') }
    score += Math.floor(skill.routing.priority / 10)
    if (!input.allowed.has(skill.name)) score -= 250
    return { name: skill.name, description: skill.description, whenToUse: skill.whenToUse, score, reason: reasons.join(' · ') || '默认', modelInvocable: skill.modelInvocable, bytes: skill.bytes, loaded: false }
  }).filter((entry) => input.settings.autoIncludeUnassigned || input.allowed.has(entry.name))
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .slice(0, input.settings.catalogSize)
}

export class RunSkillRuntime {
  readonly catalog: SkillCatalogEntry[]
  private readonly candidates: SkillSummary[]
  private readonly byName: Map<string, SkillSummary>
  private readonly allowed: Set<string>
  private readonly settings: ProgressiveSkillSettings
  private readonly external: ExternalSkillSource | undefined
  private externalCache: readonly ExternalSkillSummary[] | null = null
  readonly loaded = new Set<string>()
  loadedBytes = 0
  constructor(candidates: SkillSummary[], catalog: SkillCatalogEntry[], allowed: Set<string>, settings: ProgressiveSkillSettings, external?: ExternalSkillSource) {
    this.catalog = catalog
    this.candidates = candidates
    this.byName = new Map(candidates.map((skill) => [skill.name, skill]))
    this.allowed = allowed
    this.settings = settings
    this.external = external
  }

  private async externalList(): Promise<readonly ExternalSkillSummary[]> {
    if (this.external === undefined) return []
    if (this.externalCache !== null) return this.externalCache
    try {
      const rows = await this.external.list()
      this.externalCache = rows.filter((skill) => skill.modelInvocable)
    } catch {
      this.externalCache = []
    }
    return this.externalCache
  }

  private entryFromLocal(skill: SkillSummary, reason: string): SkillCatalogEntry {
    return {
      name: skill.name, description: skill.description, whenToUse: skill.whenToUse,
      score: 0, reason, modelInvocable: skill.modelInvocable, bytes: skill.bytes, loaded: this.loaded.has(skill.name),
    }
  }

  private entryFromExternal(skill: ExternalSkillSummary): SkillCatalogEntry {
    return {
      name: skill.name, description: skill.description, whenToUse: skill.whenToUse ?? '',
      score: 0, reason: 'DSH 技能', modelInvocable: true, bytes: 0, loaded: this.loaded.has(skill.name),
    }
  }
  async search(query: string, limit = 8): Promise<SkillCatalogEntry[]> {
    const text = norm(query)
    const max = Math.max(1, Math.min(limit, 50))
    const local = (text.length === 0
      ? this.catalog
      : this.candidates
        .filter((skill) => skill.modelInvocable && (this.allowed.has(skill.name) || this.settings.autoIncludeUnassigned))
        .filter((skill) => has(norm(`${skill.name} ${skill.description} ${skill.whenToUse}`), text))
        .map((skill) => this.entryFromLocal(skill, '搜索'))
        .sort((a, b) => a.name.localeCompare(b.name)))
    const external = (await this.externalList())
      .filter((skill) => text.length === 0 ? this.allowed.has(skill.name) : has(norm(`${skill.name} ${skill.description} ${skill.whenToUse ?? ''}`), text))
      .map((skill) => this.entryFromExternal(skill))
    const seen = new Set<string>()
    return [...local, ...external].filter((entry) => {
      if (seen.has(entry.name)) return false
      seen.add(entry.name)
      return true
    }).slice(0, max)
  }
  async load(name: string): Promise<{ name: string; content: string; bytes: number } | null> {
    if (this.loaded.has(name)) return null
    if (this.loaded.size >= this.settings.maxLoadedSkillsPerRun) return null
    if (this.loadedBytes >= this.settings.maxLoadedBytesPerRun) return null
    let content: string | null = null
    const skill = this.byName.get(name)
    if (skill !== undefined && (this.allowed.has(name) || this.settings.autoIncludeUnassigned)) {
      content = await readFile(skill.path, 'utf8')
    } else if (this.external !== undefined) {
      const available = (await this.externalList()).some((skill) => skill.name === name)
      if (available) content = (await this.external.load(name))?.content ?? null
    }
    if (content === null) return null
    const bytes = Buffer.byteLength(content, 'utf8')
    if (bytes > this.settings.maxSkillBytes || this.loadedBytes + bytes > this.settings.maxLoadedBytesPerRun) return null
    this.loaded.add(name)
    this.loadedBytes += bytes
    return { name, content: content.slice(0, this.settings.maxSkillBytes), bytes }
  }

  /** Prompt catalog: role-local routing plus explicitly allowed DSH native skills. */
  async promptCatalog(): Promise<SkillCatalogEntry[]> {
    const base = [...this.catalog]
    const seen = new Set(base.map((entry) => entry.name))
    const external = await this.externalList()
    for (const skill of external) {
      if (!this.allowed.has(skill.name) || seen.has(skill.name)) continue
      seen.add(skill.name)
      base.push(this.entryFromExternal(skill))
    }
    return base
  }
}
