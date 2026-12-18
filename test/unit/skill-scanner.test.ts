import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseSkillFile, scanSkills } from '../../src/host/skills/skill-catalog.js'
import { discoverRedteamSkillDirectories } from '../../src/host/skills/skill-directories.js'

const VALID = `---\nname: dns-recon\ndescription: DNS 与子域枚举\nwhenToUse: 需要发现域名时\ndisable-model-invocation: false\nuser-invocable: true\n---\n# 正文\n`

describe('skill frontmatter', () => {
  it('parses required and optional fields', () => {
    const parsed = parseSkillFile(VALID)
    expect(parsed.name).toBe('dns-recon')
    expect(parsed.description).toContain('DNS')
    expect(parsed.modelInvocable).toBe(true)
    expect(parsed.userInvocable).toBe(true)
  })
  it('rejects invalid names and missing descriptions', () => {
    expect(() => parseSkillFile('---\nname: Bad Name\ndescription: x\n---\n')).toThrow()
    expect(() => parseSkillFile('---\nname: ok\n---\n')).toThrow()
  })
  it('parses quoted and boolean aliases', () => {
    const parsed = parseSkillFile("---\nname: x\n description: x\ndescription: 'quoted text'\ndisable-model-invocation: yes\nuser-invocable: no\n---\nbody")
    expect(parsed.modelInvocable).toBe(false)
    expect(parsed.userInvocable).toBe(false)
    expect(parsed.description).toBe('quoted text')
  })
  it('accepts the singular DSH redteam role field', () => {
    const parsed = parseSkillFile(`---\nname: recon-pipeline\ndescription: 流水线\nrole: recon\n---\nbody`)
    expect(parsed.routing.roles).toEqual(['recon'])
  })
})

describe('skill directory scan', () => {
  it('finds SKILL.md packages and flat markdown, keeping invalid entries', async () => {
    const root = await mkdtemp(join(tmpdir(), 'venery-skill-'))
    try {
      await mkdir(join(root, 'pkg'), { recursive: true })
      await writeFile(join(root, 'pkg', 'SKILL.md'), VALID)
      await writeFile(join(root, 'flat.md'), VALID.replace('dns-recon', 'flat-skill'))
      await writeFile(join(root, 'bad.md'), '---\nname: bad name\n---\n')
      await mkdir(join(root, 'nested', 'deep'), { recursive: true })
      await writeFile(join(root, 'nested', 'deep', 'nested.md'), VALID.replace('dns-recon', 'nested-skill'))
      await mkdir(join(root, 'nested', 'pkg'), { recursive: true })
      await writeFile(join(root, 'nested', 'pkg', 'SKILL.md'), VALID.replace('dns-recon', 'nested-package'))
      const result = await scanSkills([{ path: root, enabled: true, recursive: true, maxDepth: 8, followSymlinks: false, excludeDirs: [] }], { maxFileBytes: 262144, maxSkills: 2000 })
      expect(result.skills.map((skill) => skill.name).sort()).toEqual(['dns-recon', 'flat-skill', 'nested-package', 'nested-skill'])
      expect(result.invalid.length).toBe(1)
      expect(result.directories[0]?.status).toBe('ok')
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  })
  it('reports a missing directory instead of crashing', async () => {
    const result = await scanSkills([{ path: '/definitely/not/here', enabled: true, recursive: true, maxDepth: 8, followSymlinks: false, excludeDirs: [] }], { maxFileBytes: 1024, maxSkills: 10 })
    expect(result.directories[0]?.status).toBe('missing')
    expect(result.complete).toBe(false)
  })
  it('discovers the installed DSH redteam skill pack beside the profile', async () => {
    const home = await mkdtemp(join(tmpdir(), 'venery-dsh-'))
    const previousDshHome = process.env.DSH_HOME
    try {
      const dshHome = join(home, 'dsh')
      const pack = join(dshHome, 'profiles', 'web', 'node_modules', 'dsh-purge', 'skills', 'redteam')
      await mkdir(pack, { recursive: true })
      process.env.DSH_HOME = dshHome
      const dirs = discoverRedteamSkillDirectories(join(dshHome, 'recon', 'v2'))
      expect(dirs.some((row) => row.path === pack && row.enabled)).toBe(true)
    } finally {
      if (previousDshHome === undefined) delete process.env.DSH_HOME
      else process.env.DSH_HOME = previousDshHome
      await rm(home, { recursive: true, force: true })
    }
  })
})
