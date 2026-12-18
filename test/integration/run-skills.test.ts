import { describe, expect, it } from 'vitest'
import { createHarness, planAndApprove, waitFor } from '../helpers.js'

describe('specialist run skill routing', () => {
  it('uses the role skill pack, filters role aliases and injects the native-tool policy', async () => {
    const h = await createHarness()
    try {
      await planAndApprove(h, [{ title: '侦察任务', role: 'recon' }])
      await waitFor(() => h.runner.inputs.some((input) => input.binding.role === 'specialist'), 'specialist run')
      const run = h.runner.inputs.find((input) => input.binding.role === 'specialist')
      expect(run?.assignedSkills).toContain('recon-pipeline')
      expect(run?.assignedSkills).toContain('recon-for-sec')
      expect(run?.assignedSkills).not.toContain('recon')
      expect(run?.systemPrompt).toContain('原生工具优先协议')
      expect(run?.systemPrompt).toContain('venery_skill_search')
      expect(run?.systemPrompt).toContain('本机工具探测')
    } finally {
      await h.close()
    }
  })
})
