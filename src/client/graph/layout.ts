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
const TASK_ROW_GAP = 160
const PRODUCED_TOP = 230
const TASK_CANDIDATE_ROW = 112

export interface ExplorationLayout {
  positions: Map<string, Point>
  candidatePositions: Map<string, Point>
  depths: Map<string, number>
}

function taskGroupId(nodeId: string): string {
  return nodeId.startsWith('n_task_') ? nodeId.slice('n_task_'.length) : nodeId
}

interface ForestLayout {
  positions: Map<string, Point>
  width: number
  height: number
}

function sortNodeIds(ids: readonly string[], nodeById: ReadonlyMap<string, import('../../shared/entities.js').ExplorationNode>): string[] {
  return [...ids].sort((a, b) => {
    const left = nodeById.get(a)
    const right = nodeById.get(b)
    return (left?.createdAt ?? 0) - (right?.createdAt ?? 0) || a.localeCompare(b)
  })
}

function buildForest(
  members: readonly string[],
  edges: readonly import('../../shared/entities.js').ExplorationEdge[],
  nodeById: ReadonlyMap<string, import('../../shared/entities.js').ExplorationNode>,
): { roots: string[]; children: Map<string, string[]> } {
  const set = new Set(members)
  const outgoing = new Map<string, string[]>()
  const incoming = new Map<string, number>()
  for (const member of members) {
    outgoing.set(member, [])
    incoming.set(member, 0)
  }
  for (const edge of edges) {
    if ((edge.kind !== 'known' && edge.kind !== 'action') || edge.action === 'produce') continue
    if (edge.from === edge.to || !set.has(edge.from) || !set.has(edge.to)) continue
    outgoing.get(edge.from)?.push(edge.to)
    incoming.set(edge.to, (incoming.get(edge.to) ?? 0) + 1)
  }
  for (const [id, list] of outgoing) outgoing.set(id, sortNodeIds(list, nodeById))

  const children = new Map<string, string[]>()
  for (const member of members) children.set(member, [])
  const roots: string[] = []
  const visited = new Set<string>()
  const visit = (root: string): void => {
    roots.push(root)
    visited.add(root)
    const queue = [root]
    while (queue.length > 0) {
      const parent = queue.shift()
      if (parent === undefined) continue
      for (const child of outgoing.get(parent) ?? []) {
        if (visited.has(child)) continue
        visited.add(child)
        children.get(parent)?.push(child)
        queue.push(child)
      }
    }
  }
  const sorted = sortNodeIds(members, nodeById)
  for (const member of sorted) if ((incoming.get(member) ?? 0) === 0 && !visited.has(member)) visit(member)
  // A pure cycle has no zero-incoming root. Pick a stable member to break it.
  for (const member of sorted) if (!visited.has(member)) visit(member)
  return { roots, children }
}

function layoutForest(
  roots: readonly string[],
  children: ReadonlyMap<string, string[]>,
): ForestLayout {
  const positions = new Map<string, Point>()
  let leafCursor = 0
  let width = 0
  const place = (id: string, depth: number): number => {
    const childIds = children.get(id) ?? []
    let y = leafCursor
    if (childIds.length === 0) {
      leafCursor += 1
    } else {
      const childYs = childIds.map((childId) => place(childId, depth + 1))
      y = ((childYs[0] ?? 0) + (childYs[childYs.length - 1] ?? 0)) / 2
    }
    positions.set(id, { x: depth, y })
    width = Math.max(width, depth + 1)
    return y
  }
  for (const root of roots) place(root, 0)
  return { positions, width, height: Math.max(1, leafCursor) }
}

function isCandidateActionEdge(
  edge: import('../../shared/entities.js').ExplorationEdge,
  nodeById: ReadonlyMap<string, import('../../shared/entities.js').ExplorationNode>,
): boolean {
  if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') return false
  if (edge.action === 'produce' || edge.action.startsWith('task:')) return false
  if (edge.note === 'plan task') return false
  return nodeById.get(edge.to)?.kind !== 'task'
}

/**
 * Deterministic exploration layout:
 * - task nodes form one horizontal row and always extend to the right;
 * - a task's produced nodes occupy a subtree below it, and the next task
 *   starts after the whole subtree (including candidate cards);
 * - every produced node advances exactly one column from its primary parent;
 *   siblings stay in the same column and stack vertically;
 * - children are centered on their subtree's leaf span, so a child is never
 *   pushed away by a sibling's descendants;
 * - the parent forest is a cycle-safe BFS spanning forest, so self-loops and
 *   circular links cannot inflate a node's depth or make its child a root;
 * - candidate cards sit half a layer after their parent and stack downward;
 * - all other connected nodes are packed as fallback components below.
 */
