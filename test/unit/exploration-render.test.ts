import { describe, expect, it } from 'vitest'
import { needsCandidateCard } from '../../src/client/graph/canvas-renderer.js'

describe('exploration card rendering', () => {
  it('does not draw a second candidate card when the edge targets a real node', () => {
    const nodes = [{ id: 'n_root' }, { id: 'n_task_t1' }, { id: 'n_asset_1' }]
    expect(needsCandidateCard({ to: 'n_task_t1' }, nodes)).toBe(false)
    expect(needsCandidateCard({ to: 'n_asset_1' }, nodes)).toBe(false)
  })

  it('draws a candidate card when the edge targets a synthetic candidate id', () => {
    const nodes = [{ id: 'n_root' }]
    expect(needsCandidateCard({ to: 'cand_abc' }, nodes)).toBe(true)
  })
})
