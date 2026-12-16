/**
 * Force-directed layout for the asset graph.
 *
 * Deterministic seeding, spatial-grid repulsion, spring edges, collision, and
 * center gravity. Runs in small steps so the renderer can animate it without
 * blocking the main thread.
 */

export interface ForcePoint {
  x: number
  y: number
}

interface ForceNode extends ForcePoint {
  id: string
  vx: number
  vy: number
  radius: number
  degree: number
  pinned: boolean
}

interface ForceEdge {
  source: string
  target: string
}

export interface ForceGraphInput {
  nodes: Array<{ id: string; radius: number }>
  edges: Array<[string, string]>
  existing?: Map<string, ForcePoint>
}

const CHARGE = 7200
const LINK_DISTANCE = 200
const LINK_STRENGTH = 0.045
const CENTER_GRAVITY = 0.0011
const DAMPING = 0.82
const MAX_SPEED = 26
const CELL = 96
const MIN_SEPARATION = 102

function hash(value: string): number {
  let result = 0x811c9dc5
  for (let index = 0; index < value.length; index++) {
    result = Math.imul(result ^ value.charCodeAt(index), 0x01000193) >>> 0
  }
  return result
}

export class ForceLayout {
  private nodes = new Map<string, ForceNode>()
  private edges: ForceEdge[] = []
  private edgeKey = new Set<string>()
  alpha = 0

  setGraph(input: ForceGraphInput): boolean {
    let changed = false
    const keep = new Set<string>()
    for (const spec of input.nodes) {
      keep.add(spec.id)
      const existing = this.nodes.get(spec.id)
      if (existing === undefined) {
        const seed = hash(spec.id)
        const angle = ((seed % 3600) / 3600) * Math.PI * 2
        const radius = 60 + (seed % 900) / 4
        const cached = input.existing?.get(spec.id)
        this.nodes.set(spec.id, {
          id: spec.id,
          x: cached?.x ?? Math.cos(angle) * radius,
          y: cached?.y ?? Math.sin(angle) * radius,
          vx: 0,
          vy: 0,
          radius: spec.radius,
          degree: 0,
          pinned: false,
        })
        changed = true
      } else if (existing.radius !== spec.radius) {
        existing.radius = spec.radius
      }
    }
    for (const id of [...this.nodes.keys()]) {
      if (!keep.has(id)) {
        this.nodes.delete(id)
        changed = true
      }
    }
    const nextEdges: ForceEdge[] = []
    const nextKeys = new Set<string>()
    const degree = new Map<string, number>()
    for (const [source, target] of input.edges) {
      if (!keep.has(source) || !keep.has(target) || source === target) continue
      const key = source < target ? `${source}|${target}` : `${target}|${source}`
      if (nextKeys.has(key)) continue
      nextKeys.add(key)
      nextEdges.push({ source, target })
      degree.set(source, (degree.get(source) ?? 0) + 1)
      degree.set(target, (degree.get(target) ?? 0) + 1)
    }
    if (nextEdges.length !== this.edges.length || [...nextKeys].some((key) => !this.edgeKey.has(key))) changed = true
    this.edges = nextEdges
    this.edgeKey = nextKeys
    for (const node of this.nodes.values()) node.degree = degree.get(node.id) ?? 0
    if (changed) this.alpha = 1
    return changed
  }

  /** Adopt persisted positions without energy so restored views do not replay the layout. */
  adoptPositions(positions: ReadonlyMap<string, ForcePoint>): void {
    for (const [id, point] of positions) {
      const node = this.nodes.get(id)
      if (node === undefined) continue
      node.x = point.x
      node.y = point.y
      node.vx = 0
      node.vy = 0
    }
    this.alpha = 0
  }

  /** Run up to `iterations` synchronous warm-up steps (bounded by alpha). */
  warmup(iterations: number): void {
    for (let index = 0; index < iterations && this.alpha > 0.02; index++) this.step()
    this.alpha = Math.max(this.alpha, 0.02)
  }

  step(): void {
    if (this.nodes.size === 0) {
      this.alpha = 0
      return
    }
    this.alpha *= 0.972
    if (this.alpha < 0.018) this.alpha = 0
    const strength = Math.max(0.06, this.alpha)
    this.applyRepulsion(strength)
    this.applySprings(strength)
    this.applyGravity(strength)
    for (const node of this.nodes.values()) {
      if (node.pinned) {
        node.vx = 0
        node.vy = 0
        continue
      }
      node.vx *= DAMPING
      node.vy *= DAMPING
      const speed = Math.hypot(node.vx, node.vy)
      if (speed > MAX_SPEED) {
        node.vx = (node.vx / speed) * MAX_SPEED
        node.vy = (node.vy / speed) * MAX_SPEED
      }
      node.x += node.vx
      node.y += node.vy
      if (!Number.isFinite(node.x)) node.x = 0
      if (!Number.isFinite(node.y)) node.y = 0
    }
  }