export function explorationLayout(
  exploration: Exploration,
  existing: Map<string, Point>,
  options: { includeCandidates?: boolean } = {},
): ExplorationLayout {
  void existing
  const includeCandidates = options.includeCandidates !== false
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
    if (groupOf.has(edge.to)) continue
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
  const candidateTotals = new Map<string, number>()
  if (includeCandidates) {
    for (const edge of exploration.edges) {
      if (!isCandidateActionEdge(edge, nodeById)) continue
      candidateTotals.set(edge.from, (candidateTotals.get(edge.from) ?? 0) + 1)
    }
  }

  const groups = taskNodes.map((task) => {
    const taskId = taskGroupId(task.id)
    const members = groupMembers.get(taskId) ?? []
    const forest = buildForest(members, exploration.edges, nodeById)
    const layout = layoutForest(forest.roots, forest.children)
    let width = 1
    let height = EXPLORATION_ROW_HEIGHT
    for (const [id, point] of layout.positions) {
      width = Math.max(width, point.x + 1 + ((candidateTotals.get(id) ?? 0) > 0 ? 1 : 0))
      height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + EXPLORATION_ROW_HEIGHT)
      const count = candidateTotals.get(id) ?? 0
      if (count > 0) height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + (count - 1) * CANDIDATE_ROW_HEIGHT + 92)
    }
    const taskCandidates = candidateTotals.get(task.id) ?? 0
    if (taskCandidates > 0) {
      width = Math.max(width, 2)
      height = Math.max(height, (taskCandidates - 1) * CANDIDATE_ROW_HEIGHT + 92)
    }
    return {
      taskId,
      taskNodeId: task.id,
      taskDepth: taskDepth.get(task.id) ?? 1,
      layout,
      width,
      height,
    }
  }).sort((a, b) => a.taskDepth - b.taskDepth || a.taskId.localeCompare(b.taskId))

  if (root !== undefined) {
    positions.set(root.id, { x: COLUMN_ORIGIN, y: 0 })
    depths.set(root.id, 0)
  }

  const taskXStart = COLUMN_ORIGIN + EXPLORATION_COLUMN_WIDTH
  let offsetY = 0
  let rowX = taskXStart
  const rowY = 0
  let rowHeight = 0
  for (const group of groups) {
    positions.set(group.taskNodeId, { x: rowX, y: rowY })
    for (const [id, point] of group.layout.positions) {
      positions.set(id, {
        x: rowX + EXPLORATION_HALF_GAP + point.x * EXPLORATION_COLUMN_WIDTH,
        y: rowY + PRODUCED_TOP + point.y * EXPLORATION_ROW_HEIGHT,
      })
    }
    rowX += group.width * EXPLORATION_COLUMN_WIDTH
    rowHeight = Math.max(rowHeight, PRODUCED_TOP + group.height)
  }
  const taskBandBottom = groups.length > 0 ? rowHeight : 0
  let belowBandCandidateHeight = 0
  for (const [id, count] of candidateTotals) {
    const kind = nodeById.get(id)?.kind
    if (kind !== 'task' && kind !== 'root') continue
    belowBandCandidateHeight = Math.max(belowBandCandidateHeight, (count - 1) * TASK_CANDIDATE_ROW + 92)
  }
  if (groups.length > 0) offsetY += rowHeight + TASK_ROW_GAP
  if (belowBandCandidateHeight > 0) offsetY += belowBandCandidateHeight

  // 3. Fallback: every node with no task provenance stays in its own connected
  //    component below the task rows. The same sibling rule is used so branches
  //    do not stack into a single tall column.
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
    const forest = buildForest(component, exploration.edges, nodeById)
    const layout = layoutForest(forest.roots, forest.children)
    let height = EXPLORATION_ROW_HEIGHT
    for (const [id, point] of layout.positions) {
      height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + EXPLORATION_ROW_HEIGHT)
      const count = candidateTotals.get(id) ?? 0
      if (count > 0) height = Math.max(height, point.y * EXPLORATION_ROW_HEIGHT + (count - 1) * CANDIDATE_ROW_HEIGHT + 92)
    }
    for (const [id, point] of layout.positions) {
      positions.set(id, {
        x: COLUMN_ORIGIN + point.x * EXPLORATION_COLUMN_WIDTH,
        y: offsetY + point.y * EXPLORATION_ROW_HEIGHT,
      })
    }
    offsetY += height + TASK_ROW_GAP
  }

  // 4. Candidate cards: one half-column right of the parent and stacked
  //    downward so they never cover the known subtree between two tasks.
  const candidateRows = new Map<string, number>()
  if (includeCandidates) {
    for (const edge of exploration.edges) {
      if (!isCandidateActionEdge(edge, nodeById)) continue
      const parent = positions.get(edge.from)
      if (parent === undefined) continue
      const row = candidateRows.get(edge.from) ?? 0
      candidateRows.set(edge.from, row + 1)
      const key = `${edge.from}|${edge.action}`
      const parentKind = nodeById.get(edge.from)?.kind
      const baseY = parentKind === 'task' || parentKind === 'root' ? taskBandBottom : parent.y
      candidatePositions.set(key, {
        x: parent.x + EXPLORATION_HALF_GAP,
        y: baseY + row * CANDIDATE_ROW_HEIGHT,
      })
    }
  }

  for (const [id, point] of positions) depths.set(id, (point.x - COLUMN_ORIGIN) / EXPLORATION_COLUMN_WIDTH)
  if (includeCandidates) {
    for (const edge of exploration.edges) {
      if (!isCandidateActionEdge(edge, nodeById)) continue
      const parent = positions.get(edge.from)
      const point = candidatePositions.get(`${edge.from}|${edge.action}`)
      if (parent === undefined || point === undefined) continue
      depths.set(edge.id, (point.x - COLUMN_ORIGIN) / EXPLORATION_COLUMN_WIDTH)
    }
  }
  return { positions, candidatePositions, depths }
}
