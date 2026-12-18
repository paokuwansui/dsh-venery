import { describe, expect, it } from 'vitest'
import { normalizeToolOutput } from '../../src/host/agent/tools.js'

describe('tool output contract', () => {
  it('wraps list results in an object (DSH requires object-rooted JSON)', () => {
    expect(normalizeToolOutput([{ id: 'a' }, { id: 'b' }])).toEqual({ items: [{ id: 'a' }, { id: 'b' }], count: 2 })
    expect(normalizeToolOutput([])).toEqual({ items: [], count: 0 })
  })

  it('keeps object results untouched and wraps primitives', () => {
    const value = { task: { id: 't1' } }
    expect(normalizeToolOutput(value)).toBe(value)
    expect(normalizeToolOutput('ok')).toEqual({ value: 'ok' })
    expect(normalizeToolOutput(3)).toEqual({ value: 3 })
  })
})
