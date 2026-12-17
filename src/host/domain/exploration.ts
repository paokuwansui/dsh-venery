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
  ExplorationPatch,
  ExplorationNodeKind,
  Finding,
  Severity,
  Task,
  TaskId,
} from '../../shared/entities.js'
import type { VeneryState } from './state.js'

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

/**
 * Public suffixes with more than one label. Subdomain enumeration belongs on
 * the registrable domain, not on every host discovered below it.
 */
const MULTI_LABEL_PUBLIC_SUFFIXES = new Set([
  'com.cn', 'org.cn', 'net.cn', 'gov.cn', 'edu.cn', 'ac.cn',
  'com.hk', 'com.tw', 'com.au', 'net.au', 'org.au', 'co.uk', 'org.uk', 'ac.uk', 'gov.uk',
  'co.jp', 'ne.jp', 'or.jp', 'co.kr', 'com.sg', 'com.br', 'com.mx', 'co.in', 'co.nz', 'co.za',
])

/** Whether a domain value is the registrable apex (example.com / example.co.uk). */
export function isApexDomain(value: string): boolean {
  let host = value.trim().toLowerCase().replace(/\.$/, '')
  if (host.includes('://')) {
    try { host = new URL(host).hostname } catch { return false }
  }
  host = host.replace(/:\d+$/, '')
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i.test(host)) return false
  const labels = host.split('.')
  if (labels.length < 2) return false
  const lastTwo = labels.slice(-2).join('.')
  return MULTI_LABEL_PUBLIC_SUFFIXES.has(lastTwo) ? labels.length === 3 : labels.length === 2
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
  { action: 'runtime_config_audit', label: '运行时配置审计', nodes: ['tech', 'service'], role: 'vuln', cost: 2, risk: 1, infoGain: 4, confidence: 0.7 },
  { action: 'socket_permission_audit', label: 'Socket 权限审计', nodes: ['endpoint'], role: 'privesc', cost: 2, risk: 3, infoGain: 5, confidence: 0.75 },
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

/** Dynamic metrics for one action on one target; never a single static template. */
export interface ActionMetrics {
  cost: number
  risk: number
  infoGain: number
  confidence: number
}

interface TargetProfile {
  text: string
  tags: Set<string>
  runtime: boolean
  localSocket: boolean
  js: boolean
  traffic: boolean
  sample: boolean
  http: boolean
  hostAsset: boolean
  trust: boolean
  versioned: boolean
  findingSeverity: number
  findingCommandCount: number
}

const FINDING_SEVERITY_RANK: Record<string, number> = { info: 1, low: 2, medium: 3, high: 4, critical: 5 }

function targetProfile(node: ExplorationNode): TargetProfile {
  const tags = new Set((node.tags ?? []).map((tag) => tag.toLowerCase()))
  const tech = new Set((node.tech ?? []).map((item) => item.toLowerCase()))
  const text = [node.value, node.label, node.assetKind ?? '', node.findingType ?? '', node.findingEndpoint ?? '', ...tags, ...tech].join(' ').toLowerCase()
  const urlLike = /^[a-z][a-z0-9+.-]*:\/\//i.test(node.value)
  const hostAsset = node.assetKind === 'asset' || (node.kind === 'url' && !urlLike && !node.value.includes('/') && /(?:localhost|host|baseline|kali|本机|主机)/i.test(text))
  const localSocket = node.kind === 'endpoint' && /\.sock$/i.test(node.value)
  const js = /(?:^|[^a-z0-9])(?:javascript|node\.js|nodejs|webpack|vue|react|angular|jquery|frontend|browser|v8)(?:$|[^a-z0-9])|\.js\b|(?:^|[^a-z0-9])js(?:$|[^a-z0-9])/.test(text)
  const traffic = /\b(?:pcap|traffic|packet|packets|flow|flows|capture|captures|wireshark|tcpdump|netflow)\b/.test(text)
  const sample = tags.has('sample') || tags.has('malware') || tags.has('payload') || /\b(?:sample|samples|malware|payload)\b/.test(text)
  const runtime = tags.has('installed') || tags.has('runtime') || tags.has('service') || /\bservice active\b/.test(text)
  const trust = tags.has('credential') || tags.has('credentials') || tags.has('trust') || tags.has('token') || tags.has('session') || /\b(?:credential|credentials|trust|session|password|ssh-key|api[-_ ]?key)\b/.test(text)
  const webPort = /(?:^|:)(?:80|443|3000|3080|3081|5000|8000|8008|8080|8081|8443|8888|9000|9090)(?:\D|$)/.test(node.value)
  const http = (node.kind === 'url' && !hostAsset) || ((node.kind === 'service' || node.kind === 'endpoint') && !localSocket && (webPort || tags.has('http') || tags.has('https') || tags.has('web') || /\b(?:http|https|nginx|apache)\b/.test(text)))
  return {
    text, tags, runtime, localSocket, js, traffic, sample, http, hostAsset, trust,
    versioned: /\d+\.\d+/.test(text),
    findingSeverity: FINDING_SEVERITY_RANK[node.findingSeverity ?? 'medium'] ?? 3,
    findingCommandCount: node.findingCommandCount ?? 0,
  }
}

