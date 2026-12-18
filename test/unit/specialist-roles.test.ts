import { describe, expect, it } from 'vitest'
import { basePromptFor } from '../../src/host/agent/roles.js'
import {
  SPECIALIST_ROLES, SPECIALIST_ROLE_KEYS, canonicalSpecialistRole, specialistCatalogText,
  specialistPromptFor, specialistRoleLabel, specialistToolsFor, defaultRoleSkills,
} from '../../src/shared/specialist-roles.js'

describe('specialist role division', () => {
  it('defines the seven cockpit roles', () => {
    expect(SPECIALIST_ROLE_KEYS).toEqual(['recon', 'vuln', 'exploit', 'reverse', 'privesc', 'lateral', 'report'])
    for (const key of SPECIALIST_ROLE_KEYS) {
      expect(SPECIALIST_ROLES[key].label.length).toBeGreaterThan(0)
      expect(SPECIALIST_ROLES[key].prompt).toContain('专业角色')
    }
  })

  it('maps legacy role aliases canonically', () => {
    expect(canonicalSpecialistRole('web')).toBe('vuln')
    expect(canonicalSpecialistRole('scout')).toBe('recon')
    expect(canonicalSpecialistRole('audit')).toBe('reverse')
    expect(specialistRoleLabel('web')).toBe('漏洞探测')
    expect(specialistRoleLabel('scout')).toBe('信息收集')
    expect(canonicalSpecialistRole('nope')).toBeNull()
  })

  it('gives each role a bounded toolset and report is read-only', () => {
    const report = specialistToolsFor('report') ?? []
    expect(report).toContain('venery_evidence_read')
    expect(report).toContain('venery_report_write')
    expect(report).not.toContain('venery_run_command')
    expect(report).not.toContain('venery_browser')
    expect(report).not.toContain('venery_asset_upsert')
    expect(report).not.toContain('venery_finding_upsert')
    const privesc = specialistToolsFor('privesc') ?? []
    expect(privesc).toContain('venery_run_command')
    expect(privesc).not.toContain('venery_browser')
    expect(specialistToolsFor('exploit')).toContain('venery_browser')
  })

  it('injects the role catalog into the commander prompt', () => {
    const prompt = basePromptFor('commander')
    expect(prompt).toContain('信息收集')
    expect(prompt).toContain('报告产出')
    expect(prompt).toContain('recon')
    expect(specialistCatalogText()).toContain('report')
    expect(specialistPromptFor('report')).toContain('不得执行命令')
  })
})

describe('specialist tool allowlists', () => {
  it('report role cannot receive command or write tools', async () => {
    const { toolNamesFor } = await import('../../src/host/agent/tools.js')
    const names = toolNamesFor('specialist', 'report')
    expect(names).toContain('venery_report_write')
    expect(names).toContain('venery_evidence_read')
    expect(names).not.toContain('venery_run_command')
    expect(names).not.toContain('venery_asset_upsert')
    expect(names).not.toContain('venery_finding_upsert')
    expect(toolNamesFor('specialist', 'vuln')).toContain('venery_run_command')
    expect(toolNamesFor('specialist')).toEqual([])
  })

  it('gives the commander a bounded task reopen tool without giving it to specialists', async () => {
    const { toolNamesFor } = await import('../../src/host/agent/tools.js')
    expect(toolNamesFor('commander')).toContain('venery_task_reopen')
    expect(toolNamesFor('staff')).not.toContain('venery_task_reopen')
    expect(toolNamesFor('specialist', 'recon')).not.toContain('venery_task_reopen')
  })

  it('exposes the skill tools to every specialist role and gives recon a native-tool skill pack', async () => {
    const { toolNamesFor } = await import('../../src/host/agent/tools.js')
    const recon = toolNamesFor('specialist', 'recon')
    expect(recon).toContain('venery_skill_search')
    expect(recon).toContain('venery_skill_load')
    expect(toolNamesFor('specialist', 'report')).toContain('venery_skill_load')
    expect(defaultRoleSkills('recon')).toContain('recon-pipeline')
    expect(defaultRoleSkills('recon')).toContain('active-scan')
    expect(defaultRoleSkills('recon')).not.toContain('recon')
    expect(defaultRoleSkills('vuln')).toContain('nuclei-scan')
  })
})
