/**
 * Materialized mission state.
 *
 * The event log is the source of truth; this structure is what the reducer
 * derives from it. It is serialized into snapshots and rebuilt on load.
 */

import type {
  Actor,
  Agent,
  Asset,
  AssetEdge,
  BoardEntry,
  ChatMessage,
  CommandRecord,
  EpochMs,
  EventId,
  Exploration,
  Finding,
  Handoff,
  IdempotencyRecord,
  Meeting,
  Memory,
  Mission,
  Plan,
  Project,
  ProjectId,
  RunId,
  RuntimeState,
  SCHEMA_VERSION,
  Task,
  TimerRecord,
  TokenUsageTotals,
  Trace,
} from '../../shared/entities.js'
import { SCHEMA_VERSION as VERSION } from '../../shared/entities.js'
import type { EnvironmentManifest } from '../../shared/environment.js'

export interface Tombstones {
  assets: Set<string>
  assetValues: Set<string>
  edges: Set<string>
  projects: Set<string>
}

export interface VeneryState {
  schemaVersion: typeof SCHEMA_VERSION
  seq: number
  projectId: ProjectId
  project: Project | null
  mission: Mission | null
  plans: Map<string, Plan>
  tasks: Map<string, Task>
  agents: Map<string, Agent>
  assets: Map<string, Asset>
  assetEdges: Map<string, AssetEdge>
  findings: Map<string, Finding>
  commands: Map<string, CommandRecord>
  board: BoardEntry[]
  memories: Map<string, Memory>
  traces: Trace[]
  meetings: Map<string, Meeting>
  exploration: Exploration | null
  environment: EnvironmentManifest | null
  runtime: RuntimeState
  timers: Map<string, TimerRecord>
  runs: Map<RunId, import('../../shared/entities.js').AgentRunRecord>
  chat: ChatMessage[]
  idempotency: Map<string, IdempotencyRecord>
  tombstones: Tombstones
  seenEventIds: Set<EventId>
  usage: TokenUsageTotals
  automationFired: Map<string, number>
  handoffs: Map<string, Handoff>
  firedTimers: Set<string>
  updatedAt: EpochMs
}

export function emptyUsage(): TokenUsageTotals {
  return { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 }
}

export function createEmptyState(projectId: ProjectId): VeneryState {
  return {
    schemaVersion: VERSION,
    seq: 0,
    projectId,
    project: null,
    mission: null,
    plans: new Map(),
    tasks: new Map(),
    agents: new Map(),
    assets: new Map(),
    assetEdges: new Map(),
    findings: new Map(),
    commands: new Map(),
    board: [],
    memories: new Map(),
    traces: [],
    meetings: new Map(),
    exploration: null,
    environment: null,
    runtime: {
      status: 'idle', pausedAt: null, pauseReason: null, deadline: null, generation: 0,
      recovery: { marker: 0, phase: 'idle', armedAt: null, checkRunId: null, checkCount: 0, lastCheckAt: null, lastDecision: '', allHandsRequested: false, meetingId: null, meetingRound: 0, waitingForHuman: false, lastDecisionAt: null },
    },
    timers: new Map(),
    runs: new Map(),
    chat: [],
    idempotency: new Map(),
    tombstones: { assets: new Set(), assetValues: new Set(), edges: new Set(), projects: new Set() },
    seenEventIds: new Set(),
    usage: emptyUsage(),
    automationFired: new Map(),
    handoffs: new Map(),
    firedTimers: new Set(),
    updatedAt: 0,
  }
}

/** Copy-on-write clone: maps and sets are new, entity objects are shared until replaced. */
export function cloneState(state: VeneryState): VeneryState {
  return {
    ...state,
    plans: new Map(state.plans),
    tasks: new Map(state.tasks),
    agents: new Map(state.agents),
    assets: new Map(state.assets),
    assetEdges: new Map(state.assetEdges),
    findings: new Map(state.findings),
    commands: new Map(state.commands),
    board: [...state.board],
    memories: new Map(state.memories),
    traces: [...state.traces],
    meetings: new Map(state.meetings),
    runtime: { ...state.runtime },
    timers: new Map(state.timers),
    runs: new Map(state.runs),
    chat: [...state.chat],
    idempotency: new Map(state.idempotency),
    tombstones: {
      assets: new Set(state.tombstones.assets),
      assetValues: new Set(state.tombstones.assetValues),
      edges: new Set(state.tombstones.edges),
      projects: new Set(state.tombstones.projects),
    },
    seenEventIds: new Set(state.seenEventIds),
    usage: { ...state.usage },
    automationFired: new Map(state.automationFired),
    handoffs: new Map(state.handoffs),
    firedTimers: new Set(state.firedTimers),
  }
}

export function freezeEntity<T extends object>(value: T): T {
  return Object.freeze(value)
}

/* --------------------------------------------------------------- serialization */

interface SerializedState {
  schemaVersion: number
  seq: number
  projectId: string
  project: Project | null
  mission: Mission | null
  plans: Array<[string, Plan]>
  tasks: Array<[string, Task]>
  agents: Array<[string, Agent]>
  assets: Array<[string, Asset]>
  assetEdges: Array<[string, AssetEdge]>
  findings: Array<[string, Finding]>
  commands: Array<[string, CommandRecord]>
  board: BoardEntry[]
  memories: Array<[string, Memory]>
  traces: Trace[]
  meetings: Array<[string, Meeting]>
  exploration: Exploration | null
  environment: EnvironmentManifest | null
  runtime: RuntimeState
  timers: Array<[string, TimerRecord]>
  runs: Array<[string, import('../../shared/entities.js').AgentRunRecord]>
  chat: ChatMessage[]
  idempotency: Array<[string, IdempotencyRecord]>
  tombstones: { assets: string[]; assetValues: string[]; edges: string[]; projects: string[] }
  seenEventIds: string[]
  usage: TokenUsageTotals
  automationFired: Array<[string, number]>
  handoffs: Array<[string, Handoff]>
  firedTimers: string[]
  updatedAt: number
}

