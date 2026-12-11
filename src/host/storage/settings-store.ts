/** Versioned settings file: the single control-policy source. Secrets never live here. */

import { join } from 'node:path'
import type { AutomationRule } from '../../shared/entities.js'
import { SCHEMA_VERSION } from '../../shared/entities.js'
import { defaultSettings, type VenerySettings } from '../contracts/config.js'
import { DEFAULT_PROMPTS } from '../../shared/prompt-defaults.js'
import { DEFAULT_EXCLUDED_DIRS } from '../../shared/capability-types.js'
import type { Clock } from '../contracts/ids.js'
import { ensureDir, readTextIfExists, writeFileAtomic } from './util.js'
import { VeneryError } from '../contracts/errors.js'

export class SettingsStore {
  private readonly path: string
  private readonly clock: Clock
  private settings: VenerySettings = defaultSettings()
  private loaded = false
  private chain: Promise<void> = Promise.resolve()

  constructor(root: string, clock: Clock) {
    this.path = join(root, 'settings.json')
    this.clock = clock
  }

  get filePath(): string {
    return this.path
  }

  async load(): Promise<void> {
    if (this.loaded) return
    await ensureDir(this.path.split('/').slice(0, -1).join('/'))
    const raw = await readTextIfExists(this.path)
    if (raw === null) {
      this.settings = defaultSettings()
      this.loaded = true
      return
    }
    let parsed: VenerySettings
    try {
      parsed = JSON.parse(raw) as VenerySettings
    } catch {
      throw new VeneryError('SCHEMA_INCOMPATIBLE', 'settings.json 损坏，拒绝静默重置为默认配置')
    }
    if (parsed.schemaVersion !== SCHEMA_VERSION) {
      throw new VeneryError('SCHEMA_INCOMPATIBLE', `settings.json schemaVersion 不兼容：${String(parsed.schemaVersion)}`)
    }
    const defaults = defaultSettings()
    this.settings = {
      ...defaults,
      ...parsed,
      board: { limit: parsed.board?.limit ?? defaults.board.limit },
      automation: { rules: Array.isArray(parsed.automation?.rules) ? parsed.automation.rules : [] },
      operator: { ...defaults.operator, ...(parsed.operator ?? {}) },
      modelTiers: Object.fromEntries(Object.entries({ ...defaults.modelTiers, ...(parsed.modelTiers ?? {}) }).map(([key, value]) => [key, { ...defaults.modelTiers[key], ...value, modelRef: value.modelRef ?? '' }])),
      roleTiers: { ...defaults.roleTiers, ...(parsed.roleTiers ?? {}) },
      commonPrompt: typeof parsed.commonPrompt === 'string' ? parsed.commonPrompt : '',
      prompts: migratePrompts(parsed),
      customModels: Array.isArray(parsed.customModels) ? parsed.customModels : [],
      agents: {
        ...defaults.agents,
        ...(parsed.agents ?? {}),
        timeoutMs: { ...defaults.agents.timeoutMs, ...(parsed.agents?.timeoutMs ?? {}) },
      },
      security: (() => {
        const merged = { ...defaults.security, ...(parsed.security ?? {}) }
        const raw = (parsed.security as { commandMode?: string } | undefined)?.commandMode
        merged.commandMode = raw === 'host' || raw === 'unrestricted' ? 'host' : 'sandbox'
        return merged
      })(),
      exploration: { ...defaults.exploration, ...(parsed.exploration ?? {}) },
      memory: { ...defaults.memory, ...(parsed.memory ?? {}), ...((parsed.memory?.maxEntries ?? 0) === 8 ? { maxEntries: 20 } : {}) },
      report: { ...defaults.report, ...(parsed.report ?? {}) },
      appearance: { ...defaults.appearance, ...(parsed.appearance ?? {}) },
    }
    this.loaded = true
  }

  get(): VenerySettings {
    return this.settings
  }

  automationRules(): AutomationRule[] {
    return this.settings.automation.rules.map((rule) => ({ ...rule }))
  }