  /** Deterministic final pass: push overlapping nodes apart without changing topology. */
  relaxOverlaps(): void {
    const nodes = [...this.nodes.values()].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    for (let pass = 0; pass < 4; pass++) {
      let moved = false
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i]
        if (a === undefined) continue
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j]
          if (b === undefined || (a.pinned && b.pinned)) continue
          const dx = b.x - a.x
          const dy = b.y - a.y
          const min = a.radius + b.radius + MIN_SEPARATION
          const distance = Math.hypot(dx, dy)
          if (distance >= min) continue
          const ux = distance < 0.001 ? 1 : dx / distance
          const uy = distance < 0.001 ? 0 : dy / distance
          const push = (min - distance) / 2 + 0.5
          if (!a.pinned) { a.x -= ux * push; a.y -= uy * push }
          if (!b.pinned) { b.x += ux * push; b.y += uy * push }
          moved = true
        }
      }
      if (!moved) break
    }
  }

  private applyRepulsion(strength: number): void {
    const grid = new Map<string, ForceNode[]>()
    const keyOf = (x: number, y: number): string => `${Math.floor(x / CELL)}:${Math.floor(y / CELL)}`
    for (const node of this.nodes.values()) {
      const key = keyOf(node.x, node.y)
      const bucket = grid.get(key)
      if (bucket === undefined) grid.set(key, [node])
      else bucket.push(node)
    }
    for (const node of this.nodes.values()) {
      const cx = Math.floor(node.x / CELL)
      const cy = Math.floor(node.y / CELL)
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const bucket = grid.get(`${cx + dx}:${cy + dy}`)
          if (bucket === undefined) continue
          for (const other of bucket) {
            if (other.id === node.id) continue
            if (other.id < node.id) continue
            const deltaX = other.x - node.x
            const deltaY = other.y - node.y
            let distanceSq = deltaX * deltaX + deltaY * deltaY
            if (distanceSq < 1) {
              const jitter = ((hash(node.id + other.id) % 100) / 100 - 0.5) * 2
              other.x += jitter
              continue
            }
            const distance = Math.sqrt(distanceSq)
            const minDistance = node.radius + other.radius + MIN_SEPARATION
            const charge = CHARGE * strength
            let force = charge / Math.max(distanceSq, 64)
            if (distance < minDistance) force += (minDistance - distance) * 0.9
            const fx = (deltaX / distance) * force
            const fy = (deltaY / distance) * force
            node.vx -= fx
            node.vy -= fy
            other.vx += fx
            other.vy += fy
          }
        }
      }
    }
  }

  private applySprings(strength: number): void {
    for (const edge of this.edges) {
      const source = this.nodes.get(edge.source)
      const target = this.nodes.get(edge.target)
      if (source === undefined || target === undefined) continue
      const dx = target.x - source.x
      const dy = target.y - source.y
      const distance = Math.max(1, Math.hypot(dx, dy))
      const desired = LINK_DISTANCE + source.radius + target.radius
      const force = (distance - desired) * LINK_STRENGTH * strength
      const fx = (dx / distance) * force
      const fy = (dy / distance) * force
      source.vx += fx
      source.vy += fy
      target.vx -= fx
      target.vy -= fy
    }
  }

  private applyGravity(strength: number): void {
    for (const node of this.nodes.values()) {
      node.vx -= node.x * CENTER_GRAVITY * strength * 60
      node.vy -= node.y * CENTER_GRAVITY * strength * 60
    }
  }

  pin(id: string, point: ForcePoint): void {
    const node = this.nodes.get(id)
    if (node === undefined) return
    node.pinned = true
    node.x = point.x
    node.y = point.y
    node.vx = 0
    node.vy = 0
  }

  movePinned(id: string, point: ForcePoint): void {
    const node = this.nodes.get(id)
    if (node === undefined) return
    node.x = point.x
    node.y = point.y
    node.vx = 0
    node.vy = 0
  }

  unpin(id: string): void {
    const node = this.nodes.get(id)
    if (node !== undefined) node.pinned = false
  }

  reheat(): void {
    this.alpha = 1
  }

  settled(): boolean {
    return this.alpha <= 0.018
  }

  get(id: string): ForceNode | undefined {
    return this.nodes.get(id)
  }

  positions(): Map<string, ForcePoint> {
    const output = new Map<string, ForcePoint>()
    for (const node of this.nodes.values()) output.set(node.id, { x: node.x, y: node.y })
    return output
  }

  radiusOf(id: string): number {
    return this.nodes.get(id)?.radius ?? 12
  }

  degreeOf(id: string): number {
    return this.nodes.get(id)?.degree ?? 0
  }
}
