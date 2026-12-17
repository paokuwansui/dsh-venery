/** Generate an offline gallery of task-grouped exploration layouts. */

import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Exploration, ExplorationEdge, ExplorationNode, ExplorationNodeKind } from '../src/shared/entities.js'
import { EXPLORATION_COLUMN_WIDTH, EXPLORATION_HALF_GAP, explorationLayout, type Point } from '../src/client/graph/layout.js'

interface Sample {
  id: string
  title: string
  description: string
  exploration: Exploration
}

const CARD_W = 224
const CARD_H = 84
const CAND_W = 248
const CAND_H = 92
const COLORS: Record<string, string> = {
  root: '#22d3ee', task: '#a78bfa', domain: '#34d399', ip: '#60a5fa', cidr: '#38bdf8',
  service: '#f59e0b', url: '#f472b6', endpoint: '#fb7185', tech: '#94a3b8', cert: '#2dd4bf',
  finding: '#ef4444', asset: '#818cf8', action: '#fbbf24',
}

function n(id: string, kind: ExplorationNodeKind, label: string, producedByTaskId?: string): ExplorationNode {
  return { id, kind, value: label, label, status: 'known', createdAt: 1, ...(producedByTaskId === undefined ? {} : { producedByTaskId }) }
}

function e(id: string, from: string, to: string, action: string, label: string, kind: ExplorationEdge['kind'] = 'known', status: ExplorationEdge['status'] = 'known'): ExplorationEdge {
  return {
    id, from, to, action, label, role: 'system', kind, status, cost: 0, risk: kind === 'action' ? 1 : 0,
    infoGain: 0, confidence: 1, utility: 0, commandIds: [], note: '', createdAt: 1, updatedAt: 1,
  }
}

function taskEdge(parent: string, taskId: string, label: string): ExplorationEdge {
  return e(`x_task_${taskId}`, parent, `n_task_${taskId}`, 'task:recon', label, 'action', 'known')
}

function produce(taskId: string, node: ExplorationNode): ExplorationEdge {
  return e(`x_produce_${taskId}_${node.id}`, `n_task_${taskId}`, node.id, 'produce', '产出')
}

function candidate(from: string, action: string, label: string): ExplorationEdge {
  return { ...e(`x_cand_${from}_${action}`, from, `cand_${from}_${action}`, action, label, 'action', 'candidate'), risk: 2, utility: 1.2 }
}

function graph(nodes: ExplorationNode[], edges: ExplorationEdge[]): Exploration {
  return {
    goal: { text: '示例目标', condition: '', status: 'open' }, nodes, edges, frontier: [], cursor: null,
    bestPath: [], deadEnds: [],
    budget: { maxSteps: 1, maxMinutes: 1, maxCommands: 1, maxTokens: 1, steps: 0, commands: 0, tokens: 0, startedAt: 1 },
    termination: null, updatedAt: 1,
  }
}

