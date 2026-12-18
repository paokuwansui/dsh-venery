import { describe, expect, it } from 'vitest'
import { toolboxFor } from '../../src/host/agent/roles.js'

describe('core seat automation tools', () => {
  it('lets the commander request a staff flow review without giving staff that ability', () => {
    expect(toolboxFor('commander')).toContain('venery_request_staff_review')
    expect(toolboxFor('staff')).not.toContain('venery_request_staff_review')
  })
})
