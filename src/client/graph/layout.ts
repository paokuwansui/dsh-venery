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

export const EXPLORATION_COLUMN_WIDTH = 810
export const EXPLORATION_HALF_GAP = EXPLORATION_COLUMN_WIDTH / 2
const EXPLORATION_ROW_HEIGHT = 150
const CANDIDATE_ROW_HEIGHT = 112
const COLUMN_ORIGIN = -320

export interface ExplorationLayout {
  positions: Map<string, Point>
  candidatePositions: Map<string, Point>
  depths: Map<string, number>
}

function taskGroupId(nodeId: string): string {
  return nodeId.startsWith('n_task_') ? nodeId.slice('n_task_'.length) : nodeId
}

/**
 * Deterministic exploration layout:
 * - task nodes form the skeleton, one horizontal band per task;
 * - nodes produced by a task hang under that task, starting half a layer to
 *   its right so a task's output sits between that task and the next task;
 * - all other connected nodes are packed as fallback components;
 * - candidate cards sit half a layer after their parent, between levels.
 */
export function explorationLayout(exploration: Exploration, existing: Map<string, Point>): ExplorationLayout {
  void existing
  const positions = new Map<string, Point>()
  const candidatePositions = new Map<string, Point>()
  const depths = new Map<string, number>()
  const nodeById = new Map(exploration.nodes.map((node) => [node.id, node]))
  const root = exploration.nodes.find((node) => node.kind === 'root')
  const taskNodes = exploration.nodes.filter((node) => node.kind === 'task')
  const taskNodeIds = new Set(taskNodes.map((node) => node.id))
  const taskDepth = new Map<string, number>()
  for (const task of taskNodes) taskDepth.set(task.id, 1)

  // 1. Task skeleton depth from plan/dependency edges (produce edges are grouping,
  //    not a task-to-task dependency).
  const taskEdges = exploration.edges.filter((edge) =>
    (edge.kind === 'known' || edge.kind === 'action')
    && edge.action !== 'produce'
    && taskNodeIds.has(edge.to)
    && (taskNodeIds.has(edge.from) || edge.from === root?.id))
  for (let pass = 0; pass < taskNodes.length + 2; pass++) {
    let changed = false
    for (const edge of taskEdges) {
      const fromDepth = edge.from === root?.id ? 0 : taskDepth.get(edge.from)
      if (fromDepth === undefined) continue
      const next = fromDepth + 1
      if (next > (taskDepth.get(edge.to) ?? 0)) {
        taskDepth.set(edge.to, next)
        changed = true
      }
    }
    if (!changed) break
  }

  // 2. Group every non-task node under the task that produced it. Explicit
  //    provenance (field or produce edge) wins; descendants follow known edges.
  const groupOf = new Map<string, string>()
  for (const node of exploration.nodes) {
    if (node.kind === 'task' || node.kind === 'root') continue
    if (node.producedByTaskId === undefined) continue
    if (!taskNodeIds.has(`n_task_${node.producedByTaskId}`)) continue
    groupOf.set(node.id, node.producedByTaskId)
  }
  for (const edge of exploration.edges) {
    if (edge.kind !== 'known' || edge.action !== 'produce') continue
    if (!taskNodeIds.has(edge.from)) continue
    const target = nodeById.get(edge.to)
    if (target === undefined || target.kind === 'task' || target.kind === 'root') continue
    groupOf.set(edge.to, taskGroupId(edge.from))
  }
  let expanded = true
  while (expanded) {
    expanded = false
    for (const edge of exploration.edges) {
      if ((edge.kind !== 'known' && edge.kind !== 'action') || edge.action === 'produce') continue
      const from = nodeById.get(edge.from)
      const to = nodeById.get(edge.to)
      if (from === undefined || to === undefined || from.kind === 'task' || to.kind === 'task') continue
      if (from.kind === 'root' || to.kind === 'root') continue
      const fromGroup = groupOf.get(edge.from)
      const toGroup = groupOf.get(edge.to)
      if (fromGroup !== undefined && toGroup === undefined) {
        groupOf.set(edge.to, fromGroup)
        expanded = true
      } else if (toGroup !== undefined && fromGroup === undefined) {
        groupOf.set(edge.from, toGroup)
        expanded = true
      }
    }
  }

  const groupMembers = new Map<string, string[]>()
  for (const node of exploration.nodes) {
    const group = groupOf.get(node.id)
    if (group === undefined) continue
    groupMembers.set(group, [...(groupMembers.get(group) ?? []), node.id])
  }
  const groupDepths = new Map<string, Map<string, number>>()
  for (const [group, members] of groupMembers) {
    const set = new Set(members)
    const incoming = new Set<string>()
    for (const edge of exploration.edges) {
      if (edge.kind !== 'known' && edge.kind !== 'action') continue
      if (edge.action === 'produce') continue
      if (!set.has(edge.from) || !set.has(edge.to)) continue
      incoming.add(edge.to)
    }
    const memberDepth = new Map<string, number>()
    for (const member of members) memberDepth.set(member, incoming.has(member) ? 1 : 0)
    for (let pass = 0; pass < members.length + 2; pass++) {
      let changed = false
      for (const edge of exploration.edges) {
        if (edge.kind !== 'known' && edge.kind !== 'action') continue
        if (edge.action === 'produce') continue
        if (!set.has(edge.from) || !set.has(edge.to)) continue
        const next = (memberDepth.get(edge.from) ?? 0) + 1
        if (next > (memberDepth.get(edge.to) ?? 0)) {
          memberDepth.set(edge.to, next)
          changed = true
        }
      }
      if (!changed) break
    }
    groupDepths.set(group, memberDepth)
  }

  const groups = taskNodes.map((task) => {
    const taskId = taskGroupId(task.id)
    const members = groupMembers.get(taskId) ?? []
    const memberDepth = groupDepths.get(taskId) ?? new Map<string, number>()
    const layers = new Map<number, string[]>()
    let maxRows = 1
    for (const member of members) {
      const layer = memberDepth.get(member) ?? 0
      layers.set(layer, [...(layers.get(layer) ?? []), member])
      maxRows = Math.max(maxRows, layers.get(layer)?.length ?? 0)
    }
    return {
      taskId,
      taskNodeId: task.id,
      taskDepth: taskDepth.get(task.id) ?? 1,
      members,
      layers,
      height: maxRows * EXPLORATION_ROW_HEIGHT,
    }
  }).sort((a, b) => a.taskDepth - b.taskDepth || a.taskId.localeCompare(b.taskId))

  let offsetY = 0
  if (root !== undefined) {
    positions.set(root.id, { x: COLUMN_ORIGIN, y: 0 })
    depths.set(root.id, 0)
  }
  for (const group of groups) {
    const taskX = group.taskDepth * EXPLORATION_COLUMN_WIDTH + COLUMN_ORIGIN
    const taskY = offsetY
    positions.set(group.taskNodeId, { x: taskX, y: taskY })
    depths.set(group.taskNodeId, group.taskDepth)
    for (const [layer, ids] of [...group.layers.entries()].sort((a, b) => a[0] - b[0])) {
      ids.sort()
      ids.forEach((id, row) => {
        positions.set(id, {
          x: taskX + EXPLORATION_HALF_GAP + layer * EXPLORATION_COLUMN_WIDTH,
          y: taskY + row * EXPLORATION_ROW_HEIGHT,
        })
        depths.set(id, group.taskDepth + 0.5 + layer)
      })
    }
    offsetY += group.height + 140
  }

  // 3. Fallback: every node with no task provenance stays in its own connected
  //    component. This preserves legacy graphs but never lets them overlap.
  const unassigned = exploration.nodes.filter((node) =>
    node.kind !== 'task' && node.kind !== 'root' && !groupOf.has(node.id))
  const unassignedIds = new Set(unassigned.map((node) => node.id))
  const neighbors = new Map<string, string[]>()
  for (const edge of exploration.edges) {
    if ((edge.kind !== 'known' && edge.kind !== 'action') || edge.action === 'produce') continue
    if (!unassignedIds.has(edge.from) || !unassignedIds.has(edge.to)) continue
    neighbors.set(edge.from, [...(neighbors.get(edge.from) ?? []), edge.to])
    neighbors.set(edge.to, [...(neighbors.get(edge.to) ?? []), edge.from])
  }
  const visited = new Set<string>()
  const components: string[][] = []
  for (const node of unassigned) {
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
  for (const component of components) {
    const set = new Set(component)
    const incoming = new Set<string>()
    for (const edge of exploration.edges) {
      if (edge.kind !== 'known' && edge.kind !== 'action') continue
      if (edge.action === 'produce') continue
      if (set.has(edge.from) && set.has(edge.to)) incoming.add(edge.to)
    }
    const memberDepth = new Map<string, number>()
    for (const member of component) memberDepth.set(member, incoming.has(member) ? 1 : 0)
    for (let pass = 0; pass < component.length + 2; pass++) {
      let changed = false
      for (const edge of exploration.edges) {
        if (edge.kind !== 'known' && edge.kind !== 'action') continue
        if (edge.action === 'produce') continue
        if (!set.has(edge.from) || !set.has(edge.to)) continue
        const next = (memberDepth.get(edge.from) ?? 0) + 1
        if (next > (memberDepth.get(edge.to) ?? 0)) {
          memberDepth.set(edge.to, next)
          changed = true
        }
      }
      if (!changed) break
    }
    const layers = new Map<number, string[]>()
    let maxRows = 1
    for (const member of component) {
      const layer = memberDepth.get(member) ?? 0
      layers.set(layer, [...(layers.get(layer) ?? []), member])
      maxRows = Math.max(maxRows, layers.get(layer)?.length ?? 0)
    }
    for (const [layer, ids] of [...layers.entries()].sort((a, b) => a[0] - b[0])) {
      ids.sort()
      ids.forEach((id, row) => {
        positions.set(id, { x: layer * EXPLORATION_COLUMN_WIDTH + COLUMN_ORIGIN, y: offsetY + row * EXPLORATION_ROW_HEIGHT })
        depths.set(id, layer)
      })
    }
    offsetY += maxRows * EXPLORATION_ROW_HEIGHT + 140
  }

  // 4. Candidate cards: half a layer after the parent, never on the parent.
  const candidateTotals = new Map<string, number>()
  for (const edge of exploration.edges) {
    if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') continue
    candidateTotals.set(edge.from, (candidateTotals.get(edge.from) ?? 0) + 1)
  }
  const candidateRows = new Map<string, number>()
  for (const edge of exploration.edges) {
    if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') continue
    const parent = positions.get(edge.from)
    if (parent === undefined) continue
    const row = candidateRows.get(edge.from) ?? 0
    candidateRows.set(edge.from, row + 1)
    const total = candidateTotals.get(edge.from) ?? 1
    const key = `${edge.from}|${edge.action}`
    candidatePositions.set(key, {
      x: parent.x + EXPLORATION_HALF_GAP,
      y: parent.y + (row - (total - 1) / 2) * CANDIDATE_ROW_HEIGHT,
    })
    const parentDepth = depths.get(edge.from)
    if (parentDepth !== undefined) depths.set(edge.id, parentDepth + 0.5)
  }
  return { positions, candidatePositions, depths }
}
