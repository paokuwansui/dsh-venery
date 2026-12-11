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
  const positions = new Map<string, Point>()
  const candidatePositions = new Map<string, Point>()
  const nodeById = new Map(exploration.nodes.map((node) => [node.id, node]))
  const incoming = new Map<string, string[]>()
  for (const edge of exploration.edges) {
    if (edge.kind !== 'known' && edge.kind !== 'action') continue
    // active task edges must participate in layering; otherwise every task lands in layer 0.
    if (edge.status !== 'candidate') {
      const list = incoming.get(edge.to) ?? []
      list.push(edge.from)
      incoming.set(edge.to, list)
    }
  }
  const depthOf = new Map<string, number>()
  const roots = exploration.nodes.filter((node) => !incoming.has(node.id))
  const queue: Array<{ id: string; depth: number }> = roots.map((node) => ({ id: node.id, depth: 0 }))
  while (queue.length > 0) {
    const current = queue.shift()
    if (current === undefined) continue
    const known = depthOf.get(current.id)
    if (known !== undefined && known <= current.depth) continue
    depthOf.set(current.id, current.depth)
    for (const child of exploration.edges) {
      if ((child.kind === 'known' || child.kind === 'action') && child.from === current.id && child.status !== 'candidate') {
        queue.push({ id: child.to, depth: current.depth + 1 })
      }
    }
  }
  const rows = new Map<number, number>()
  const columnWidth = 540
  const rowHeight = 132
  for (const node of exploration.nodes) {
    const depth = depthOf.get(node.id) ?? 0
    const row = rows.get(depth) ?? 0
    rows.set(depth, row + 1)
    positions.set(node.id, existing.get(node.id) ?? {
      x: depth * columnWidth - 320,
      y: row * rowHeight - 120,
    })
  }
  const candidateRows = new Map<string, number>()
  const candidateTotals = new Map<string, number>()
  for (const edge of exploration.edges) {
    if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') continue
    candidateTotals.set(edge.from, (candidateTotals.get(edge.from) ?? 0) + 1)
  }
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
  void nodeById
  return { positions, candidatePositions }
}
