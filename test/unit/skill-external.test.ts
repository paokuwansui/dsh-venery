import { describe, expect, it } from 'vitest'
import { defaultCapabilitySettings } from '../../src/shared/capability-types.js'
import { RunSkillRuntime, type ExternalSkillSource } from '../../src/host/skills/skill-router.js'

describe('DSH native skill fallback', () => {
  it('can search and load DSH redteam skills without a local directory assignment', async () => {
    const external: ExternalSkillSource = {
      list: async () => [
        { name: 'recon-pipeline', description: 'ProjectDiscovery 子域/端口/存活流水线', modelInvocable: true },
        { name: 'active-scan', description: 'nmap/masscan 主动端口扫描', modelInvocable: true },
      ],
      load: async (name) => name === 'recon-pipeline'
        ? { name, content: '# recon-pipeline\nsubfinder -> dnsx -> naabu -> httpx' }
        : null,
    }
    const runtime = new RunSkillRuntime(
      [],
      [],
      new Set<string>(),
      defaultCapabilitySettings().skills.progressive,
      external,
    )
    const hits = await runtime.search('子域')
    expect(hits.some((entry) => entry.name === 'recon-pipeline')).toBe(true)
    const loaded = await runtime.load('recon-pipeline')
    expect(loaded?.content).toContain('subfinder -> dnsx')
    expect(await runtime.load('active-scan')).toBeNull()
  })
})