function samples(): Sample[] {
  const out: Sample[] = []
  {
    const root = n('n_root', 'root', 'example.com')
    const t1 = n('n_task_t1', 'task', '子域与资产面测绘')
    const t2 = n('n_task_t2', 'task', '端口与服务探测')
    const t3 = n('n_task_t3', 'task', 'HTTP 与漏洞验证')
    const www = n('n_www', 'domain', 'www.example.com', 't1')
    const api = n('n_api', 'domain', 'api.example.com', 't1')
    const svc = n('n_svc', 'service', '10.0.0.5:443', 't2')
    const url = n('n_url', 'url', 'https://www.example.com/login', 't2')
    const finding = n('n_finding', 'finding', 'SQL 注入 · /login', 't3')
    out.push({
      id: 'chain',
      title: '01 · 单链任务与三条产出分支',
      description: '任务 1 产出两个域名，任务 2 产出服务与 URL，任务 3 产出 finding。任务 1/2 之间是半程，任务 2 的第 1 个产出根也落在任务 2/3 的半程。',
      exploration: graph(
        [root, t1, t2, t3, www, api, svc, url, finding],
        [
          taskEdge(root.id, 't1', '子域与资产面测绘'), taskEdge(t1.id, 't2', '端口与服务探测'), taskEdge(t2.id, 't3', 'HTTP 与漏洞验证'),
          produce('t1', www), produce('t1', api), produce('t2', svc), produce('t2', url), produce('t3', finding),
          e('x_k1', www.id, svc.id, 'link:resolves', '解析到', 'known', 'known'),
          e('x_k2', svc.id, url.id, 'link:serves', '服务', 'known', 'known'),
          candidate(www.id, 'resolve_dns', '解析 DNS'), candidate(api.id, 'port_scan', '端口扫描'), candidate(svc.id, 'tech_fingerprint', '技术指纹'),
          candidate(url.id, 'dir_scan', '目录扫描'),
        ],
      ),
    })
  }
  {
    const root = n('n_root', 'root', 'legacy.test')
    const t1 = n('n_task_t1', 'task', '一个任务的大批量产出')
    const t2 = n('n_task_t2', 'task', '后续复测')
    const domains = ['a', 'b', 'c', 'd', 'e'].map((p) => n(`n_${p}`, 'domain', `${p}.legacy.test`, 't1'))
    out.push({
      id: 'many-roots',
      title: '02 · 旧图最痛的多根场景：一个任务产出 5 个根',
      description: '5 个原本互不连接的域名节点全部通过“产出”边挂到任务 1，并在同一个任务带内纵向错开；不再散落成 5 个根。',
      exploration: graph(
        [root, t1, t2, ...domains],
        [
          taskEdge(root.id, 't1', '一个任务的大批量产出'), taskEdge(t1.id, 't2', '后续复测'),
          ...domains.map((d) => produce('t1', d)),
          ...domains.slice(0, 2).map((d) => candidate(d.id, 'resolve_dns', '解析 DNS')),
          ...domains.slice(2).map((d) => candidate(d.id, 'port_scan', '端口扫描')),
        ],
      ),
    })
  }
  {
    const root = n('n_root', 'root', 'branch.test')
    const t1 = n('n_task_t1', 'task', '初始暴露面')
    const t2 = n('n_task_t2', 'task', '漏洞验证')
    const t3 = n('n_task_t3', 'task', '脚本逆向')
    const t4 = n('n_task_t4', 'task', '影响证明')
    const domain = n('n_domain', 'domain', 'app.branch.test', 't1')
    const finding = n('n_finding', 'finding', '鉴权绕过', 't2')
    const url = n('n_js', 'url', 'https://app.branch.test/app.js', 't3')
    const impact = n('n_impact', 'url', '后台管理接口', 't4')
    out.push({
      id: 'branch',
      title: '03 · 分支任务与跨任务子树',
      description: '任务 1 产出 domain；任务 2/3 从它分叉，分别产出 finding 与 JS URL；任务 4 再产出影响证明。任务带按深度排序，产出节点始终在各自任务与下一任务的半程。',
      exploration: graph(
        [root, t1, t2, t3, t4, domain, finding, url, impact],
        [
          taskEdge(root.id, 't1', '初始暴露面'), taskEdge(t1.id, 't2', '漏洞验证'), taskEdge(t1.id, 't3', '脚本逆向'), taskEdge(t2.id, 't4', '影响证明'),
          produce('t1', domain), produce('t2', finding), produce('t3', url), produce('t4', impact),
          e('x_k1', domain.id, finding.id, 'link:exposes', '暴露', 'known', 'known'),
          e('x_k2', finding.id, impact.id, 'link:impacts', '影响', 'known', 'known'),
          candidate(domain.id, 'dir_scan', '目录扫描'), candidate(url.id, 'js_audit', 'JS 审计'),
        ],
      ),
    })
  }
  {
    const root = n('n_root', 'root', 'deep.test')
    const t1 = n('n_task_t1', 'task', '深层资产链')
    const t2 = n('n_task_t2', 'task', '报告')
    const chain = [
      n('n_1', 'domain', 'deep.test', 't1'),
      n('n_2', 'ip', '10.1.2.3'),
      n('n_3', 'service', '10.1.2.3:443'),
      n('n_4', 'url', 'https://10.1.2.3/'),
      n('n_5', 'endpoint', '/api/v1/users'),
      n('n_6', 'finding', '未授权访问'),
    ]
    const chainEdges: ExplorationEdge[] = []
    for (let index = 0; index < chain.length - 1; index++) {
      const from = chain[index]
      const to = chain[index + 1]
      if (from === undefined || to === undefined) continue
      chainEdges.push(e(`x_k${index}`, from.id, to.id, `link:${index}`, ['解析', '端口', 'HTTP', '路径', '发现'][index] ?? '关联', 'known', 'known'))
    }
    out.push({
      id: 'deep',
      title: '04 · 深层资产树：产出根之后的已知关系继续展开',
      description: '任务 1 只直接产出 domain；domain → ip → service → URL → endpoint → finding 通过已知关系继续向右。布局按“产出根 + 已知关系深度”分层，候选动作在每一段的半程。',
      exploration: graph(
        [root, t1, t2, ...chain],
        [
          taskEdge(root.id, 't1', '深层资产链'), taskEdge(t1.id, 't2', '报告'),
          produce('t1', chain[0]!),
          ...chainEdges,
          candidate(chain[2]!.id, 'http_probe', 'HTTP 探测'), candidate(chain[3]!.id, 'dir_scan', '目录扫描'), candidate(chain[4]!.id, 'auth_check', '鉴权检查'),
        ],
      ),
    })
  }
  {
    const root = n('n_root', 'root', 'busy.test')
    const t1 = n('n_task_t1', 'task', '多候选动作')
    const t2 = n('n_task_t2', 'task', '后续任务')
    const services = [n('n_s1', 'service', 'svc-1:8080', 't1'), n('n_s2', 'service', 'svc-2:8443', 't1'), n('n_s3', 'service', 'svc-3:9000', 't1')]
    const candidates: ExplorationEdge[] = []
    for (const svc of services) {
      for (const [action, label] of [['tech_fingerprint', '技术指纹'], ['cve_lookup', 'CVE 查询'], ['runtime_config_audit', '运行时配置审计']] as const) {
        candidates.push(candidate(svc.id, action, label))
      }
    }
    out.push({
      id: 'candidates',
      title: '05 · 多候选动作：在父任务与下一层之间的半程展开',
      description: '三个服务节点各自带 3 个候选动作；候选卡片固定在父节点右侧 405px，纵向展开。它与下一层节点保持一半距离，不再贴着父节点，也不等于下一层。',
      exploration: graph(
        [root, t1, t2, ...services],
        [taskEdge(root.id, 't1', '多候选动作'), taskEdge(t1.id, 't2', '后续任务'), ...services.map((svc) => produce('t1', svc)), ...candidates],
      ),
    })
  }
  {
    const root = n('n_root', 'root', 'mixed.test')
    const t1 = n('n_task_t1', 'task', '有归属的任务')
    const produced = n('n_p', 'domain', 'p.mixed.test', 't1')
    const legacyA = n('n_legacy_a', 'domain', 'legacy-a.test')
    const legacyB = n('n_legacy_b', 'service', 'legacy-b.test:80')
    out.push({
      id: 'mixed',
      title: '06 · 历史未归属节点：回退到独立连通分量',
      description: '任务 1 的产出正常挂接；两个没有任务证据、没有产出边的历史节点无法自动归属，仍作为独立分量排在任务带之后。新数据会通过 task evidence / command→task 自动补上“产出”边。',
      exploration: graph(
        [root, t1, produced, legacyA, legacyB],
        [
          taskEdge(root.id, 't1', '有归属的任务'), produce('t1', produced),
          e('x_legacy', legacyA.id, legacyB.id, 'link:serves', '服务', 'known', 'known'),
        ],
      ),
    })
  }
  for (let index = 0; index < 3; index++) {
    out.push(randomSample(index + 1))
  }
  return out
}

