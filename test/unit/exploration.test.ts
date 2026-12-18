import { describe, expect, it } from 'vitest'
import { explorationLayout } from '../../src/client/graph/layout.js'
import { refreshExploration } from '../../src/host/services/exploration-service.js'
import type { Asset, Exploration, ExplorationEdge, ExplorationNode, Finding, Task } from '../../src/shared/entities.js'
import {
  ACTION_CATALOG,
  compareEdges,
  computeBestPath,
  computeUtility,
  createInitialExploration,
  generateCandidates,
  isGoalSatisfied,
  rebuildFrontier,
  pruneInapplicableCandidateEdges,
  selectNextEdge,
  upsertAssetNode,
} from '../../src/host/domain/exploration.js'

function node(id: string, kind: ExplorationNode['kind'], value: string): ExplorationNode {
  return { id, kind, value, label: value, status: 'known', createdAt: 1 }
}

function edge(id: string, from: string, action: string, utility: number, overrides: Partial<ExplorationEdge> = {}): ExplorationEdge {
  return {
    id, from, to: `cand_${id}`, action, label: action, role: 'web', kind: 'action', status: 'candidate',
    cost: 1, risk: 0, infoGain: 3, confidence: 0.5, utility, commandIds: [], note: '', createdAt: 1, updatedAt: 1,
    ...overrides,
  }
}

function exploration(nodes: ExplorationNode[], edges: ExplorationEdge[]): Exploration {
  return {
    goal: { text: 'g', condition: '', status: 'open' },
    nodes, edges, frontier: edges.filter((item) => item.status === 'candidate').map((item) => item.id),
    cursor: null, bestPath: [], deadEnds: [],
    budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 100, steps: 0, commands: 0, tokens: 0, startedAt: 1 },
    termination: null, updatedAt: 1,
  }
}

describe('exploration recovery', () => {
  it('reopens a frontier_empty exploration when a live task edge still exists', () => {
    const base = exploration(
      [node('n_root', 'root', 'example.com'), node('n_task', 'task', 'task')],
      [edge('x_task', 'n_root', 'task:recon', 0.1, { to: 'n_task', status: 'active', kind: 'action', role: 'recon' })],
    )
    const blocked: Exploration = {
      ...base,
      goal: { ...base.goal, status: 'blocked' },
      termination: 'frontier_empty',
    }
    const next = refreshExploration({
      exploration: blocked, scope: ['example.com'], now: 2, limit: 10, assets: [], findings: [], taskProductions: [],
    })
    expect(next.termination).toBe(null)
    expect(next.goal.status).toBe('open')
  })
})

describe('exploration utility and ordering', () => {
  it('matches the normative utility formula exactly', () => {
    const row = ACTION_CATALOG.find((entry) => entry.action === 'resolve_dns')
    expect(row).toBeDefined()
    if (row === undefined) return
    const expected = 3.0 * (row.infoGain / 5) * row.confidence - 1.0 * (row.cost / 5) - 1.2 * (row.risk / 5)
    expect(computeUtility(row)).toBeCloseTo(expected, 10)
  })

  it('orders by utility, risk, cost, createdAt, then id', () => {
    const items = [
      edge('x_b', 'n1', 'a', 0.5, { risk: 1, cost: 1, createdAt: 2 }),
      edge('x_a', 'n1', 'b', 0.5, { risk: 1, cost: 1, createdAt: 1 }),
      edge('x_c', 'n1', 'c', 0.5, { risk: 0, cost: 3, createdAt: 0 }),
      edge('x_d', 'n1', 'd', 0.6, { risk: 4, cost: 4, createdAt: 0 }),
    ].sort(compareEdges)
    expect(items.map((item) => item.id)).toEqual(['x_d', 'x_c', 'x_a', 'x_b'])
  })
})

