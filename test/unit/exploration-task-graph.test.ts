import { describe, expect, it } from 'vitest'
import type { Asset, CommandRecord, Exploration, ExplorationEdge, ExplorationNode, Finding, Task } from '../../src/shared/entities.js'
import { applyTaskProductions, taskProductionsFromState } from '../../src/host/domain/exploration.js'
import { EXPLORATION_COLUMN_WIDTH, EXPLORATION_HALF_GAP, explorationLayout } from '../../src/client/graph/layout.js'

function node(id: string, kind: ExplorationNode['kind'], label = id): ExplorationNode {
  return { id, kind, value: label, label, status: 'known', createdAt: 1 }
}

function edge(id: string, from: string, to: string, overrides: Partial<ExplorationEdge> = {}): ExplorationEdge {
  return {
    id, from, to, action: 'task:recon', label: id, role: 'recon', kind: 'action', status: 'active',
    cost: 1, risk: 1, infoGain: 1, confidence: 0.8, utility: 0.1, commandIds: [], note: '', createdAt: 1, updatedAt: 1,
    ...overrides,
  }
}

function exploration(nodes: ExplorationNode[], edges: ExplorationEdge[]): Exploration {
  return {
    goal: { text: 'test', condition: '', status: 'open' }, nodes, edges, frontier: [], cursor: null,
    bestPath: [], deadEnds: [],
    budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1, steps: 0, commands: 0, tokens: 0, startedAt: 1 },
    termination: null, updatedAt: 1,
  }
}

describe('task production provenance', () => {
  it('infers produced nodes from task evidence and discovery commands', () => {
    const command = { id: 'cmd_1', taskId: 't1' } as CommandRecord
    const asset = { id: 'as_1', kind: 'domain', value: 'example.com', label: 'example', commandId: 'cmd_1', commandIds: ['cmd_1'], tech: [], tags: [], note: '', createdAt: 1, updatedAt: 1 } as Asset
    const finding = { id: 'f_1', title: 'finding', commandIds: ['cmd_1'] } as Finding
    const task = { id: 't1', evidence: { commandIds: [], nodeIds: [], vulnIds: [], paths: [] } } as unknown as Task
    const state = {
      tasks: new Map([['t1', task]]),
      commands: new Map([['cmd_1', command]]),
      assets: new Map([['as_1', asset]]),
      findings: new Map([['f_1', finding]]),
    }
    const productions = taskProductionsFromState(state as never)
    expect(productions).toEqual([{ taskId: 't1', nodeIds: ['n_as_1', 'n_f_1'] }])
  })

  it('adds a labelled produce edge once and marks the produced node', () => {
    const base = exploration(
      [node('n_root', 'root'), node('n_task_t1', 'task', 'task 1'), node('n_as_1', 'domain', 'example.com')],
      [edge('x_task_t1', 'n_root', 'n_task_t1')],
    )
    const updated = applyTaskProductions(base, [{ taskId: 't1', nodeIds: ['n_as_1'] }], 10)
    expect(updated.nodes.find((item) => item.id === 'n_as_1')?.producedByTaskId).toBe('t1')
    expect(updated.edges.filter((item) => item.action === 'produce')).toMatchObject([
      { from: 'n_task_t1', to: 'n_as_1', label: '产出', kind: 'known', status: 'known' },
    ])
    const again = applyTaskProductions(updated, [{ taskId: 't1', nodeIds: ['n_as_1'] }], 11)
    expect(again.edges.filter((item) => item.action === 'produce')).toHaveLength(1)
  })
})

