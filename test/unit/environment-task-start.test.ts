import { describe, expect, it } from 'vitest'
import { toolNamesFor } from '../../src/host/agent/tools.js'

describe('commander environment task start tool', () => {
  it('is available only to the commander', () => {
    expect(toolNamesFor('commander')).toContain('venery_environment_task_start')
    expect(toolNamesFor('staff')).not.toContain('venery_environment_task_start')
    expect(toolNamesFor('qa')).not.toContain('venery_environment_task_start')
    expect(toolNamesFor('specialist', 'recon')).not.toContain('venery_environment_task_start')
  })
})