describe('candidate generation', () => {
  it('never duplicates the same from+action, even across calls', () => {
    const base = exploration([node('n1', 'domain', 'example.com')], [])
    const first = generateCandidates({ exploration: base, scope: ['example.com'], now: 2, limit: 200 })
    expect(first.length).toBeGreaterThan(0)
    const withEdges = { ...base, edges: first }
    const second = generateCandidates({ exploration: withEdges, scope: ['example.com'], now: 3, limit: 200 })
    expect(second).toHaveLength(0)
    const keys = new Set(first.map((item) => `${item.from}|${item.action}`))
    expect(keys.size).toBe(first.length)
  })

  it('does not generate for out-of-scope nodes or dead nodes', () => {
    const nodes = [node('n1', 'domain', 'evil.test'), { ...node('n2', 'domain', 'example.com'), status: 'dead' as const }]
    const generated = generateCandidates({ exploration: exploration(nodes, []), scope: ['example.com'], now: 2, limit: 200 })
    expect(generated).toHaveLength(0)
  })

  it('caps the executable frontier and excludes active/dead edges', () => {
    const edges: ExplorationEdge[] = []
    for (let index = 0; index < 260; index++) edges.push(edge(`x_${index}`, 'n1', `a${index}`, 0.1, { createdAt: index }))
    edges.push(edge('x_active', 'n1', 'active', 9, { status: 'active' }))
    edges.push(edge('x_dead', 'n1', 'dead', 9, { status: 'dead' }))
    const frontier = rebuildFrontier(edges, new Set(['x_active']), 200)
    expect(frontier).toHaveLength(200)
    expect(frontier).not.toContain('x_active')
    expect(frontier).not.toContain('x_dead')
    expect(selectNextEdge({ ...exploration([], edges), frontier })?.id).toBe(frontier[0])
  })

  it('prunes stale candidates whose action is no longer applicable to the target', () => {
    const sub = node('n_sub', 'domain', 'www.example.com')
    const stale = edge('x_stale', 'n_sub', 'subdomain_enum', 0.5)
    const pruned = pruneInapplicableCandidateEdges(exploration([sub], [stale]))
    expect(pruned.edges).toHaveLength(0)
  })
})

describe('best path', () => {
  it('walks known predecessors and appends the target edge without fabricating', () => {
    const known = (id: string, from: string, to: string): ExplorationEdge =>
      edge(id, from, 'link', 0, { kind: 'known', status: 'known', to, createdAt: 1 })
    const edges = [
      known('x_k1', 'n_root', 'n_domain'),
      known('x_k2', 'n_domain', 'n_service'),
      edge('x_target', 'n_service', 'http_probe', 0.5, { status: 'active' }),
    ]
    expect(computeBestPath(edges, 'x_target')).toEqual(['x_k1', 'x_k2', 'x_target'])
    expect(computeBestPath(edges, 'missing')).toEqual([])
  })

  it('is cycle safe', () => {
    const edges = [
      edge('x_a', 'n1', 'link', 0, { kind: 'known', status: 'known', to: 'n2' }),
      edge('x_b', 'n2', 'link', 0, { kind: 'known', status: 'known', to: 'n1' }),
      edge('x_target', 'n1', 'probe', 0.5, { status: 'active' }),
    ]
    expect(computeBestPath(edges, 'x_target')).toEqual(['x_target'])
  })
})

