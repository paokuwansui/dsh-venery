/** Deterministic graph layouts. Layout is presentation, never fact. */

import type { Asset, AssetEdge, Exploration } from '../../shared/entities.js'

export interface Point {
  x: number
  y: number
}

const KIND_ORDER = ['root', 'domain', 'ip', 'cidr', 'service', 'url', 'endpoint', 'tech', 'cert', 'finding', 'asset']

export function assetLayout(assets: Asset[], edges: AssetEdge[], existing: Map<string, Point>): Map<string, Point> {
  const positions = new Map<string, Point>()
  const byKind = new Map<string, Asset[]>()
  for (const asset of assets) {
    const list = byKind.get(asset.kind) ?? []
    list.push(asset)
    byKind.set(asset.kind, list)
  }
  const columnWidth = 230
  const rowHeight = 78
  KIND_ORDER.forEach((kind, columnIndex) => {
    const list = (byKind.get(kind) ?? []).sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : 1))
    list.forEach((asset, rowIndex) => {
      const cached = existing.get(asset.id)
      positions.set(asset.id, cached ?? {
        x: columnIndex * columnWidth - ((KIND_ORDER.length - 1) * columnWidth) / 2,
        y: rowIndex * rowHeight - ((list.length - 1) * rowHeight) / 2,
      })
    })
  })
  // Keep isolated edges' endpoints if an asset is missing from the node list.
  for (const edge of edges) {
    for (const id of [edge.from, edge.to]) {
      if (!positions.has(id)) positions.set(id, { x: 0, y: 0 })
    }
  }
  return positions
}

export interface ExplorationLayout {
  positions: Map<string, Point>
  candidatePositions: Map<string, Point>
}

export function explorationLayout(exploration: Exploration, existing: Map<string, Point>): ExplorationLayout {
  void existing
  const positions = new Map<string, Point>()
  const candidatePositions = new Map<string, Point>()
  const nodeById = new Map(exploration.nodes.map((node) => [node.id, node]))
  // Candidate cards are rendered as edges, not nodes. Reserve enough vertical room per parent.
  const candidateTotals = new Map<string, number>()
  for (const edge of exploration.edges) {
    if (edge.status === 'candidate' || edge.status === 'active' || edge.status === 'dead' || edge.status === 'blocked') {
      candidateTotals.set(edge.from, (candidateTotals.get(edge.from) ?? 0) + 1)
    }
  }
  const maxCandidates = Math.max(0, ...candidateTotals.values())
  const columnWidth = 540
  const rowHeight = Math.max(132, maxCandidates * 104 + 36)

  // Connected components (all edge kinds) are packed vertically instead of overlaid at the origin.
  const neighbors = new Map<string, string[]>()
  for (const edge of exploration.edges) {
    if (!nodeById.has(edge.from) || !nodeById.has(edge.to)) continue
    neighbors.set(edge.from, [...(neighbors.get(edge.from) ?? []), edge.to])
    neighbors.set(edge.to, [...(neighbors.get(edge.to) ?? []), edge.from])
  }
  const visited = new Set<string>()
  const components: string[][] = []
  for (const node of exploration.nodes) {
    if (visited.has(node.id)) continue
    const component: string[] = []
    const queue = [node.id]
    visited.add(node.id)
    while (queue.length > 0) {
      const id = queue.shift()
      if (id === undefined) continue
      component.push(id)
      for (const next of neighbors.get(id) ?? []) {
        if (visited.has(next)) continue
        visited.add(next)
        queue.push(next)
      }
    }
    components.push(component.sort())
  }
  components.sort((a, b) => (a[0] ?? '').localeCompare(b[0] ?? ''))
  const componentOffset = new Map<string, number>()
  const place = (component: string[], offsetY: number): number => {
    const set = new Set(component)
    const incoming = new Map<string, string[]>()
    for (const edge of exploration.edges) {
      if (edge.kind !== 'known' && edge.kind !== 'action') continue
      if (edge.status === 'candidate' || !set.has(edge.from) || !set.has(edge.to)) continue
      incoming.set(edge.to, [...(incoming.get(edge.to) ?? []), edge.from])
    }
    const depth = new Map<string, number>()
    for (const id of component) depth.set(id, incoming.has(id) ? 1 : 0)
    for (let pass = 0; pass < component.length + 2; pass++) {
      let changed = false
      for (const edge of exploration.edges) {
        if ((edge.kind !== 'known' && edge.kind !== 'action') || edge.status === 'candidate') continue
        if (!set.has(edge.from) || !set.has(edge.to)) continue
        const next = (depth.get(edge.from) ?? 0) + 1
        if (next > (depth.get(edge.to) ?? 0)) { depth.set(edge.to, next); changed = true }
      }
      if (!changed) break
    }
    for (const id of component) {
      const node = nodeById.get(id)
      let value = depth.get(id) ?? 0
      if (node?.kind === 'root') value = 0
      else if (node?.kind === 'finding') value = Math.max(2, value)
      else if (node?.kind === 'task') value = Math.max(1, value)
      depth.set(id, value)
    }
    const layers = new Map<number, string[]>()
    for (const id of component) {
      const level = depth.get(id) ?? 0
      layers.set(level, [...(layers.get(level) ?? []), id])
    }
    let maxLayerSize = 1
    for (const [level, ids] of [...layers.entries()].sort((a, b) => a[0] - b[0])) {
      ids.sort()
      maxLayerSize = Math.max(maxLayerSize, ids.length)
      ids.forEach((id, row) => {
        componentOffset.set(id, offsetY)
        positions.set(id, { x: level * columnWidth - 320, y: offsetY + row * rowHeight - 120 })
      })
    }
    return maxLayerSize * rowHeight
  }
  let offsetY = 0
  for (const component of components) {
    offsetY += place(component, offsetY) + 140
  }
  const candidateRows = new Map<string, number>()
  for (const edge of exploration.edges) {
    if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') continue
    const parent = positions.get(edge.from)
    if (parent === undefined) continue
    const key = `${edge.from}|${edge.action}`
    const row = candidateRows.get(edge.from) ?? 0
    candidateRows.set(edge.from, row + 1)
    const total = candidateTotals.get(edge.from) ?? 1
    candidatePositions.set(key, { x: parent.x + columnWidth / 2, y: parent.y + (row - (total - 1) / 2) * 100 })
  }
  void componentOffset
  return { positions, candidatePositions }
}