function randomSample(seed: number): Sample {
  let state = seed * 2654435761
  const rand = (): number => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 0x100000000
  }
  const pick = <T,>(items: T[]): T => items[Math.min(items.length - 1, Math.floor(rand() * items.length))]!
  const root = n('n_root', 'root', `random-${seed}.test`)
  const nodes: ExplorationNode[] = [root]
  const edges: ExplorationEdge[] = []
  const taskCount = 2 + Math.floor(rand() * 3)
  const taskIds: string[] = []
  for (let i = 0; i < taskCount; i++) {
    const id = `t${i + 1}`
    taskIds.push(id)
    const label = pick(['子域测绘', '端口扫描', 'HTTP 探测', '漏洞验证', '脚本审计', '影响证明'])
    nodes.push(n(`n_task_${id}`, 'task', `随机任务 ${i + 1} · ${label}`))
    const parent = i === 0 ? root.id : `n_task_${pick(taskIds.slice(0, i))}`
    edges.push(taskEdge(parent, id, `随机任务 ${i + 1} · ${label}`))
    const producedCount = 1 + Math.floor(rand() * 4)
    for (let j = 0; j < producedCount; j++) {
      const kind = pick<ExplorationNodeKind>(['domain', 'ip', 'service', 'url', 'endpoint', 'finding'])
      const idNode = `n_${seed}_${i}_${j}`
      const label = kind === 'finding' ? exactFinding(rand()) : `${kind}-${j + 1}.${seed}.test${kind === 'service' ? ':443' : ''}`
      nodes.push(n(idNode, kind, label, id))
      edges.push(produce(id, nodes[nodes.length - 1]!))
      if (rand() > 0.45) edges.push(candidate(idNode, kind === 'finding' ? 'reproduce' : (kind === 'domain' ? 'resolve_dns' : 'tech_fingerprint'), kind === 'finding' ? '复现验证' : '进一步检查'))
      if (j > 0 && rand() > 0.6) {
        const previous = `n_${seed}_${i}_${j - 1}`
        edges.push(e(`x_r_${seed}_${i}_${j}`, previous, idNode, 'link:related', '关联', 'known', 'known'))
      }
    }
  }
  return {
    id: `random-${seed}`,
    title: `R${seed} · 随机任务图`,
    description: '由固定种子生成的随机任务树；任务带、产出边和候选位置与真实布局引擎一致。',
    exploration: graph(nodes, edges),
  }
}

