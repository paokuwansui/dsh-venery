/**
 * Canvas renderer for the asset and exploration graphs.
 *
 * Assets use a force-directed simulation (node — edge — node); exploration keeps
 * a deterministic left-to-right layered layout. Rendering is viewport-culled and
 * glow is disabled above a node budget to keep 2000/10000 interactive.
 */

import type { Asset, AssetEdge, Exploration } from '../../shared/entities.js'
import { ForceLayout, type ForcePoint } from './force-layout.js'
import { EXPLORATION_COLUMN_WIDTH, explorationLayout, type Point } from './layout.js'
import { ASSET_ICON, ASSET_KIND_COLOR, EXPLORATION_STATUS_COLOR, assetKindLabel, explorationStatusLabel } from '../labels.js'
import { GRAPH_PALETTE } from '../theme.js'

export type GraphMode = 'assets' | 'exploration'
export type GraphAnimationMode = 'off' | 'subtle' | 'full'

export interface GraphData {
  mode: GraphMode
  assets: Asset[]
  edges: AssetEdge[]
  exploration: Exploration | null
  assetKind: string
  explorationStatus: 'all' | 'candidate' | 'active' | 'known' | 'dead' | 'blocked'
  search: string
  selectedId: string | null
  highlightKind: string | null
  foldedIds: string[]
  vulnAssetIds: string[]
  vulnCounts: Record<string, number>
  findingCount: number
  unboundFindingCount: number
  maxInlineCandidates: number
}

export interface GraphCallbacks {
  onSelect(kind: 'asset' | 'edge', id: string): void
  onClear?(): void
  onContextMenu(kind: 'asset' | 'edge', id: string, x: number, y: number): void
  onStats?: (stats: GraphStats) => void
}

export interface GraphSnapshot {
  version: 1
  mode: GraphMode
  translateX: number
  translateY: number
  scale: number
  assetPositions: Record<string, { x: number; y: number }>
  explorationPinned: Record<string, { x: number; y: number }>
}

export interface GraphStats {
  mode: GraphMode
  nodes: number
  realNodes: number
  candidateCards: number
  edges: number
  alpha: number
  candidateActions: number
  activeActions: number
  knownActions: number
  deadActions: number
  blockedActions: number
  frontier: number
  findings: number
  affectedAssets: number
  unboundFindings: number
}

const NEON = {
  cyan: GRAPH_PALETTE.edgeActive,
  blue: GRAPH_PALETTE.edgeDefault,
  violet: '#b38cff',
  magenta: '#ff63d8',
  amber: GRAPH_PALETTE.edgeCandidate,
  green: GRAPH_PALETTE.edgeKnown,
  red: GRAPH_PALETTE.edgeDead,
  slate: GRAPH_PALETTE.edgeBlocked,
  white: GRAPH_PALETTE.nodeText,
}

const KIND_COLORS = ASSET_KIND_COLOR
const STATUS_COLORS = EXPLORATION_STATUS_COLOR

interface AssetNodeView {
  id: string
  label: string
  sublabel: string
  kind: string
  color: string
  x: number
  y: number
  radius: number
  degree: number
}

interface ExplorationNodeView {
  id: string
  kind: string
  label: string
  sublabel: string
  color: string
  x: number
  y: number
  width: number
  height: number
  candidate: boolean
  status: string
  depth: number
  utility: number
  risk: number
  cost: number
  confidence: number
  infoGain: number
}

interface DragState {
  id: string
  offsetX: number
  offsetY: number
  moved: number
  mode: 'asset' | 'exploration'
  pinned?: boolean
}

export class GraphCanvas {
  private readonly canvas: HTMLCanvasElement
  private readonly callbacks: GraphCallbacks
  private data: GraphData = {
    mode: 'assets', assets: [], edges: [], exploration: null,
    assetKind: 'all', explorationStatus: 'all', search: '', selectedId: null, highlightKind: null, foldedIds: [], vulnAssetIds: [], vulnCounts: {}, findingCount: 0, unboundFindingCount: 0, maxInlineCandidates: 3,
  }
  private readonly force = new ForceLayout()
  private assetNodes: AssetNodeView[] = []
  private assetEdgeList: Array<{ from: string; to: string; id: string }> = []
  private assetEdgeById = new Map<string, { from: string; to: string; id: string }>()
  private assetIncoming = new Map<string, string[]>()
  private assetOutgoing = new Map<string, string[]>()
  private explorationNodes: ExplorationNodeView[] = []
  private explorationEdges: Array<{ from: string; to: string; id: string; status: string; label: string; best: boolean; action: string }> = []
  private explorationPositions = new Map<string, Point>()
  private candidatePositions = new Map<string, Point>()
  private explorationDepths = new Map<string, number>()
  private minimapHit: {
    x: number; y: number; w: number; h: number; minX: number; minY: number
    mapScale: number; offsetX: number; offsetY: number
    viewRect: { x: number; y: number; w: number; h: number }
  } | null = null
  private minimapDrag: { startX: number; startY: number; originX: number; originY: number; mapScale: number } | null = null
  private ignoreClick = false
  private minimapEnabled = true
  private animationMode: GraphAnimationMode = 'full'
  private lastDrawAt = 0
  private restoredAssetPositions = new Map<string, Point>()
  private readonly explorationPinned = new Map<string, Point>()
  private translateX = 0
  private translateY = 0
  private scale = 1
  private dpr = 1
  private width = 0
  private height = 0
  private dragging: DragState | null = null
  private panning: { startX: number; startY: number; originX: number; originY: number } | null = null
  private panningMoved = false
  private pointerDown: { x: number; y: number } | null = null
  private hoverId: string | null = null
  private labels = true
  private edgeFlowDots = true
  private disposed = false
  private frame: number | null = null
  private lastStatsAt = 0
  private theme = {
    text: '#d7e6f2',
    muted: '#8ba3b8',
    surface: '#0c1722',
    line: '#1e3346',
    grid: 'rgba(34,211,238,0.06)',
  }
  private readonly onWheel: (event: WheelEvent) => void
  private readonly onPointerDown: (event: PointerEvent) => void
  private readonly onPointerMove: (event: PointerEvent) => void
  private readonly onPointerUp: (event: PointerEvent) => void
  private readonly onPointerLeave: () => void
  private readonly onContext: (event: MouseEvent) => void
  private readonly onDoubleClick: (event: MouseEvent) => void

  constructor(canvas: HTMLCanvasElement, callbacks: GraphCallbacks) {
    this.canvas = canvas
    this.callbacks = callbacks
    this.onWheel = (event) => {
      event.preventDefault()
      const rect = canvas.getBoundingClientRect()
      this.zoomAt(event.deltaY < 0 ? 1.14 : 1 / 1.14, event.clientX - rect.left, event.clientY - rect.top)
    }
    this.onPointerDown = (event) => this.handlePointerDown(event)
    this.onPointerMove = (event) => this.handlePointerMove(event)
    this.onPointerUp = (event) => this.handlePointerUp(event)
    this.onPointerLeave = () => {
      if (this.hoverId !== null) {
        this.hoverId = null
        this.schedule()
      }
    }
    this.onContext = (event) => this.handleContext(event)
    this.onDoubleClick = (event) => this.handleDoubleClick(event)
    canvas.addEventListener('wheel', this.onWheel, { passive: false })
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointermove', this.onPointerMove)
    canvas.addEventListener('pointerup', this.onPointerUp)
    canvas.addEventListener('pointercancel', this.onPointerUp)
    canvas.addEventListener('pointerleave', this.onPointerLeave)
    canvas.addEventListener('contextmenu', this.onContext)
    canvas.addEventListener('dblclick', this.onDoubleClick)
    this.refreshTheme()
  }

  private refreshTheme(): void {
    // The cockpit owns a dark HUD palette regardless of the surrounding DSH theme,
    // so canvas text stays legible on the dark graph background.
    this.theme = {
      text: '#dff3ff',
      muted: '#7f9bb5',
      surface: '#071320',
      line: 'rgba(56,189,248,0.16)',
      grid: 'rgba(56,189,248,0.045)',
    }
  }

  setData(data: GraphData): void {
    this.data = data
    if (data.mode === 'assets') this.rebuildAssetGraph()
    else this.rebuildExplorationGraph()
    this.schedule()
  }