/** Server-side candidate applicability. Action catalog is a vocabulary, not an automatic grant. */
export function isActionApplicable(node: ExplorationNode, action: string): boolean {
  return applicableActionsFor(node).some((definition) => definition.action === action)
}

export function applicableActionsFor(node: ExplorationNode): ActionDefinition[] {
  const profile = targetProfile(node)
  const names = new Set<string>()
  if (node.kind === 'finding') {
    names.add('evidence_report')
    if (profile.findingSeverity >= 3) names.add('reproduce')
    const exploitish = /\b(?:rce|command|injection|deserial|ssrf|xxe|upload|auth|privesc|escape)\b/.test(profile.text)
    if (profile.findingSeverity >= 4 || (profile.findingSeverity >= 3 && exploitish)) {
      names.add('exploit_verify')
      names.add('impact_validate')
    }
  } else if (profile.hostAsset) {
    names.add('local_enum')
    names.add('privesc_check')
  } else if (profile.localSocket) {
    names.add('socket_permission_audit')
    // A local socket is not an HTTP endpoint; do not fabricate HTTP checks.
  } else if (node.kind === 'domain') {
    names.add('resolve_dns')
    if (isApexDomain(node.value)) names.add('subdomain_enum')
    names.add('port_scan')
  } else if (node.kind === 'ip' || node.kind === 'cidr') {
    names.add('port_scan')
  } else if (node.kind === 'service') {
    names.add('tech_fingerprint')
    names.add('cve_lookup')
    if (profile.http) names.add('http_probe')
    if (profile.traffic || profile.sample) names.add('sample_audit')
    if (profile.runtime) names.add('runtime_config_audit')
    if (profile.trust) {
      names.add('trust_map')
      names.add('lateral_verify')
      names.add('cred_reuse')
    }
  } else if (node.kind === 'url') {
    names.add('http_probe')
    names.add('dir_scan')
    names.add('js_extract')
    names.add('vuln_verify')
    if (profile.js) names.add('js_audit')
  } else if (node.kind === 'endpoint') {
    names.add('auth_check')
    names.add('param_check')
    names.add('vuln_verify')
  } else if (node.kind === 'tech') {
    names.add('cve_lookup')
    if (profile.js) names.add('js_audit')
    if (profile.traffic || profile.sample) names.add('sample_audit')
    if (profile.runtime) names.add('runtime_config_audit')
  }
  return ACTION_CATALOG.filter((definition) => names.has(definition.action))
}