function exactFinding(rand: number): string {
  return ['SQL 注入', '鉴权绕过', '命令注入', '任意文件读取'][Math.min(3, Math.floor(rand * 4))] ?? '漏洞'
}

/* ------------------------------------------------------------------ SVG */

function esc(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
}

function fit(value: string, max: number): string {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function groupNodes(sample: Sample, taskId: string): string[] {
  const nodes = new Map(sample.exploration.nodes.map((node) => [node.id, node]))
  const found = new Set<string>()
  const queue: string[] = []
  for (const node of sample.exploration.nodes) {
    if (node.producedByTaskId === taskId) {
      found.add(node.id)
      queue.push(node.id)
    }
  }
  for (const edge of sample.exploration.edges) {
    if (edge.action === 'produce' && edge.from === `n_task_${taskId}`) {
      found.add(edge.to)
      queue.push(edge.to)
    }
  }
  while (queue.length > 0) {
    const id = queue.shift()
    if (id === undefined) continue
    for (const edge of sample.exploration.edges) {
      if (edge.action === 'produce') continue
      if ((edge.kind !== 'known' && edge.kind !== 'action')) continue
      for (const [a, b] of [[edge.from, edge.to], [edge.to, edge.from]] as const) {
        if (a !== id) continue
        if (!nodes.has(b)) continue
        const target = nodes.get(b)
        if (target === undefined || target.kind === 'task' || target.kind === 'root') continue
        if (found.has(b)) continue
        found.add(b)
        queue.push(b)
      }
    }
  }
  return [...found]
}

function renderSvg(sample: Sample): string {
  const layout = explorationLayout(sample.exploration, new Map())
  const nodes = new Map(sample.exploration.nodes.map((node) => [node.id, node]))
  interface Box { id: string; x: number; y: number; w: number; h: number; label: string; sub: string; color: string; candidate: boolean }
  const boxes: Box[] = []
  for (const node of sample.exploration.nodes) {
    const point = layout.positions.get(node.id)
    if (point === undefined) continue
    const kind = node.kind === 'task' ? '任务' : node.kind === 'finding' ? 'finding' : node.kind
    boxes.push({ id: node.id, x: point.x, y: point.y, w: CARD_W, h: CARD_H, label: node.label, sub: `${kind} · 产出 ${node.producedByTaskId ?? '—'}`, color: COLORS[node.kind] ?? '#94a3b8', candidate: false })
  }
  for (const edge of sample.exploration.edges) {
    if (edge.status !== 'candidate' && edge.status !== 'active' && edge.status !== 'dead' && edge.status !== 'blocked') continue
    const point = layout.candidatePositions.get(`${edge.from}|${edge.action}`)
    if (point === undefined) continue
    boxes.push({ id: edge.id, x: point.x, y: point.y, w: CAND_W, h: CAND_H, label: edge.label, sub: `候选 · 风险 ${edge.risk}`, color: COLORS.action, candidate: true })
  }
  if (boxes.length === 0) return ''
  const margin = 90
  const minX = Math.min(...boxes.map((box) => box.x - box.w / 2)) - margin
  const maxX = Math.max(...boxes.map((box) => box.x + box.w / 2)) + margin
  const minY = Math.min(...boxes.map((box) => box.y - box.h / 2)) - margin - 30
  const maxY = Math.max(...boxes.map((box) => box.y + box.h / 2)) + margin
  const width = Math.round(maxX - minX)
  const height = Math.round(maxY - minY)
  const tx = (x: number): number => x - minX
  const ty = (y: number): number => y - minY
  const parts: string[] = []
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(sample.title)}">`)
  parts.push(`<defs><marker id="arrow-${sample.id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M 0 0 L 10 5 L 0 10 z" fill="#22d3ee" opacity="0.7"/></marker></defs>`)
  parts.push(`<rect width="${width}" height="${height}" fill="#060e17"/>`)
  // Task group bands.
  for (const task of sample.exploration.nodes.filter((node) => node.kind === 'task')) {
    const taskId = task.id.slice('n_task_'.length)
    const ids = groupNodes(sample, taskId)
    const point = layout.positions.get(task.id)
    if (point === undefined) continue
    const groupPoints = [point, ...ids.map((id) => layout.positions.get(id)).filter((value): value is Point => value !== undefined)]
    const x0 = Math.min(...groupPoints.map((p) => p.x - CARD_W / 2)) - 25
    const x1 = Math.max(...groupPoints.map((p) => p.x + CARD_W / 2)) + 25
    const y0 = Math.min(...groupPoints.map((p) => p.y - CARD_H / 2)) - 25
    const y1 = Math.max(...groupPoints.map((p) => p.y + CARD_H / 2)) + 25
    parts.push(`<rect x="${tx(x0)}" y="${ty(y0)}" width="${x1 - x0}" height="${y1 - y0}" rx="14" fill="#22d3ee" fill-opacity="0.026" stroke="#22d3ee" stroke-opacity="0.09" stroke-dasharray="6 8"/>`)
  }
  // Depth rails.
  const depths = [...new Set([...layout.depths.values()])].sort((a, b) => a - b)
  const top = minY + margin
  const bottom = maxY - margin
  for (const depth of depths) {
    const x = tx(depth * EXPLORATION_COLUMN_WIDTH - 320)
    parts.push(`<line x1="${x}" y1="${ty(top)}" x2="${x}" y2="${ty(bottom)}" stroke="#38bdf8" stroke-opacity="0.11" stroke-dasharray="2 8"/>`)
    parts.push(`<text x="${x}" y="${ty(minY + 40)}" fill="#7dd3fc" fill-opacity="0.65" font-size="11" text-anchor="middle" font-family="ui-monospace, monospace">层${Number.isInteger(depth) ? depth : depth.toFixed(1)}</text>`)
  }
  // Edges.
  for (const edge of sample.exploration.edges) {
    const fromPoint = layout.positions.get(edge.from)
    if (fromPoint === undefined) continue
    const candidatePoint = layout.candidatePositions.get(`${edge.from}|${edge.action}`)
    const toPoint = layout.positions.get(edge.to) ?? (candidatePoint !== undefined ? candidatePoint : undefined)
    if (toPoint === undefined) continue
    const isCandidate = candidatePoint !== undefined && !layout.positions.has(edge.to)
    const startX = tx(fromPoint.x + CARD_W / 2)
    const endX = tx(toPoint.x - (isCandidate ? CAND_W : CARD_W) / 2)
    const startY = ty(fromPoint.y)
    const endY = ty(toPoint.y)
    const control = Math.max(40, Math.abs(endX - startX) / 2)
    const color = isCandidate ? '#fbbf24' : edge.action === 'produce' ? '#22d3ee' : '#64748b'
    const opacity = edge.action === 'produce' ? 0.8 : isCandidate ? 0.45 : 0.32
    parts.push(`<path d="M ${startX} ${startY} C ${startX + control} ${startY} ${endX - control} ${endY} ${endX} ${endY}" fill="none" stroke="${color}" stroke-opacity="${opacity}" stroke-width="${edge.action === 'produce' ? 2 : 1.3}" marker-end="url(#arrow-${sample.id})" ${isCandidate ? 'stroke-dasharray="4 5"' : ''}/>`)
    if (edge.action === 'produce') {
      const midX = (startX + endX) / 2
      const midY = (startY + endY) / 2
      parts.push(`<rect x="${midX - 17}" y="${midY - 9}" width="34" height="18" rx="5" fill="#07131f" stroke="#22d3ee" stroke-opacity="0.35"/>`)
      parts.push(`<text x="${midX}" y="${midY + 4}" fill="#67e8f9" font-size="10" text-anchor="middle" font-family="ui-monospace, monospace">产出</text>`)
    }
  }
  // Cards.
  for (const box of boxes) {
    const x = tx(box.x - box.w / 2)
    const y = ty(box.y - box.h / 2)
    parts.push(`<rect x="${x}" y="${y}" width="${box.w}" height="${box.h}" rx="9" fill="#0b1725" stroke="${box.color}" stroke-opacity="${box.candidate ? 0.45 : 0.7}"/>`)
    parts.push(`<rect x="${x}" y="${y}" width="4" height="${box.h}" rx="2" fill="${box.color}" fill-opacity="0.85"/>`)
    parts.push(`<text x="${x + 16}" y="${y + 30}" fill="#e6f3ff" font-size="13" font-weight="600" font-family="ui-sans-serif, system-ui, sans-serif">${esc(fit(box.label, 28))}</text>`)
    parts.push(`<text x="${x + 16}" y="${y + 55}" fill="#8ba3b8" font-size="10.5" font-family="ui-monospace, monospace">${esc(fit(box.sub, 34))}</text>`)
    if (box.candidate) parts.push(`<text x="${x + box.w - 12}" y="${y + box.h - 12}" fill="#fbbf24" fill-opacity="0.8" font-size="10" text-anchor="end" font-family="ui-monospace, monospace">候选动作</text>`)
  }
  parts.push('</svg>')
  return parts.join('\n')
}

