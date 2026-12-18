/** Plugin configuration, resolved from the bundle patch with safe defaults. */

import { homedir } from 'node:os'
import { join } from 'node:path'
import type { AgentSpec, AutomationRule } from '../../shared/entities.js'
import { defaultCapabilitySettings, type CapabilitySettings } from '../../shared/capability-types.js'
import { DEFAULT_PROMPTS } from '../../shared/prompt-defaults.js'
import { validation } from './errors.js'

export interface PluginConfig {
  root: string
  maxConcurrentSpecialists: number
  maxAutomationAgents: number
  commandTimeoutMs: number
  taskLeaseMs: number
  agentTimeoutMs: {
    commander: number
    staff: number
    specialist: number
    qa: number
  }
  maxStepsPerSpecialist: number
  maxMinutesPerSpecialist: number
  frontierLimit: number
  boardLimit: number
  memoryMaxEntries: number
  memoryMaxChars: number
  sseHeartbeatMs: number
  sseQueueLimit: number
  dispatcherRetryDelaysMs: number[]
  deadLetterReplayCooldownMs: number
  enableAgents: boolean
}

const BASE: Omit<PluginConfig, 'root'> = {
  maxConcurrentSpecialists: 4,
  maxAutomationAgents: 3,
  commandTimeoutMs: 3_600_000,
  taskLeaseMs: 900_000,
  agentTimeoutMs: { commander: 600_000, staff: 1_200_000, specialist: 3_600_000, qa: 600_000 },
  maxStepsPerSpecialist: 100,
  maxMinutesPerSpecialist: 240,
  frontierLimit: 200,
  boardLimit: 200,
  memoryMaxEntries: 20,
  memoryMaxChars: 4000,
  sseHeartbeatMs: 15_000,
  sseQueueLimit: 1000,
  dispatcherRetryDelaysMs: [0, 0, 1000, 5000],
  deadLetterReplayCooldownMs: 30_000,
  enableAgents: true,
}

export function resolveDefaultRoot(): string {
  const home = process.env.DSH_HOME ?? join(homedir(), '.dsh')
  return join(home, 'recon', 'v2')
}

function numberField(value: unknown, fallback: number, min: number, max: number, name: string): number {
  if (value === undefined || value === null) return fallback
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw validation(`配置 ${name} 必须是 ${min}..${max} 之间的数字`)
  }
  return value
}

export function normalizeConfig(input: unknown): PluginConfig {
  const raw = typeof input === 'object' && input !== null ? (input as Record<string, unknown>) : {}
  const timeouts = typeof raw.agentTimeoutMs === 'object' && raw.agentTimeoutMs !== null
    ? (raw.agentTimeoutMs as Record<string, unknown>)
    : {}
  const root = typeof raw.root === 'string' && raw.root.trim().length > 0 ? raw.root : resolveDefaultRoot()
  return {
    root,
    maxConcurrentSpecialists: numberField(raw.maxConcurrentSpecialists, BASE.maxConcurrentSpecialists, 1, 32, 'maxConcurrentSpecialists'),
    maxAutomationAgents: numberField(raw.maxAutomationAgents, BASE.maxAutomationAgents, 0, 32, 'maxAutomationAgents'),
    commandTimeoutMs: numberField(raw.commandTimeoutMs, BASE.commandTimeoutMs, 0, 86_400_000, 'commandTimeoutMs'),
    taskLeaseMs: numberField(raw.taskLeaseMs, BASE.taskLeaseMs, 60_000, 86_400_000, 'taskLeaseMs'),
    agentTimeoutMs: {
      commander: numberField(timeouts.commander, BASE.agentTimeoutMs.commander, 10_000, 86_400_000, 'agentTimeoutMs.commander'),
      staff: numberField(timeouts.staff, BASE.agentTimeoutMs.staff, 10_000, 86_400_000, 'agentTimeoutMs.staff'),
      specialist: numberField(timeouts.specialist, BASE.agentTimeoutMs.specialist, 10_000, 86_400_000, 'agentTimeoutMs.specialist'),
      qa: numberField(timeouts.qa, BASE.agentTimeoutMs.qa, 10_000, 86_400_000, 'agentTimeoutMs.qa'),
    },
    maxStepsPerSpecialist: numberField(raw.maxStepsPerSpecialist, BASE.maxStepsPerSpecialist, 1, 1000, 'maxStepsPerSpecialist'),
    maxMinutesPerSpecialist: numberField(raw.maxMinutesPerSpecialist, BASE.maxMinutesPerSpecialist, 1, 2880, 'maxMinutesPerSpecialist'),
    frontierLimit: numberField(raw.frontierLimit, BASE.frontierLimit, 1, 1000, 'frontierLimit'),
    boardLimit: numberField(raw.boardLimit, BASE.boardLimit, 50, 1000, 'boardLimit'),
    memoryMaxEntries: numberField(raw.memoryMaxEntries, BASE.memoryMaxEntries, 1, 50, 'memoryMaxEntries'),
    memoryMaxChars: numberField(raw.memoryMaxChars, BASE.memoryMaxChars, 200, 20_000, 'memoryMaxChars'),
    sseHeartbeatMs: numberField(raw.sseHeartbeatMs, BASE.sseHeartbeatMs, 1000, 120_000, 'sseHeartbeatMs'),
    sseQueueLimit: numberField(raw.sseQueueLimit, BASE.sseQueueLimit, 10, 10_000, 'sseQueueLimit'),
    dispatcherRetryDelaysMs: Array.isArray(raw.dispatcherRetryDelaysMs)
      ? raw.dispatcherRetryDelaysMs.map((value) => numberField(value, 0, 0, 60_000, 'dispatcherRetryDelaysMs'))
      : [...BASE.dispatcherRetryDelaysMs],
    deadLetterReplayCooldownMs: numberField(raw.deadLetterReplayCooldownMs, BASE.deadLetterReplayCooldownMs, 0, 600_000, 'deadLetterReplayCooldownMs'),
    enableAgents: raw.enableAgents === false ? false : true,
  }
}

