/** Builds the permission-trimmed UI snapshot. Never returns VeneryState directly. */

import type {
  Capability,
  ProjectSummary,
  UiSnapshot,
} from '../../shared/entities.js'
import type { VeneryState } from '../domain/state.js'
import { toAgentView, toMeetingView, toTraceView } from '../domain/projections.js'

export const SNAPSHOT_TRACE_LIMIT = 2000
export const SNAPSHOT_ASSET_LIMIT = 5000

export function buildSnapshot(input: {
  state: VeneryState
  project: ProjectSummary | null
  capabilities: Capability[]
  serverTime: number
  revision: number
}): UiSnapshot {
  const state = input.state
  const tasks = [...state.tasks.values()].sort((a, b) => a.createdAt - b.createdAt)
  const assets = [...state.assets.values()].filter((asset) => asset.label !== '__archived__').sort((a, b) => a.createdAt - b.createdAt)
  const edges = [...state.assetEdges.values()].sort((a, b) => a.createdAt - b.createdAt)
  const findings = [...state.findings.values()].sort((a, b) => b.createdAt - a.createdAt)
  const board = [...state.board].sort((a, b) => b.createdAt - a.createdAt)
  const traces = state.traces.slice(-SNAPSHOT_TRACE_LIMIT).map(toTraceView)
  const commands = [...state.commands.values()]
    .sort((a, b) => b.startedAt - a.startedAt)
    .slice(0, 500)
    .map((command) => ({
      id: command.id, taskId: command.taskId, agentId: command.agentId, command: command.command,
      purpose: command.purpose, status: command.status, exitCode: command.exitCode,
      timedOut: command.timedOut, durationMs: command.durationMs, startedAt: command.startedAt,
      finishedAt: command.finishedAt,
    }))
  const agents = [...state.agents.values()].map(toAgentView).sort((a, b) => (a.core === b.core ? a.name.localeCompare(b.name) : a.core ? -1 : 1))
  const meetings = [...state.meetings.values()].sort((a, b) => b.createdAt - a.createdAt).slice(0, 20).map(toMeetingView)
  const memories = [...state.memories.values()].sort((a, b) => b.updatedAt - a.updatedAt)
  return {
    schemaVersion: state.schemaVersion,
    seq: state.seq,
    revision: input.revision,
    serverTime: input.serverTime,
    project: input.project,
    mission: state.mission,
    runtime: { ...state.runtime },
    tasks,
    agents,
    assets: assets.slice(0, SNAPSHOT_ASSET_LIMIT),
    assetEdges: edges,
    findings,
    board,
    traces,
    commands,
    memories,
    exploration: state.exploration,
    environment: state.environment,
    meetings,
    capabilities: input.capabilities,
    counts: {
      assets: assets.length,
      edges: edges.length,
      findings: findings.length,
      commands: state.commands.size,
      tasks: tasks.length,
      agents: agents.length,
    },
    cursor: { task: null, trace: null, board: null },
  }
}
