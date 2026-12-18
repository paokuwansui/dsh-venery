/** Settings read/write. Secrets are never accepted here; only credential references. */

import type { Actor, Trace } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import type { SettingsStore } from '../storage/settings-store.js'
import type { PluginConfig } from '../contracts/config.js'
import type { DshContext } from '../contracts/dsh.js'
import type { Clock } from '../contracts/ids.js'
import { obj, oneOf, openObject, str } from '../validation/v.js'
import { SettingsPatchSchema } from './schemas.js'
import { buildCommandTrace } from './trace-text.js'
import { basePromptFor, SECURITY_PROTOCOL } from '../agent/roles.js'
import { SPECIALIST_ROLES } from '../../shared/specialist-roles.js'
import { defaultCapabilitySettings, DEFAULT_EXCLUDED_DIRS } from '../../shared/capability-types.js'
import { DEFAULT_PROMPTS } from '../../shared/prompt-defaults.js'
import { listModels, testModel } from './model-probe.js'

const GetSchema = obj({ keys: str({ max: 500 }).default('') })
const ModelProbeSchema = obj({
  baseURL: str({ min: 1, max: 500 }),
  protocol: oneOf(['openai-completions', 'openai-responses', 'anthropic-messages'] as const),
  apiKey: str({ max: 4096 }).default(''),
  keyRef: str({ max: 200 }).default(''),
})
const ModelTestSchema = obj({
  baseURL: str({ min: 1, max: 500 }),
  protocol: oneOf(['openai-completions', 'openai-responses', 'anthropic-messages'] as const),
  apiKey: str({ max: 4096 }).default(''),
  keyRef: str({ max: 200 }).default(''),
  model: str({ min: 1, max: 200 }),
})
const SetSchema = SettingsPatchSchema

export interface ConfigEnv {
  settings: SettingsStore
  config: PluginConfig
  ctx?: DshContext
  clock: Clock
}

export type SettingsPatchInput = ReturnType<typeof SettingsPatchSchema.parse>

export async function readConfigView(env: ConfigEnv): Promise<Record<string, unknown>> {
  const settings = env.settings.get()
  const customModels = await Promise.all(settings.customModels.map(async (row) => ({
    ...row,
    hasKey: await keyConfigured(env, row.keyRef),
  })))
  return {
    schemaVersion: settings.schemaVersion,
    revision: settings.revision,
    updatedAt: settings.updatedAt,
    modelTiers: settings.modelTiers,
    roleTiers: settings.roleTiers,
    customModels,
    rolePrompts: settings.rolePrompts,
    commonPrompt: settings.commonPrompt,
    prompts: settings.prompts,
    promptDefaults: defaultPromptSettings(settings),
    board: settings.board,
    operator: settings.operator,
    agents: settings.agents,
    security: settings.security,
    exploration: settings.exploration,
    environment: settings.environment,
    memory: settings.memory,
    report: settings.report,
    appearance: settings.appearance,
    agentDefaults: settings.agentDefaults,
    capability: settings.capability,
    wechat: settings.wechat,
    automation: { rules: settings.automation.rules },
    plugin: {
      maxConcurrentSpecialists: env.config.maxConcurrentSpecialists,
      commandTimeoutMs: env.config.commandTimeoutMs,
      taskLeaseMs: env.config.taskLeaseMs,
      frontierLimit: env.config.frontierLimit,
      boardLimit: env.config.boardLimit,
      memoryMaxEntries: env.config.memoryMaxEntries,
      memoryMaxChars: env.config.memoryMaxChars,
    },
    credentials: [],
  }
}

export async function applySettingsPatch(env: ConfigEnv, payload: SettingsPatchInput): Promise<number> {
  if (payload.expectedRevision !== undefined && payload.expectedRevision !== env.settings.get().revision) {
    throw new (await import('../contracts/errors.js')).VeneryError('CONFLICT', '设置已被其他请求修改，请刷新后重试', {
      currentRevision: env.settings.get().revision,
      expectedRevision: payload.expectedRevision,
    })
  }
  let nextModels = env.settings.get().customModels
  if (payload.customModels !== undefined) {
    nextModels = await applyCustomModels(env, payload.customModels)
  }
  await env.settings.update((current) => {
    const replaceRoutes = payload.replaceModelRoutes === true
    if (payload.modelTiers !== undefined) {
      current.modelTiers = replaceRoutes ? asTiers(payload.modelTiers) : { ...current.modelTiers, ...asTiers(payload.modelTiers) }
    }
    current.customModels = nextModels
    const refs = new Set(nextModels.map((row) => row.id))
    for (const [key, tier] of Object.entries(current.modelTiers)) {
      if (tier.modelRef.length > 0 && !refs.has(tier.modelRef)) {
        current.modelTiers[key] = { ...tier, modelRef: '', provider: '', model: '' }
      }
    }
    if (payload.roleTiers !== undefined) current.roleTiers = replaceRoutes ? asRoleTiers(payload.roleTiers) : { ...current.roleTiers, ...asRoleTiers(payload.roleTiers) }
    if (payload.rolePrompts !== undefined) current.rolePrompts = { ...current.rolePrompts, ...asStrings(payload.rolePrompts) }
    if (typeof payload.commonPrompt === 'string') current.commonPrompt = payload.commonPrompt.slice(0, 8000)
    if (payload.prompts !== undefined) current.prompts = asPrompts(payload.prompts)
    if (payload.appearance !== undefined) current.appearance = { ...current.appearance, ...asAppearance(payload.appearance) }
    if (payload.operator !== undefined) current.operator = { ...current.operator, ...asOperator(payload.operator) }
    if (payload.agents !== undefined) current.agents = asAgents(payload.agents, current.agents)
    if (payload.security !== undefined) current.security = { ...current.security, ...asSecurity(payload.security) }
    if (payload.exploration !== undefined) current.exploration = { ...current.exploration, ...asExploration(payload.exploration) }
    if (payload.environment !== undefined) current.environment = { ...current.environment, ...asEnvironment(payload.environment) }
    if (payload.memory !== undefined) current.memory = { ...current.memory, ...asMemory(payload.memory) }
    if (payload.report !== undefined) current.report = { ...current.report, ...asReport(payload.report) }
    if (payload.agentDefaults !== undefined) current.agentDefaults = { ...current.agentDefaults, ...asAgentDefaults(payload.agentDefaults) }
    if (payload.board !== undefined) current.board = { limit: payload.board.limit }
    if (payload.capability !== undefined) current.capability = asCapability(payload.capability)
    if (payload.wechat !== undefined) current.wechat = { ...current.wechat, ...asWechat(payload.wechat) }
  }, payload.expectedRevision)
  return env.settings.get().revision
}

