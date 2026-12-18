import { describe, expect, it } from 'vitest'
import type { Asset, CommandRecord, ExplorationNode, Task } from '../../src/shared/entities.js'
import { defaultSettings } from '../../src/host/contracts/config.js'
import { budgetExhausted, candidateTargetAllowed, createInitialExploration } from '../../src/host/domain/exploration.js'
import { taskAssetIds } from '../../src/host/domain/queries.js'
import { createEmptyState } from '../../src/host/domain/state.js'
import { defaultAgentSpec, makeTask } from '../../src/host/services/task-factory.js'

function makeTestTask(id: string, dependsOn: string[]): Task {
  return makeTask({
    id, missionId: 'm1', planId: null, title: id, goal: 'g', acceptance: 'a', role: 'recon',
    dependsOn, assetIds: [], status: 'approved', explorationEdgeId: null, agent: defaultAgentSpec('recon'),
    priority: 50, budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1 },
    createdBy: 'system', reworkOf: null, reworkDepth: 0, automationDepth: 0, ruleId: null, now: 1,
  })
}

describe('authorization and budget defaults', () => {
  it('defaults to authorization-all and an unlimited exploration token budget', () => {
    const settings = defaultSettings()
    expect(settings.operator.autoAuthorizeAll).toBe(true)
    expect(settings.exploration.unlimitedTokens).toBe(true)
    expect(settings.exploration.tokenBudget).toBe(5_000_000)
    expect(settings.exploration.stallRecoveryEnabled).toBe(true)
    expect(settings.exploration.stallIdleWaitMs).toBe(60_000)
    expect(settings.exploration.stallFailureThreshold).toBe(5)
    expect(settings.exploration.allHandsEnabled).toBe(true)
    expect(settings.exploration.allHandsReportTimeoutMs).toBe(120_000)
    expect(settings.exploration.allHandsStaffTimeoutMs).toBe(180_000)
    expect(settings.exploration.allHandsDecisionTimeoutMs).toBe(300_000)
  })

  it('treats maxTokens=0 or unlimitedTokens=true as unlimited', () => {
    const base = createInitialExploration({ scope: ['cnvd'], now: 1, budget: { maxSteps: 100, maxMinutes: 100, maxCommands: 100, maxTokens: 100 } })
    const limited = { ...base, budget: { ...base.budget, tokens: 100 } }
    expect(budgetExhausted(limited, 2)).toBe(true)
    expect(budgetExhausted(limited, 2, true)).toBe(false)
    const zeroCap = { ...base, budget: { ...base.budget, maxTokens: 0, tokens: 10_000_000 } }
    expect(budgetExhausted(zeroCap, 2)).toBe(false)
  })

  it('allows discovered service targets when authorization-all is enabled', () => {
    const service: ExplorationNode = {
      id: 'n_service', kind: 'service', value: 'www.cnvd.org.cn:443', label: 'CNVD',
      status: 'known', assetKind: 'service', tags: [], tech: [], createdAt: 1,
    }
    expect(candidateTargetAllowed(service, ['cnvd'], false)).toBe(false)
    expect(candidateTargetAllowed(service, ['cnvd'], true)).toBe(true)
  })

  it('inherits assets discovered by upstream task commands', () => {
    const state = createEmptyState('p1')
    const reconcile = makeTestTask('t_recon', [])
    const exploit = makeTestTask('t_exploit', ['t_recon'])
    const asset: Asset = {
      id: 'as_service', kind: 'service', value: 'www.cnvd.org.cn:443', label: 'CNVD', tech: [], tags: [],
      note: '', commandId: 'cmd_recon', commandIds: ['cmd_recon'], createdAt: 1, updatedAt: 1,
    }
    const command: CommandRecord = {
      id: 'cmd_recon', taskId: 't_recon', agentId: 'a_recon', command: 'curl', purpose: 'recon',
      status: 'finished', exitCode: 0, signal: null, timedOut: false, durationMs: 1,
      outputPath: 'commands/cmd_recon.log', outputSha256: '', stdoutBytes: 0, stderrBytes: 0,
      startedAt: 1, finishedAt: 2,
    }
    state.tasks.set(reconcile.id, reconcile)
    state.tasks.set(exploit.id, exploit)
    state.assets.set(asset.id, asset)
    state.commands.set(command.id, command)
    expect(taskAssetIds(state, exploit)).toContain('as_service')
  })
})
