import { describe, expect, it } from 'vitest'
import { DEFAULT_PROMPTS } from '../../src/shared/prompt-defaults.js'
import { rolePromptFor } from '../../src/host/agent/roles.js'
import { defaultSettings } from '../../src/host/contracts/config.js'

function countStrings(value: unknown): number {
  if (typeof value === 'string') return 1
  if (typeof value !== 'object' || value === null) return 0
  return Object.entries(value).filter(([key]) => !['version', 'updatedAt'].includes(key)).reduce((sum, [, child]) => sum + countStrings(child), 0)
}

describe('prompt defaults v2', () => {
  it('contains 31 editable prompt fields', () => {
    expect(countStrings(DEFAULT_PROMPTS)).toBe(31)
  })
  it('seeds security, core roles, runtime and templates', () => {
    expect(DEFAULT_PROMPTS.securityProtocol).toContain('最高优先级')
    expect(DEFAULT_PROMPTS.coreRoles.commander.length).toBeGreaterThan(100)
    expect(DEFAULT_PROMPTS.runtime.specialistTurn).toContain('本轮执行规则')
    expect(DEFAULT_PROMPTS.templates.taskContext).toContain('{{taskTitle}}')
  })
  it('does not fall back to hidden role prompts when fields are cleared', () => {
    const settings = defaultSettings()
    settings.prompts.securityProtocol = ''
    settings.prompts.common = ''
    settings.prompts.coreRoles.commander = ''
    const prompt = rolePromptFor('commander', settings)
    expect(prompt).not.toContain('你是“狩猎”红队探索系统的总指挥')
    expect(prompt).not.toContain('最高优先级')
    // The authorization policy is an intentional safety invariant, not a hidden prompt fallback.
    expect(prompt).toContain('授权策略')
  })
})
