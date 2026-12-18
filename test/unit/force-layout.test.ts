import { describe, expect, it } from 'vitest'
import { ForceLayout } from '../../src/client/graph/force-layout.js'

function ring(count: number): { nodes: Array<{ id: string; radius: number }>; edges: Array<[string, string]> } {
  const nodes = Array.from({ length: count }, (_, index) => ({ id: `n_${index}`, radius: 10 }))
  const edges: Array<[string, string]> = []
  for (let index = 0; index < count; index++) edges.push([`n_${index}`, `n_${(index + 1) % count}`])
  return { nodes, edges }
}

describe('force layout', () => {
  it('is deterministic for the same graph and seed', () => {
    const graph = ring(40)
    const first = new ForceLayout()
    const second = new ForceLayout()
    expect(first.setGraph(graph)).toBe(true)
    expect(second.setGraph(graph)).toBe(true)
    first.warmup(80)
    second.warmup(80)
    const a = first.positions()
    const b = second.positions()
    for (const [id, point] of a) {
      expect(b.get(id)?.x).toBeCloseTo(point.x, 6)
      expect(b.get(id)?.y).toBeCloseTo(point.y, 6)
    }
  })

  it('spreads the graph out and stays finite', () => {
    const layout = new ForceLayout()
    layout.setGraph(ring(40))
    layout.warmup(140)
    const points = [...layout.positions().values()]
    for (const point of points) {
      expect(Number.isFinite(point.x)).toBe(true)
      expect(Number.isFinite(point.y)).toBe(true)
    }
    const diameter = Math.max(...points.map((point) => Math.hypot(point.x, point.y)))
    expect(diameter).toBeGreaterThan(60)
    expect(layout.alpha).toBeLessThan(1)
  })

  it('keeps pinned nodes fixed while neighbors still move', () => {
    const layout = new ForceLayout()
    layout.setGraph(ring(20))
    layout.warmup(40)
    layout.pin('n_0', { x: 500, y: 500 })
    layout.warmup(30)
    expect(layout.get('n_0')?.x).toBe(500)
    expect(layout.get('n_0')?.y).toBe(500)
    expect(layout.settled()).toBe(false)
  })

  it('handles a dense 300-node graph without NaN or pathological cost', () => {
    const started = performance.now()
    const layout = new ForceLayout()
    const nodes = Array.from({ length: 300 }, (_, index) => ({ id: `d_${index}`, radius: 11 }))
    const edges: Array<[string, string]> = []
    for (let index = 0; index < 900; index++) edges.push([`d_${index % 300}`, `d_${(index * 7 + 3) % 300}`])
    layout.setGraph({ nodes, edges })
    layout.warmup(60)
    for (const point of layout.positions().values()) {
      expect(Number.isFinite(point.x) && Number.isFinite(point.y)).toBe(true)
    }
    expect(performance.now() - started).toBeLessThan(2500)
  })
})
