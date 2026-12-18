import { describe, expect, it } from 'vitest'
import { defaultSettings } from '../../src/host/contracts/config.js'
import { resolveModelRoute } from '../../src/host/agent/model-routing.js'

describe('model tier routing', () => {
  it('routes a role through its configured tier', () => {
    const settings = defaultSettings()
    settings.modelTiers.deep = { label: '深度', modelRef: '', provider: 'acme', model: 'reasoner', reasoningEffort: 'high', maxTokens: 8192 }
    settings.roleTiers.commander = 'deep'
    expect(resolveModelRoute(settings, 'commander', '')).toEqual({ provider: 'acme', model: 'reasoner', reasoningEffort: 'high', maxTokens: 8192 })
  })

  it('lets an explicit task tier override the role tier', () => {
    const settings = defaultSettings()
    settings.modelTiers.fast = { label: '快速', modelRef: '', provider: 'acme', model: 'mini', reasoningEffort: 'low', maxTokens: 0 }
    settings.modelTiers.deep = { label: '深度', modelRef: '', provider: 'acme', model: 'reasoner', reasoningEffort: 'high', maxTokens: 0 }
    settings.roleTiers.qa = 'deep'
    expect(resolveModelRoute(settings, 'qa', 'fast')).toEqual({ provider: 'acme', model: 'mini', reasoningEffort: 'low' })
  })

  it('binds a tier to a registered custom model', () => {
    const settings = defaultSettings()
    settings.customModels = [{
      id: 'cm_1', name: '本地模型', provider: 'venery-cm_1', keyRef: 'VENERY_MODEL_CM_1',
      baseURL: 'https://llm.local/v1', protocol: 'openai-completions', model: 'local-70b',
      reasoning: 'high', createdAt: 1,
    }]
    settings.modelTiers.deep = { label: '深度', modelRef: 'cm_1', provider: '', model: '', reasoningEffort: '', maxTokens: 4096 }
    settings.roleTiers.commander = 'deep'
    expect(resolveModelRoute(settings, 'commander', '')).toEqual({
      provider: 'venery-cm_1', model: 'local-70b', reasoningEffort: 'high', maxTokens: 4096,
    })
  })

  it('tolerates legacy tier entries without modelRef', () => {
    const settings = defaultSettings()
    settings.modelTiers.deep = { label: '深度', provider: 'legacy', model: 'm' } as never
    settings.roleTiers.qa = 'deep'
    expect(resolveModelRoute(settings, 'qa', '')).toEqual({ provider: 'legacy', model: 'm' })
  })

})

describe('custom tier strings', () => {
  it('accepts arbitrary tier keys in AgentSpecSchema', async () => {
    const { AgentSpecSchema } = await import('../../src/host/services/schemas.js')
    const { parseOrThrow } = await import('../../src/host/validation/v.js')
    const parsed = parseOrThrow(AgentSpecSchema, { name: 'x', tier: 'local-fast' })
    expect(parsed.tier).toBe('local-fast')
  })
})