export function actionMetricsFor(node: ExplorationNode, action: string): ActionMetrics {
  const base = actionDefinition(action)
  if (base === undefined) return { cost: 2, risk: 1, infoGain: 1, confidence: 0.5 }
  const profile = targetProfile(node)
  const metrics = { cost: base.cost, risk: base.risk, infoGain: base.infoGain, confidence: base.confidence }
  switch (action) {
    case 'runtime_config_audit':
      return { cost: 2, risk: profile.tags.has('installed') ? 2 : 1, infoGain: profile.versioned ? 4 : 3, confidence: profile.versioned ? 0.82 : 0.65 }
    case 'socket_permission_audit':
      return { cost: 2, risk: profile.tags.has('local-socket') ? 3 : 4, infoGain: 5, confidence: 0.85 }
    case 'js_audit':
      return { cost: 2, risk: node.kind === 'url' ? 1 : 0, infoGain: 3, confidence: profile.js ? 0.65 : 0.5 }
    case 'sample_audit':
      return { cost: 2, risk: 1, infoGain: profile.traffic ? 3 : 2, confidence: profile.traffic ? 0.75 : 0.55 }
    case 'cve_lookup':
      return { cost: 2, risk: 1, infoGain: 3, confidence: profile.versioned ? 0.7 : 0.45 }
    case 'http_probe':
      return { cost: 1, risk: 1, infoGain: 3, confidence: profile.http ? 0.78 : 0.4 }
    case 'dir_scan':
      return { cost: 2, risk: 1, infoGain: 3, confidence: 0.55 }
    case 'js_extract':
      return { cost: 2, risk: 1, infoGain: 4, confidence: 0.6 }
    case 'auth_check':
    case 'param_check':
      return { cost: 2, risk: 2, infoGain: 3, confidence: 0.45 }
    case 'vuln_verify':
      return { cost: 3, risk: 3, infoGain: 3, confidence: 0.4 }
    case 'local_enum':
      return { cost: 2, risk: 1, infoGain: 3, confidence: 0.75 }
    case 'privesc_check':
      return { cost: 3, risk: 3, infoGain: 3, confidence: 0.5 }
    case 'trust_map':
      return { cost: 2, risk: 2, infoGain: 3, confidence: 0.65 }
    case 'lateral_verify':
      return { cost: 3, risk: 4, infoGain: 2, confidence: 0.45 }
    case 'cred_reuse':
      return { cost: 3, risk: 4, infoGain: 2, confidence: 0.4 }
    case 'exploit_verify':
      return { cost: 3, risk: profile.findingSeverity >= 5 ? 5 : 4, infoGain: 3, confidence: profile.findingCommandCount > 0 ? 0.55 : 0.35 }
    case 'impact_validate':
      return { cost: 3, risk: 3, infoGain: 3, confidence: profile.findingCommandCount > 0 ? 0.55 : 0.4 }
    case 'reproduce':
      return { cost: 2, risk: profile.findingSeverity >= 4 ? 2 : 1, infoGain: 2, confidence: profile.findingCommandCount > 0 ? 0.85 : 0.5 }
    case 'evidence_report':
      return { cost: 1, risk: 0, infoGain: 1, confidence: 0.9 }
    default:
      return metrics
  }
}

/** Stable fingerprint of everything that should cause staff to re-review a target. */
export function nodeSemanticFingerprint(node: ExplorationNode): string {
  return hashId(JSON.stringify({
    kind: node.kind,
    value: node.value,
    label: node.label,
    assetKind: node.assetKind ?? '',
    tags: [...(node.tags ?? [])].sort(),
    tech: [...(node.tech ?? [])].sort(),
    findingType: node.findingType ?? '',
    findingSeverity: node.findingSeverity ?? '',
    findingEndpoint: node.findingEndpoint ?? '',
    findingCommandCount: node.findingCommandCount ?? 0,
  }))
}

/** Whether candidate generation may target this node at all. */
export function candidateTargetAllowed(node: ExplorationNode, scope: string[], authorizeAll = false): boolean {
  if (node.status !== 'known' || node.kind === 'root' || node.kind === 'task') return false
  const profile = targetProfile(node)
  if (authorizeAll) return true
  if (SCOPE_KINDS.has(node.kind) && !scopeAllowsValue(node.value, scope) && !profile.hostAsset && !profile.localSocket) return false
  return true
}

