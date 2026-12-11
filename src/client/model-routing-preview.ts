/** Client-side mirror of host resolveModelRoute for transparent routing preview. */
import type { ConfigView } from './store/ui-store.js'

export interface EffectiveRoute {
  source: 'task' | 'role' | 'dsh-default'
  tierKey: string
  provider: string
  model: string
  reasoningEffort: string
  maxTokens: number
  valid: boolean
  warning: string | null
}

export function previewRoute(
  config: ConfigView,
  role: 'commander' | 'staff' | 'specialist' | 'qa',
  explicitTier?: string,
): EffectiveRoute {
  const explicit = (explicitTier ?? '').trim()
  const roleKey = explicit.length > 0 ? explicit : (config.roleTiers[role] ?? '')
  const source: EffectiveRoute['source'] = explicit.length > 0 ? 'task' : roleKey.length > 0 ? 'role' : 'dsh-default'
  if (roleKey.length > 0) {
    const tier = config.modelTiers[roleKey]
    if (tier === undefined) {
      return { source, tierKey: roleKey, provider: '', model: '', reasoningEffort: '', maxTokens: 0, valid: false, warning: `档位「${roleKey}」不存在，实际会回退到下一优先级。` }
    }
    const custom = tier.modelRef.length > 0 ? config.customModels.find((row) => row.id === tier.modelRef) : undefined
    const provider = custom?.provider ?? tier.provider
    const model = custom?.model ?? tier.model
    const effort = tier.reasoningEffort || custom?.reasoning || ''
    if (provider.trim().length > 0 && model.trim().length > 0) {
      return { source, tierKey: roleKey, provider, model, reasoningEffort: effort, maxTokens: tier.maxTokens, valid: true, warning: null }
    }
    return { source: 'dsh-default', tierKey: roleKey, provider: '', model: '', reasoningEffort: '', maxTokens: 0, valid: false, warning: '该档位缺少 provider 或 model，实际会回退到 DSH 默认模型。' }
  }
  return { source: 'dsh-default', tierKey: '', provider: '', model: '', reasoningEffort: '', maxTokens: 0, valid: true, warning: null }
}

export function routeSummary(route: EffectiveRoute): string {
  if (route.source === 'dsh-default' || route.provider.length === 0) return '使用 DSH 默认模型'
  const effort = route.reasoningEffort.length > 0 ? ` / 推理 ${route.reasoningEffort}` : ''
  return `${route.provider} / ${route.model}${effort}`
}
