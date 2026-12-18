/** Shared service environment and runtime hooks. */

import type { PluginConfig, VenerySettings } from '../contracts/config.js'
import type { Clock, IdGenerator } from '../contracts/ids.js'
import type { MissionStore } from '../storage/mission-store.js'
import type { ProjectRegistry } from '../storage/project-registry.js'
import type { SettingsStore } from '../storage/settings-store.js'
import type { SecretStore } from '../storage/secret-store.js'
import type { BlobStore } from '../storage/blob-store.js'
import type { CommandBus } from './command-bus.js'
import type { Actor } from '../../shared/entities.js'
import type { DshContext } from '../contracts/dsh.js'

export interface RuntimeHooks {
  /** Start the commander agent for one human message. Fire-and-forget. */
  startCommanderRun(text: string, tier?: string, targetUserId?: string): void
  /** Cancel the commander's active run, if any. */
  stopCommanderRun(): void
  /** Ask the QA seat to review one submitted task. */
  requestQa(taskId: string): void
  /** Stop one agent (non-core) and release its work. */
  stopAgent(agentId: string, reason: string, runId?: string): void
  /** Run the staff planner on a mission and write a plan. */
  requestPlan(goalText: string): void
  /** Ask staff to review targets and optionally submit candidate actions. */
  requestCandidateReview?(nodeIds: string[]): boolean
  /** Wake a core seat from a scheduled automation rule. */
  requestCoreAutomation?(role: 'commander' | 'staff', instruction: string, meta: { ruleId: string; title: string; dedupeKey: string }): void
  /** Ask staff to inspect and optimize the current task flow. */
  requestStaffReview?(instruction: string): boolean
  /** Whether a staff candidate review is currently in flight. */
  candidateReviewPending?(): boolean
  /** Wake the runtime scheduler (never a polling loop). */
  schedule(): void
  /** Number of specialist runs currently alive (including post-submit turns). */
  activeSpecialistRuns?(): number
  /** Abort every active agent run (pause/dispose). */
  abortAllRuns(reason: string): void
  abortTask?(taskId: string, reason: string): void
  killAllCommands?(reason: string): void
  notifyCommander?(text: string, dedupeKey?: string): void
  notifyWeChat?(text: string, targetUserId?: string): void
}

export interface ServiceEnv {
  store: MissionStore
  bus: CommandBus
  clock: Clock
  ids: IdGenerator
  config: PluginConfig
  settings: SettingsStore
  secrets: SecretStore
  ctx?: DshContext
  registry: ProjectRegistry
  blobs: BlobStore
  hooks: RuntimeHooks
  wechat?: import('../wechat/wechat-bridge.js').WeChatBridge
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
}

export function currentSettings(env: ServiceEnv): VenerySettings {
  return env.settings.get()
}

export function actorProject(env: ServiceEnv): string {
  return env.store.projectId
}

export interface ActorBound {
  actor: Actor
}