describe('goal predicate', () => {
  const task = (overrides: Partial<Task> = {}): Task => ({
    id: 't1', missionId: 'm1', planId: null, title: 't', goal: 'g', acceptance: 'a', role: 'web',
    dependsOn: [], assetIds: [], status: 'passed', owner: null, leaseUntil: 0,
    evidence: { commandIds: ['cmd1'], nodeIds: [], vulnIds: ['v1'], paths: [] },
    explorationEdgeId: null, agent: { name: '', prompt: '', skills: [], mcp: [], tier: '' },
    priority: 50, budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1 },
    reworkOf: null, reworkTaskId: null, reworkDepth: 0, blockedReason: null, pausedFromStatus: null,
    automationDepth: 0, ruleId: null, createdBy: 'qa', qaAttempts: 0, createdAt: 1, updatedAt: 1,
    ...overrides,
  })
  const finding = (overrides: Partial<Finding> = {}): Finding => ({
    id: 'v1', assetId: '', title: 'RCE', severity: 'high', type: 'rce', endpoint: '', param: '',
    payload: '', cve: '', description: '', status: 'verified', commandIds: ['cmd1'], evidence: '',
    createdAt: 1, updatedAt: 1, ...overrides,
  })

  it('requires QA-passed task, command evidence, verified high/critical finding with commands', () => {
    expect(isGoalSatisfied(task(), [finding()])).toBe(true)
    expect(isGoalSatisfied(task({ status: 'review' }), [finding()])).toBe(false)
    expect(isGoalSatisfied(task({ evidence: { commandIds: [], nodeIds: [], vulnIds: ['v1'], paths: [] } }), [finding()])).toBe(false)
    expect(isGoalSatisfied(task(), [finding({ status: 'open' })])).toBe(false)
    expect(isGoalSatisfied(task(), [finding({ commandIds: [] })])).toBe(false)
    expect(isGoalSatisfied(task(), [finding({ severity: 'medium' })])).toBe(false)
    expect(isGoalSatisfied(task(), [])).toBe(false)
  })
})

describe('initial exploration', () => {
  it('seeds a single in-scope root node', () => {
    const initial = createInitialExploration({
      scope: ['example.com'],
      now: 10,
      budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 100 },
    })
    expect(initial.nodes).toHaveLength(1)
    expect(initial.nodes[0]?.kind).toBe('root')
    expect(initial.nodes[0]?.value).toBe('example.com')
    expect(initial.termination).toBeNull()
  })

  it('upserts asset nodes idempotently', () => {
    const initial = createInitialExploration({ scope: ['example.com'], now: 10, budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1 } })
    const asset = {
      id: 'as_1', kind: 'domain' as const, value: 'api.example.com', label: 'api', tech: [], tags: [],
      note: '', commandId: '', commandIds: [], createdAt: 10, updatedAt: 10,
    }
    const once = upsertAssetNode(initial, asset, 11)
    const twice = upsertAssetNode(once, asset, 12)
    expect(once.nodes).toHaveLength(2)
    expect(twice.nodes).toHaveLength(2)
  })
})


describe('root dedupe and task layering', () => {
  it('does not create a second root when the root asset is refreshed', () => {
    const base = createInitialExploration({ scope: ['test'], now: 1, budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 100 } })
    const rootAsset = { id: 'as_root', kind: 'root', value: 'test', label: 'test' } as unknown as Asset
    const once = upsertAssetNode(base, rootAsset, 2)
    const twice = upsertAssetNode(once, rootAsset, 3)
    expect(once.nodes.filter((item) => item.kind === 'root')).toHaveLength(1)
    expect(twice.nodes).toHaveLength(once.nodes.length)
    expect(twice.nodes.find((item) => item.kind === 'root')?.assetId).toBe('as_root')
  })

  it('puts active task edges in layer 1 instead of layer 0', () => {
    const root = node('n_root', 'root', 'test')
    const task = node('n_task_t1', 'task', '本地提权')
    const active: ExplorationEdge = {
      id: 'x_task_t1', from: root.id, to: task.id, action: 'task:privesc', label: '本地提权',
      role: 'privesc', kind: 'action', status: 'active', cost: 1, risk: 1, infoGain: 1,
      confidence: 0.8, utility: 0.1, commandIds: [], note: 'plan task', createdAt: 1, updatedAt: 1,
    }
    const layout = explorationLayout(exploration([root, task], [active]), new Map())
    expect(layout.positions.get(task.id)?.x).toBeGreaterThan(layout.positions.get(root.id)?.x ?? 0)
    expect(layout.positions.get(task.id)?.x).not.toBe(layout.positions.get(root.id)?.x)
  })
})