  private rebuildAssetGraph(): void {
    const search = this.data.search.trim().toLowerCase()
    const visible = this.data.assets
      .filter((asset) => this.data.assetKind === 'all' || asset.kind === this.data.assetKind)
    const visibleIds = new Set(visible.map((asset) => asset.id))
    const edges = this.data.edges
      .filter((edge) => visibleIds.has(edge.from) && visibleIds.has(edge.to))
    const degree = new Map<string, number>()
    for (const edge of edges) {
      degree.set(edge.from, (degree.get(edge.from) ?? 0) + 1)
      degree.set(edge.to, (degree.get(edge.to) ?? 0) + 1)
    }
    const radiusOf = (kind: string, count: number): number => {
      const base: Record<string, number> = {
        root: 10, domain: 8, ip: 7, cidr: 7, service: 6, url: 5.5,
        endpoint: 5.5, tech: 5, cert: 5, finding: 7, asset: 5.5,
      }
      return (base[kind] ?? 6) + Math.min(2, count * 0.2)
    }
    const nodes = visible
      .filter((asset) => search.length === 0 || `${asset.value}\n${asset.label}`.toLowerCase().includes(search))
      .map((asset) => {
        const count = degree.get(asset.id) ?? 0
        return { id: asset.id, radius: radiusOf(asset.kind, count) }
      })
    const nodeIds = new Set(nodes.map((node) => node.id))
    const edgePairs = edges
      .filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to))
      .map((edge) => [edge.from, edge.to] as [string, string])
    const existing = new Map<string, ForcePoint>()
    for (const node of this.assetNodes) existing.set(node.id, { x: node.x, y: node.y })
    for (const [id, point] of this.restoredAssetPositions) existing.set(id, point)
    const changed = this.force.setGraph({ nodes, edges: edgePairs, existing })
    if (changed) {
      this.force.warmup(nodes.length > 800 ? 24 : nodes.length > 300 ? 45 : 70)
      this.force.relaxOverlaps()
    }
    this.assetNodes = []
    for (const asset of visible) {
      if (!nodeIds.has(asset.id)) continue
      const point = this.force.get(asset.id)
      if (point === undefined) continue
      this.assetNodes.push({
        id: asset.id,
        label: asset.label.length > 0 ? asset.label : asset.value,
        sublabel: assetKindLabel(asset.kind),
        kind: asset.kind,
        color: KIND_COLORS[asset.kind] ?? NEON.slate,
        x: point.x,
        y: point.y,
        radius: point.radius,
        degree: point.degree,
      })
    }
    this.assetEdgeList = edges
      .filter((edge) => nodeIds.has(edge.from) && nodeIds.has(edge.to))
      .map((edge) => ({ from: edge.from, to: edge.to, id: edge.id }))
    this.assetEdgeById = new Map(this.assetEdgeList.map((edge) => [edge.id, edge]))
    this.assetIncoming = new Map()
    this.assetOutgoing = new Map()
    for (const edge of this.assetEdgeList) {
      const incoming = this.assetIncoming.get(edge.to) ?? []
      incoming.push(edge.id)
      this.assetIncoming.set(edge.to, incoming)
      const outgoing = this.assetOutgoing.get(edge.from) ?? []
      outgoing.push(edge.id)
      this.assetOutgoing.set(edge.from, outgoing)
    }
    this.emitStats()
  }

  private rebuildExplorationGraph(): void {
    const exploration = this.data.exploration
    if (exploration === null) {
      this.explorationNodes = []
      this.explorationEdges = []
      this.emitStats()
      return
    }
    const layout = explorationLayout(exploration, this.explorationPositions, { includeCandidates: this.data.maxInlineCandidates > 0 })
    this.explorationPositions = layout.positions
    this.candidatePositions = layout.candidatePositions
    this.explorationDepths = layout.depths
    const search = this.data.search.trim().toLowerCase()
    const bestPath = new Set(exploration.bestPath)
    this.explorationNodes = exploration.nodes
      .map((node) => {
        const point = this.explorationPinned.get(node.id) ?? this.explorationPositions.get(node.id) ?? { x: 0, y: 0 }
        return {
          id: node.id,
          kind: node.kind,
          label: node.label.length > 0 ? node.label : node.value,
          sublabel: `${assetKindLabel(node.kind)} · ${explorationStatusLabel(node.status)}`,
          color: (node.status === 'dead' ? STATUS_COLORS.dead : node.status === 'blocked' ? STATUS_COLORS.blocked : KIND_COLORS[node.kind]) ?? NEON.slate,
          x: point.x,
          y: point.y,
          width: 224,
          height: 84,
          candidate: false,
          status: node.status,
          depth: this.explorationDepths.get(node.id) ?? Math.max(0, Math.round((point.x + 320) / EXPLORATION_COLUMN_WIDTH)),
          utility: 0,
          risk: 0,
          cost: 0,
          confidence: 1,
          infoGain: 1,
        }
      })
    const viewById = new Map(this.explorationNodes.map((node) => [node.id, node]))
    const candidates: ExplorationNodeView[] = []
    const visibleCandidateCounts = new Map<string, number>()
    for (const edge of exploration.edges) {
      if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') continue
      if (this.data.explorationStatus !== 'all' && edge.status !== this.data.explorationStatus) continue
      // A real target node (task/asset) owns the edge; drawing a second action card would orphan it.
      if (!needsCandidateCard(edge, exploration.nodes)) continue
      const shown = visibleCandidateCounts.get(edge.from) ?? 0
      if (shown >= this.data.maxInlineCandidates) continue
      visibleCandidateCounts.set(edge.from, shown + 1)
      const base = this.candidatePositions.get(`${edge.from}|${edge.action}`)
      const parentLayout = layout.positions.get(edge.from)
      const parentView = viewById.get(edge.from)
      const derived = base === undefined
        ? undefined
        : parentLayout !== undefined && parentView !== undefined
          ? { x: base.x + (parentView.x - parentLayout.x), y: base.y + (parentView.y - parentLayout.y) }
          : base
      const pinned = this.explorationPinned.get(edge.id)
      const point = pinned ?? derived
      if (point === undefined) continue
      candidates.push({
        id: edge.id,
        kind: 'action',
        label: edge.label,
        sublabel: `${explorationStatusLabel(edge.status)} · 风险 ${edge.risk}`,
        color: STATUS_COLORS[edge.status] ?? NEON.amber,
        x: point.x,
        y: point.y,
        width: 248,
        height: 92,
        candidate: true,
        status: edge.status,
        depth: this.explorationDepths.get(edge.id) ?? Math.max(0, Math.round((point.x + 320) / EXPLORATION_COLUMN_WIDTH)),
        utility: edge.utility,
        risk: edge.risk,
        cost: edge.cost,
        confidence: edge.confidence,
        infoGain: edge.infoGain,
      })
    }
    const all = [...this.explorationNodes, ...candidates]
    this.explorationNodes = search.length === 0
      ? all
      : all.filter((node) => `${node.label}\n${node.sublabel}`.toLowerCase().includes(search))
    const visible = new Set(this.explorationNodes.map((node) => node.id))
    const explorationById = new Map(exploration.nodes.map((node) => [node.id, node]))
    const descendantProduceTargets = new Set<string>()
    for (const edge of exploration.edges) {
      if (edge.action === 'produce' || (edge.kind !== 'known' && edge.kind !== 'action')) continue
      const from = explorationById.get(edge.from)
      const to = explorationById.get(edge.to)
      if (from?.producedByTaskId !== undefined && from.producedByTaskId === to?.producedByTaskId) descendantProduceTargets.add(edge.to)
    }
    this.explorationEdges = exploration.edges
      .filter((edge) => {
        if (edge.from === edge.to) return false
        if (edge.action !== 'produce') return visible.has(edge.from) && (visible.has(edge.to) || visible.has(edge.id))
        const target = explorationById.get(edge.to)
        if (target?.producedByTaskId === undefined) return visible.has(edge.from) && (visible.has(edge.to) || visible.has(edge.id))
        if (`n_task_${target.producedByTaskId}` !== edge.from) return false
        if (descendantProduceTargets.has(edge.to)) return false
        return visible.has(edge.from) && (visible.has(edge.to) || visible.has(edge.id))
      })
      .map((edge) => ({
        from: edge.from,
        to: edge.id.startsWith('x_') && !exploration.nodes.some((node) => node.id === edge.to) ? edge.id : edge.to,
        id: edge.id,
        status: edge.status,
        label: edge.label,
        best: bestPath.has(edge.id),
        action: edge.action,
      }))
    this.emitStats()
  }

  /** Keyboard navigation: cycle visible nodes and report the selection through the same callback as pointer selection. */
  selectRelative(delta: number): void {
    const entries = this.data.mode === 'assets'
      ? this.assetNodes.map((node) => ({ kind: 'asset' as const, id: node.id }))
      : this.explorationNodes.map((node) => ({ kind: (node.candidate === true ? 'edge' : 'asset') as 'asset' | 'edge', id: node.id }))
    if (entries.length === 0) return
    const current = entries.findIndex((entry) => entry.id === this.data.selectedId)
    const next = entries[(current + delta + entries.length * 2) % entries.length]
    if (next !== undefined) this.callbacks.onSelect(next.kind, next.id)
  }

  /** Keyboard context menu: open the menu at the selected node's screen position. */
  openContextForSelected(): boolean {
    if (this.data.selectedId === null) return false
    const node = this.data.mode === 'assets'
      ? this.assetNodes.find((candidate) => candidate.id === this.data.selectedId)
      : this.explorationNodes.find((candidate) => candidate.id === this.data.selectedId)
    if (node === undefined) return false
    const kind = this.data.mode === 'assets' ? 'asset' as const : ('candidate' in node && node.candidate === true ? 'edge' as const : 'asset' as const)
    const screen = this.screenOf({ x: node.x, y: node.y })
    const rect = this.canvas.getBoundingClientRect()
    this.callbacks.onContextMenu(kind, node.id, screen.x + rect.left, screen.y + rect.top)
    return true
  }

  snapshot(): GraphSnapshot {
    const assetPositions: Record<string, { x: number; y: number }> = {}
    for (const node of this.assetNodes) assetPositions[node.id] = { x: node.x, y: node.y }
    const explorationPinned: Record<string, { x: number; y: number }> = {}
    for (const [id, point] of this.explorationPinned) explorationPinned[id] = { x: point.x, y: point.y }
    return {
      version: 1,
      mode: this.data.mode,
      translateX: this.translateX,
      translateY: this.translateY,
      scale: this.scale,
      assetPositions,
      explorationPinned,
    }
  }

  restore(snapshot: GraphSnapshot): boolean {
    if (snapshot.version !== 1 || snapshot.mode !== this.data.mode) return false
    this.translateX = snapshot.translateX
    this.translateY = snapshot.translateY
    this.scale = Math.min(4.5, Math.max(0.1, snapshot.scale))
    this.restoredAssetPositions = new Map(Object.entries(snapshot.assetPositions))
    this.force.adoptPositions(this.restoredAssetPositions)
    this.explorationPinned.clear()
    for (const [id, point] of Object.entries(snapshot.explorationPinned)) this.explorationPinned.set(id, point)
    this.schedule()
    return true
  }

  /** Keep the selected asset out from under the top-right inspector. */
  ensureSelectedVisible(): void {
    if (this.data.selectedId === null) return
    const node = this.data.mode === 'assets'
      ? this.assetNodes.find((candidate) => candidate.id === this.data.selectedId)
      : this.explorationNodes.find((candidate) => candidate.id === this.data.selectedId)
    if (node === undefined) return
    const screen = this.screenOf({ x: node.x, y: node.y })
    const inspectorWidth = Math.min(380, this.width * 0.46)
    const inspectorHeight = Math.min(this.height * 0.55, 380)
    const hidden = screen.x > this.width - inspectorWidth - 20 && screen.y < inspectorHeight + 40
    const outside = screen.x < 24 || screen.x > this.width - 24 || screen.y < 24 || screen.y > this.height - 24
    if (!hidden && !outside) return
    const targetX = this.width * 0.46
    const targetY = this.height * 0.48
    this.translateX += (targetX - screen.x) / this.scale
    this.translateY += (targetY - screen.y) / this.scale
    this.schedule()
  }

  setLabels(labels: boolean): void {
    this.labels = labels
    this.schedule()
  }

  setEdgeFlowDots(enabled: boolean): void {
    this.edgeFlowDots = enabled
    this.schedule()
  }

  setAnimationMode(mode: GraphAnimationMode): void {
    this.animationMode = mode
    this.schedule()
  }

  setMinimap(enabled: boolean): void {
    this.minimapEnabled = enabled
    if (!enabled) this.minimapHit = null
    this.schedule()
  }

  resize(width: number, height: number, dpr: number): void {
    this.width = Math.max(1, width)
    this.height = Math.max(1, height)
    this.dpr = Math.max(1, dpr)
    this.canvas.width = Math.floor(this.width * this.dpr)
    this.canvas.height = Math.floor(this.height * this.dpr)
    this.schedule()
  }

  fit(): void {
    const bounds = this.bounds()
    if (bounds === null) {
      this.translateX = 0
      this.translateY = 0
      this.scale = 1
      this.schedule()
      return
    }
    const pad = 70
    const contentWidth = Math.max(1, bounds.maxX - bounds.minX)
    const contentHeight = Math.max(1, bounds.maxY - bounds.minY)
    this.scale = Math.min(2.4, Math.max(0.16, Math.min((this.width - pad * 2) / contentWidth, (this.height - pad * 2) / contentHeight)))
    const centerX = (bounds.minX + bounds.maxX) / 2
    const centerY = (bounds.minY + bounds.maxY) / 2
    this.translateX = this.width / 2 / this.scale - centerX
    this.translateY = this.height / 2 / this.scale - centerY
    this.schedule()
  }

  private bounds(): { minX: number; minY: number; maxX: number; maxY: number } | null {
    if (this.data.mode === 'assets') {
      if (this.assetNodes.length === 0) return null
      let minX = Number.POSITIVE_INFINITY
      let minY = Number.POSITIVE_INFINITY
      let maxX = Number.NEGATIVE_INFINITY
      let maxY = Number.NEGATIVE_INFINITY
      for (const node of this.assetNodes) {
        minX = Math.min(minX, node.x - node.radius - 110)
        minY = Math.min(minY, node.y - node.radius - 44)
        maxX = Math.max(maxX, node.x + node.radius + 110)
        maxY = Math.max(maxY, node.y + node.radius + 44)
      }
      return { minX, minY, maxX, maxY }
    }
    if (this.explorationNodes.length === 0) return null
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    for (const node of this.explorationNodes) {
      minX = Math.min(minX, node.x - node.width / 2)
      minY = Math.min(minY, node.y - node.height / 2)
      maxX = Math.max(maxX, node.x + node.width / 2)
      maxY = Math.max(maxY, node.y + node.height / 2)
    }
    return { minX, minY, maxX, maxY }
  }

  zoom(factor: number): void {
    this.zoomAt(factor, this.width / 2, this.height / 2)
  }

  private zoomAt(factor: number, screenX: number, screenY: number): void {
    const next = Math.min(4.5, Math.max(0.1, this.scale * factor))
    const worldX = screenX / this.scale - this.translateX
    const worldY = screenY / this.scale - this.translateY
    this.scale = next
    this.translateX = screenX / next - worldX
    this.translateY = screenY / next - worldY
    this.schedule()
  }

  reheat(): void {
    if (this.data.mode === 'exploration') {
      this.explorationPinned.clear()
      this.explorationPositions.clear()
      this.candidatePositions.clear()
      this.rebuildExplorationGraph()
      this.schedule()
      return
    }
    this.force.reheat()
    this.force.warmup(24)
    this.schedule()
  }

  unpinAll(): void {
    for (const node of this.assetNodes) this.force.unpin(node.id)
    this.force.reheat()
    this.schedule()
  }

  stats(): GraphStats {
    const exploration = this.data.exploration
    const actionEdges = exploration?.edges.filter((edge) => edge.kind === 'action') ?? []
    const countStatus = (status: string): number => actionEdges.filter((edge) => edge.status === status).length
    return {
      mode: this.data.mode,
      nodes: this.data.mode === 'assets' ? this.assetNodes.length : this.explorationNodes.length,
      realNodes: exploration?.nodes.length ?? 0,
      candidateCards: this.candidatePositions.size,
      edges: this.data.mode === 'assets' ? this.assetEdgeList.length : this.explorationEdges.length,
      alpha: this.data.mode === 'assets' ? this.force.alpha : 0,
      candidateActions: countStatus('candidate'),
      activeActions: countStatus('active'),
      knownActions: countStatus('known'),
      deadActions: countStatus('dead'),
      blockedActions: countStatus('blocked'),
      frontier: exploration?.frontier.length ?? 0,
      findings: this.data.findingCount,
      affectedAssets: this.data.vulnAssetIds.length,
      unboundFindings: this.data.unboundFindingCount,
    }
  }

  private emitStats(): void {
    const now = performance.now()
    if (now - this.lastStatsAt < 160) return
    this.lastStatsAt = now
    this.callbacks.onStats?.(this.stats())
  }

  private requestStats(): void {
    this.callbacks.onStats?.(this.stats())
  }

  private shouldAnimate(): boolean {
    if (this.disposed || this.animationMode === 'off') return false
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return false
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
    if (this.data.mode === 'assets') {
      if (!this.force.settled()) return true
      if (this.animationMode === 'full') return true
      return this.data.selectedId !== null || this.hoverId !== null
    }
    if (this.animationMode === 'full') return true
    return this.data.selectedId !== null || this.hoverId !== null || (this.data.exploration?.edges.some((edge) => edge.status === 'active') ?? false)
  }

  private schedule(): void {
    if (this.disposed || this.frame !== null) return
    this.frame = requestAnimationFrame(() => {
      this.frame = null
      const now = performance.now()
      const forceRunning = this.data.mode === 'assets' && !this.force.settled()
      const animating = this.shouldAnimate()
      const idleFull = this.animationMode === 'full' && this.data.mode === 'assets' && this.force.settled() && this.data.selectedId === null && this.hoverId === null
      if (animating && !forceRunning && now - this.lastDrawAt < (idleFull ? 66 : 32)) { this.schedule(); return }
      this.lastDrawAt = now
      if (forceRunning) {
        this.force.step()
        this.syncAssetPositions()
        this.emitStats()
      }
      this.draw()
      if (animating) this.schedule()
      else this.requestStats()
    })
  }

  private syncAssetPositions(): void {
    for (const node of this.assetNodes) {
      const point = this.force.get(node.id)
      if (point === undefined) continue
      node.x = point.x
      node.y = point.y
      node.radius = point.radius
      node.degree = point.degree
    }
  }

  private screenOf(point: Point): Point {
    return { x: (point.x + this.translateX) * this.scale, y: (point.y + this.translateY) * this.scale }
  }

  private draw(): void {
    const context = this.canvas.getContext('2d')
    if (context === null) return
    const { width, height, dpr } = this
    context.setTransform(dpr, 0, 0, dpr, 0, 0)
    context.clearRect(0, 0, width, height)
    this.drawAtmosphere(context, width, height)
    context.save()
    context.translate(this.translateX * this.scale, this.translateY * this.scale)
    context.scale(this.scale, this.scale)
    if (this.data.mode === 'assets') this.drawAssetScene(context)
    else this.drawExplorationScene(context)
    context.restore()
    this.drawHudFrame(context, width, height)
    this.drawMinimap(context, width, height)
  }

  private drawAtmosphere(context: CanvasRenderingContext2D, width: number, height: number): void {
    context.fillStyle = GRAPH_PALETTE.canvasBackground
    context.fillRect(0, 0, width, height)
    const gradient = context.createRadialGradient(width * 0.14, -height * 0.1, 0, width * 0.14, -height * 0.1, Math.max(width, height) * 0.9)
    gradient.addColorStop(0, 'rgba(66, 232, 255, 0.075)')
    gradient.addColorStop(0.55, 'rgba(66, 232, 255, 0.02)')
    gradient.addColorStop(1, 'rgba(2, 5, 10, 0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, width, height)
    this.drawGrid(context, width, height)
    this.drawDotField(context, width, height)
  }

  private drawGrid(context: CanvasRenderingContext2D, width: number, height: number): void {
    const step = 64 * this.scale
    if (step < 10) return
    const offsetX = (this.translateX * this.scale) % step
    const offsetY = (this.translateY * this.scale) % step
    context.strokeStyle = this.theme.grid
    context.lineWidth = 1
    context.beginPath()
    for (let x = offsetX; x < width; x += step) {
      context.moveTo(x, 0)
      context.lineTo(x, height)
    }
    for (let y = offsetY; y < height; y += step) {
      context.moveTo(0, y)
      context.lineTo(width, y)
    }
    context.stroke()
  }

  private drawHudFrame(context: CanvasRenderingContext2D, width: number, height: number): void {
    context.save()
    context.strokeStyle = 'rgba(66, 232, 255, 0.28)'
    context.lineWidth = 1.2
    const size = 18
    const inset = 10
    for (const [x, y, dx, dy] of [[inset, inset, 1, 1], [width - inset, inset, -1, 1], [inset, height - inset, 1, -1], [width - inset, height - inset, -1, -1]] as const) {
      context.beginPath()
      context.moveTo(x, y + dy * size)
      context.lineTo(x, y)
      context.lineTo(x + dx * size, y)
      context.stroke()
    }
    context.restore()
  }

  /* ------------------------------------------------------------------ assets */

  private drawAssetScene(context: CanvasRenderingContext2D): void {
    const nodeById = new Map(this.assetNodes.map((node) => [node.id, node]))
    const selected = this.data.selectedId
    const hovered = this.hoverId
    const kind = this.data.highlightKind
    const path = this.assetPath(selected)
    const nextHops = new Set<string>()
    for (const edgeId of this.assetOutgoing.get(selected ?? '') ?? []) {
      const edge = this.assetEdgeById.get(edgeId)
      if (edge !== undefined) nextHops.add(edge.to)
    }
    if (nextHops.size === 0) {
      for (const edgeId of this.assetIncoming.get(selected ?? '') ?? []) {
        const edge = this.assetEdgeById.get(edgeId)
        if (edge !== undefined) nextHops.add(edge.from)
      }
    }
    const dimOthers = kind !== null || selected !== null
    const hotNodes = new Set<string>([...path.nodes, ...nextHops])
    if (selected !== null) hotNodes.add(selected)
    const nodeHot = (id: string): boolean => {
      const node = nodeById.get(id)
      if (node === undefined) return false
      if (kind === '__vuln__') return this.data.vulnAssetIds.includes(id)
      if (kind !== null && node.kind === kind) return true
      return hotNodes.has(id)
    }
    // Selected node: every relationship among highlighted nodes is highlighted.
    // Legend kind highlight: nodes only — do not light up inter-type edges.
    const edgeHot = (from: string, to: string): boolean =>
      kind === null && hotNodes.has(from) && hotNodes.has(to) && selected !== null
    const animate = this.shouldAnimate()
    const phase = (performance.now() / 900) % 1
    const flowPhase = (performance.now() / 5400) % 1
    const showFlowDots = this.scale >= 0.5
    const cullPad = 140 / this.scale
    const minX = -this.translateX - cullPad
    const minY = -this.translateY - cullPad
    const maxX = this.width / this.scale - this.translateX + cullPad
    const maxY = this.height / this.scale - this.translateY + cullPad
    const outsideX = (x: number): boolean => x < minX || x > maxX
    const outsideY = (y: number): boolean => y < minY || y > maxY
    for (const edge of this.assetEdgeList) {
      const from = nodeById.get(edge.from)
      const to = nodeById.get(edge.to)
      if (from === undefined || to === undefined) continue
      if ((outsideX(from.x) && outsideX(to.x)) || (outsideY(from.y) && outsideY(to.y))) continue
      const hot = edgeHot(edge.from, edge.to)
      const dim = dimOthers && !hot
      const color = hot ? NEON.cyan : NEON.blue
      context.save()
      context.strokeStyle = hot ? 'rgba(34,211,238,0.95)' : dim ? 'rgba(56,189,248,0.08)' : 'rgba(56,189,248,0.24)'
      context.lineWidth = (hot ? 1.8 : 0.8) / Math.max(this.scale, 0.35)
      context.beginPath()
      context.moveTo(from.x, from.y)
      context.lineTo(to.x, to.y)
      context.stroke()
      // Directed arrow at the target circle edge.
      const angle = Math.atan2(to.y - from.y, to.x - from.x)
      const stop = to.radius + 6
      const ax = to.x - Math.cos(angle) * stop
      const ay = to.y - Math.sin(angle) * stop
      const arrow = (hot ? 7 : 5) / Math.max(this.scale, 0.45)
      context.fillStyle = hot ? 'rgba(34,211,238,0.98)' : dim ? 'rgba(56,189,248,0.18)' : 'rgba(56,189,248,0.7)'
      context.beginPath()
      context.moveTo(ax, ay)
      context.lineTo(ax - Math.cos(angle - 0.42) * arrow, ay - Math.sin(angle - 0.42) * arrow)
      context.lineTo(ax - Math.cos(angle + 0.42) * arrow, ay - Math.sin(angle + 0.42) * arrow)
      context.closePath()
      context.fill()
      context.restore()
      const environmentDots = this.animationMode === 'full' && this.assetNodes.length <= 250
      if (this.edgeFlowDots && showFlowDots && animate && !dim && (hot || environmentDots)) {
        for (const offset of hot ? [0, 0.5] : [0]) {
          const dotPhase = (flowPhase + offset) % 1
          const px = from.x + (to.x - from.x) * dotPhase
          const py = from.y + (to.y - from.y) * dotPhase
          context.fillStyle = hot ? 'rgba(232,246,255,0.9)' : 'rgba(125,211,252,0.55)'
          context.beginPath()
          context.arc(px, py, (hot ? 2.2 : 1.5) / Math.max(this.scale, 0.4), 0, Math.PI * 2)
          context.fill()
        }
      }
    }
    const glow = this.assetNodes.length <= 320
    for (const node of this.assetNodes) {
      if (node.x < minX || node.x > maxX || node.y < minY || node.y > maxY) continue
      const hot = nodeHot(node.id) || node.id === hovered
      this.drawAssetNode(context, node, node.id === selected, node.id === hovered, hot, dimOthers && !hot, glow, phase, this.data.foldedIds.includes(node.id))
    }
  }

  /** All ancestors on any root-to-selected path, used for path highlighting. */
  private assetPath(selected: string | null): { nodes: Set<string>; edges: Set<string> } {
    const nodes = new Set<string>()
    const edges = new Set<string>()
    if (selected === null) return { nodes, edges }
    const queue = [selected]
    nodes.add(selected)
    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue
      for (const edgeId of this.assetIncoming.get(current) ?? []) {
        const edge = this.assetEdgeById.get(edgeId)
        if (edge === undefined) continue
        edges.add(edgeId)
        if (!nodes.has(edge.from)) {
          nodes.add(edge.from)
          queue.push(edge.from)
        }
      }
    }
    // Keep only edges whose both endpoints lie on an ancestor path.
    for (const edgeId of [...edges]) {
      const edge = this.assetEdgeById.get(edgeId)
      if (edge === undefined || !nodes.has(edge.from) || !nodes.has(edge.to)) edges.delete(edgeId)
    }
    return { nodes, edges }
  }

  private neighborSet(id: string | null): Set<string> {
    const output = new Set<string>()
    if (id === null) return output
    output.add(id)
    for (const edgeId of this.assetOutgoing.get(id) ?? []) {
      const edge = this.assetEdgeById.get(edgeId)
      if (edge !== undefined) output.add(edge.to)
    }
    for (const edgeId of this.assetIncoming.get(id) ?? []) {
      const edge = this.assetEdgeById.get(edgeId)
      if (edge !== undefined) output.add(edge.from)
    }
    return output
  }

  private drawAssetNode(
    context: CanvasRenderingContext2D,
    node: AssetNodeView,
    selected: boolean,
    hovered: boolean,
    hot: boolean,
    dim: boolean,
    glow: boolean,
    phase: number,
    folded: boolean,
  ): void {
    const radius = node.radius
    context.save()
    context.translate(node.x, node.y)
    if (glow) {
      const halo = context.createRadialGradient(0, 0, radius * 0.4, 0, 0, radius * 2.4)
      halo.addColorStop(0, hexToRgba(node.color, selected || hovered ? 0.42 : 0.22))
      halo.addColorStop(1, hexToRgba(node.color, 0))
      context.fillStyle = halo
      context.beginPath()
      context.arc(0, 0, radius * 2.4, 0, Math.PI * 2)
      context.fill()
    }
    context.beginPath()
    context.arc(0, 0, radius, 0, Math.PI * 2)
    context.fillStyle = 'rgba(7, 18, 28, 0.92)'
    context.fill()
    context.lineWidth = (selected ? 2.2 : hot ? 1.8 : 1.1) / Math.max(this.scale, 0.4)
    context.strokeStyle = selected ? NEON.white : hot ? NEON.cyan : dim ? hexToRgba(node.color, 0.18) : node.color
    context.stroke()
    if (selected) {
      context.save()
      context.strokeStyle = hexToRgba(NEON.cyan, 0.55)
      context.lineWidth = 1.2 / Math.max(this.scale, 0.4)
      context.setLineDash([4, 4])
      context.beginPath()
      context.arc(0, 0, radius + 6 + Math.sin(phase * Math.PI * 2) * 2, 0, Math.PI * 2)
      context.stroke()
      context.restore()
    }
    if (node.degree > 2) {
      context.save()
      context.strokeStyle = hexToRgba(node.color, 0.55)
      context.lineWidth = 2.4 / Math.max(this.scale, 0.4)
      const arc = Math.min(Math.PI * 1.7, 0.25 + node.degree * 0.16)
      context.beginPath()
      context.arc(0, 0, radius + 3.6, -Math.PI / 2, -Math.PI / 2 + arc)
      context.stroke()
      context.restore()
    }
    context.fillStyle = selected || hovered || hot ? NEON.white : dim ? hexToRgba(node.color, 0.25) : node.color
    context.beginPath()
    context.arc(0, 0, Math.max(2.4, radius * 0.22), 0, Math.PI * 2)
    context.fill()
    if (folded) {
      context.fillStyle = NEON.cyan
      context.font = 'bold 10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText('▸', radius + 5, -radius - 4)
    }
    const vulnCount = this.data.vulnCounts[node.id] ?? 0
    if (vulnCount > 0) {
      context.fillStyle = '#fb7185'
      context.beginPath()
      context.arc(radius + 2, -radius - 2, 7, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#08111a'
      context.font = 'bold 8px "Fira Code", ui-monospace, monospace'
      context.textAlign = 'center'
      context.textBaseline = 'middle'
      context.fillText(`x${vulnCount}`, radius + 2, -radius - 2)
    }
    if (this.labels && (this.scale > 1.25 || selected || hovered) && !dim) {
      const text = node.label
      context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
      context.textAlign = 'center'
      context.textBaseline = 'top'
      context.lineWidth = 3 / Math.max(this.scale, 0.5)
      context.strokeStyle = 'rgba(3, 9, 14, 0.92)'
      context.strokeText(text, 0, radius + 9)
      context.fillStyle = selected || hovered ? NEON.white : this.theme.muted
      context.fillText(text, 0, radius + 9)
    }
    context.restore()
  }

  /* ------------------------------------------------------------- exploration */

  private drawExplorationScene(context: CanvasRenderingContext2D): void {
    const nodeById = new Map(this.explorationNodes.map((node) => [node.id, node]))
    const selected = this.data.selectedId
    const hovered = this.hoverId
    const kind = this.data.highlightKind
    const path = this.explorationPath(selected)
    const nextHops = new Set<string>()
    for (const edge of this.explorationEdges) {
      if (edge.from === selected) nextHops.add(edge.to)
    }
    const hotNodes = new Set<string>([...path, ...nextHops])
    if (selected !== null) hotNodes.add(selected)
    const nodeHot = (node: ExplorationNodeView): boolean =>
      kind !== null ? node.kind === kind : hotNodes.has(node.id)
    const edgeHot = (fromId: string, toId: string): boolean =>
      kind === null && selected !== null && hotNodes.has(fromId) && hotNodes.has(toId)
    const dimOthers = kind !== null || selected !== null
    const phase = performance.now()
    for (const edge of this.explorationEdges) {
      const from = nodeById.get(edge.from)
      const to = nodeById.get(edge.to)
      if (from === undefined || to === undefined) continue
      const known = edge.status === 'known'
      const color = STATUS_COLORS[edge.status] ?? NEON.amber
      const hot = edgeHot(edge.from, edge.to)
      const dim = dimOthers && !hot
      const startX = from.x + from.width / 2
      const endX = to.x - to.width / 2
      const startY = from.y
      const endY = to.y
      const control = Math.max(42, Math.abs(endX - startX) / 2)
      context.save()
      if (dim) context.globalAlpha = 0.12
      context.strokeStyle = hexToRgba(color, edge.best ? 0.2 : 0.09)
      context.lineWidth = (edge.best ? 10 : 6) / Math.max(this.scale, 0.4)
      context.beginPath()
      context.moveTo(startX, startY)
      context.bezierCurveTo(startX + control, startY, endX - control, endY, endX, endY)
      context.stroke()
      context.strokeStyle = hexToRgba(hot ? NEON.cyan : color, known ? 0.9 : 0.6)
      context.lineWidth = (hot || edge.best ? 2.4 : 1.4) / Math.max(this.scale, 0.4)
      if (edge.status === 'dead' || edge.status === 'blocked') context.setLineDash([5, 5])
      if (edge.best) context.lineDashOffset = -(phase / 264) % 12
      context.beginPath()
      context.moveTo(startX, startY)
      context.bezierCurveTo(startX + control, startY, endX - control, endY, endX, endY)
      context.stroke()
      context.setLineDash([])
      const angle = Math.atan2(endY - startY, endX - startX)
      const arrow = 7 / Math.max(this.scale, 0.5)
      context.fillStyle = hexToRgba(color, 0.95)
      context.beginPath()
      context.moveTo(endX, endY)
      context.lineTo(endX - Math.cos(angle - 0.42) * arrow, endY - Math.sin(angle - 0.42) * arrow)
      context.lineTo(endX - Math.cos(angle + 0.42) * arrow, endY - Math.sin(angle + 0.42) * arrow)
      context.closePath()
      context.fill()
      const explorationDots = this.edgeFlowDots && this.shouldAnimate() && !dim && (this.animationMode === 'full' || edge.status === 'active' || edge.best)
      if (explorationDots) {
        const dotPhase = (phase / 5400) % 1
        for (const offset of [0, 0.5]) {
          const t = (dotPhase + offset) % 1
          const omt = 1 - t
          const px = omt * omt * omt * startX + 3 * omt * omt * t * (startX + control) + 3 * omt * t * t * (endX - control) + t * t * t * endX
          const py = omt * omt * omt * startY + 3 * omt * omt * t * startY + 3 * omt * t * t * endY + t * t * t * endY
          context.fillStyle = edge.best ? 'rgba(232,246,255,0.95)' : hexToRgba(color, 0.85)
          context.beginPath()
          context.arc(px, py, 2 / Math.max(this.scale, 0.4), 0, Math.PI * 2)
          context.fill()
        }
      }
      if (edge.action === 'produce' && !dim) {
        const midX = (startX + endX) / 2
        const midY = (startY + endY) / 2
        const fontSize = 10 / Math.max(this.scale, 0.7)
        context.font = `${fontSize}px "Fira Code", "JetBrains Mono", ui-monospace, monospace`
        context.textAlign = 'center'
        context.textBaseline = 'middle'
        const metrics = context.measureText(edge.label.length > 0 ? edge.label : '产出')
        const padding = 5 / Math.max(this.scale, 0.7)
        context.fillStyle = 'rgba(3, 10, 18, 0.92)'
        context.strokeStyle = hexToRgba(NEON.cyan, 0.35)
        context.lineWidth = 1 / Math.max(this.scale, 0.6)
        context.beginPath()
        context.roundRect(midX - metrics.width / 2 - padding, midY - fontSize / 2 - padding / 2, metrics.width + padding * 2, fontSize + padding, 4 / Math.max(this.scale, 0.6))
        context.fill()
        context.stroke()
        context.fillStyle = hexToRgba(NEON.cyan, 0.95)
        context.fillText(edge.label.length > 0 ? edge.label : '产出', midX, midY)
      }
      context.restore()
    }
    for (const node of this.explorationNodes) {
      if (!this.nodeVisible(node)) continue
      const hot = nodeHot(node) || node.id === hovered || node.id === selected
      this.drawExplorationCard(context, node, selected, hovered, dimOthers && !hot)
    }
  }

  /** Ancestors of a selected exploration node, for path highlighting. */
  private explorationPath(selected: string | null): Set<string> {
    const nodes = new Set<string>()
    if (selected === null) return nodes
    nodes.add(selected)
    const incoming = new Map<string, string[]>()
    for (const edge of this.explorationEdges) {
      const list = incoming.get(edge.to) ?? []
      list.push(edge.from)
      incoming.set(edge.to, list)
    }
    const queue = [selected]
    while (queue.length > 0) {
      const current = queue.shift()
      if (current === undefined) continue
      for (const from of incoming.get(current) ?? []) {
        if (nodes.has(from)) continue
        nodes.add(from)
        queue.push(from)
      }
    }
    return nodes
  }

  private nodeVisible(node: ExplorationNodeView): boolean {
    const left = -this.translateX
    const top = -this.translateY
    const right = left + this.width / this.scale
    const bottom = top + this.height / this.scale
    return node.x + node.width >= left - 60 && node.x - node.width <= right + 60
      && node.y + node.height >= top - 60 && node.y - node.height <= bottom + 60
  }

  private drawExplorationCard(context: CanvasRenderingContext2D, node: ExplorationNodeView, selected: string | null, hovered: string | null, dim: boolean): void {
    const w = node.width
    const h = node.height
    const color = node.color
    const isSelected = node.id === selected
    const isHover = node.id === hovered
    const isLive = node.status === 'active'
    const phase = (performance.now() / 900) % 1
    context.save()
    context.translate(node.x, node.y)
    if (dim) context.globalAlpha = 0.16
    if (isSelected || isHover || isLive) {
      const glow = context.createRadialGradient(0, 0, w * 0.16, 0, 0, w * 0.78)
      glow.addColorStop(0, hexToRgba(color, isLive ? 0.3 : 0.22))
      glow.addColorStop(1, hexToRgba(color, 0))
      context.fillStyle = glow
      context.fillRect(-w, -h, w * 2, h * 2)
    }
    cardPath(context, w, h, 11)
    const fill = context.createLinearGradient(0, -h / 2, 0, h / 2)
    fill.addColorStop(0, 'rgba(10, 25, 39, 0.97)')
    fill.addColorStop(1, 'rgba(4, 12, 21, 0.96)')
    context.fillStyle = fill
    context.fill()
    context.save()
    cardPath(context, w, h, 11)
    context.clip()
    // Holographic header band + scan stripes.
    context.fillStyle = hexToRgba(color, 0.1)
    context.fillRect(-w / 2, -h / 2, w, 30)
    context.fillStyle = hexToRgba(color, 0.035)
    for (let sy = -h / 2 + 4; sy < h / 2; sy += 6) context.fillRect(-w / 2, sy, w, 1)
    const sheen = context.createLinearGradient(-w / 2, 0, w / 2, 0)
    sheen.addColorStop(0, hexToRgba(color, 0))
    sheen.addColorStop(0.5, hexToRgba(color, isLive ? 0.06 + 0.03 * Math.sin(phase * Math.PI * 2) : 0.03))
    sheen.addColorStop(1, hexToRgba(color, 0))
    context.fillStyle = sheen
    context.fillRect(-w / 2, -h / 2, w, h)
    context.restore()
    context.strokeStyle = isSelected ? NEON.white : hexToRgba(color, isHover ? 0.95 : 0.55)
    context.lineWidth = (isSelected ? 1.9 : 1.15) / Math.max(this.scale, 0.4)
    context.stroke()
    // Left power rail.
    context.fillStyle = hexToRgba(color, isLive ? 0.95 : 0.6)
    context.fillRect(-w / 2 + 1, -h / 2 + 12, 2, h - 24)
    // Icon chip.
    const icon = ASSET_ICON[node.candidate ? 'action' : node.kind] ?? '◇'
    roundedRect(context, -w / 2 + 10, -h / 2 + 8, 20, 20, 5)
    context.fillStyle = hexToRgba(color, 0.92)
    context.fill()
    context.fillStyle = '#04121c'
    context.font = '700 11px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText(icon, -w / 2 + 20, -h / 2 + 18)
    // Type label.
    const typeLabel = node.candidate ? '候选动作' : assetKindLabel(node.kind)
    context.fillStyle = hexToRgba(color, 0.98)
    context.font = '600 10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    context.fillText(typeLabel, -w / 2 + 37, -h / 2 + 19)
    // Status chip, top-right.
    const status = node.candidate ? explorationStatusLabel(node.status) : explorationStatusLabel(node.status)
    context.font = '600 10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
    const chipWidth = context.measureText(status).width + 10
    roundedRect(context, w / 2 - chipWidth - 8, -h / 2 + 8, chipWidth, 15, 3)
    context.fillStyle = hexToRgba(color, 0.16)
    context.fill()
    context.strokeStyle = hexToRgba(color, 0.36)
    context.lineWidth = 1 / Math.max(this.scale, 0.4)
    context.stroke()
    context.fillStyle = hexToRgba(color, 0.98)
    context.textAlign = 'center'
    context.fillText(status, w / 2 - chipWidth / 2 - 8, -h / 2 + 16)
    // Title + meta.
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    context.fillStyle = this.theme.text
    context.font = '600 11.5px "Noto Sans SC", "Microsoft YaHei UI", system-ui, sans-serif'
    context.fillText(this.fitText(context, node.label, w - 24), -w / 2 + 12, -h / 2 + 45)
    context.fillStyle = 'rgba(150, 185, 210, 0.82)'
    context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
    const meta = node.candidate
      ? `效用 ${node.utility.toFixed(2)} · 风险 ${node.risk} · 成本 ${node.cost}`
      : `置信 ${(node.confidence * 100).toFixed(0)}% · ${node.depth === 0 ? '根节点' : '已连接上游'}`
    context.fillText(meta, -w / 2 + 12, -h / 2 + (node.candidate ? 55 : 62))
    // Candidate utility bar.
    if (node.candidate) {
      const barWidth = w - 24
      const utility = Math.max(0, Math.min(1, (node.utility + 0.6) / 1.2))
      const barY = h / 2 - 7
      context.fillStyle = 'rgba(56, 189, 248, 0.16)'
      context.fillRect(-w / 2 + 12, barY, barWidth, 3)
      const bar = context.createLinearGradient(-w / 2 + 12, 0, -w / 2 + 12 + barWidth, 0)
      bar.addColorStop(0, hexToRgba(color, 0.55))
      bar.addColorStop(1, hexToRgba(color, 1))
      context.fillStyle = bar
      context.fillRect(-w / 2 + 12, barY, barWidth * utility, 3)
    }
    if (node.status === 'dead') {
      context.strokeStyle = 'rgba(251, 113, 133, 0.92)'
      context.lineWidth = 1.5 / Math.max(this.scale, 0.4)
      const cross = Math.min(11, h / 3)
      context.beginPath()
      context.moveTo(-cross, -cross)
      context.lineTo(cross, cross)
      context.moveTo(cross, -cross)
      context.lineTo(-cross, cross)
      context.stroke()
    }
    if (isLive) {
      const ring = 1 + Math.sin(phase * Math.PI * 2) * 0.5
      context.strokeStyle = hexToRgba(color, 0.55)
      context.lineWidth = 1 / Math.max(this.scale, 0.4)
      roundedRect(context, -w / 2 - 4 * ring, -h / 2 - 4 * ring, w + 8 * ring, h + 8 * ring, 13)
      context.stroke()
    }
    if (isSelected) {
      const corner = 12
      const inset = 5
      context.strokeStyle = NEON.cyan
      context.lineWidth = 1.6 / Math.max(this.scale, 0.4)
      const x0 = -w / 2 - inset
      const y0 = -h / 2 - inset
      const x1 = w / 2 + inset
      const y1 = h / 2 + inset
      context.beginPath()
      context.moveTo(x0, y0 + corner); context.lineTo(x0, y0); context.lineTo(x0 + corner, y0)
      context.moveTo(x1 - corner, y0); context.lineTo(x1, y0); context.lineTo(x1, y0 + corner)
      context.moveTo(x1, y1 - corner); context.lineTo(x1, y1); context.lineTo(x1 - corner, y1)
      context.moveTo(x0 + corner, y1); context.lineTo(x0, y1); context.lineTo(x0, y1 - corner)
      context.stroke()
    }
    context.restore()
  }

  private drawDotField(context: CanvasRenderingContext2D, width: number, height: number): void {
    const spacing = 24
    const offsetX = (this.translateX * this.scale) % spacing
    const offsetY = (this.translateY * this.scale) % spacing
    context.save()
    context.fillStyle = 'rgba(66, 232, 255, 0.10)'
    for (let x = offsetX; x < width; x += spacing) {
      for (let y = offsetY; y < height; y += spacing) {
        context.beginPath()
        context.arc(x, y, 0.7, 0, Math.PI * 2)
        context.fill()
      }
    }
    context.restore()
  }

  private fitText(context: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (context.measureText(text).width <= maxWidth) return text
    let cut = text
    while (cut.length > 1 && context.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1)
    return `${cut}…`
  }

  private drawMinimap(context: CanvasRenderingContext2D, width: number, height: number): void {
    this.minimapHit = null
    const mapNodes = this.data.mode === 'assets'
      ? this.assetNodes.map((node) => ({ x: node.x, y: node.y, w: node.radius * 2, h: node.radius * 2, color: node.color, candidate: false }))
      : this.explorationNodes.map((node) => ({ x: node.x, y: node.y, w: node.width, h: node.height, color: node.color, candidate: node.candidate }))
    if (!this.minimapEnabled || mapNodes.length === 0) return
    let minX = Number.POSITIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    for (const node of mapNodes) {
      minX = Math.min(minX, node.x - node.w / 2)
      minY = Math.min(minY, node.y - node.h / 2)
      maxX = Math.max(maxX, node.x + node.w / 2)
      maxY = Math.max(maxY, node.y + node.h / 2)
    }
    const pad = 50
    minX -= pad; minY -= pad; maxX += pad; maxY += pad
    const panelWidth = 198
    const panelHeight = 136
    const x = width - panelWidth - 12
    const y = height - panelHeight - 12
    const mapX = x + 9
    const mapY = y + 25
    const mapW = panelWidth - 18
    const mapH = panelHeight - 34
    const rangeX = Math.max(1, maxX - minX)
    const rangeY = Math.max(1, maxY - minY)
    const mapScale = Math.min(mapW / rangeX, mapH / rangeY)
    const offsetX = mapX + (mapW - rangeX * mapScale) / 2
    const offsetY = mapY + (mapH - rangeY * mapScale) / 2
    context.save()
    roundedRect(context, x, y, panelWidth, panelHeight, 6)
    context.fillStyle = 'rgba(4, 12, 20, 0.9)'
    context.fill()
    context.strokeStyle = 'rgba(34, 211, 238, 0.42)'
    context.lineWidth = 1
    context.stroke()
    context.fillStyle = 'rgba(103, 232, 249, 0.9)'
    context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
    context.textAlign = 'left'
    context.textBaseline = 'middle'
    context.fillText(this.data.mode === 'assets' ? '资产战术图' : '导航 / 战术图', x + 10, y + 13)
    context.fillStyle = 'rgba(127, 155, 181, 0.75)'
    context.textAlign = 'right'
    context.fillText(`${mapNodes.length} 节点`, x + panelWidth - 10, y + 13)
    context.save()
    context.beginPath()
    context.rect(mapX, mapY, mapW, mapH)
    context.clip()
    for (const node of mapNodes) {
      const mx = offsetX + (node.x - minX) * mapScale
      const my = offsetY + (node.y - minY) * mapScale
      context.fillStyle = hexToRgba(node.color, node.candidate ? 0.75 : 0.95)
      context.beginPath()
      context.arc(mx, my, node.candidate ? 2 : 2.6, 0, Math.PI * 2)
      context.fill()
    }
    const viewLeft = -this.translateX
    const viewTop = -this.translateY
    const viewWidth = this.width / this.scale
    const viewHeight = this.height / this.scale
    const vx = offsetX + (viewLeft - minX) * mapScale
    const vy = offsetY + (viewTop - minY) * mapScale
    const vw = viewWidth * mapScale
    const vh = viewHeight * mapScale
    context.fillStyle = 'rgba(232, 246, 255, 0.06)'
    context.fillRect(vx, vy, vw, vh)
    context.strokeStyle = 'rgba(232, 246, 255, 0.85)'
    context.lineWidth = 1.4
    context.strokeRect(vx, vy, vw, vh)
    context.fillStyle = 'rgba(34, 211, 238, 0.95)'
    for (const [hx, hy] of [[vx, vy], [vx + vw, vy], [vx, vy + vh], [vx + vw, vy + vh]] as const) {
      context.fillRect(hx - 2, hy - 2, 4, 4)
    }
    context.fillStyle = 'rgba(127, 155, 181, 0.7)'
    context.font = '10px "Fira Code", "JetBrains Mono", ui-monospace, monospace'
    context.textAlign = 'center'
    context.textBaseline = 'middle'
    context.fillText('拖动视口框移动主图', x + panelWidth / 2, y + panelHeight - 6)
    context.restore()
    context.restore()
    this.minimapHit = {
      x, y, w: panelWidth, h: panelHeight, minX, minY, mapScale, offsetX, offsetY,
      viewRect: { x: vx, y: vy, w: vw, h: vh },
    }
  }

  /* --------------------------------------------------------------- interaction */

  private hitTest(screenX: number, screenY: number): { kind: 'asset' | 'edge'; id: string } | null {
    if (this.data.mode === 'assets') {
      const worldX = screenX / this.scale - this.translateX
      const worldY = screenY / this.scale - this.translateY
      for (let index = this.assetNodes.length - 1; index >= 0; index--) {
        const node = this.assetNodes[index]
        if (node === undefined) continue
        if (Math.hypot(node.x - worldX, node.y - worldY) <= node.radius + 7) return { kind: 'asset', id: node.id }
      }
      const nodeById = new Map(this.assetNodes.map((node) => [node.id, node]))
      for (const edge of this.assetEdgeList) {
        const from = nodeById.get(edge.from)
        const to = nodeById.get(edge.to)
        if (from === undefined || to === undefined) continue
        const dx = to.x - from.x
        const dy = to.y - from.y
        const lengthSq = dx * dx + dy * dy
        if (lengthSq === 0) continue
        const t = Math.max(0, Math.min(1, ((worldX - from.x) * dx + (worldY - from.y) * dy) / lengthSq))
        const px = from.x + dx * t
        const py = from.y + dy * t
        if (Math.hypot(worldX - px, worldY - py) <= 7 / Math.max(this.scale, 0.4)) return { kind: 'edge', id: edge.id }
      }
      return null
    }
    const worldX = screenX / this.scale - this.translateX
    const worldY = screenY / this.scale - this.translateY
    for (let index = this.explorationNodes.length - 1; index >= 0; index--) {
      const node = this.explorationNodes[index]
      if (node === undefined) continue
      if (worldX >= node.x - node.width / 2 && worldX <= node.x + node.width / 2
        && worldY >= node.y - node.height / 2 && worldY <= node.y + node.height / 2) {
        return { kind: node.candidate ? 'edge' : 'asset', id: node.id }
      }
    }
    return null
  }

  private handlePointerDown(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    this.pointerDown = { x, y }
    this.canvas.setPointerCapture(event.pointerId)
    const map = this.minimapHit
    if (map !== null && x >= map.x && x <= map.x + map.w && y >= map.y && y <= map.y + map.h) {
      this.pointerDown = null
      this.ignoreClick = true
      const rect = map.viewRect
      if (x >= rect.x - 5 && x <= rect.x + rect.w + 5 && y >= rect.y - 5 && y <= rect.y + rect.h + 5) {
        this.minimapDrag = {
          startX: x, startY: y, originX: this.translateX, originY: this.translateY, mapScale: map.mapScale,
        }
        this.canvas.style.cursor = 'grabbing'
      } else {
        const worldX = map.minX + (x - map.offsetX) / map.mapScale
        const worldY = map.minY + (y - map.offsetY) / map.mapScale
        this.translateX = this.width / (2 * this.scale) - worldX
        this.translateY = this.height / (2 * this.scale) - worldY
      }
      this.schedule()
      return
    }
    const hit = this.hitTest(x, y)
    if (hit !== null && this.data.mode === 'assets') {
      const node = this.assetNodes.find((candidate) => candidate.id === hit.id)
      if (node !== undefined) {
        const worldX = x / this.scale - this.translateX
        const worldY = y / this.scale - this.translateY
        this.dragging = { id: node.id, offsetX: worldX - node.x, offsetY: worldY - node.y, moved: 0, mode: 'asset' }
        this.canvas.style.cursor = 'grabbing'
        this.schedule()
        return
      }
    }
    if (hit !== null && this.data.mode === 'exploration') {
      const node = this.explorationNodes.find((candidate) => candidate.id === hit.id)
      if (node !== undefined) {
        const worldX = x / this.scale - this.translateX
        const worldY = y / this.scale - this.translateY
        this.dragging = { id: node.id, offsetX: worldX - node.x, offsetY: worldY - node.y, moved: 0, mode: 'exploration' }
        this.canvas.style.cursor = 'grabbing'
        this.schedule()
        return
      }
    }
    this.panning = { startX: x, startY: y, originX: this.translateX, originY: this.translateY }
  }

  private handlePointerMove(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    if (this.pointerDown !== null) {
      const distance = Math.hypot(x - this.pointerDown.x, y - this.pointerDown.y)
      if (distance > 3) this.canvas.dataset.dragging = 'true'
    }
    if (this.minimapDrag !== null) {
      const drag = this.minimapDrag
      this.translateX = drag.originX - (x - drag.startX) / drag.mapScale
      this.translateY = drag.originY - (y - drag.startY) / drag.mapScale
      this.schedule()
      return
    }
    if (this.dragging !== null) {
      const worldX = x / this.scale - this.translateX
      const worldY = y / this.scale - this.translateY
      const nextX = worldX - this.dragging.offsetX
      const nextY = worldY - this.dragging.offsetY
      this.dragging.moved++
      if (this.dragging.mode === 'asset') {
        if (this.dragging.pinned !== true) {
          this.dragging.pinned = true
          this.force.pin(this.dragging.id, { x: nextX, y: nextY })
        }
        this.force.movePinned(this.dragging.id, { x: nextX, y: nextY })
        const node = this.assetNodes.find((candidate) => candidate.id === this.dragging?.id)
        if (node !== undefined) {
          node.x = nextX
          node.y = nextY
        }
      } else {
        const node = this.explorationNodes.find((candidate) => candidate.id === this.dragging?.id)
        if (node !== undefined) {
          const dx = nextX - node.x
          const dy = nextY - node.y
          node.x = nextX
          node.y = nextY
          this.explorationPinned.set(node.id, { x: nextX, y: nextY })
          // Outbound action cards follow their parent unless individually pinned.
          for (const other of this.explorationNodes) {
            if (!other.candidate || this.explorationPinned.has(other.id)) continue
            const edge = this.explorationEdges.find((candidate) => candidate.id === other.id)
            if (edge?.from !== node.id) continue
            other.x += dx
            other.y += dy
          }
        }
      }
      this.schedule()
      return
    }
    if (this.panning !== null) {
      if (Math.abs(x - this.panning.startX) > 3 || Math.abs(y - this.panning.startY) > 3) this.panningMoved = true
      this.translateX = this.panning.originX + (x - this.panning.startX) / this.scale
      this.translateY = this.panning.originY + (y - this.panning.startY) / this.scale
      this.schedule()
      return
    }
    const map = this.minimapHit
    if (map !== null && x >= map.x && x <= map.x + map.w && y >= map.y && y <= map.y + map.h) {
      this.canvas.style.cursor = 'grab'
      this.hoverId = null
      return
    }
    const hit = this.hitTest(x, y)
    const next = hit === null ? null : hit.id
    if (next !== this.hoverId) {
      this.hoverId = next
      this.canvas.style.cursor = next === null ? 'grab' : 'pointer'
      this.schedule()
    }
  }

  private handlePointerUp(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top
    this.canvas.dataset.dragging = 'false'
    if (this.minimapDrag !== null) {
      this.minimapDrag = null
      this.pointerDown = null
      this.ignoreClick = true
      this.canvas.style.cursor = 'grab'
      this.schedule()
      return
    }
    if (this.dragging !== null) {
      const moved = this.dragging.moved
      const id = this.dragging.id
      const mode = this.dragging.mode
      this.dragging = null
      this.panning = null
      this.pointerDown = null
      if (moved < 4) {
        const node = mode === 'exploration' ? this.explorationNodes.find((candidate) => candidate.id === id) : undefined
        this.callbacks.onSelect(node?.candidate === true ? 'edge' : 'asset', id)
      }
      this.canvas.style.cursor = 'grab'
      this.schedule()
      return
    }
    this.panning = null
    this.pointerDown = null
    const panned = this.panningMoved
    this.panningMoved = false
    if (this.ignoreClick) {
      this.ignoreClick = false
      return
    }
    if (panned) return
    const hit = this.hitTest(x, y)
    if (hit !== null) this.callbacks.onSelect(hit.kind, hit.id)
    else this.callbacks.onClear?.()
  }

  private handleContext(event: MouseEvent): void {
    event.preventDefault()
    const rect = this.canvas.getBoundingClientRect()
    const hit = this.hitTest(event.clientX - rect.left, event.clientY - rect.top)
    if (hit === null) return
    this.callbacks.onContextMenu(hit.kind, hit.id, event.clientX, event.clientY)
  }

  private handleDoubleClick(event: MouseEvent): void {
    const rect = this.canvas.getBoundingClientRect()
    const hit = this.hitTest(event.clientX - rect.left, event.clientY - rect.top)
    if (hit === null) return
    if (this.data.mode === 'assets') {
      this.force.unpin(hit.id)
      this.force.reheat()
      this.schedule()
      return
    }
    this.explorationPinned.delete(hit.id)
    this.explorationPositions.clear()
    this.candidatePositions.clear()
    this.rebuildExplorationGraph()
    this.schedule()
  }

  dispose(): void {
    this.disposed = true
    if (this.frame !== null) cancelAnimationFrame(this.frame)
    this.canvas.removeEventListener('wheel', this.onWheel)
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    this.canvas.removeEventListener('pointermove', this.onPointerMove)
    this.canvas.removeEventListener('pointerup', this.onPointerUp)
    this.canvas.removeEventListener('pointercancel', this.onPointerUp)
    this.canvas.removeEventListener('pointerleave', this.onPointerLeave)
    this.canvas.removeEventListener('contextmenu', this.onContext)
    this.canvas.removeEventListener('dblclick', this.onDoubleClick)
    this.assetNodes = []
    this.explorationNodes = []
  }
}