describe('task-grouped exploration layout', () => {
  it('places produced roots after the task and leaves room for candidate cards before the next task', () => {
    const task1 = node('n_task_t1', 'task', 'task 1')
    const task2 = node('n_task_t2', 'task', 'task 2')
    const asset = { ...node('n_as_1', 'domain', 'example.com'), producedByTaskId: 't1' }
    const produce = edge('x_produce_t1_n_as_1', task1.id, asset.id, { action: 'produce', label: '产出', kind: 'known', status: 'known', role: 'system' })
    const candidate = edge('x_cand', asset.id, 'cand_1', { action: 'port_scan', label: '端口扫描', status: 'candidate' })
    const layout = explorationLayout(
      exploration([node('n_root', 'root'), task1, task2, asset], [edge('x_task_t1', 'n_root', task1.id), edge('x_task_t2', task1.id, task2.id), produce, candidate]),
      new Map(),
    )
    const x1 = layout.positions.get(task1.id)?.x ?? 0
    const x2 = layout.positions.get(task2.id)?.x ?? 0
    const ax = layout.positions.get(asset.id)?.x ?? 0
    expect(x2 - x1).toBe(EXPLORATION_COLUMN_WIDTH * 2)
    expect(ax - x1).toBe(EXPLORATION_HALF_GAP)
    const candidateX = layout.candidatePositions.get(`${asset.id}|port_scan`)?.x ?? 0
    expect(candidateX).toBe(ax + EXPLORATION_HALF_GAP)
    expect(x2).toBeGreaterThan(candidateX)
    expect(layout.depths.get(asset.id)).toBe(layout.depths.get(task1.id)! + 0.5)
  })

  it('keeps task nodes in one horizontal row', () => {
    const root = node('n_root', 'root', 'example.com')
    const t1 = node('n_task_t1', 'task', 'task 1')
    const t2 = node('n_task_t2', 'task', 'task 2')
    const t3 = node('n_task_t3', 'task', 'task 3')
    const layout = explorationLayout(exploration(
      [root, t1, t2, t3],
      [edge('x_root_t1', root.id, t1.id), edge('x_t1_t2', t1.id, t2.id), edge('x_t2_t3', t2.id, t3.id)],
    ), new Map())
    const p1 = layout.positions.get(t1.id)
    const p2 = layout.positions.get(t2.id)
    const p3 = layout.positions.get(t3.id)
    expect(p1?.y).toBe(p2?.y)
    expect(p2?.y).toBe(p3?.y)
    expect((p2?.x ?? 0)).toBeGreaterThan(p1?.x ?? 0)
    expect((p3?.x ?? 0)).toBeGreaterThan(p2?.x ?? 0)
  })

  it('keeps more than four tasks on one row and does not turn task edges into candidates', () => {
    const root = node('n_root', 'root', 'example.com')
    const tasks = Array.from({ length: 6 }, (_, index) => node(`n_task_t${index + 1}`, 'task', `task ${index + 1}`))
    const edges = [edge('x_root', root.id, 'n_task_t1')]
    for (let index = 1; index < tasks.length; index++) edges.push(edge(`x_${index}`, `n_task_t${index}`, `n_task_t${index + 1}`))
    const layout = explorationLayout(exploration([root, ...tasks], edges), new Map())
    const first = layout.positions.get('n_task_t1')
    const fifth = layout.positions.get('n_task_t5')
    const sixth = layout.positions.get('n_task_t6')
    expect(fifth?.y).toBe(first?.y)
    expect(sixth?.y).toBe(first?.y)
    expect((fifth?.x ?? 0)).toBeGreaterThan(0)
    expect((sixth?.x ?? 0)).toBeGreaterThan(fifth?.x ?? 0)
    expect(layout.candidatePositions.size).toBe(0)
    expect(layout.depths.get('n_task_t5')).toBe(5)
    expect(layout.depths.get('n_task_t6')).toBe(6)
  })

  it('places a sibling to the right of a branching sibling, after its descendants', () => {
    const task = node('n_task_t1', 'task', 'task 1')
    const a = { ...node('n_a', 'domain', 'a.example.com'), producedByTaskId: 't1' }
    const b = { ...node('n_b', 'domain', 'b.example.com'), producedByTaskId: 't1' }
    const c = node('n_c', 'url', 'https://a.example.com/c')
    const d = node('n_d', 'url', 'https://a.example.com/d')
    const produce = (id: string, to: string): ExplorationEdge => edge(`x_produce_${id}`, task.id, to, { action: 'produce', label: '产出', kind: 'known', status: 'known', role: 'system' })
    const layout = explorationLayout(exploration(
      [task, a, b, c, d],
      [
        produce('a', a.id), produce('b', b.id),
        edge('x_a_c', a.id, c.id, { kind: 'known', status: 'known' }),
        edge('x_a_d', a.id, d.id, { kind: 'known', status: 'known' }),
      ],
    ), new Map())
    const pa = layout.positions.get(a.id)
    const pb = layout.positions.get(b.id)
    const pc = layout.positions.get(c.id)
    const pd = layout.positions.get(d.id)
    expect(pa).toBeDefined()
    expect(pc?.x).toBe((pa?.x ?? 0) + EXPLORATION_COLUMN_WIDTH)
    expect(pd?.x).toBe(pc?.x)
    expect((pd?.y ?? 0)).toBeGreaterThan(pc?.y ?? 0)
    expect(pb?.x).toBe((pa?.x ?? 0) + EXPLORATION_COLUMN_WIDTH * 2)
    expect(pb?.y).toBe(pa?.y)
  })

  it('keeps produced siblings connected under their task with separate rows', () => {
    const task = node('n_task_t1', 'task', 'task 1')
    const a = { ...node('n_a', 'domain', 'a.example.com'), producedByTaskId: 't1' }
    const b = { ...node('n_b', 'domain', 'b.example.com'), producedByTaskId: 't1' }
    const produce = (id: string, to: string): ExplorationEdge => edge(`x_produce_${id}`, task.id, to, { action: 'produce', label: '产出', kind: 'known', status: 'known', role: 'system' })
    const layout = explorationLayout(exploration([task, a, b], [produce('a', a.id), produce('b', b.id)]), new Map())
    const pa = layout.positions.get(a.id)
    const pb = layout.positions.get(b.id)
    expect(pa?.x).toBe(pb?.x)
    expect(pa?.y).not.toBe(pb?.y)
  })
})