/* --------------------------------------------------------------- settings file */


export interface OperatorSettings {
  displayName: string
  organization: string
  authorizationNote: string
  defaultScope: string
  confirmDestructive: boolean
  /** Global default: commander-issued tasks and exploration actions are pre-authorized. */
  autoAuthorizeAll: boolean
}

export interface AgentSettings {
  maxConcurrentSpecialists: number
  maxAutomationAgents: number
  enableAgents: boolean
  timeoutMs: { commander: number; staff: number; specialist: number; qa: number }
  maxStepsPerSpecialist: number
  maxMinutesPerSpecialist: number
  maxCommandsPerSpecialist: number
  maxTokensPerSpecialist: number
  maxReworkDepth: number
  maxQaNoConclusionAttempts: number
}

export interface SecuritySettings {
  commandMode: 'sandbox' | 'host'
  commandTimeoutMs: number
  allowDockerFull: boolean
  allowSudoListing: boolean
  extraExecutables: Record<string, string[]>
}

export interface ExplorationSettings {
  frontierLimit: number
  autoExpand: boolean
  riskCeiling: number
  autoApproveRisk: number
  parallelBatchMax: number
  maxInlineCandidatesPerNode: number
  staffReviewEnabled: boolean
  staffReviewBatchMax: number
  /** Unlimited exploration token budget (0 maxTokens = unlimited). */
  unlimitedTokens: boolean
  /** Finite token budget used when unlimitedTokens=false. */
  tokenBudget: number
  stallRecoveryEnabled: boolean
  stallIdleWaitMs: number
  /** Consecutive specialist run failures that trigger a recovery check while work is still active. */
  stallFailureThreshold: number
  stallCheckTimeoutMs: number
  allHandsEnabled: boolean
  allHandsReportTimeoutMs: number
  allHandsStaffTimeoutMs: number
  allHandsDecisionTimeoutMs: number
  allHandsMaxParticipants: number
}

export interface EnvironmentSettings {
  /** Allow agents to download/install tools when the configured scope permits it. */
  allowToolInstall: boolean
  /** Allow generating small Python tools/scripts for the current task. */
  allowToolAuthoring: boolean
  /** Allow system-wide host installation. Workspace/static-binary downloads remain allowed. */
  allowHostInstall: boolean
  /** Desired task execution backend. */
  executionBackend: 'auto' | 'host' | 'docker'
  /** Base image used when Venery must create a Docker sandbox. */
  dockerImage: string
  /** Docker network used by the mission sandbox. */
  dockerNetwork: string
}

export interface MemorySettings {
  maxEntries: number
  maxChars: number
}

export interface ReportSettings {
  titlePrefix: string
  footer: string
  language: 'zh' | 'en'
  includeEvidence: boolean
}

export interface AppearanceSettings {
  accent: string
  accent2: string
  scanlines: boolean
  radarScanline: boolean
  verticalScanline: boolean
  edgeFlowDots: boolean
  grid: boolean
  minimap: boolean
  labels: boolean
  density: 'compact' | 'normal' | 'comfortable'
  traceLimit: number
  followTheme: boolean
  graphAnimation: 'off' | 'subtle' | 'full'
}

export interface PromptSettings {
  common: string
  securityProtocol: string
  coreRoles: { commander: string; staff: string; specialist: string; qa: string }
  specialistRoles: { recon: string; vuln: string; exploit: string; reverse: string; privesc: string; lateral: string; report: string }
  capabilityPlanner: { system: string; user: string }
  runtime: { commanderTurn: string; specialistTurn: string; qaTurn: string }
  templates: {
    missionContext: string; taskContext: string; qaReview: string; reportInjection: string
    boardContext: string; assetContext: string; explorationContext: string; traceContext: string
    memoryContext: string; specialistCatalog: string; skillInjection: string; chatDigest: string; agentExtra: string
  }
  version: number
  updatedAt: number
}

export interface CustomModelSetting {
  id: string
  name: string
  provider: string
  keyRef: string
  baseURL: string
  protocol: string
  model: string
  reasoning: string
  createdAt: number
}

