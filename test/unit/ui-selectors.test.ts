import { describe, expect, it } from 'vitest'
import type { Task } from '../../src/shared/entities.js'
import { createEmptyUiState, applyProjection } from '../../src/client/store/ui-store.js'
import {
  filteredTraces, selectConveneButton, selectDispatchTask, selectPauseButton, selectQaAccept,
  selectQaReject, selectResumeButton,
} from '../../src/client/store/selectors.js'
import { makeTranslator } from '../../src/client/locales.js'
import { zh } from '../../src/client/locales.js'

const t = makeTranslator(zh as unknown as Record<string, string>)

function task(overrides: Partial<Task> = {}): Task {
  return {
    id: 't1', missionId: 'm1', planId: null, title: 'T', goal: 'g', acceptance: 'a', role: 'web',
    dependsOn: [], assetIds: [], status: 'review', owner: null, leaseUntil: 0,
    evidence: { commandIds: ['cmd_1'], nodeIds: [], vulnIds: [], paths: [] },
    explorationEdgeId: null, agent: { name: '', prompt: '', skills: [], mcp: [], tier: '' },
    priority: 50, budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1 },
    reworkOf: null, reworkTaskId: null, reworkDepth: 0, blockedReason: null, pausedFromStatus: null,
    automationDepth: 0, ruleId: null, createdBy: 'x', qaAttempts: 0, createdAt: 1, updatedAt: 1,
    ...overrides,
  }
}

describe('button state selectors', () => {
  it('explain why pause/resume are disabled', () => {
    const state = createEmptyUiState()
    expect(selectPauseButton(state, t).disabledReason).toBe(t('reason.noProject'))
    state.project = { id: 'p1', name: 'x', scope: ['x'], active: true, activeMissionId: 'm1', createdAt: 1, deletedAt: null }
    expect(selectPauseButton(state, t).disabledReason).toBe(t('reason.notRunning'))
    state.mission = {
      id: 'm1', projectId: 'p1', name: 'x', scope: ['x'], goals: [], constraints: [],
      status: 'running', planId: null, createdAt: 1, updatedAt: 1,
    }
    expect(selectPauseButton(state, t).enabled).toBe(true)
    state.runtime = { ...state.runtime, status: 'paused' }
    expect(selectPauseButton(state, t).disabledReason).toBe(t('reason.paused'))
    expect(selectResumeButton(state, t).enabled).toBe(true)
    state.runtime = { ...state.runtime, status: 'running' }
    expect(selectResumeButton(state, t).enabled).toBe(false)
    expect(selectConveneButton(state, t).enabled).toBe(true)
    state.meetings = [{ id: 'mt1', trigger: 'x', agenda: '', participants: [], briefs: [], decision: '', status: 'open', createdAt: 1, closedAt: null }]
    expect(selectConveneButton(state, t).enabled).toBe(false)
  })

  it('requires review status and evidence for QA actions', () => {
    const state = createEmptyUiState()
    expect(selectQaAccept(task(), state, t).enabled).toBe(true)
    expect(selectQaAccept(task({ evidence: { commandIds: [], nodeIds: [], vulnIds: [], paths: [] } }), state, t).enabled).toBe(false)
    expect(selectQaReject(task(), state, t).enabled).toBe(true)
    expect(selectQaReject(task({ status: 'passed' }), state, t).enabled).toBe(false)
    expect(selectDispatchTask(task({ status: 'ready' }), state, t).enabled).toBe(true)
    expect(selectDispatchTask(task({ status: 'approved' }), state, t).enabled).toBe(false)
  })

  it('filters traces without mutating facts', () => {
    const state = createEmptyUiState()
    state.traces = [
      { id: 'tr1', kind: 'decision', actor: { kind: 'human', name: '人类' }, title: '决策一', detail: '', refs: {}, ts: 1 },
      { id: 'tr2', kind: 'execution', actor: { kind: 'specialist', name: 'spec' }, title: '执行二', detail: '', refs: {}, ts: 2 },
    ]
    state.filters = { ...state.filters, traceKind: 'execution' }
    expect(filteredTraces(state).map((trace) => trace.id)).toEqual(['tr2'])
    expect(state.traces).toHaveLength(2)
  })
})

describe('projection application', () => {
  it('applies entity upserts and removals without touching unrelated state', () => {
    const state = createEmptyUiState()
    const next = applyProjection(state, {
      seq: 1,
      type: 'task.updated',
      payload: { changes: { tasks: [task()], agents: [] } },
    })
    expect(next.tasks.size).toBe(1)
    const removed = applyProjection(next, { seq: 2, type: 'task.updated', payload: { changes: { removedTaskIds: ['t1'] } } })
    expect(removed.tasks.size).toBe(0)
    const board = applyProjection(removed, {
      seq: 3, type: 'board.posted', payload: { changes: { board: [{ id: 'b1', missionId: 'm1', scope: 'p', kind: 'fact', author: { kind: 'human', name: 'h' }, summary: 's', detail: 'd', refs: { nodeIds: [], vulnIds: [], commandIds: [], taskIds: [], traceIds: [] }, shots: [], visibility: [], immutable: true, createdAt: 1 }] } },
    })
    expect(board.board).toHaveLength(1)
    const compacted = applyProjection(board, {
      seq: 4, type: 'board.compacted', payload: { changes: { removedBoardIds: ['b1'], board: [] } },
    })
    expect(compacted.board).toHaveLength(0)
  })
})
