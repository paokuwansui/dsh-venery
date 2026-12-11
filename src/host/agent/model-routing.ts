/** Resolve the model route for a role/tier. Shared by the adapter and tests. */

import type { ExecRole } from './roles.js'
import type { VenerySettings } from '../contracts/config.js'

export interface ResolvedModelRoute {
  provider: string
  model: string
  reasoningEffort?: string
  maxTokens?: number
}

export function resolveModelRoute(
  settings: VenerySettings,
  role: ExecRole,
  modelTier: string,
): ResolvedModelRoute | undefined {
  const tierKey = modelTier.length > 0 ? modelTier : (settings.roleTiers[role] ?? '')
  const tier = tierKey.length > 0 ? settings.modelTiers[tierKey] : undefined
  if (tier !== undefined) {
    const custom = (tier.modelRef ?? '').length > 0
      ? settings.customModels.find((row) => row.id === tier.modelRef)
      : undefined
    const provider = custom?.provider ?? tier.provider ?? ''
    const model = custom?.model ?? tier.model ?? ''
    if (provider.length > 0 && model.length > 0) {
      const effort = (tier.reasoningEffort ?? '').length > 0 ? tier.reasoningEffort : (custom?.reasoning ?? '')
      return {
        provider,
        model,
        ...(effort.length === 0 ? {} : { reasoningEffort: effort }),
        ...(tier.maxTokens > 0 ? { maxTokens: tier.maxTokens } : {}),
      }
    }
  }
  return undefined
}
