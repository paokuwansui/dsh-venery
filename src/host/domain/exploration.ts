/**
 * Exploration graph: action catalogue, utility, candidate generation,
 * frontier, path reconstruction, and goal predicate.
 *
 * Everything here is pure so the search behaviour is unit-testable and
 * deterministic.
 */

import type {
  Asset,
  AssetEdge,
  AssetKind,
  EdgeId,
  EpochMs,
  Exploration,
  ExplorationEdge,
  ExplorationNode,
  ExplorationNodeKind,
  Finding,
  Severity,
  Task,
} from '../../shared/entities.js'

export interface ActionDefinition {
  action: string
  label: string
  nodes: ExplorationNodeKind[]
  role: string
  cost: number
  risk: number
  infoGain: number
  confidence: number
}

/** Default action catalogue. Implementations must query this table, never invent actions. */
export const ACTION_CATALOG: readonly ActionDefinition[] = Object.freeze([
  { action: 'resolve_dns', label: '解析 DNS', nodes: ['root', 'domain'], role: 'recon', cost: 1, risk: 0, infoGain: 3, confidence: 0.75 },
  { action: 'subdomain_enum', label: '子域枚举', nodes: ['root', 'domain'], role: 'recon', cost: 2, risk: 0, infoGain: 4, confidence: 0.65 },
  { action: 'port_scan', label: '端口扫描', nodes: ['root', 'domain'], role: 'recon', cost: 3, risk: 1, infoGain: 3, confidence: 0.6 },
  { action: 'tech_fingerprint', label: '技术指纹', nodes: ['service'], role: 'recon', cost: 1, risk: 0, infoGain: 2, confidence: 0.7 },
  { action: 'http_probe', label: 'HTTP 探测', nodes: ['domain', 'service', 'url'], role: 'vuln', cost: 1, risk: 0, infoGain: 3, confidence: 0.75 },
  { action: 'dir_scan', label: '目录扫描', nodes: ['url'], role: 'vuln', cost: 2, risk: 0, infoGain: 3, confidence: 0.55 },
  { action: 'js_extract', label: 'JS 抽取', nodes: ['url'], role: 'vuln', cost: 2, risk: 0, infoGain: 4, confidence: 0.6 },
  { action: 'auth_check', label: '鉴权检查', nodes: ['endpoint'], role: 'vuln', cost: 2, risk: 2, infoGain: 3, confidence: 0.45 },
  { action: 'param_check', label: '参数检查', nodes: ['endpoint'], role: 'vuln', cost: 2, risk: 2, infoGain: 3, confidence: 0.45 },
  { action: 'cve_lookup', label: 'CVE 查询', nodes: ['service', 'tech'], role: 'vuln', cost: 2, risk: 1, infoGain: 3, confidence: 0.5 },
  { action: 'vuln_verify', label: '漏洞验证', nodes: ['endpoint', 'url'], role: 'vuln', cost: 3, risk: 3, infoGain: 3, confidence: 0.35 },
  { action: 'exploit_verify', label: '漏洞可利用性验证', nodes: ['finding', 'url', 'endpoint'], role: 'exploit', cost: 3, risk: 3, infoGain: 3, confidence: 0.4 },
  { action: 'impact_validate', label: '利用影响验证', nodes: ['finding'], role: 'exploit', cost: 3, risk: 3, infoGain: 2, confidence: 0.45 },
  { action: 'reproduce', label: '复现验证', nodes: ['finding'], role: 'exploit', cost: 2, risk: 1, infoGain: 2, confidence: 0.7 },
  { action: 'js_audit', label: 'JS 静态审计', nodes: ['url', 'tech'], role: 'reverse', cost: 2, risk: 0, infoGain: 3, confidence: 0.5 },
  { action: 'sample_audit', label: '样本/流量审计', nodes: ['service', 'tech'], role: 'reverse', cost: 2, risk: 0, infoGain: 2, confidence: 0.55 },
  { action: 'local_enum', label: '本地环境枚举', nodes: ['service', 'ip'], role: 'privesc', cost: 2, risk: 1, infoGain: 3, confidence: 0.6 },
  { action: 'privesc_check', label: '本地提权检查', nodes: ['service', 'ip'], role: 'privesc', cost: 3, risk: 3, infoGain: 2, confidence: 0.45 },
  { action: 'trust_map', label: '信任关系测绘', nodes: ['service', 'ip'], role: 'lateral', cost: 2, risk: 1, infoGain: 3, confidence: 0.5 },
  { action: 'lateral_verify', label: '横向路径验证', nodes: ['service', 'ip'], role: 'lateral', cost: 3, risk: 4, infoGain: 2, confidence: 0.35 },
  { action: 'cred_reuse', label: '凭据复用验证', nodes: ['service'], role: 'lateral', cost: 3, risk: 4, infoGain: 2, confidence: 0.3 },
  { action: 'evidence_report', label: '证据汇总报告', nodes: ['finding', 'service'], role: 'report', cost: 1, risk: 0, infoGain: 1, confidence: 0.9 },
])

