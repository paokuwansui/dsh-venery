import { describe, expect, it } from 'vitest'
import { applyCustomModels } from '../../src/host/services/config-service.js'
import type { ServiceEnv } from '../../src/host/services/types.js'

describe('custom model registration', () => {
  it('writes the API key to credentials and registers baseURL/model into llm-pi-ai', async () => {
    const keys = new Map<string, string>()
    const updates: Array<{ ns: string; patch: Record<string, unknown> }> = []
    const fake = {
      async update(ns: string, patch: object) { updates.push({ ns, patch: patch as Record<string, unknown> }) },
      async mutate() { /* no-op */ },
    }
    const ctx = {
      get(name: string) {
        if (name === 'settings') return fake
        if (name === 'credentials') {
          return {
            async set(ref: string, key: string) { keys.set(ref, key) },
            async unset() { /* no-op */ },
            async describe() { return { configured: true } },
          }
        }
        if (name === 'llm') return { async listProviders() { return [{ id: 'venery-cm_test' }] } }
        return undefined
      },
    }
    const env = {
      ctx,
      clock: { now: () => 1000 },
      settings: { get: () => ({ customModels: [] }) },
    } as unknown as ServiceEnv
    const rows = await applyCustomModels(env, [{
      id: 'cm_test', name: '本地模型', baseURL: 'https://llm.local/v1',
      protocol: 'openai-completions', model: 'local-70b', reasoning: 'high', apiKey: 'sk-test',
    }])
    expect(rows).toHaveLength(1)
    expect(rows[0]?.provider).toBe('venery-cm_test')
    expect(keys.get('VENERY_MODEL_CM_TEST')).toBe('sk-test')
    const provider = (updates[0]?.patch.providers as Record<string, Record<string, unknown>>)['venery-cm_test']
    expect(provider?.baseURL).toBe('https://llm.local/v1')
    expect(provider?.api).toBe('openai-completions')
    expect(provider?.apiKeyEnv).toBe('VENERY_MODEL_CM_TEST')
  })
})