let customModelsSynced = false

export class ConfigService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'config.get',
      capability: 'config.read',
      write: false,
      schema: GetSchema,
      execute: async () => {
        return { data: await readConfigView(this.env), events: [] }
      },
    })

    this.env.bus.register({
      op: 'config.set',
      capability: 'config.write',
      write: true,
      schema: SetSchema,
      execute: async (ctx) => {
        const patch = {
          modelTiers: ctx.payload.modelTiers,
          roleTiers: ctx.payload.roleTiers,
          customModels: ctx.payload.customModels,
          rolePrompts: ctx.payload.rolePrompts,
          commonPrompt: ctx.payload.commonPrompt,
          prompts: ctx.payload.prompts,
          appearance: ctx.payload.appearance,
          operator: ctx.payload.operator,
          agents: ctx.payload.agents,
          security: ctx.payload.security,
          exploration: ctx.payload.exploration,
          environment: ctx.payload.environment,
          memory: ctx.payload.memory,
          report: ctx.payload.report,
          agentDefaults: ctx.payload.agentDefaults,
          board: ctx.payload.board,
        }
        const revision = await applySettingsPatch(this.env, ctx.payload)
        return {
          data: { revision },
          suppressTrace: true,
          events: [this.traceEvent(ctx.actor, ctx.now, 'config.set', summarizePatch(patch))],
        }
      },
    })
    this.env.bus.register({
      op: 'wechat.login.start', capability: 'config.write', write: false, schema: obj({}),
      execute: async () => {
        if (this.env.wechat === undefined) throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', '微信 ClawBot 服务不可用')
        return { data: await this.env.wechat.beginQrLogin(), events: [] }
      },
    })
    this.env.bus.register({
      op: 'wechat.login.poll', capability: 'config.write', write: false, schema: obj({ qrcode: str({ min: 1, max: 500 }), verifyCode: str({ max: 20 }).default('') }),
      execute: async (ctx) => {
        if (this.env.wechat === undefined) throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', '微信 ClawBot 服务不可用')
        return { data: await this.env.wechat.pollQrLogin(ctx.payload.qrcode, ctx.payload.verifyCode), events: [] }
      },
    })
    this.env.bus.register({
      op: 'wechat.reconnect', capability: 'config.write', write: false, schema: obj({}),
      execute: async () => {
        if (this.env.wechat === undefined) throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', '微信 ClawBot 服务不可用')
        await this.env.wechat.reconnect()
        return { data: { ok: true }, events: [] }
      },
    })
    this.env.bus.register({
      op: 'wechat.testHelp', capability: 'config.write', write: false, schema: obj({}),
      execute: async () => {
        if (this.env.wechat === undefined) throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', '微信 ClawBot 服务不可用')
        return { data: await this.env.wechat.sendTestHelp(), events: [] }
      },
    })
    this.env.bus.register({
      op: 'wechat.logout', capability: 'config.write', write: false, schema: obj({}),
      execute: async () => {
        if (this.env.wechat === undefined) throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', '微信 ClawBot 服务不可用')
        await this.env.wechat.logout()
        return { data: { ok: true }, events: [] }
      },
    })
    this.env.bus.register({
      op: 'model.discover', capability: 'config.write', write: false, schema: ModelProbeSchema,
      execute: async (ctx) => ({
        data: await listModels(this.env, {
          baseURL: ctx.payload.baseURL,
          protocol: ctx.payload.protocol,
          apiKey: ctx.payload.apiKey,
          keyRef: ctx.payload.keyRef,
        }),
        events: [],
      }),
    })
    this.env.bus.register({
      op: 'model.test', capability: 'config.write', write: false, schema: ModelTestSchema,
      execute: async (ctx) => ({
        data: await testModel(this.env, {
          baseURL: ctx.payload.baseURL,
          protocol: ctx.payload.protocol,
          apiKey: ctx.payload.apiKey,
          keyRef: ctx.payload.keyRef,
          model: ctx.payload.model,
        }),
        events: [],
      }),
    })
    this.syncSavedModels()
  }

  /** Re-register saved custom model routes after a DSH restart (once per process). */
  private syncSavedModels(): void {
    if (customModelsSynced || this.env.settings.get().customModels.length === 0) return
    customModelsSynced = true
    void applyCustomModels(this.env, this.env.settings.get().customModels.map((row) => ({ ...row })))
      .catch((error: unknown) => {
        this.env.log('warn', 'custom model re-registration failed', { error: error instanceof Error ? error.message : String(error) })
      })
  }

  private traceEvent(actor: Actor, now: number, op: string, subject: string): { type: 'trace.recorded'; payload: { trace: Trace }; actor: Actor } {
    return {
      type: 'trace.recorded',
      payload: {
        trace: buildCommandTrace({
          traceId: this.env.ids.trace(),
          missionId: this.env.store.missionId,
          actor,
          op,
          payload: { subject },
          data: { ok: true },
          now,
        }),
      },
      actor,
    }
  }
}

