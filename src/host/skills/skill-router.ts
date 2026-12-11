/** Task-aware progressive skill catalog and per-run loader. */
import { readFile } from 'node:fs/promises'
import type { CapabilityRoleKey, ProgressiveSkillSettings, SkillSummary } from '../../shared/capability-types.js'

export interface SkillCatalogEntry { name: string; description: string; whenToUse: string; score: number; reason: string; modelInvocable: boolean; bytes: number; loaded: boolean }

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
  private readonly byName: Map<string, SkillSummary>
  private readonly allowed: Set<string>
  private readonly settings: ProgressiveSkillSettings
  readonly loaded = new Set<string>()
  loadedBytes = 0
  constructor(candidates: SkillSummary[], catalog: SkillCatalogEntry[], allowed: Set<string>, settings: ProgressiveSkillSettings) {
    this.catalog = catalog
    this.byName = new Map(candidates.map((skill) => [skill.name, skill]))
    this.allowed = allowed
    this.settings = settings
  }
  async search(query: string, limit = 8): Promise<SkillCatalogEntry[]> {
    const text = norm(query)
    return this.catalog.filter((entry) => text.length === 0 || has(norm(`${entry.name} ${entry.description} ${entry.whenToUse}`), text)).slice(0, Math.max(1, Math.min(limit, this.settings.catalogSize)))
  }
  async load(name: string): Promise<{ name: string; content: string; bytes: number } | null> {
    if (!this.allowed.has(name) || !this.catalog.some((entry) => entry.name === name)) return null
    if (this.loaded.has(name)) return null
    if (this.loaded.size >= this.settings.maxLoadedSkillsPerRun) return null
    const skill = this.byName.get(name)
    if (skill === undefined) return null
    const content = await readFile(skill.path, 'utf8')
    const bytes = Buffer.byteLength(content, 'utf8')
    if (bytes > this.settings.maxSkillBytes || this.loadedBytes + bytes > this.settings.maxLoadedBytesPerRun) return null
    this.loaded.add(name)
    this.loadedBytes += bytes
    return { name, content: content.slice(0, this.settings.maxSkillBytes), bytes }
  }
}