const mapEntries = <T>(map: Map<string, T>): Array<[string, T]> => [...map.entries()]

export function serializeState(state: VeneryState): SerializedState {
  return {
    schemaVersion: state.schemaVersion,
    seq: state.seq,
    projectId: state.projectId,
    project: state.project,
    mission: state.mission,
    plans: mapEntries(state.plans),
    tasks: mapEntries(state.tasks),
    agents: mapEntries(state.agents),
    assets: mapEntries(state.assets),
    assetEdges: mapEntries(state.assetEdges),
    findings: mapEntries(state.findings),
    commands: mapEntries(state.commands),
    board: state.board,
    memories: mapEntries(state.memories),
    traces: state.traces,
    meetings: mapEntries(state.meetings),
    exploration: state.exploration,
    environment: state.environment,
    runtime: state.runtime,
    timers: mapEntries(state.timers),
    runs: mapEntries(state.runs),
    chat: state.chat,
    idempotency: mapEntries(state.idempotency),
    tombstones: {
      assets: [...state.tombstones.assets],
      assetValues: [...state.tombstones.assetValues],
      edges: [...state.tombstones.edges],
      projects: [...state.tombstones.projects],
    },
    seenEventIds: [...state.seenEventIds],
    usage: state.usage,
    automationFired: mapEntries(state.automationFired),
    handoffs: mapEntries(state.handoffs),
    firedTimers: [...state.firedTimers],
    updatedAt: state.updatedAt,
  }
}

class SnapshotShapeError extends Error {}

function asRecord(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new SnapshotShapeError(`${name} is not an object`)
  return value as Record<string, unknown>
}

function asArray(value: unknown, name: string): unknown[] {
  if (!Array.isArray(value)) throw new SnapshotShapeError(`${name} is not an array`)
  return value
}

function asPairs<T>(value: unknown, name: string): Map<string, T> {
  const map = new Map<string, T>()
  for (const pair of asArray(value, name)) {
    const entry = asArray(pair, `${name} entry`)
    if (entry.length !== 2 || typeof entry[0] !== 'string') throw new SnapshotShapeError(`${name} entry malformed`)
    map.set(entry[0], entry[1] as T)
  }
  return map
}

export function deserializeState(raw: unknown): VeneryState {
  const data = asRecord(raw, 'state')
  const projectId = typeof data.projectId === 'string' ? data.projectId : ''
  if (projectId.length === 0) throw new SnapshotShapeError('state.projectId missing')
  const state = createEmptyState(projectId)
  state.schemaVersion = VERSION
  state.seq = typeof data.seq === 'number' ? data.seq : 0
  state.project = (data.project ?? null) as Project | null
  state.mission = (data.mission ?? null) as Mission | null
  state.plans = asPairs<Plan>(data.plans, 'plans')
  state.tasks = asPairs<Task>(data.tasks, 'tasks')
  state.agents = asPairs<Agent>(data.agents, 'agents')
  state.assets = asPairs<Asset>(data.assets, 'assets')
  state.assetEdges = asPairs<AssetEdge>(data.assetEdges, 'assetEdges')
  state.findings = asPairs<Finding>(data.findings, 'findings')
  state.commands = asPairs<CommandRecord>(data.commands, 'commands')
  state.board = asArray(data.board, 'board') as BoardEntry[]
  state.memories = asPairs<Memory>(data.memories, 'memories')
  state.traces = asArray(data.traces, 'traces') as Trace[]
  state.meetings = asPairs<Meeting>(data.meetings, 'meetings')
  state.exploration = (data.exploration ?? null) as Exploration | null
  state.environment = (data.environment ?? null) as EnvironmentManifest | null
  state.runtime = asRecord(data.runtime, 'runtime') as unknown as RuntimeState
  state.timers = asPairs<TimerRecord>(data.timers, 'timers')
  state.runs = asPairs(data.runs, 'runs')
  state.chat = asArray(data.chat, 'chat') as ChatMessage[]
  state.idempotency = asPairs<IdempotencyRecord>(data.idempotency, 'idempotency')
  const tombstones = asRecord(data.tombstones, 'tombstones')
  state.tombstones = {
    assets: new Set(asArray(tombstones.assets, 'tombstones.assets').map(String)),
    assetValues: new Set(asArray(tombstones.assetValues ?? [], 'tombstones.assetValues').map(String)),
    edges: new Set(asArray(tombstones.edges, 'tombstones.edges').map(String)),
    projects: new Set(asArray(tombstones.projects, 'tombstones.projects').map(String)),
  }
  state.seenEventIds = new Set(asArray(data.seenEventIds, 'seenEventIds').map(String))
  state.usage = asRecord(data.usage, 'usage') as unknown as TokenUsageTotals
  state.automationFired = asPairs(data.automationFired, 'automationFired')
  state.handoffs = asPairs<Handoff>(data.handoffs, 'handoffs')
  state.firedTimers = new Set(asArray(data.firedTimers, 'firedTimers').map(String))
  state.updatedAt = typeof data.updatedAt === 'number' ? data.updatedAt : 0
  return state
}

/** Actor used for facts the system records without a human or agent author. */
export function systemActor(projectId: ProjectId, missionId: string): Actor {
  return { kind: 'system', id: 'system', name: 'runtime', projectId, missionId }
}