function summarizePatch(patch: Record<string, unknown>): string {
  const keys = Object.keys(patch).filter((key) => patch[key] !== undefined)
  return keys.length === 0 ? '无变更' : keys.join(', ')
}


function asStrings(input: Record<string, unknown>): Record<string, string> {
  const output: Record<string, string> = {}
  for (const [key, value] of Object.entries(input)) if (typeof value === 'string') output[key] = value
  return output
}

function asPrompts(input: Record<string, unknown>): import('../contracts/config.js').PromptSettings {
  const text = (value: unknown, max = 16000): string => typeof value === 'string' ? value.slice(0, max) : ''
  const object = (value: unknown): Record<string, unknown> => typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
  const core = object(input.coreRoles)
  const specialist = object(input.specialistRoles)
  const templates = object(input.templates)
  const planner = object(input.capabilityPlanner)
  return {
    common: text(input.common),
    securityProtocol: text(input.securityProtocol),
    capabilityPlanner: { system: text(planner.system), user: text(planner.user) },
    runtime: { commanderTurn: text(object(input.runtime).commanderTurn), specialistTurn: text(object(input.runtime).specialistTurn), qaTurn: text(object(input.runtime).qaTurn) },
    coreRoles: { commander: text(core.commander), staff: text(core.staff), specialist: text(core.specialist), qa: text(core.qa) },
    specialistRoles: {
      recon: text(specialist.recon), vuln: text(specialist.vuln), exploit: text(specialist.exploit),
      reverse: text(specialist.reverse), privesc: text(specialist.privesc), lateral: text(specialist.lateral), report: text(specialist.report),
    },
    templates: {
      missionContext: text(templates.missionContext), taskContext: text(templates.taskContext), qaReview: text(templates.qaReview),
      reportInjection: text(templates.reportInjection), boardContext: text(templates.boardContext), assetContext: text(templates.assetContext),
      explorationContext: text(templates.explorationContext), traceContext: text(templates.traceContext),
      memoryContext: text(templates.memoryContext), specialistCatalog: text(templates.specialistCatalog), skillInjection: text(templates.skillInjection), chatDigest: text(templates.chatDigest), agentExtra: text(templates.agentExtra),
    },
    version: 1,
    updatedAt: Date.now(),
  }
}

function asAgentDefaults(input: Record<string, unknown>): Record<string, import('../../shared/entities.js').AgentSpec> {
  const output: Record<string, import('../../shared/entities.js').AgentSpec> = {}
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== 'object' || value === null) continue
    const record = value as Record<string, unknown>
    output[key] = {
      name: typeof record.name === 'string' ? record.name : '',
      prompt: typeof record.prompt === 'string' ? record.prompt : '',
      skills: Array.isArray(record.skills) ? record.skills.filter((item): item is string => typeof item === 'string') : [],
      mcp: Array.isArray(record.mcp) ? record.mcp.filter((item): item is string => typeof item === 'string') : [],
      tier: typeof record.tier === 'string' ? record.tier.slice(0, 80) : '',
    }
  }
  return output
}

void openObject