/** Whether a target is complex/unknown/high-risk enough for staff to supplement it. */
export function staffReviewRecommended(node: ExplorationNode): boolean {
  if (node.kind === 'finding') return true
  if (node.kind === 'tech' || node.kind === 'service') return true
  const profile = targetProfile(node)
  if (profile.hostAsset) return true
  const actions = applicableActionsFor(node)
  if (actions.length === 0) return true
  return actions.some((definition) => actionMetricsFor(node, definition.action).risk >= 4)
}

/** Drop already-generated candidates that no longer match their target's semantics. */
export function pruneInapplicableCandidateEdges(exploration: Exploration): Exploration {
  const nodes = new Map(exploration.nodes.map((node) => [node.id, node]))
  const edges = exploration.edges.filter((edge) => {
    if (edge.kind !== 'action' || edge.status !== 'candidate' || edge.origin === 'staff') return true
    const node = nodes.get(edge.from)
    return node === undefined || isActionApplicable(node, edge.action)
  })
  return edges.length === exploration.edges.length ? exploration : { ...exploration, edges }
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
  authorizeAll?: boolean
}

/** Generate candidate edges for known nodes. One edge per (from, action), ever. */
export interface TaskProduction {
  taskId: TaskId
  nodeIds: string[]
}

/**
 * Infer which exploration nodes each task produced from both explicit task
 * evidence and the commands that discovered assets/findings. This keeps old
 * projects grouped even when their nodes predate the producedByTaskId field.
 */
export function taskProductionsFromState(state: Pick<VeneryState, 'tasks' | 'commands' | 'assets' | 'findings'>): TaskProduction[] {
  const byTask = new Map<TaskId, Set<string>>()
  const add = (taskId: TaskId | undefined, nodeId: string): void => {
    if (taskId === undefined) return
    const list = byTask.get(taskId) ?? new Set<string>()
    list.add(nodeId)
    byTask.set(taskId, list)
  }
  const taskByCommand = new Map<string, TaskId>()
  for (const command of state.commands.values()) taskByCommand.set(command.id, command.taskId)
  for (const task of state.tasks.values()) {
    for (const assetId of task.evidence.nodeIds) add(task.id, `n_${assetId}`)
    for (const findingId of task.evidence.vulnIds) add(task.id, `n_${findingId}`)
  }
  for (const asset of state.assets.values()) {
    const commandIds = asset.commandIds.length > 0 ? asset.commandIds : (asset.commandId.length > 0 ? [asset.commandId] : [])
    for (const commandId of commandIds) add(taskByCommand.get(commandId), explorationNodeIdForAsset(asset.id))
  }
  for (const finding of state.findings.values()) {
    for (const commandId of finding.commandIds) add(taskByCommand.get(commandId), `n_${finding.id}`)
  }
  return [...byTask.entries()]
    .map(([taskId, nodeIds]) => ({ taskId, nodeIds: [...nodeIds].sort() }))
    .sort((a, b) => a.taskId.localeCompare(b.taskId))
}

/**
 * Attach each task's produced nodes with a provenance edge. The edge is the
 * visual and semantic anchor for the task-grouped layout.
 */