const CATALOG_BY_ACTION = new Map(ACTION_CATALOG.map((entry) => [entry.action, entry]))
const CATALOG_BY_NODE = new Map<ExplorationNodeKind, ActionDefinition[]>()
for (const definition of ACTION_CATALOG) {
  for (const node of definition.nodes) {
    const list = CATALOG_BY_NODE.get(node) ?? []
    list.push(definition)
    CATALOG_BY_NODE.set(node, list)
  }
}

export function actionsFor(kind: ExplorationNodeKind): ActionDefinition[] {
  return CATALOG_BY_NODE.get(kind) ?? []
}

export function actionDefinition(action: string): ActionDefinition | undefined {
  return CATALOG_BY_ACTION.get(action)
}

export function computeUtility(input: { cost: number; risk: number; infoGain: number; confidence: number }): number {
  return (
    3.0 * (input.infoGain / 5) * input.confidence -
    1.0 * (input.cost / 5) -
    1.2 * (input.risk / 5)
  )
}

/** Strict total order: utility desc, risk asc, cost asc, createdAt asc, edgeId asc. */
export function compareEdges(a: ExplorationEdge, b: ExplorationEdge): number {
  if (a.utility !== b.utility) return b.utility - a.utility
  if (a.risk !== b.risk) return a.risk - b.risk
  if (a.cost !== b.cost) return a.cost - b.cost
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0
}

export const REJECTED_EDGE_STATUSES = new Set(['dead', 'blocked', 'known'])

export function candidateKey(from: string, action: string): string {
  return `${from}|${action}`
}

const SCOPE_KINDS: ReadonlySet<ExplorationNodeKind> = new Set(['root', 'domain', 'ip', 'cidr', 'service', 'url', 'endpoint'])

/** A target is in scope when it equals a scope entry or is a subdomain of one. */
function parseIpv4(value: string): number[] | null {
  const parts = value.split('.')
  if (parts.length !== 4) return null
  const octets: number[] = []
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const octet = Number(part)
    if (octet > 255) return null
    octets.push(octet)
  }
  return octets
}

function ipToNumber(octets: number[]): number {
  return ((octets[0] ?? 0) * 0x1000000) + ((octets[1] ?? 0) * 0x10000) + ((octets[2] ?? 0) * 0x100) + (octets[3] ?? 0)
}

export function cidrContains(cidr: string, value: string): boolean {
  const [networkText, prefixText] = cidr.split('/')
  if (networkText === undefined || prefixText === undefined) return false
  const prefix = Number(prefixText)
  if (!Number.isInteger(prefix) || prefix < 1 || prefix > 32) return false
  const network = parseIpv4(networkText)
  const address = parseIpv4(value)
  if (network === null || address === null) return false
  const mask = prefix === 32 ? 0xffffffff : (0xffffffff << (32 - prefix)) >>> 0
  return (ipToNumber(network) & mask) === (ipToNumber(address) & mask)
}