  async update(mutator: (current: VenerySettings) => void, expectedRevision?: number): Promise<VenerySettings> {
    const run = this.chain.then(async () => {
      if (!this.loaded) throw new VeneryError('INTERNAL', 'SettingsStore 尚未加载')
      if (expectedRevision !== undefined && expectedRevision !== this.settings.revision) {
        throw new VeneryError('CONFLICT', '设置已被其他请求修改，请刷新后重试', {
          currentRevision: this.settings.revision,
          expectedRevision,
        })
      }
      const draft: VenerySettings = {
        ...this.settings,
        models: { ...this.settings.models },
        modelTiers: Object.fromEntries(Object.entries(this.settings.modelTiers).map(([key, value]) => [key, { ...value }])),
        roleTiers: { ...this.settings.roleTiers },
        customModels: this.settings.customModels.map((row) => ({ ...row })),
        rolePrompts: { ...this.settings.rolePrompts },
        board: { ...this.settings.board },
        automation: { rules: this.settings.automation.rules.map((rule) => ({ ...rule })) },
        appearance: { ...this.settings.appearance },
        operator: { ...this.settings.operator },
        agents: { ...this.settings.agents, timeoutMs: { ...this.settings.agents.timeoutMs } },
        security: { ...this.settings.security, extraExecutables: Object.fromEntries(Object.entries(this.settings.security.extraExecutables).map(([key, value]) => [key, [...value]])) },
        exploration: { ...this.settings.exploration },
        memory: { ...this.settings.memory },
        report: { ...this.settings.report },
        agentDefaults: { ...this.settings.agentDefaults },
      }
      mutator(draft)
      draft.revision = this.settings.revision + 1
      draft.updatedAt = this.clock.now()
      await writeFileAtomic(this.path, JSON.stringify(draft, null, 2))
      this.settings = draft
      return draft
    })
    this.chain = run.then(() => undefined, () => undefined)
    return run
  }

  async flush(): Promise<void> {
    await this.chain
  }
}


function migrateCapability(parsed: VenerySettings, defaults: VenerySettings): import('../../shared/capability-types.js').CapabilitySettings {
  const source = (parsed as { capability?: Partial<import('../../shared/capability-types.js').CapabilitySettings> }).capability
  const base = defaults.capability
  const skills = { ...base.skills, ...(source?.skills ?? {}) }
  const mcp = { ...base.mcp, ...(source?.mcp ?? {}) }
  const ai = { ...base.ai, ...(source?.ai ?? {}) }
  const skillsMap = { ...base.skills.assignments, ...(source?.skills?.assignments ?? {}) }
  const mcpMap = { ...base.mcp.assignments, ...(source?.mcp?.assignments ?? {}) }
  for (const role of ['recon', 'vuln', 'exploit', 'reverse', 'privesc', 'lateral', 'report'] as const) {
    const legacy = (parsed.agentDefaults as Record<string, { skills?: string[]; mcp?: string[] } | undefined> | undefined)?.[role]
    if ((skillsMap[role]?.length ?? 0) === 0 && legacy?.skills !== undefined && legacy.skills.length > 0) skillsMap[role] = [...legacy.skills]
    if ((mcpMap[role]?.length ?? 0) === 0 && legacy?.mcp !== undefined && legacy.mcp.length > 0) mcpMap[role] = [...legacy.mcp]
  }
  const directories = (skills.directories ?? []).map((row) => ({
    path: row.path ?? '', enabled: row.enabled !== false, recursive: row.recursive !== false,
    maxDepth: Math.max(1, Math.min(32, row.maxDepth ?? 8)), followSymlinks: row.followSymlinks === true,
    excludeDirs: Array.isArray(row.excludeDirs) && row.excludeDirs.length > 0 ? row.excludeDirs : DEFAULT_EXCLUDED_DIRS,
  }))
  return { skills: { ...skills, maxSkills: Math.max(1, Math.min(128, skills.maxSkills ?? 128)), directories, assignments: skillsMap, progressive: { ...(skills.progressive ?? base.skills.progressive) } }, mcp: { ...mcp, assignments: mcpMap }, ai }
}


function migratePrompts(parsed: VenerySettings): import('../contracts/config.js').PromptSettings {
  const seed = JSON.parse(JSON.stringify(DEFAULT_PROMPTS)) as import('../contracts/config.js').PromptSettings
  const existing = (parsed as { prompts?: import('../contracts/config.js').PromptSettings }).prompts
  if (existing !== undefined && existing.version >= 2) return { ...seed, ...existing }
  const prompts = seed
  const legacyCommon = typeof parsed.commonPrompt === 'string' ? parsed.commonPrompt.trim() : ''
  if (legacyCommon.length > 0) prompts.common = `${prompts.common}\n\n## 旧版公共指引\n${legacyCommon}`
  for (const [role, extra] of Object.entries(parsed.rolePrompts ?? {})) {
    const text = typeof extra === 'string' ? extra.trim() : ''
    if (text.length > 0 && role in prompts.coreRoles) prompts.coreRoles[role as keyof typeof prompts.coreRoles] += `\n\n## 旧版角色追加指引\n${text}`
  }
  prompts.version = 2
  return prompts
}
