import { describe, expect, it } from 'vitest'
import type { AgentSpecView, Task, TraceView } from '../../src/shared/entities.js'
import {
  activeTraceLanes,
  agentLaneKey,
  agentRoleDisplayLabel,
  laneDisplayName,
  offboardedLaneKeys,
  specialistActionDetail,
  specialistActionLabel,
  specialistHandLabel,
  specialistRoleOfAgent,
  specialistRoleOfTrace,
  traceActorLabel,
  traceLaneKey,
} from '../../src/client/specialist-display.js'

function agent(partial: Partial<AgentSpecView> & Pick<AgentSpecView, 'id' | 'name' | 'skills'>): AgentSpecView {
  return {
    role: 'specialist', status: 'idle', modelTier: '', mcp: [], currentTaskId: null, lastTaskId: null, core: false,
    ...partial,
  }
}

function task(partial: Partial<Task> & Pick<Task, 'id' | 'title' | 'role' | 'status' | 'owner'>): Task {
  return {
    missionId: 'm1', planId: null, goal: '', acceptance: '', dependsOn: [], assetIds: [], leaseUntil: 0,
    evidence: { commandIds: [], nodeIds: [], vulnIds: [], paths: [] }, explorationEdgeId: null,
    agent: { name: '', prompt: '', skills: [], mcp: [], tier: '' }, priority: 50,
    budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1 }, reworkOf: null,
    reworkTaskId: null, reworkDepth: 0, blockedReason: null, pausedFromStatus: null,
    automationDepth: 0, ruleId: null, createdBy: 'test', qaAttempts: 0, createdAt: 1, updatedAt: 1,
    ...partial,
  }
}

function trace(partial: Partial<TraceView> & Pick<TraceView, 'id' | 'actor'>): TraceView {
  return {
    kind: 'execution', title: '', detail: '', refs: {}, ts: 1,
    ...partial,
  }
}

describe('specialist trace display helpers', () => {
  it('maps every specialist role to a concrete hand-style label', () => {
    expect(specialistHandLabel('recon')).toBe('信息收集手')
    expect(specialistHandLabel('reverse')).toBe('逆向审计手')
    expect(specialistHandLabel('report')).toBe('报告手')
  })

  it('shows role names and custom codenames instead of generic 专员', () => {
    const recon = agent({ id: 'a1', name: '专员·信息收集', skills: ['recon'], status: 'running', currentTaskId: 't1' })
    const custom = agent({ id: 'a3', name: '专员·Alpha', skills: ['reverse'], status: 'idle' })
    const state = {
      agents: new Map([[recon.id, recon], [custom.id, custom]]),
      tasks: new Map<string, Task>([
        ['t1', task({ id: 't1', title: '收集', role: 'recon', status: 'running', owner: 'a1' })],
      ]),
    }
    const reconTrace = trace({ id: 'tr1', actor: { kind: 'specialist', name: recon.name, agentId: 'a1' }, taskId: 't1' })
    const customTrace = trace({ id: 'tr2', actor: { kind: 'specialist', name: custom.name, agentId: 'a3' } })
    expect(specialistRoleOfAgent(state, recon)).toBe('recon')
    expect(specialistRoleOfTrace(state, reconTrace)).toBe('recon')
    expect(traceLaneKey(state, reconTrace)).toBe('specialist:agent:a1')
    expect(laneDisplayName('specialist:role:recon')).toBe('信息收集手')
    expect(laneDisplayName('specialist:agent:a1', state)).toBe('收集')
    expect(specialistActionLabel(state, recon)).toBe('收集')
    expect(specialistActionDetail(state, recon)).toBe('收集')
    expect(laneDisplayName('specialist:agent:a3', state)).toBe('Alpha')
    expect(traceActorLabel(state, reconTrace)).toBe('信息收集手 · 收集')
    expect(traceActorLabel(state, customTrace)).toBe('逆向审计手 · Alpha')
    expect(agentRoleDisplayLabel(state, custom)).toBe('逆向审计手')
  })

  it('gives two same-role agents separate lanes and lights, labeled by their own task', () => {
    const first = agent({ id: 'a1', name: '专员·recon', skills: ['recon'], status: 'running', currentTaskId: 't1' })
    const second = agent({ id: 'a2', name: '专员·recon', skills: ['recon'], status: 'running', currentTaskId: 't2' })
    const left = agent({ id: 'a3', name: '专员·recon', skills: ['recon'], status: 'offboarded' })
    const state = {
      agents: new Map([[first.id, first], [second.id, second], [left.id, left]]),
      tasks: new Map<string, Task>([
        ['t1', task({ id: 't1', title: '被动收集：子域与 DNS', role: 'recon', status: 'running', owner: 'a1' })],
        ['t2', task({ id: 't2', title: '主动收集：端口与服务', role: 'recon', status: 'running', owner: 'a2' })],
      ]),
    }
    const firstTrace = trace({ id: 'tr1', actor: { kind: 'specialist', name: first.name, agentId: first.id }, taskId: 't1' })
    const secondTrace = trace({ id: 'tr2', actor: { kind: 'specialist', name: second.name, agentId: second.id }, taskId: 't2' })
    const firstKey = traceLaneKey(state, firstTrace)
    const secondKey = traceLaneKey(state, secondTrace)
    expect(firstKey).toBe('specialist:agent:a1')
    expect(secondKey).toBe('specialist:agent:a2')
    expect(firstKey).not.toBe(secondKey)
    expect(laneDisplayName(firstKey, state)).toBe('被动收集')
    expect(laneDisplayName(secondKey, state)).toBe('主动收集')
    const active = activeTraceLanes(state)
    expect(active.has(firstKey)).toBe(true)
    expect(active.has(secondKey)).toBe(true)
    expect(active.size).toBe(2)
    expect(offboardedLaneKeys(state).has(agentLaneKey(left))).toBe(true)
    expect(offboardedLaneKeys(state).has(agentLaneKey(first))).toBe(false)

    // A still-running agent without any trace yet must still own an active lane.
    const fresh = agent({ id: 'a4', name: '专员·recon', skills: ['recon'], status: 'running', currentTaskId: 't4' })
    const withFresh = {
      agents: new Map([...state.agents, [fresh.id, fresh] as const]),
      tasks: new Map([...state.tasks, ['t4', task({ id: 't4', title: '后续收集：证书', role: 'recon', status: 'running', owner: 'a4' })] as const]),
    }
    expect(activeTraceLanes(withFresh).has(agentLaneKey(fresh))).toBe(true)
  })

  it('does not light a lane for an idle agent whose task merely sits in review', () => {
    const running = agent({ id: 'a1', name: '专员·信息收集', skills: ['recon'], status: 'running', currentTaskId: 't1' })
    const reviewOwner = agent({ id: 'a2', name: '专员·漏洞探测', skills: ['vuln'], status: 'idle', currentTaskId: null, lastTaskId: 't2' })
    const state = {
      agents: new Map([[running.id, running], [reviewOwner.id, reviewOwner]]),
      tasks: new Map<string, Task>([
        ['t1', task({ id: 't1', title: 'running', role: 'recon', status: 'running', owner: 'a1' })],
        ['t2', task({ id: 't2', title: 'review', role: 'vuln', status: 'review', owner: 'a2' })],
      ]),
    }
    const active = activeTraceLanes(state)
    expect(active.has('specialist:agent:a1')).toBe(true)
    expect(active.has('specialist:agent:a2')).toBe(false)
    expect(active.size).toBe(1)
  })
})