function cardPath(context: CanvasRenderingContext2D, width: number, height: number, cut: number): void {
  const halfW = width / 2
  const halfH = height / 2
  context.beginPath()
  context.moveTo(-halfW, -halfH + cut)
  context.lineTo(-halfW + cut, -halfH)
  context.lineTo(halfW, -halfH)
  context.lineTo(halfW, halfH - cut)
  context.lineTo(halfW - cut, halfH)
  context.lineTo(-halfW, halfH)
  context.closePath()
}

function roundedRect(context: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number): void {
  const r = Math.min(radius, width / 2, height / 2)
  context.beginPath()
  context.moveTo(x + r, y)
  context.lineTo(x + width - r, y)
  context.quadraticCurveTo(x + width, y, x + width, y + r)
  context.lineTo(x + width, y + height - r)
  context.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  context.lineTo(x + r, y + height)
  context.quadraticCurveTo(x, y + height, x, y + height - r)
  context.lineTo(x, y + r)
  context.quadraticCurveTo(x, y, x + r, y)
  context.closePath()
}

function hexPath(context: CanvasRenderingContext2D, width: number, height: number, cut: number): void {
  const halfWidth = width / 2
  const halfHeight = height / 2
  context.moveTo(-halfWidth + cut, -halfHeight)
  context.lineTo(halfWidth - cut, -halfHeight)
  context.lineTo(halfWidth, -halfHeight + cut)
  context.lineTo(halfWidth, halfHeight - cut)
  context.lineTo(halfWidth - cut, halfHeight)
  context.lineTo(-halfWidth + cut, halfHeight)
  context.lineTo(-halfWidth, halfHeight - cut)
  context.lineTo(-halfWidth, -halfHeight + cut)
  context.closePath()
}

function hexToRgba(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const red = Number.parseInt(value.slice(0, 2), 16)
  const green = Number.parseInt(value.slice(2, 4), 16)
  const blue = Number.parseInt(value.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

export function needsCandidateCard(
  edge: { to: string },
  nodes: ReadonlyArray<{ id: string }>,
): boolean {
  return !nodes.some((node) => node.id === edge.to)
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}
