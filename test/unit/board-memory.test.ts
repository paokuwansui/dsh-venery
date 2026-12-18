import { describe, expect, it } from 'vitest'
import type { BoardEntry, Memory } from '../../src/shared/entities.js'
import { compactionBatchSize, isCompactable, planCompaction, planManualCompaction, boardRelevantToTask } from '../../src/host/domain/board.js'
import { memoryScopeAllows, selectMemories } from '../../src/host/domain/memory.js'

function agentEntry(index: number, kind: BoardEntry['kind'] = 'fact'): BoardEntry {
  return {
    id: `b_${String(index).padStart(3, '0')}`,
    missionId: 'm1',
    scope: 'project',
    kind,
    author: { kind: 'specialist', name: `spec${index % 3}`, agentId: `a_${index % 3}` },
    summary: `agent ${index}`,
    detail: `detail ${index}`,
    refs: { nodeIds: index % 5 === 0 ? ['as_1'] : [], vulnIds: [], commandIds: [], taskIds: index % 7 === 0 ? ['t_1'] : [], traceIds: [] },
    shots: [],
    visibility: ['all'],
    immutable: false,
    createdAt: 1000 + index,
  }
}

function humanEntry(index: number): BoardEntry {
  return { ...agentEntry(index, 'decision'), id: `b_human_${index}`, author: { kind: 'human', name: '人类' }, immutable: true }
}

describe('board compaction', () => {
  it('maps limits to the normative batch sizes', () => {
    expect(compactionBatchSize(50)).toBe(25)
    expect(compactionBatchSize(100)).toBe(50)
    expect(compactionBatchSize(200)).toBe(100)
  })

  it('does not compact at or below the limit', () => {
    expect(planCompaction(Array.from({ length: 200 }, (_, index) => agentEntry(index)), 200)).toBeNull()
  })

  it('compacts only the oldest agent entries and never human statements', () => {
    const entries = Array.from({ length: 201 }, (_, index) => agentEntry(index))
    entries.splice(0, 3, humanEntry(0), humanEntry(1), humanEntry(2))
    const plan = planCompaction(entries, 200)
    expect(plan).not.toBeNull()
    if (plan === null) return
    expect(plan.removedIds).toHaveLength(100)
    expect(plan.removedIds.some((id) => id.startsWith('b_human_'))).toBe(false)
    expect(plan.removed[0]?.id).toBe('b_003')
    expect(plan.summary.detail).toContain('未调用模型')
    expect(plan.summary.detail).toContain('作者分布')
  })

  it('manual compaction removes exactly the requested oldest agent entries', () => {
    const entries = [humanEntry(0), agentEntry(1), agentEntry(2), agentEntry(3)]
    const plan = planManualCompaction(entries, 2)
    expect(plan?.removedIds).toEqual(['b_001', 'b_002'])
    expect(plan?.summary.detail).toContain('被压缩条目：2 条')
  })

  it('marks only agent entries compactable', () => {
    expect(isCompactable(agentEntry(1))).toBe(true)
    expect(isCompactable(humanEntry(1))).toBe(false)
    expect(isCompactable({ ...agentEntry(1), author: { kind: 'system', name: '系统' } })).toBe(false)
  })

  it('selects board entries relevant to a task or its assets', () => {
    const entries = [agentEntry(0), agentEntry(7), agentEntry(1)]
    const relevant = boardRelevantToTask(entries, 't_1', ['as_1'], 10)
    expect(relevant.map((entry) => entry.id)).toContain('b_000')
    expect(relevant.map((entry) => entry.id)).toContain('b_007')
  })
})

describe('memory selection', () => {
  const memory = (overrides: Partial<Memory> = {}): Memory => ({
    id: 'mem_1', title: '目标环境', content: 'api.example.com 使用旧版本框架',
    tags: ['as_1'], scope: 'project', source: 'human', confidence: 0.8,
    projectId: 'p1', createdAt: 1, updatedAt: 5, expiresAt: null, author: '人类',
    ...overrides,
  })
  const task = (overrides: Partial<import('../../src/shared/entities.js').Task> = {}): import('../../src/shared/entities.js').Task => ({
    id: 't1', missionId: 'm1', planId: null, title: '检查 api', goal: 'g', acceptance: 'a', role: 'web',
    dependsOn: [], assetIds: ['as_1'], status: 'running', owner: 'a1', leaseUntil: 0,
    evidence: { commandIds: [], nodeIds: [], vulnIds: [], paths: [] },
    explorationEdgeId: null, agent: { name: '', prompt: '', skills: [], mcp: [], tier: '' },
    priority: 50, budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1 },
    reworkOf: null, reworkTaskId: null, reworkDepth: 0, blockedReason: null, pausedFromStatus: null,
    automationDepth: 0, ruleId: null, createdBy: 'x', qaAttempts: 0, createdAt: 1, updatedAt: 1,
    ...overrides,
  })

  it('respects role scope tokens', () => {
    expect(memoryScopeAllows('global', { role: 'specialist' })).toBe(true)
    expect(memoryScopeAllows('role:commander', { role: 'specialist' })).toBe(false)
    expect(memoryScopeAllows('role:commander', { role: 'commander' })).toBe(true)
    expect(memoryScopeAllows('task:t1', { role: 'qa', task: task() })).toBe(true)
  })

  it('filters expired, foreign-project, out-of-scope and irrelevant memories', () => {
    const memories = [
      memory(),
      memory({ id: 'mem_expired', expiresAt: 3 }),
      memory({ id: 'mem_other_project', projectId: 'p2' }),
      memory({ id: 'mem_commander_only', scope: 'role:commander' }),
      memory({ id: 'mem_unrelated', tags: [], content: '完全无关内容' }),
    ]
    const selected = selectMemories({
      memories, projectId: 'p1', role: 'specialist', query: '', now: 10, task: task(),
      limit: 8, maxChars: 4000,
    })
    expect(selected.map((item) => item.id)).toEqual(['mem_1'])
  })

  it('sorts by confidence then updatedAt and enforces count/char limits', () => {
    const memories = [
      memory({ id: 'mem_low', confidence: 0.2, updatedAt: 9 }),
      memory({ id: 'mem_high', confidence: 0.9, updatedAt: 1 }),
      memory({ id: 'mem_same_a', confidence: 0.5, updatedAt: 3, content: 'a'.repeat(3000) }),
      memory({ id: 'mem_same_b', confidence: 0.5, updatedAt: 4 }),
    ]
    const selected = selectMemories({ memories, projectId: 'p1', role: 'specialist', query: '', now: 10, task: task(), limit: 2, maxChars: 4000 })
    expect(selected.map((item) => item.id)).toEqual(['mem_high', 'mem_same_b'])
  })
})