const stringOr = (value: unknown, fallback: string): string => typeof value === 'string' ? value : fallback
const boolOr = (value: unknown, fallback: boolean): boolean => typeof value === 'boolean' ? value : fallback
const numberOr = (value: unknown, fallback: number, min: number, max: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback

function asOperator(input: Record<string, unknown>): import('../contracts/config.js').OperatorSettings {
  return {
    displayName: stringOr(input.displayName, '人类指挥官').slice(0, 80),
    organization: stringOr(input.organization, '').slice(0, 120),
    authorizationNote: stringOr(input.authorizationNote, '').slice(0, 4000),
    defaultScope: stringOr(input.defaultScope, '').slice(0, 2000),
    confirmDestructive: boolOr(input.confirmDestructive, true),
    autoAuthorizeAll: boolOr(input.autoAuthorizeAll, true),
  }
}

function asAgents(input: Record<string, unknown>, current: import('../contracts/config.js').AgentSettings): import('../contracts/config.js').AgentSettings {
  const timeout = typeof input.timeoutMs === 'object' && input.timeoutMs !== null
    ? input.timeoutMs as Record<string, unknown>
    : {}
  return {
    maxConcurrentSpecialists: Math.round(numberOr(input.maxConcurrentSpecialists, current.maxConcurrentSpecialists, 1, 32)),
    maxAutomationAgents: Math.round(numberOr(input.maxAutomationAgents, current.maxAutomationAgents, 0, 32)),
    enableAgents: boolOr(input.enableAgents, current.enableAgents),
    timeoutMs: {
      commander: Math.round(numberOr(timeout.commander, current.timeoutMs.commander, 10_000, 86_400_000)),
      staff: Math.round(numberOr(timeout.staff, current.timeoutMs.staff, 10_000, 86_400_000)),
      specialist: Math.round(numberOr(timeout.specialist, current.timeoutMs.specialist, 10_000, 86_400_000)),
      qa: Math.round(numberOr(timeout.qa, current.timeoutMs.qa, 10_000, 86_400_000)),
    },
    maxStepsPerSpecialist: Math.round(numberOr(input.maxStepsPerSpecialist, current.maxStepsPerSpecialist, 1, 1000)),
    maxMinutesPerSpecialist: Math.round(numberOr(input.maxMinutesPerSpecialist, current.maxMinutesPerSpecialist, 1, 2880)),
    maxCommandsPerSpecialist: Math.round(numberOr(input.maxCommandsPerSpecialist, current.maxCommandsPerSpecialist, 1, 2000)),
    maxTokensPerSpecialist: Math.round(numberOr(input.maxTokensPerSpecialist, current.maxTokensPerSpecialist, 1000, 5_000_000)),
    maxReworkDepth: Math.round(numberOr(input.maxReworkDepth, current.maxReworkDepth, 0, 5)),
    maxQaNoConclusionAttempts: Math.round(numberOr(input.maxQaNoConclusionAttempts, current.maxQaNoConclusionAttempts, 1, 5)),
  }
}

function asSecurity(input: Record<string, unknown>): Partial<import('../contracts/config.js').SecuritySettings> {
  const output: Partial<import('../contracts/config.js').SecuritySettings> = {}
  if (input.commandMode !== undefined) output.commandMode = input.commandMode === 'sandbox' ? 'sandbox' : 'host'
  if (input.commandTimeoutMs !== undefined) output.commandTimeoutMs = Math.round(numberOr(input.commandTimeoutMs, 3_600_000, 0, 86_400_000))
  if (input.allowDockerFull !== undefined) output.allowDockerFull = boolOr(input.allowDockerFull, true)
  if (input.allowSudoListing !== undefined) output.allowSudoListing = boolOr(input.allowSudoListing, true)
  if (typeof input.extraExecutables === 'object' && input.extraExecutables !== null) {
    const extra: Record<string, string[]> = {}
    for (const [role, value] of Object.entries(input.extraExecutables)) {
      if (Array.isArray(value)) extra[role] = value.filter((item): item is string => typeof item === 'string').slice(0, 50)
    }
    output.extraExecutables = extra
  }
  return output
}

function asExploration(input: Record<string, unknown>): Partial<import('../contracts/config.js').ExplorationSettings> {
  const output: Partial<import('../contracts/config.js').ExplorationSettings> = {}
  if (input.frontierLimit !== undefined) output.frontierLimit = Math.round(numberOr(input.frontierLimit, 200, 1, 1000))
  if (input.autoExpand !== undefined) output.autoExpand = boolOr(input.autoExpand, true)
  if (input.riskCeiling !== undefined) output.riskCeiling = Math.round(numberOr(input.riskCeiling, 5, 0, 5))
  if (input.autoApproveRisk !== undefined) output.autoApproveRisk = Math.round(numberOr(input.autoApproveRisk, 1, 0, 5))
  if (input.parallelBatchMax !== undefined) output.parallelBatchMax = Math.round(numberOr(input.parallelBatchMax, 4, 1, 8))
  if (input.maxInlineCandidatesPerNode !== undefined) output.maxInlineCandidatesPerNode = Math.round(numberOr(input.maxInlineCandidatesPerNode, 5, 1, 20))
  if (input.staffReviewEnabled !== undefined) output.staffReviewEnabled = boolOr(input.staffReviewEnabled, true)
  if (input.staffReviewBatchMax !== undefined) output.staffReviewBatchMax = Math.round(numberOr(input.staffReviewBatchMax, 4, 1, 12))
  if (input.unlimitedTokens !== undefined) output.unlimitedTokens = boolOr(input.unlimitedTokens, true)
  if (input.tokenBudget !== undefined) output.tokenBudget = Math.round(numberOr(input.tokenBudget, 5_000_000, 1_000_000, 1_000_000_000))
  if (input.stallRecoveryEnabled !== undefined) output.stallRecoveryEnabled = boolOr(input.stallRecoveryEnabled, true)
  if (input.stallIdleWaitMs !== undefined) output.stallIdleWaitMs = Math.round(numberOr(input.stallIdleWaitMs, 60_000, 5_000, 3_600_000))
  if (input.stallFailureThreshold !== undefined) output.stallFailureThreshold = Math.round(numberOr(input.stallFailureThreshold, 5, 2, 50))
  if (input.stallCheckTimeoutMs !== undefined) output.stallCheckTimeoutMs = Math.round(numberOr(input.stallCheckTimeoutMs, 300_000, 30_000, 3_600_000))
  if (input.allHandsEnabled !== undefined) output.allHandsEnabled = boolOr(input.allHandsEnabled, true)
  if (input.allHandsReportTimeoutMs !== undefined) output.allHandsReportTimeoutMs = Math.round(numberOr(input.allHandsReportTimeoutMs, 120_000, 30_000, 1_800_000))
  if (input.allHandsStaffTimeoutMs !== undefined) output.allHandsStaffTimeoutMs = Math.round(numberOr(input.allHandsStaffTimeoutMs, 180_000, 30_000, 1_800_000))
  if (input.allHandsDecisionTimeoutMs !== undefined) output.allHandsDecisionTimeoutMs = Math.round(numberOr(input.allHandsDecisionTimeoutMs, 300_000, 30_000, 1_800_000))
  if (input.allHandsMaxParticipants !== undefined) output.allHandsMaxParticipants = Math.round(numberOr(input.allHandsMaxParticipants, 12, 4, 32))
  return output
}

function asEnvironment(input: Record<string, unknown>): Partial<import('../contracts/config.js').EnvironmentSettings> {
  const output: Partial<import('../contracts/config.js').EnvironmentSettings> = {}
  if (input.allowToolInstall !== undefined) output.allowToolInstall = boolOr(input.allowToolInstall, true)
  if (input.allowToolAuthoring !== undefined) output.allowToolAuthoring = boolOr(input.allowToolAuthoring, true)
  if (input.allowHostInstall !== undefined) output.allowHostInstall = boolOr(input.allowHostInstall, false)
  if (input.executionBackend === 'auto' || input.executionBackend === 'host' || input.executionBackend === 'docker') output.executionBackend = input.executionBackend
  if (input.dockerImage !== undefined) output.dockerImage = String(input.dockerImage).trim().slice(0, 240) || 'kalilinux/kali-rolling'
  if (input.dockerNetwork !== undefined) output.dockerNetwork = String(input.dockerNetwork).trim().slice(0, 80) || 'bridge'
  return output
}

function asMemory(input: Record<string, unknown>): Partial<import('../contracts/config.js').MemorySettings> {
  const output: Partial<import('../contracts/config.js').MemorySettings> = {}
  if (input.maxEntries !== undefined) output.maxEntries = Math.round(numberOr(input.maxEntries, 20, 1, 100))
  if (input.maxChars !== undefined) output.maxChars = Math.round(numberOr(input.maxChars, 4000, 200, 4000))
  return output
}

function asReport(input: Record<string, unknown>): Partial<import('../contracts/config.js').ReportSettings> {
  const output: Partial<import('../contracts/config.js').ReportSettings> = {}
  if (input.titlePrefix !== undefined) output.titlePrefix = stringOr(input.titlePrefix, '红队评估报告').slice(0, 200)
  if (input.footer !== undefined) output.footer = stringOr(input.footer, '').slice(0, 4000)
  if (input.language !== undefined) output.language = stringOr(input.language, 'zh') === 'en' ? 'en' : 'zh'
  if (input.includeEvidence !== undefined) output.includeEvidence = boolOr(input.includeEvidence, true)
  return output
}

function asAppearance(input: Record<string, unknown>): Partial<import('../contracts/config.js').AppearanceSettings> {
  const output: Partial<import('../contracts/config.js').AppearanceSettings> = {}
  if (input.accent !== undefined) { const accent = stringOr(input.accent, ''); if (/^#[0-9a-fA-F]{6}$/.test(accent)) output.accent = accent }
  if (input.accent2 !== undefined) { const accent2 = stringOr(input.accent2, ''); if (/^#[0-9a-fA-F]{6}$/.test(accent2)) output.accent2 = accent2 }
  if (input.scanlines !== undefined) output.scanlines = boolOr(input.scanlines, true)
  if (input.radarScanline !== undefined) output.radarScanline = boolOr(input.radarScanline, true)
  if (input.verticalScanline !== undefined) output.verticalScanline = boolOr(input.verticalScanline, true)
  if (input.edgeFlowDots !== undefined) output.edgeFlowDots = boolOr(input.edgeFlowDots, true)
  if (input.radarScanline === undefined && input.verticalScanline === undefined && input.scanlines !== undefined) {
    const on = boolOr(input.scanlines, true)
    output.radarScanline = on
    output.verticalScanline = on
  }
  if (input.grid !== undefined) output.grid = boolOr(input.grid, true)
  if (input.minimap !== undefined) output.minimap = boolOr(input.minimap, true)
  if (input.labels !== undefined) output.labels = boolOr(input.labels, true)
  if (input.graphAnimation !== undefined) output.graphAnimation = input.graphAnimation === 'off' || input.graphAnimation === 'subtle' || input.graphAnimation === 'full' ? input.graphAnimation : 'full'
  if (input.density !== undefined) output.density = input.density === 'compact' || input.density === 'comfortable' ? input.density : 'normal'
  if (input.traceLimit !== undefined) output.traceLimit = Math.round(numberOr(input.traceLimit, 500, 100, 5000))
  if (input.followTheme !== undefined) output.followTheme = boolOr(input.followTheme, false)
  return output
}

function asTiers(input: Record<string, unknown>): Record<string, import('../contracts/config.js').ModelTierSetting> {
  const output: Record<string, import('../contracts/config.js').ModelTierSetting> = {}
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== 'object' || value === null) continue
    const record = value as Record<string, unknown>
    const effort = stringOr(record.reasoningEffort, '')
    output[key] = {
      label: stringOr(record.label, key).slice(0, 40),
      modelRef: stringOr(record.modelRef, '').slice(0, 80),
      provider: stringOr(record.provider, '').slice(0, 80),
      model: stringOr(record.model, '').slice(0, 160),
      reasoningEffort: ['', 'off', 'low', 'medium', 'high', 'max'].includes(effort) ? effort : '',
      maxTokens: Math.round(numberOr(record.maxTokens, 0, 0, 1_000_000)),
    }
  }
  return output
}

function asRoleTiers(input: Record<string, unknown>): Record<string, string> {
  const output: Record<string, string> = {}
  for (const [role, value] of Object.entries(input)) {
    if (typeof value === 'string' && value.length > 0) output[role] = value
  }
  return output
}


interface DshCredentialsLike {
  set(ref: string, key: string): Promise<void>
  unset?(ref: string): Promise<void>
  describe?(ref: string): Promise<{ configured?: boolean } | undefined>
}

interface DshSettingsLike {
  update(ns: string, patch: object): Promise<void>
  mutate?(ns: string, ops: Array<{ op: 'set' | 'unset'; path: string[] }>): Promise<void>
}

interface DshLlmLike {
  listProviders?(): Promise<Array<{ id: string }>>
}

const MODEL_PROTOCOLS = ['openai-completions', 'openai-responses', 'anthropic-messages']
const MODEL_REASONING = ['off', 'low', 'medium', 'high', 'max']

function modelIdOf(seed: number): string {
  return `cm_${seed.toString(36)}`
}

/** Register custom models into DSH: credentials + llm-pi-ai provider routes. */
export async function applyCustomModels(env: ConfigEnv, incoming: Array<Record<string, unknown>>): Promise<import('../contracts/config.js').CustomModelSetting[]> {
  const ctx = env.ctx
  if (ctx === undefined) {
    if (incoming.length > 0) throw new (await import('../contracts/errors.js')).VeneryError('FORBIDDEN', '当前环境没有 DSH ctx，无法注册自定义模型')
    return []
  }
  const settings = ctx.get('settings') as unknown as DshSettingsLike | undefined
  const credentials = ctx.get('credentials') as unknown as DshCredentialsLike | undefined
  if (settings === undefined || credentials === undefined) {
    throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', 'DSH settings/credentials 服务不可用，无法注册自定义模型')
  }
  const previous = env.settings.get().customModels
  const previousById = new Map(previous.map((row) => [row.id, row]))
  const rows: import('../contracts/config.js').CustomModelSetting[] = []
  const names = new Set<string>()
  const providers: Record<string, unknown> = {}
  let seed = env.clock.now()
  for (const raw of incoming) {
    const id = (typeof raw.id === 'string' && raw.id.length > 0 ? raw.id : modelIdOf(seed++)).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)
    const prior = previousById.get(id)
    const name = String(raw.name ?? '').trim()
    if (name.length === 0) throw new (await import('../contracts/errors.js')).VeneryError('VALIDATION', '自定义模型缺少名称')
    if (names.has(name.toLowerCase())) throw new (await import('../contracts/errors.js')).VeneryError('VALIDATION', `模型名称重复：${name}`)
    names.add(name.toLowerCase())
    const baseURL = String(raw.baseURL ?? '').trim().replace(/\/+$/, '')
    if (!/^https?:\/\//i.test(baseURL)) throw new (await import('../contracts/errors.js')).VeneryError('VALIDATION', `模型「${name}」的 Base URL 必须以 http(s):// 开头`)
    const model = String(raw.model ?? '').trim()
    if (model.length === 0) throw new (await import('../contracts/errors.js')).VeneryError('VALIDATION', `模型「${name}」缺少 API model id`)
    const protocol = MODEL_PROTOCOLS.includes(String(raw.protocol ?? '')) ? String(raw.protocol) : 'openai-completions'
    const reasoning = MODEL_REASONING.includes(String(raw.reasoning ?? '')) ? String(raw.reasoning) : 'medium'
    const provider = prior?.provider ?? `venery-${id}`
    const keyRef = prior?.keyRef ?? `VENERY_MODEL_${id.toUpperCase()}`
    const apiKey = typeof raw.apiKey === 'string' ? raw.apiKey.trim() : ''
    if (apiKey.length > 0) {
      if (typeof credentials.set !== 'function') throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', 'credentials 服务不可用')
      await credentials.set(keyRef, apiKey)
    } else if (prior === undefined) {
      const info = await credentials.describe?.(keyRef).catch(() => undefined)
      if (info?.configured !== true) throw new (await import('../contracts/errors.js')).VeneryError('VALIDATION', `模型「${name}」缺少 API Key`)
    }
    rows.push({
      id, name, provider, keyRef, baseURL, protocol, model, reasoning,
      createdAt: prior?.createdAt ?? env.clock.now(),
    })
    providers[provider] = {
      displayName: name,
      api: protocol,
      baseURL,
      apiKeyEnv: keyRef,
      models: [{
        id: model,
        name,
        reasoningEfforts: Object.fromEntries(MODEL_REASONING.map((level) => [level, level === 'off' ? null : level])),
      }],
    }
  }
  if (Object.keys(providers).length > 0) {
    await settings.update('llm-pi-ai', { providers })
    const llm = ctx.get('llm') as unknown as DshLlmLike | undefined
    if (llm?.listProviders !== undefined) {
      const missing = new Set(Object.keys(providers))
      const deadline = Date.now() + 8000
      while (missing.size > 0 && Date.now() < deadline) {
        const ids = new Set((await llm.listProviders()).map((row) => row.id))
        for (const provider of [...missing]) if (ids.has(provider)) missing.delete(provider)
        if (missing.size > 0) await new Promise((resolve) => setTimeout(resolve, 150))
      }
      if (missing.size > 0) {
        throw new (await import('../contracts/errors.js')).VeneryError('INTERNAL', `模型 provider 注册未生效：${[...missing].join(', ')}`)
      }
    }
  }
  const nextIds = new Set(rows.map((row) => row.id))
  const removed = previous.filter((row) => !nextIds.has(row.id))
  if (removed.length > 0 && settings.mutate !== undefined) {
    await settings.mutate('llm-pi-ai', removed.map((row) => ({ op: 'unset' as const, path: ['providers', row.provider] })))
    for (const row of removed) await credentials.unset?.(row.keyRef).catch(() => undefined)
  }
  return rows
}


async function keyConfigured(env: ConfigEnv, ref: string): Promise<boolean> {
  try {
    const credentials = env.ctx?.get('credentials') as unknown as DshCredentialsLike | undefined
    if (credentials?.describe === undefined) return false
    const info = await credentials.describe(ref)
    return info?.configured === true
  } catch {
    return false
  }
}


function asCapability(input: Record<string, unknown>): import('../../shared/capability-types.js').CapabilitySettings {
  const base = defaultCapabilitySettings()
  const object = (value: unknown): Record<string, unknown> => typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
  const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 20) : []
  const skillsRaw = object(input.skills)
  const mcpRaw = object(input.mcp)
  const aiRaw = object(input.ai)
  const skillAssignments = { ...base.skills.assignments }
  for (const key of Object.keys(skillAssignments) as Array<keyof typeof skillAssignments>) skillAssignments[key] = strings(object(skillsRaw.assignments)[key])
  const mcpAssignments = { ...base.mcp.assignments }
  for (const key of Object.keys(mcpAssignments) as Array<keyof typeof mcpAssignments>) mcpAssignments[key] = strings(object(mcpRaw.assignments)[key])
  return {
    skills: {
      directories: Array.isArray(skillsRaw.directories) ? skillsRaw.directories.filter((row): row is { path: string; enabled: boolean } => typeof row === 'object' && row !== null && typeof (row as { path?: unknown }).path === 'string').slice(0, 20).map((row) => ({ path: String(row.path).slice(0, 1024), enabled: (row as { enabled?: boolean }).enabled !== false, recursive: (row as { recursive?: boolean }).recursive !== false, maxDepth: Math.round(numberOr((row as { maxDepth?: unknown }).maxDepth, 8, 1, 32)), followSymlinks: (row as { followSymlinks?: boolean }).followSymlinks === true, excludeDirs: Array.isArray((row as { excludeDirs?: unknown }).excludeDirs) ? (((row as unknown as { excludeDirs: unknown[] }).excludeDirs).filter((item): item is string => typeof item === 'string').slice(0, 50)) : DEFAULT_EXCLUDED_DIRS })) : [],
      assignments: skillAssignments,
      progressive: {
        enabled: (skillsRaw.progressive as Record<string, unknown> | undefined)?.enabled !== false,
        catalogSize: Math.round(numberOr((skillsRaw.progressive as Record<string, unknown> | undefined)?.catalogSize, base.skills.progressive.catalogSize, 1, 128)),
        maxLoadedSkillsPerRun: Math.round(numberOr((skillsRaw.progressive as Record<string, unknown> | undefined)?.maxLoadedSkillsPerRun, base.skills.progressive.maxLoadedSkillsPerRun, 1, 128)),
        maxLoadedBytesPerRun: Math.round(numberOr((skillsRaw.progressive as Record<string, unknown> | undefined)?.maxLoadedBytesPerRun, base.skills.progressive.maxLoadedBytesPerRun, 1024, 8 * 1024 * 1024)),
        maxSkillBytes: Math.round(numberOr((skillsRaw.progressive as Record<string, unknown> | undefined)?.maxSkillBytes, base.skills.progressive.maxSkillBytes, 1024, 4 * 1024 * 1024)),
        autoIncludeUnassigned: (skillsRaw.progressive as Record<string, unknown> | undefined)?.autoIncludeUnassigned === true,
        includeCatalogInPrompt: (skillsRaw.progressive as Record<string, unknown> | undefined)?.includeCatalogInPrompt !== false,
        showLoadedSkillsInTrace: (skillsRaw.progressive as Record<string, unknown> | undefined)?.showLoadedSkillsInTrace !== false,
      },
      maxFileBytes: Math.round(numberOr(skillsRaw.maxFileBytes, base.skills.maxFileBytes, 1024, 4 * 1024 * 1024)),
      maxSkills: Math.round(numberOr(skillsRaw.maxSkills, base.skills.maxSkills, 1, 128)),
      lastScanAt: typeof skillsRaw.lastScanAt === 'number' ? skillsRaw.lastScanAt : null,
    },
    mcp: { assignments: mcpAssignments, servers: Array.isArray(mcpRaw.servers) ? mcpRaw.servers.filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null).slice(0, 20).map((row) => ({ name: String(row.name ?? '').slice(0, 64), enabled: row.enabled !== false, transport: row.transport === 'stdio' ? 'stdio' as const : 'streamable-http' as const, command: String(row.command ?? '').slice(0, 1024), args: Array.isArray(row.args) ? row.args.filter((v): v is string => typeof v === 'string').slice(0, 50) : [], env: Object.fromEntries(Object.entries(typeof row.env === 'object' && row.env !== null ? row.env as Record<string, unknown> : {}).filter(([, v]) => typeof v === 'string').slice(0, 50).map(([k, v]) => [k, String(v)])), cwd: String(row.cwd ?? '').slice(0, 1024), url: String(row.url ?? '').slice(0, 2048), headers: Object.fromEntries(Object.entries(typeof row.headers === 'object' && row.headers !== null ? row.headers as Record<string, unknown> : {}).filter(([, v]) => typeof v === 'string').slice(0, 50).map(([k, v]) => [k, String(v)])), startupTimeoutMs: Math.round(numberOr(row.startupTimeoutMs, 30000, 1000, 300000)) })) : [] },
    ai: {
      tier: typeof aiRaw.tier === 'string' ? aiRaw.tier.slice(0, 80) : '',
      maxSkillsPerRole: Math.round(numberOr(aiRaw.maxSkillsPerRole, 8, 1, 20)),
      maxMcpPerRole: Math.round(numberOr(aiRaw.maxMcpPerRole, 4, 1, 10)),
      mode: aiRaw.mode === 'replace' ? 'replace' : 'merge',
    },
  }
}


/** Effective defaults shown in Prompt Center when a field has not been saved. */
export function defaultPromptSettings(_settings: import('../contracts/config.js').VenerySettings): import('../contracts/config.js').PromptSettings {
  return JSON.parse(JSON.stringify(DEFAULT_PROMPTS)) as import('../contracts/config.js').PromptSettings
}


function asWechat(input: Record<string, unknown>): Partial<import('../contracts/config.js').WeChatSettings> {
  const output: Partial<import('../contracts/config.js').WeChatSettings> = {}
  if (input.enabled !== undefined) output.enabled = input.enabled === true
  if (input.baseUrl !== undefined) output.baseUrl = stringOr(input.baseUrl, 'https://ilinkai.weixin.qq.com').slice(0, 300)
  if (input.botId !== undefined) output.botId = stringOr(input.botId, '').slice(0, 200)
  if (input.ilinkUserId !== undefined) output.ilinkUserId = stringOr(input.ilinkUserId, '').slice(0, 200)
  if (input.defaultTo !== undefined) output.defaultTo = stringOr(input.defaultTo, '').slice(0, 200)
  if (input.projectId !== undefined) output.projectId = stringOr(input.projectId, '').slice(0, 200)
  if (input.lastError !== undefined) output.lastError = stringOr(input.lastError, '').slice(0, 1000)
  if (input.boundAt !== undefined) output.boundAt = numberOr(input.boundAt, 0, 0, 9_000_000_000_000)
  if (input.bridgeStatus !== undefined) output.bridgeStatus = input.bridgeStatus === 'online' || input.bridgeStatus === 'connecting' || input.bridgeStatus === 'awaiting_first_message' || input.bridgeStatus === 'degraded' || input.bridgeStatus === 'disabled' || input.bridgeStatus === 'binding' || input.bridgeStatus === 'unbound' ? input.bridgeStatus : 'unbound'
  if (input.lastPollAt !== undefined) output.lastPollAt = numberOr(input.lastPollAt, 0, 0, 9_000_000_000_000)
  if (input.lastMessageAt !== undefined) output.lastMessageAt = numberOr(input.lastMessageAt, 0, 0, 9_000_000_000_000)
  if (input.lastSendAt !== undefined) output.lastSendAt = numberOr(input.lastSendAt, 0, 0, 9_000_000_000_000)
  if (input.helpDeliveredAt !== undefined) output.helpDeliveredAt = numberOr(input.helpDeliveredAt, 0, 0, 9_000_000_000_000)
  return output
}