export function applyTaskProductions(
  exploration: Exploration,
  productions: readonly TaskProduction[],
  now: EpochMs,
): Exploration {
  let nodes = exploration.nodes
  let edges = exploration.edges
  const nodeIds = new Set(nodes.map((node) => node.id))
  for (const production of productions) {
    const taskNodeId = `n_task_${production.taskId}`
    if (!nodeIds.has(taskNodeId)) continue
    for (const nodeId of production.nodeIds) {
      const node = nodes.find((candidate) => candidate.id === nodeId)
      if (node === undefined || node.kind === 'task' || node.kind === 'root') continue
      if (node.producedByTaskId === undefined) {
        nodes = nodes.map((candidate) => candidate.id === nodeId ? { ...candidate, producedByTaskId: production.taskId } : candidate)
      }
      if (edges.some((edge) => edge.kind === 'known' && edge.action === 'produce' && edge.from === taskNodeId && edge.to === nodeId)) continue
      edges = [...edges, {
        id: `x_produce_${hashId(`${production.taskId}|${nodeId}`)}`,
        from: taskNodeId,
        to: nodeId,
        action: 'produce',
        label: '产出',
        role: 'system',
        kind: 'known',
        status: 'known',
        cost: 0,
        risk: 0,
        infoGain: 0,
        confidence: 1,
        utility: 0,
        commandIds: [],
        note: '',
        createdAt: now,
        updatedAt: now,
      }]
    }
  }
  return nodes === exploration.nodes && edges === exploration.edges
    ? exploration
    : { ...exploration, nodes, edges, updatedAt: now }
}

export function generateCandidates(input: CandidateInput): ExplorationEdge[] {
  const { exploration, scope, now, limit, authorizeAll = false } = input
  const existing = new Set(exploration.edges.map((edge) => candidateKey(edge.from, edge.action)))
  const created: ExplorationEdge[] = []
  for (const node of exploration.nodes) {
    if (node.status !== 'known') continue
    if (node.kind === 'root' || node.kind === 'task') continue
    if (created.length >= limit * 4) break
    if (!candidateTargetAllowed(node, scope, authorizeAll)) continue
    for (const definition of applicableActionsFor(node)) {
      if (input.maxRisk !== undefined && definition.risk > input.maxRisk) continue
      const key = candidateKey(node.id, definition.action)
      if (existing.has(key)) continue
      existing.add(key)
      const metrics = actionMetricsFor(node, definition.action)
      if (input.maxRisk !== undefined && metrics.risk > input.maxRisk) continue
      const utility = computeUtility(metrics)
      created.push({
        id: `x_${hashId(`${node.id}|${definition.action}`)}`,
        from: node.id,
        to: `cand_${hashId(`${node.id}|${definition.action}`)}`,
        action: definition.action,
        label: `${definition.label} · ${node.label.length > 0 ? node.label : node.value}`,
        role: definition.role,
        kind: 'action',
        status: 'candidate',
        cost: metrics.cost,
        risk: metrics.risk,
        infoGain: metrics.infoGain,
        confidence: metrics.confidence,
        utility: Number(utility.toFixed(6)),
        commandIds: [],
        note: '',
        origin: 'rule',
        createdAt: now,
        updatedAt: now,
      })
    }
  }
  return created
}

/** Rebuild the executable frontier: candidates only, sorted, capped. */
export function rebuildFrontier(edges: ExplorationEdge[], activeEdgeIds: ReadonlySet<EdgeId>, limit: number, maxRisk = 5): EdgeId[] {
  return edges
    .filter((edge) => edge.status === 'candidate' && !activeEdgeIds.has(edge.id) && edge.risk <= maxRisk)
    .sort(compareEdges)
    .slice(0, limit)
    .map((edge) => edge.id)
}

