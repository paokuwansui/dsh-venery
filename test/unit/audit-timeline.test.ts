import { describe, expect, it } from 'vitest'
import type { AgentAuditResponse } from '../../src/shared/audit-types.js'
import { buildAuditItems, extractCommandFromToolResult } from '../../src/client/audit-timeline.js'

const dossier: AgentAuditResponse = {
  schemaVersion: 1, generatedAt: 10, projectId: 'p', missionId: 'm',
  agent: {
    id: 'a', name: '专员·recon', role: 'specialist', roleKey: 'recon', status: 'idle', core: false,
    skills: ['recon'], mcp: [], modelTier: '', prompt: '', createdAt: 1, updatedAt: 10,
    createdBy: null, createdSeq: 1, lastTaskId: null, currentTaskId: null,
  },
  tasks: [],
  runs: [{
    runId: 'r', taskId: 't', role: 'specialist', modelTier: '', status: 'completed', startedAt: 2, endedAt: 8,
    durationMs: 6, usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, reasoning: 0 }, finalText: 'done',
    hasTranscript: true, transcriptComplete: true, transcriptEntries: 3, transcriptBytes: 10, launchPath: null, transcriptPath: null,
  }],
  lifecycle: [{ id: 'l', seq: 2, ts: 7, kind: 'task-submitted', title: 'Task 已提交', detail: '', status: 'info' }],
  stats: { runCount: 1, commandCount: 0, traceCount: 0, boardCount: 0, findingCount: 0, tokenInput: 1, tokenOutput: 1, cacheRead: 0, cacheWrite: 0, firstAt: 1, lastAt: 10 },
  transcriptCoverage: 'full',
}

describe('audit timeline', () => {
  it('builds create, run, prompt and outcome items with a transcript', () => {
    const items = buildAuditItems(dossier, {
      r: {
        schemaVersion: 1, runId: 'r', agentId: 'a', taskId: 't', launch: null, complete: true, sha256: null, bytes: 10,
        entries: [
          { id: 'r:1', ts: 3, kind: 'system-message', role: 'system', text: 'sys' },
          { id: 'r:2', ts: 4, kind: 'assistant-message', role: 'assistant', blocks: [{ type: 'text', text: 'done' }] },
        ],
      },
    })
    expect(items.some((item) => item.kind === 'create')).toBe(true)
    expect(items.some((item) => item.kind === 'prompt')).toBe(true)
    expect(items.filter((item) => item.kind === 'assistant-message')).toHaveLength(1)
    expect(items.some((item) => item.kind === 'outcome' && item.title === 'Task 已提交')).toBe(true)
  })

  it('extracts command id from a tool result', () => {
    expect(extractCommandFromToolResult({ id: 'x', ts: 1, kind: 'tool-result', resultJson: { commandId: 'c', exitCode: 0 } })?.commandId).toBe('c')
  })
})
