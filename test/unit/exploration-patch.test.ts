import { describe, expect, it } from 'vitest'
import { createInitialExploration, explorationPatch } from '../../src/host/domain/exploration.js'

function initial() {
  return createInitialExploration({
    scope: ['example.com'], now: 1,
    budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 1000 },
  })
}

describe('exploration patch deltas', () => {
  it('emits only changed frontier and no node/edge snapshots', () => {
    const base = initial()
    const next = { ...base, frontier: ['e_new'], updatedAt: 2 }
    const patch = explorationPatch(base, next)
    expect(patch.frontier).toEqual(['e_new'])
    expect(patch.nodes).toBeUndefined()
    expect(patch.edges).toBeUndefined()
    expect(patch.updatedAt).toBe(2)
  })

  it('keeps removed node/edge ids for destructive updates', () => {
    const base = initial()
    const edge = {
      id: 'e1', from: base.nodes[0]!.id, to: 'n_new', action: 'a', label: 'a', role: 'recon', kind: 'action' as const,
      status: 'candidate' as const, cost: 1, risk: 1, infoGain: 1, confidence: 1, utility: 1,
      commandIds: [], note: '', createdAt: 1, updatedAt: 1,
    }
    const withEdge = { ...base, edges: [edge], updatedAt: 2 }
    const patch = explorationPatch(withEdge, { ...base, nodes: [], edges: [], updatedAt: 3 })
    expect(patch.removedNodeIds).toContain(base.nodes[0]!.id)
    expect(patch.removedEdgeIds).toEqual(['e1'])
  })
})