export function selectNextEdge(exploration: Exploration, maxRisk = 5): ExplorationEdge | null {
  const frontier = new Set(exploration.frontier)
  const nodes = new Map(exploration.nodes.map((node) => [node.id, node]))
  const edge = exploration.edges
    .filter((candidate) => frontier.has(candidate.id) && candidate.status === 'candidate' && candidate.risk <= maxRisk)
    .filter((candidate) => {
      const node = nodes.get(candidate.from)
      return node === undefined || candidate.kind !== 'action' || candidate.origin === 'staff' || isActionApplicable(node, candidate.action)
    })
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
  const metadata = {
    value: asset.value,
    label: asset.label.length > 0 ? asset.label : asset.value,
    assetKind: asset.kind,
    tags: [...(asset.tags ?? [])],
    tech: [...(asset.tech ?? [])],
  }
  const existing = exploration.nodes.find((node) => node.id === id)
  if (existing !== undefined) {
    const same = existing.kind === kind
      && existing.value === metadata.value
      && existing.label === metadata.label
      && existing.assetId === asset.id
      && existing.assetKind === metadata.assetKind
      && JSON.stringify(existing.tags ?? []) === JSON.stringify(metadata.tags)
      && JSON.stringify(existing.tech ?? []) === JSON.stringify(metadata.tech)
    if (same) return exploration
    return {
      ...exploration,
      nodes: exploration.nodes.map((node) => node.id === id ? { ...node, ...metadata, assetId: asset.id, kind } : node),
      updatedAt: now,
    }
  }
  // The project root is created before the root asset; never create a second root card
  // when the asset refresh sees that same root asset again.
  if (kind === 'root') {
    const root = exploration.nodes.find((node) => node.kind === 'root')
    if (root !== undefined) {
      if (root.assetId === asset.id) return exploration
      return {
        ...exploration,
        nodes: exploration.nodes.map((node) => node.id === root.id ? { ...node, ...metadata, assetId: asset.id, kind } : node),
        updatedAt: now,
      }
    }
  }
  const node: ExplorationNode = {
    id,
    kind,
    ...metadata,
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

export function budgetExhausted(exploration: Exploration, now: EpochMs, unlimitedTokens = false): boolean {
  const minutes = (now - exploration.budget.startedAt) / 60_000
  return (
    exploration.budget.steps >= exploration.budget.maxSteps ||
    exploration.budget.commands >= exploration.budget.maxCommands ||
    (!unlimitedTokens && exploration.budget.maxTokens > 0 && exploration.budget.tokens >= exploration.budget.maxTokens) ||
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


/** Compute a compact delta between two exploration snapshots. */
export function explorationPatch(previous: Exploration | null, next: Exploration): ExplorationPatch {
  if (previous === null) {
    return { nodes: next.nodes, edges: next.edges, frontier: next.frontier, cursor: next.cursor, bestPath: next.bestPath, deadEnds: next.deadEnds, budget: next.budget, termination: next.termination, goal: next.goal, updatedAt: next.updatedAt }
  }
  const patch: ExplorationPatch = { updatedAt: next.updatedAt }
  const prevNodes = new Map(previous.nodes.map((node) => [node.id, node]))
  const nodes = next.nodes.filter((node) => JSON.stringify(prevNodes.get(node.id)) !== JSON.stringify(node))
  const nextNodeIds = new Set(next.nodes.map((node) => node.id))
  const removedNodeIds = previous.nodes.filter((node) => !nextNodeIds.has(node.id)).map((node) => node.id)
  if (nodes.length > 0) patch.nodes = nodes
  if (removedNodeIds.length > 0) patch.removedNodeIds = removedNodeIds
  const prevEdges = new Map(previous.edges.map((edge) => [edge.id, edge]))
  const edges = next.edges.filter((edge) => JSON.stringify(prevEdges.get(edge.id)) !== JSON.stringify(edge))
  const nextEdgeIds = new Set(next.edges.map((edge) => edge.id))
  const removedEdgeIds = previous.edges.filter((edge) => !nextEdgeIds.has(edge.id)).map((edge) => edge.id)
  if (edges.length > 0) patch.edges = edges
  if (removedEdgeIds.length > 0) patch.removedEdgeIds = removedEdgeIds
  if (JSON.stringify(previous.frontier) !== JSON.stringify(next.frontier)) patch.frontier = next.frontier
  if (previous.cursor !== next.cursor) patch.cursor = next.cursor
  if (JSON.stringify(previous.bestPath) !== JSON.stringify(next.bestPath)) patch.bestPath = next.bestPath
  if (JSON.stringify(previous.deadEnds) !== JSON.stringify(next.deadEnds)) patch.deadEnds = next.deadEnds
  if (JSON.stringify(previous.budget) !== JSON.stringify(next.budget)) patch.budget = next.budget
  if (previous.termination !== next.termination) patch.termination = next.termination
  if (JSON.stringify(previous.goal) !== JSON.stringify(next.goal)) patch.goal = next.goal
  return patch
}