export function scopeAllowsValue(value: string, scope: string[]): boolean {
  const normalized = value.trim().toLowerCase().replace(/^https?:\/\//, '').split('/')[0]?.replace(/:\d+$/, '') ?? ''
  if (normalized.length === 0) return false
  return scope.some((entryRaw) => {
    const raw = entryRaw.trim().toLowerCase().replace(/^https?:\/\//, '')
    if (raw.length === 0) return false
    // CIDR entries keep their prefix; everything else drops any URL path.
    const entry = /^\d{1,3}(?:\.\d{1,3}){3}\/\d{1,2}$/.test(raw) ? raw : raw.split('/')[0]?.replace(/:\d+$/, '') ?? ''
    if (entry.length === 0) return false
    if (normalized === entry) return true
    if (normalized.endsWith(`.${entry}`)) return true
    if (entry.includes('/')) return cidrContains(entry, normalized)
    return false
  })
}

export interface CandidateInput {
  exploration: Exploration
  scope: string[]
  now: EpochMs
  limit: number
  maxRisk?: number
}

/** Generate candidate edges for known nodes. One edge per (from, action), ever. */
export function generateCandidates(input: CandidateInput): ExplorationEdge[] {
  const { exploration, scope, now, limit } = input
  const existing = new Set(exploration.edges.map((edge) => candidateKey(edge.from, edge.action)))
  const nodeById = new Map(exploration.nodes.map((node) => [node.id, node]))
  const created: ExplorationEdge[] = []
  for (const node of exploration.nodes) {
    if (node.status !== 'known') continue
    if (node.kind === 'root' || node.kind === 'task') continue
    if (created.length >= limit * 4) break
    if (SCOPE_KINDS.has(node.kind) && !scopeAllowsValue(node.value, scope)) continue
    for (const definition of actionsFor(node.kind)) {
      if (input.maxRisk !== undefined && definition.risk > input.maxRisk) continue
      const key = candidateKey(node.id, definition.action)
      if (existing.has(key)) continue
      existing.add(key)
      const utility = computeUtility(definition)
      created.push({
        id: `x_${hashId(`${node.id}|${definition.action}`)}`,
        from: node.id,
        to: `cand_${hashId(`${node.id}|${definition.action}`)}`,
        action: definition.action,
        label: `${definition.label} · ${node.label.length > 0 ? node.label : node.value}`,
        role: definition.role,
        kind: 'action',
        status: 'candidate',
        cost: definition.cost,
        risk: definition.risk,
        infoGain: definition.infoGain,
        confidence: definition.confidence,
        utility: Number(utility.toFixed(6)),
        commandIds: [],
        note: '',
        createdAt: now,
        updatedAt: now,
      })
    }
    if (!nodeById.has(node.id)) continue
  }
  return created
}

/** Rebuild the executable frontier: candidates only, sorted, capped. */
export function rebuildFrontier(edges: ExplorationEdge[], activeEdgeIds: ReadonlySet<EdgeId>, limit: number): EdgeId[] {
  return edges
    .filter((edge) => edge.status === 'candidate' && !activeEdgeIds.has(edge.id))
    .sort(compareEdges)
    .slice(0, limit)
    .map((edge) => edge.id)
}

export function selectNextEdge(exploration: Exploration): ExplorationEdge | null {
  const frontier = new Set(exploration.frontier)
  const edge = exploration.edges
    .filter((candidate) => frontier.has(candidate.id) && candidate.status === 'candidate')
    .sort(compareEdges)[0]
  return edge ?? null
}

/**
 * Best path to `edgeId`: walk known predecessors backwards, then append the edge.
 * Deterministic and cycle-safe; never fabricates nodes or edges.
 */
export function computeBestPath(edges: ExplorationEdge[], edgeId: EdgeId): EdgeId[] {
  const target = edges.find((edge) => edge.id === edgeId)
  if (target === undefined) return []
  const known = edges
    .filter((edge) => edge.kind === 'known' && edge.status === 'known')
    .sort((a, b) => (a.id < b.id ? -1 : 1))
  const adjacency = new Map<string, ExplorationEdge[]>()
  for (const edge of known) {
    const list = adjacency.get(edge.from) ?? []
    list.push(edge)
    adjacency.set(edge.from, list)
  }
  const targets = new Set(known.map((edge) => edge.to))
  const roots = [...adjacency.keys()].filter((node) => !targets.has(node))
  const startNodes = roots.length > 0 ? roots : [target.from]
  let best: { hops: number; key: string; path: EdgeId[] } | null = null
  for (const root of startNodes) {
    const queue: Array<{ node: string; hops: number; path: EdgeId[] }> = [{ node: root, hops: 0, path: [] }]
    const visited = new Map<string, number>()
    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue
      if (current.node === target.from) {
        const key = current.path.join('|')
        if (best === null || current.hops < best.hops || (current.hops === best.hops && key < best.key)) {
          best = { hops: current.hops, key, path: current.path }
        }
        continue
      }
      const seenHops = visited.get(current.node)
      if (seenHops !== undefined && seenHops <= current.hops) continue
      visited.set(current.node, current.hops)
      for (const next of adjacency.get(current.node) ?? []) {
        queue.push({ node: next.to, hops: current.hops + 1, path: [...current.path, next.id] })
      }
    }
  }
  return best === null ? [target.id] : [...best.path, target.id]
}

export function createInitialExploration(input: {
  scope: string[]
  now: EpochMs
  budget: { maxSteps: number; maxMinutes: number; maxCommands: number; maxTokens: number }
}): Exploration {
  const rootValue = input.scope[0] ?? 'unknown'
  const root: ExplorationNode = {
    id: `n_root_${hashId(rootValue)}`,
    kind: 'root',
    value: rootValue,
    label: rootValue,
    status: 'known',
    createdAt: input.now,
  }
  return {
    goal: { text: '默认目标：取得 QA 通过的高危/严重漏洞证据', condition: 'verified-finding:high', status: 'open' },
    nodes: [root],
    edges: [],
    frontier: [],
    cursor: root.id,
    bestPath: [],
    deadEnds: [],
    budget: {
      ...input.budget,
      steps: 0,
      commands: 0,
      tokens: 0,
      startedAt: input.now,
    },
    termination: null,
    updatedAt: input.now,
  }
}

export function explorationNodeIdForAsset(assetId: string): string {
  return `n_${assetId}`
}

const NODE_KIND_BY_ASSET: Record<AssetKind, ExplorationNodeKind> = {
  root: 'root',
  domain: 'domain',
  ip: 'ip',
  cidr: 'cidr',
  service: 'service',
  url: 'url',
  endpoint: 'endpoint',
  tech: 'tech',
  cert: 'cert',
  asset: 'url',
}

/** Register an asset as a known exploration node (idempotent by asset id). */
export function upsertAssetNode(exploration: Exploration, asset: Asset, now: EpochMs): Exploration {
  const id = explorationNodeIdForAsset(asset.id)
  const kind = NODE_KIND_BY_ASSET[asset.kind]
  // The project root is created before the root asset; never create a second root card
  // when the asset refresh sees that same root asset again.
  if (kind === 'root') {
    const root = exploration.nodes.find((node) => node.kind === 'root')
    if (root !== undefined) {
      if (root.assetId === asset.id) return exploration
      return {
        ...exploration,
        nodes: exploration.nodes.map((node) => node.id === root.id ? { ...node, assetId: asset.id } : node),
        updatedAt: now,
      }
    }
  }
  if (exploration.nodes.some((node) => node.id === id)) return exploration
  const node: ExplorationNode = {
    id,
    kind,
    value: asset.value,
    label: asset.label.length > 0 ? asset.label : asset.value,
    status: 'known',
    assetId: asset.id,
    createdAt: now,
  }
  return { ...exploration, nodes: [...exploration.nodes, node], updatedAt: now }
}

/** Register an asset relation as a known exploration edge. */
export function addKnownRelationEdge(exploration: Exploration, assetEdge: AssetEdge, now: EpochMs): Exploration {
  const from = explorationNodeIdForAsset(assetEdge.from)
  const to = explorationNodeIdForAsset(assetEdge.to)
  if (!exploration.nodes.some((node) => node.id === from) || !exploration.nodes.some((node) => node.id === to)) {
    return exploration
  }
  if (exploration.edges.some((edge) => edge.id === `x_known_${assetEdge.id}`)) return exploration
  const edge: ExplorationEdge = {
    id: `x_known_${assetEdge.id}`,
    from,
    to,
    action: `link:${assetEdge.type}`,
    label: assetEdge.label.length > 0 ? assetEdge.label : assetEdge.type,
    role: 'system',
    kind: 'known',
    status: 'known',
    cost: 0,
    risk: 0,
    infoGain: 0,
    confidence: 1,
    utility: 0,
    commandIds: assetEdge.commandId.length > 0 ? [assetEdge.commandId] : [],
    note: '',
    createdAt: now,
    updatedAt: now,
  }
  return { ...exploration, edges: [...exploration.edges, edge], updatedAt: now }
}

export function markEdge(
  exploration: Exploration,
  edgeId: EdgeId,
  status: ExplorationEdge['status'],
  now: EpochMs,
  patch: { commandIds?: string[]; note?: string } = {},
): Exploration {
  let found = false
  const edges = exploration.edges.map((edge) => {
    if (edge.id !== edgeId) return edge
    found = true
    return {
      ...edge,
      status,
      commandIds: patch.commandIds !== undefined ? [...patch.commandIds] : edge.commandIds,
      note: patch.note !== undefined ? patch.note : edge.note,
      updatedAt: now,
    }
  })
  if (!found) return exploration
  const deadEnds = status === 'dead'
    ? [...new Set([...exploration.deadEnds, edgeId])]
    : exploration.deadEnds.filter((id) => id !== edgeId)
  const frontier = exploration.frontier.filter((id) => id !== edgeId)
  return { ...exploration, edges, deadEnds, frontier, updatedAt: now }
}

export function budgetExhausted(exploration: Exploration, now: EpochMs): boolean {
  const minutes = (now - exploration.budget.startedAt) / 60_000
  return (
    exploration.budget.steps >= exploration.budget.maxSteps ||
    exploration.budget.commands >= exploration.budget.maxCommands ||
    exploration.budget.tokens >= exploration.budget.maxTokens ||
    minutes >= exploration.budget.maxMinutes
  )
}

const SEVERITY_RANK: Record<Severity, number> = { critical: 5, high: 4, medium: 3, low: 2, info: 1 }

/**
 * Goal predicate: only QA-accepted tasks with referenced, verified high/critical
 * findings can satisfy the default goal. Models cannot declare success.
 */
export function isGoalSatisfied(task: Task, findings: Finding[]): boolean {
  if (task.status !== 'passed') return false
  if (task.evidence.commandIds.length === 0) return false
  if (task.evidence.vulnIds.length === 0) return false
  return task.evidence.vulnIds.some((id) => {
    const finding = findings.find((candidate) => candidate.id === id)
    if (finding === undefined) return false
    if (finding.status !== 'verified') return false
    if (finding.commandIds.length === 0) return false
    return SEVERITY_RANK[finding.severity] >= SEVERITY_RANK.high
  })
}

/** Deterministic short hash used for stable node/edge ids; not security-sensitive. */
export function hashId(value: string): string {
  let h1 = 0x811c9dc5
  let h2 = 0x01000193
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index)
    h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0
    h2 = Math.imul(h2 + code, 0x85ebca6b) >>> 0
  }
  return `${h1.toString(36)}${h2.toString(36)}`.slice(0, 12)
}
