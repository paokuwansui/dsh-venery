import { describe, expect, it } from 'vitest'
import type { Asset, AssetEdge, Exploration, ExplorationNode } from '../../src/shared/entities.js'
import { createEmptyState } from '../../src/host/domain/state.js'
import { buildSnapshot } from '../../src/host/services/snapshot.js'
import { createInitialExploration, generateCandidates, rebuildFrontier } from '../../src/host/domain/exploration.js'
import { capabilitiesOf } from '../../src/host/contracts/permissions.js'
import { serializeState, deserializeState } from '../../src/host/domain/state.js'

function assets(count: number): Asset[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `as_${index}`,
    kind: index % 7 === 0 ? 'domain' : index % 7 === 1 ? 'service' : index % 7 === 2 ? 'url' : index % 7 === 3 ? 'endpoint' : index % 7 === 4 ? 'ip' : index % 7 === 5 ? 'tech' : 'cert',
    value: `asset-${index}.example.com`,
    label: `asset ${index}`,
    tech: ['nginx'],
    tags: index % 3 === 0 ? ['prod'] : [],
    note: '',
    commandId: '',
    commandIds: [],
    createdAt: index,
    updatedAt: index,
  })) as Asset[]
}

function edges(count: number): AssetEdge[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `e_${index}`,
    from: `as_${index % 2000}`,
    to: `as_${(index * 7 + 3) % 2000}`,
    type: 'link',
    label: 'link',
    note: '',
    commandId: '',
    createdAt: index,
  }))
}

describe('performance budgets', () => {
  it('builds a 2000-node / 10000-edge snapshot under budget', () => {
    const state = createEmptyState('p1')
    state.project = {
      id: 'p1', name: 'perf.example.com', scope: ['perf.example.com'], createdAt: 1, active: true,
      activeMissionId: 'm1', deletedAt: null, schemaVersion: 2,
    }
    state.mission = {
      id: 'm1', projectId: 'p1', name: 'perf', scope: ['perf.example.com'],
      goals: [{ id: 'g', text: 'goal', condition: '', status: 'open' }], constraints: [],
      status: 'running', planId: null, createdAt: 1, updatedAt: 1,
    }
    for (const asset of assets(2000)) state.assets.set(asset.id, asset)
    for (const edge of edges(10_000)) state.assetEdges.set(edge.id, edge)
    const started = performance.now()
    const snapshot = buildSnapshot({
      state,
      project: {
        id: 'p1', name: 'perf.example.com', scope: ['perf.example.com'], active: true,
        activeMissionId: 'm1', createdAt: 1, deletedAt: null,
      },
      capabilities: capabilitiesOf('human'),
      serverTime: 2,
      revision: state.seq,
    })
    const elapsed = performance.now() - started
    expect(snapshot.assets).toHaveLength(2000)
    expect(snapshot.assetEdges).toHaveLength(10_000)
    expect(elapsed).toBeLessThan(1500)
  })

  it('keeps candidate generation bounded on a large exploration graph', () => {
    const nodes: ExplorationNode[] = Array.from({ length: 500 }, (_, index) => ({
      id: `n_${index}`, kind: index % 5 === 0 ? 'domain' : index % 5 === 1 ? 'service' : index % 5 === 2 ? 'url' : index % 5 === 3 ? 'endpoint' : 'tech',
      value: `node-${index}.example.com`, label: `node ${index}`, status: 'known', createdAt: index,
    }))
    const exploration: Exploration = {
      ...createInitialExploration({ scope: ['example.com'], now: 0, budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 100 } }),
      nodes,
    }
    const started = performance.now()
    const generated = generateCandidates({ exploration, scope: ['example.com'], now: 1, limit: 200 })
    const frontier = rebuildFrontier(generated, new Set(), 200)
    const elapsed = performance.now() - started
    expect(generated.length).toBeGreaterThan(0)
    expect(frontier).toHaveLength(200)
    expect(elapsed).toBeLessThan(800)
  })

  it('roundtrips a large state through snapshot serialization quickly', () => {
    const state = createEmptyState('p1')
    for (const asset of assets(2000)) state.assets.set(asset.id, asset)
    for (const edge of edges(10_000)) state.assetEdges.set(edge.id, edge)
    const started = performance.now()
    const serialized = serializeState(state)
    const restored = deserializeState(JSON.parse(JSON.stringify(serialized)))
    const elapsed = performance.now() - started
    expect(restored.assets.size).toBe(2000)
    expect(restored.assetEdges.size).toBe(10_000)
    expect(elapsed).toBeLessThan(2500)
  })
})