const gallery = samples()
const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Venery 探索图 · 任务分组布局样例</title>
<style>
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #050b12; color: #d9e8f6; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width: 1680px; margin: 0 auto; padding: 28px 24px 80px; }
  h1 { font-size: 26px; letter-spacing: 0.04em; margin: 0 0 8px; color: #ecf9ff; }
  .intro { color: #9fb6c9; line-height: 1.75; max-width: 1180px; font-size: 14px; }
  .rules { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 10px; margin: 22px 0 30px; }
  .rule { background: #0a1521; border: 1px solid #152a3c; border-radius: 10px; padding: 12px 14px; font-size: 13px; color: #b7cbdc; }
  .rule strong { display: block; color: #67e8f9; margin-bottom: 4px; }
  .legend { display: flex; flex-wrap: wrap; gap: 14px; margin: 16px 0 28px; color: #9fb6c9; font-size: 12px; }
  .legend i { display: inline-block; width: 10px; height: 10px; border-radius: 3px; margin-right: 6px; vertical-align: middle; }
  section { margin: 34px 0 46px; }
  h2 { font-size: 18px; margin: 0 0 6px; color: #d8f3ff; }
  section p { color: #90a8bb; font-size: 13px; line-height: 1.7; margin: 0 0 14px; max-width: 1250px; }
  .canvas { overflow: auto; border: 1px solid #142839; border-radius: 12px; background: #060e17; padding: 14px; }
  .canvas svg { display: block; width: 100%; height: auto; }
  .toc a { color: #7dd3fc; text-decoration: none; margin-right: 16px; font-size: 13px; }
  .toc { margin: 8px 0 24px; }
  @media (max-width: 800px) { main { padding: 18px 12px 60px; } h1 { font-size: 21px; } }
</style>
</head>
<body>
<main>
  <h1>Venery 探索图 · 任务分组布局样例</h1>
  <p class="intro">这组图不是截图，而是用当前 <code>explorationLayout</code> 引擎直接生成的 SVG 示例。重点观察：任务节点形成骨架、产出节点自动挂到任务、连接线上有“产出”标记、任务层间距放大到 1.5 倍、产出根落在任务与下一任务的半程、候选动作位于父节点与下一层的半程。随机样例与真实布局使用同一个函数。</p>
  <div class="rules">
    <div class="rule"><strong>任务层间距 × 1.5</strong>列间距 540 → 810px；任务骨架保持从左到右。</div>
    <div class="rule"><strong>产出根在半程</strong>任务 1 的产出根 x = 任务 1 + 405px，落在任务 1 / 任务 2 中间。</div>
    <div class="rule"><strong>产出边</strong>任务 → 产出节点都带“产出”边；同一任务的产出节点纵向排成任务带。</div>
    <div class="rule"><strong>候选动作</strong>固定落在父节点与下一层的 50% 处，避免贴住父节点，也避免贴住下一层。</div>
  </div>
  <div class="legend">
    <span><i style="background:#22d3ee"></i>root</span>
    <span><i style="background:#a78bfa"></i>task</span>
    <span><i style="background:#34d399"></i>asset</span>
    <span><i style="background:#ef4444"></i>finding</span>
    <span><i style="background:#fbbf24"></i>候选动作</span>
    <span><i style="background:#67e8f9"></i>产出边</span>
  </div>
  <div class="toc">${gallery.map((sample) => `<a href="#${sample.id}">${esc(sample.title)}</a>`).join('')}</div>
  ${gallery.map((sample) => `<section id="${sample.id}" data-sample="${sample.id}">
    <h2>${esc(sample.title)}</h2>
    <p>${esc(sample.description)}</p>
    <div class="canvas">${renderSvg(sample)}</div>
  </section>`).join('\n')}
</main>
</body>
</html>`

const output = resolve(process.argv[2] ?? 'graph-samples.html')
writeFileSync(output, html)
console.log(`[graph-samples] wrote ${output} (${gallery.length} graphs, ${Math.round(html.length / 1024)} KiB)`)