export interface ModelTierSetting {
  label: string
  modelRef: string
  provider: string
  model: string
  reasoningEffort: string
  maxTokens: number
}

export interface WeChatSettings {
  enabled: boolean
  baseUrl: string
  botId: string
  ilinkUserId: string
  defaultTo: string
  projectId: string
  lastError: string
  boundAt: number
  bridgeStatus: 'unbound' | 'binding' | 'connecting' | 'awaiting_first_message' | 'online' | 'degraded' | 'disabled'
  lastPollAt: number
  lastMessageAt: number
  lastSendAt: number
  helpDeliveredAt: number
}

export interface VenerySettings {
  schemaVersion: 2
  defaultsVersion: number
  revision: number
  updatedAt: number
  modelTiers: Record<string, ModelTierSetting>
  roleTiers: Record<string, string>
  customModels: CustomModelSetting[]
  rolePrompts: Record<string, string>
  commonPrompt: string
  prompts: PromptSettings
  board: { limit: number }
  automation: { rules: AutomationRule[] }
  operator: OperatorSettings
  agents: AgentSettings
  security: SecuritySettings
  exploration: ExplorationSettings
  memory: MemorySettings
  report: ReportSettings
  appearance: AppearanceSettings
  agentDefaults: Record<string, AgentSpec>
  capability: CapabilitySettings
  environment: EnvironmentSettings
  wechat: WeChatSettings
}

export function defaultSettings(): VenerySettings {
  return {
    schemaVersion: 2,
    defaultsVersion: 11,
    revision: 0,
    updatedAt: 0,
    modelTiers: {
      fast: { label: '快速', modelRef: '', provider: '', model: '', reasoningEffort: 'low', maxTokens: 0 },
      deep: { label: '深度', modelRef: '', provider: '', model: '', reasoningEffort: 'high', maxTokens: 0 },
      vision: { label: '视觉', modelRef: '', provider: '', model: '', reasoningEffort: 'medium', maxTokens: 0 },
      dsh: { label: 'DSH 默认', modelRef: '', provider: '', model: '', reasoningEffort: '', maxTokens: 0 },
    },
    roleTiers: {},
    customModels: [],
    rolePrompts: {},
    commonPrompt: '',
    prompts: JSON.parse(JSON.stringify(DEFAULT_PROMPTS)) as typeof DEFAULT_PROMPTS,
    board: { limit: 200 },
    automation: { rules: [] },
    operator: { displayName: '人类指挥官', organization: '', authorizationNote: '', defaultScope: '', confirmDestructive: true, autoAuthorizeAll: true },
    agents: {
      maxConcurrentSpecialists: 4,
      maxAutomationAgents: 3,
      enableAgents: true,
      timeoutMs: { commander: 600_000, staff: 1_200_000, specialist: 3_600_000, qa: 600_000 },
      maxStepsPerSpecialist: 100,
      maxMinutesPerSpecialist: 240,
      maxCommandsPerSpecialist: 500,
      maxTokensPerSpecialist: 500_000,
      maxReworkDepth: 2,
      maxQaNoConclusionAttempts: 2,
    },
    security: { commandMode: 'host', commandTimeoutMs: 3_600_000, allowDockerFull: true, allowSudoListing: true, extraExecutables: {} },
    exploration: { frontierLimit: 200, autoExpand: true, riskCeiling: 5, autoApproveRisk: 1, parallelBatchMax: 4, maxInlineCandidatesPerNode: 5, staffReviewEnabled: true, staffReviewBatchMax: 4, unlimitedTokens: true, tokenBudget: 5_000_000, stallRecoveryEnabled: true, stallIdleWaitMs: 60_000, stallFailureThreshold: 5, stallCheckTimeoutMs: 300_000, allHandsEnabled: true, allHandsReportTimeoutMs: 120_000, allHandsStaffTimeoutMs: 180_000, allHandsDecisionTimeoutMs: 300_000, allHandsMaxParticipants: 12 },
    memory: { maxEntries: 20, maxChars: 4000 },
    report: { titlePrefix: '红队评估报告', footer: '', language: 'zh', includeEvidence: true },
    appearance: {
      accent: '#22d3ee', accent2: '#e879f9', scanlines: true, radarScanline: true, verticalScanline: true, edgeFlowDots: true, grid: true,
      minimap: true, labels: true, density: 'normal', traceLimit: 500, followTheme: false, graphAnimation: 'full',
    },
    agentDefaults: {},
    capability: defaultCapabilitySettings(),
    environment: { allowToolInstall: true, allowToolAuthoring: true, allowHostInstall: false, executionBackend: 'auto', dockerImage: 'kalilinux/kali-rolling', dockerNetwork: 'bridge' },
    wechat: { enabled: false, baseUrl: 'https://ilinkai.weixin.qq.com', botId: '', ilinkUserId: '', defaultTo: '', projectId: '', lastError: '', boundAt: 0, bridgeStatus: 'unbound', lastPollAt: 0, lastMessageAt: 0, lastSendAt: 0, helpDeliveredAt: 0 },
  }
}
