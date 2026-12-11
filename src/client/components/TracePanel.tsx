import { h, Fragment, useCallback, useEffect, useMemo, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { TraceView } from '../../shared/entities.js'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { filteredTraces, formatTime } from '../store/selectors.js'
import { Empty, Modal } from './ui.js'
import { resolveEntity } from '../display.js'
import { REF_LABEL, TRACE_KIND_LABEL } from '../labels.js'

type KindFilter = 'all' | 'decision' | 'execution' | 'discovery' | 'qa' | 'exception'
const KINDS: KindFilter[] = ['all', 'decision', 'execution', 'discovery', 'qa', 'exception']
const DEFAULT_TRACE_LIMIT = 500
const ROW_H = 72
const ROW_OPEN_H = 178
const PAD_TOP = 16
const LANE_PALETTE = ['#22d3ee', '#e879f9', '#34d399', '#38bdf8', '#fbbf24', '#a78bfa', '#2dd4bf', '#a3e635', '#fb7185', '#94a3b8']

const ACTOR_COLOR: Record<string, string> = {
  human: '#e879f9', commander: '#22d3ee', staff: '#38bdf8', specialist: '#34d399', qa: '#fbbf24', system: '#94a3b8',
}
const KIND_COLOR: Record<string, string> = {
  decision: '#22d3ee', execution: '#38bdf8', discovery: '#fbbf24', qa: '#34d399', exception: '#fb7185', system: '#94a3b8',
}
const ACTOR_ORDER = ['human', 'commander', 'staff', 'specialist', 'qa', 'system']
const KIND_LABEL = TRACE_KIND_LABEL

export interface TracePanelProps {
  state: UiState
  store: UiStore
  t: Translator
}

interface RowLayout {
  trace: TraceView
  lane: number
  y: number
  height: number
  open: boolean
  burst: number | null
  live: boolean
}

export function TracePanel({ state, store, t }: TracePanelProps): ReactNode {
  const scrollRef = useRef<HTMLDivElement>(null)
  const [expanded, setExpanded] = useState<Record<string, boolean>>({})
  const [hiddenLanes, setHiddenLanes] = useState<Record<string, boolean>>({})
  const [follow, setFollow] = useState(true)
  const [scrollTop, setScrollTop] = useState(0)
  const [lanesCollapsed, setLanesCollapsed] = useState(() => {
    try { return window.localStorage.getItem('venery.lanes.collapsed') === '1' } catch { return false }
  })
  const [detailId, setDetailId] = useState<string | null>(null)
  const activeActors = useMemo(() => {
    const active = new Set<string>()
    const agentById = new Map([...state.agents.values()].map((agent) => [agent.id, agent]))
    for (const agent of state.agents.values()) {
      if (agent.status === 'running' || agent.currentTaskId !== null) active.add(`${agent.role}:${agent.name}`)
    }
    for (const task of state.tasks.values()) {
      if (task.status !== 'running' && task.status !== 'review') continue
      const owner = task.owner === null ? undefined : agentById.get(task.owner)
      if (owner !== undefined) active.add(`${owner.role}:${owner.name}`)
    }
    return active
  }, [state.agents, state.tasks])
  const traceLimit = state.settings?.appearance?.traceLimit ?? DEFAULT_TRACE_LIMIT
  const traces = useMemo(() => filteredTraces(state), [state])
  const visible = traces.slice(-traceLimit)

  const layout = useMemo(() => buildLayout(visible, expanded, hiddenLanes, activeActors), [visible, expanded, hiddenLanes, activeActors])
  const laneLabels = useMemo(() => buildLaneLabels(visible), [visible])
  const actors = [...new Set(state.traces.map((trace) => trace.actor.name))].sort()
  const totalHeight = layout.totalHeight
  const graphWidth = layout.graphWidth
  const latestId = visible[visible.length - 1]?.id

  const onScroll = useCallback(() => {
    const element = scrollRef.current
    if (element === null) return
    setScrollTop(element.scrollTop)
    setFollow(element.scrollHeight - element.scrollTop - element.clientHeight < 64)
  }, [])

  useEffect(() => {
    const element = scrollRef.current
    if (element !== null && follow) element.scrollTop = element.scrollHeight
  }, [layout.totalHeight, follow])

  const windowTop = scrollTop - 400
  const windowBottom = scrollTop + 1400
  const windowRows = layout.rows.filter((row) => row.y + row.height >= windowTop && row.y <= windowBottom)

  const head = h('div', { className: 'v-panel-head' },
    h('div', { className: 'v-panel-title' },
      h('span', { className: 'v-mod' }, '模块01'),
      h('span', null, t('trace.title')),
      h('span', { className: 'v-chip' }, `${traces.length} 条 · 最近${traceLimit}`)),
    h('div', { className: 'v-filters', role: 'group', 'aria-label': t('trace.all') },
      KINDS.map((kind) => h('button', {
        key: kind,
        type: 'button',
        className: 'v-filter',
        'data-active': state.filters.traceKind === kind ? 'true' : 'false',
        'aria-pressed': state.filters.traceKind === kind,
        title: t(`trace.${kind}` as never),
        onClick: () => store.setFilters({ traceKind: kind }),
      }, t(`trace.${kind}` as never)))),
    h('div', { className: 'v-inline' },
      h('select', {
        className: 'v-select',
        style: { width: '108px' },
        value: state.filters.traceActor,
        'aria-label': t('trace.actor'),
        title: t('trace.actor'),
        onChange: (event: { target: { value: string } }) => store.setFilters({ traceActor: event.target.value }),
      },
      h('option', { value: '' }, t('trace.actor')),
      actors.map((actor) => h('option', { key: actor, value: actor }, actor))),
      h('label', { className: 'v-chip', title: '隐藏下方角色泳道图例，节省纵向空间；轨迹本身仍保留' },
        h('input', {
          type: 'checkbox',
          checked: lanesCollapsed,
          'aria-label': '隐藏角色',
          onChange: (event: { target: { checked: boolean } }) => {
            setLanesCollapsed(event.target.checked)
            try { window.localStorage.setItem('venery.lanes.collapsed', event.target.checked ? '1' : '0') } catch { /* best-effort */ }
          },
        }),
        '隐藏角色')),
    lanesCollapsed ? null : h('div', { className: 'v-lane-legend', 'aria-label': 'lanes' },
      laneLabels.map((lane) => h('button', {
        key: lane.key,
        type: 'button',
        className: 'v-lane-chip',
        'data-off': hiddenLanes[lane.key] === true ? 'true' : 'false',
        'data-live': activeActors.has(lane.key) ? 'true' : 'false',
        title: `${lane.count} 条轨迹${activeActors.has(lane.key) ? ' · 运行中' : ''} · 点击隐藏/显示泳道`,
        onClick: () => setHiddenLanes({ ...hiddenLanes, [lane.key]: hiddenLanes[lane.key] !== true }),
      },
      h('i', { style: { background: lane.color } }),
      h('span', null, lane.name),
      h('em', null, lane.count)))))

  const body = traces.length === 0 || layout.rows.length === 0
    ? h(Empty, { text: t('trace.empty') })
    : h('div', { className: 'v-trace-graph', style: { height: `${totalHeight}px` } },
      h('svg', {
        className: 'v-trace-svg',
        width: graphWidth,
        height: totalHeight,
        viewBox: `0 0 ${graphWidth} ${totalHeight}`,
        'aria-hidden': 'true',
      },
      h('defs', null,
        h('filter', { id: 'v-trace-glow', x: '-80%', y: '-80%', width: '260%', height: '260%' },
          h('feGaussianBlur', { stdDeviation: '2.6', result: 'blur' }),
          h('feMerge', null, h('feMergeNode', { in: 'blur' }), h('feMergeNode', { in: 'source' })))),
      layout.bursts.map((burst, index) => h('g', { key: `burst-${index}` },
        h('rect', {
          x: 3,
          y: burst.top,
          width: graphWidth - 6,
          height: burst.height,
          rx: 5,
          fill: 'rgba(34,211,238,0.045)',
          stroke: 'rgba(34,211,238,0.2)',
          strokeWidth: 1,
          strokeDasharray: '6 4',
        }),
        h('text', { x: 6, y: burst.top + 10, fontSize: 10, fill: 'rgba(103,232,249,0.9)' }, `⇄${burst.actors}`))),
      layout.links.map((link, index) => link.kind === 'lane'
        ? h('line', {
            key: `l-${index}`,
            x1: link.x1, y1: link.y1, x2: link.x2, y2: link.y2,
            stroke: link.color, strokeWidth: 2, strokeOpacity: 0.42, strokeLinecap: 'round',
          })
        : h('path', {
            key: `c-${index}`,
            d: `M ${link.x1} ${link.y1} C ${link.x1} ${(link.y1 + link.y2) / 2}, ${link.x2} ${(link.y1 + link.y2) / 2}, ${link.x2} ${link.y2}`,
            fill: 'none', stroke: link.color, strokeWidth: 1.4, strokeOpacity: 0.5, strokeDasharray: '4 4',
          })),
      windowRows.map((row) => {
        const color = ACTOR_COLOR[row.trace.actor.kind] ?? LANE_PALETTE[row.lane % LANE_PALETTE.length] ?? '#94a3b8'
        const x = layout.laneX(row.lane)
        const latest = row.trace.id === latestId
        return h('g', { key: row.trace.id, filter: latest ? 'url(#v-trace-glow)' : undefined },
          row.live ? h('circle', { className: 'v-trace-pulse', cx: x, cy: row.y + ROW_H / 2, r: 7, fill: 'none', stroke: color, strokeWidth: 1.2, style: { color } }) : null,
          h('circle', { cx: x, cy: row.y + ROW_H / 2, r: 3.4, fill: '#050b12', stroke: color, strokeWidth: 1.5 }),
          h('circle', { cx: x, cy: row.y + ROW_H / 2, r: latest ? 2.4 : 1.6, fill: color }),
          latest ? h('circle', { cx: x, cy: row.y + ROW_H / 2, r: 7, fill: 'none', stroke: color, strokeOpacity: 0.4, strokeWidth: 1, strokeDasharray: '3 3' }) : null)
      })),
      windowRows.map((row) => h(TraceRow, {
        key: row.trace.id,
        row,
        state,
        store,
        graphWidth,
        open: row.open,
        latest: row.trace.id === latestId,
        onOpen: () => store.select({ kind: 'trace', id: row.trace.id }),
      })))

  const detail = detailId === null ? undefined : traces.find((trace) => trace.id === detailId)
  return h(Fragment, null,
  h('aside', { className: 'v-panel v-trace', 'aria-label': t('trace.title') },
    head,
    h('div', {
      className: 'v-scroll',
      ref: scrollRef,
      onScroll,
      role: 'list',
      'aria-label': t('trace.title'),
    }, body),
  follow ? null : h('button', {
    type: 'button', className: 'v-trace-latest',
    onClick: () => {
      setFollow(true)
      const element = scrollRef.current
      if (element !== null) element.scrollTop = element.scrollHeight
    },
  }, '↓ 回到最新')),
  detail === undefined ? null : h(Modal, {
    title: `${detail.kind} · ${formatTime(detail.ts)}`,
    onClose: () => setDetailId(null),
    wide: true,
    actions: [h('button', { key: 'close', type: 'button', className: 'v-btn', onClick: () => setDetailId(null) }, '关闭')],
  },
  h('div', { className: 'v-trace-modal-meta' },
    h('span', { style: { color: ACTOR_COLOR[detail.actor.kind] ?? '#94a3b8' } }, detail.actor.kind === 'system' ? '系统' : detail.actor.name),
    h('span', null, KIND_LABEL[detail.kind] ?? detail.kind),
    h('span', null, formatTime(detail.ts))),
  h('div', { className: 'v-trace-modal-title' }, detail.title),
  h('div', { className: 'v-trace-modal-detail' }, detail.detail),
  detail.refs === undefined ? null : h('div', { className: 'v-refs' }, ...refsOf(detail, state, store))))
}

function TraceRow({ row, state, store, graphWidth, open, latest, onOpen }: {
  row: RowLayout
  state: UiState
  store: UiStore
  graphWidth: number
  open: boolean
  latest: boolean
  onOpen: () => void
}): ReactNode {
  const trace = row.trace
  const displayActor = trace.actor.kind === 'system' ? '系统' : trace.actor.name
  const color = ACTOR_COLOR[trace.actor.kind] ?? '#94a3b8'
  const kindColor = KIND_COLOR[trace.kind] ?? '#94a3b8'
  return h('div', {
    className: 'v-trace-row',
    role: 'listitem',
    'data-open': open ? 'true' : 'false',
    'data-latest': latest ? 'true' : 'false',
    style: {
      position: 'absolute',
      top: `${row.y}px`,
      left: 0,
      right: 0,
      height: `${row.height}px`,
      paddingLeft: '12px',
      paddingRight: `${graphWidth + 8}px`,
      overflow: 'hidden',
      cursor: 'pointer',
    },
    onClick: onOpen,
  },
  h('div', { className: 'v-trace-top' },
    h('span', { className: 'v-trace-kind', 'data-kind': trace.kind, style: { color: kindColor, borderColor: `${kindColor}66` } }, KIND_LABEL[trace.kind] ?? trace.kind),
    h('span', { className: 'v-trace-actorline', style: { color } }, displayActor),
    h('span', null, formatTime(trace.ts)),
    ),
  h('div', { className: 'v-trace-title', title: trace.title }, trace.title),
  h('div', { className: 'v-trace-context' }, traceContext(trace, state)))
}

function traceContext(trace: TraceView, state: UiState): string {
  const parts: string[] = []
  if (trace.taskId !== undefined) {
    const task = state.tasks.get(trace.taskId)
    if (task !== undefined) parts.push(`关联任务「${task.title}」`)
  }
  const nodeId = trace.refs.nodeIds?.[0]
  if (nodeId !== undefined) {
    const asset = state.assets.get(nodeId)
    if (asset !== undefined) parts.push(`涉及资产：${asset.label || asset.value}${(trace.refs.nodeIds?.length ?? 0) > 1 ? ` 等 ${trace.refs.nodeIds?.length} 个` : ''}`)
  }
  const vulnId = trace.refs.vulnIds?.[0]
  if (vulnId !== undefined) {
    const finding = state.findings.get(vulnId)
    if (finding !== undefined) parts.push(`涉及漏洞：${finding.title}`)
  }
  if (trace.commandId !== undefined) {
    const command = state.commands?.get(trace.commandId)
    if (command !== undefined) parts.push(`执行记录：${command.purpose || command.command}`)
  }
  return parts.length > 0 ? parts.slice(0, 2).join(' · ') : '系统记录，无额外关联对象'
}

function refsOf(trace: TraceView, state: UiState, store: UiStore): ReactNode[] {
  const refs: ReactNode[] = []
  const add = (kind: 'task' | 'asset' | 'finding' | 'command' | 'edge', id: string): void => {
    const target = resolveEntity(state, kind, id)
    if (target === null) {
      refs.push(h('span', { key: `${kind}:${id}`, className: 'v-ref', 'data-deleted': 'true' }, '该关联对象已被删除'))
      return
    }
    refs.push(h('button', {
      key: `${kind}:${id}`,
      type: 'button',
      className: 'v-ref',
      title: `${target.typeLabel} · ${target.title}`,
      onClick: (event: { stopPropagation: () => void }) => {
        event.stopPropagation()
        store.select({ kind, id })
      },
    }, `${target.typeLabel}：${target.title}`))
  }
  if (trace.taskId !== undefined) add('task', trace.taskId)
  if (trace.commandId !== undefined) add('command', trace.commandId)
  for (const id of trace.refs.nodeIds ?? []) add('asset', id)
  for (const id of trace.refs.vulnIds ?? []) add('finding', id)
  for (const id of trace.refs.commandIds ?? []) add('command', id)
  for (const id of trace.refs.taskIds ?? []) add('task', id)
  return refs.slice(0, 6)
}

function laneKeyOf(trace: TraceView): string {
  const name = trace.actor.name.length > 0 ? trace.actor.name : trace.actor.kind
  return `${trace.actor.kind}:${name}`
}

function buildLaneLabels(traces: TraceView[]): Array<{ key: string; name: string; color: string; count: number }> {
  const order: string[] = []
  const counts = new Map<string, number>()
  for (const trace of traces) {
    const key = laneKeyOf(trace)
    if (!counts.has(key)) order.push(key)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  const rank = (key: string): number => {
    const kind = key.split(':')[0] ?? ''
    const index = ACTOR_ORDER.indexOf(kind)
    return index === -1 ? 99 : index
  }
  order.sort((a, b) => rank(a) - rank(b))
  const specialistNames = new Map<string, number>()
  return order.map((key, index) => {
    const [kind, name] = key.split(':')
    let color = ACTOR_COLOR[kind ?? ''] ?? LANE_PALETTE[index % LANE_PALETTE.length] ?? '#94a3b8'
    if ((kind === 'specialist' || kind === 'staff') && name !== undefined) {
      const slot = specialistNames.get(name) ?? specialistNames.size
      specialistNames.set(name, slot)
      color = LANE_PALETTE[(slot + 2) % LANE_PALETTE.length] ?? color
    }
    return { key, name: kind === 'system' ? '系统' : (name ?? kind ?? key), color, count: counts.get(key) ?? 0 }
  })
}

function buildLayout(traces: TraceView[], expanded: Record<string, boolean>, hidden: Record<string, boolean>, activeActors: ReadonlySet<string>): {
  rows: RowLayout[]
  links: Array<{ kind: 'lane' | 'cross'; x1: number; y1: number; x2: number; y2: number; color: string }>
  bursts: Array<{ top: number; height: number; actors: number }>
  laneX: (lane: number) => number
  graphWidth: number
  totalHeight: number
} {
  const laneLabels = buildLaneLabels(traces)
  const laneKeys = laneLabels.map((lane) => lane.key)
  const laneIndex = new Map(laneKeys.map((key, index) => [key, index]))
  const laneColor = new Map(laneLabels.map((lane) => [lane.key, lane.color]))
  const lanes = Math.max(1, laneKeys.length)
  const graphWidth = Math.min(124, Math.max(46, 18 + lanes * 14))
  const laneX = (lane: number): number => graphWidth - 14 - lane * 13
  const rows: RowLayout[] = []
  const hiddenLaneSet = new Set(laneKeys.filter((key) => hidden[key] === true))
  const visibleTraces = traces.filter((trace) => !hiddenLaneSet.has(laneKeyOf(trace)))
  const bursts: Array<{ top: number; height: number; actors: number }> = []
  let cursor = PAD_TOP
  let burstStart = 0
  let burstActors = new Set<string>()
  let burstTop = 0
  const flushBurst = (end: number): void => {
    if (burstActors.size >= 2 && end > burstStart) {
      bursts.push({ top: burstTop, height: Math.max(24, end - burstTop), actors: burstActors.size })
    }
  }
  for (let index = 0; index < visibleTraces.length; index++) {
    const trace = visibleTraces[index]
    if (trace === undefined) continue
    const open = expanded[trace.id] === true
    const height = open ? ROW_OPEN_H : ROW_H
    const previous = visibleTraces[index - 1]
    if (previous !== undefined && trace.ts - previous.ts > 5000) {
      flushBurst(cursor)
      burstStart = cursor
      burstTop = cursor
      burstActors = new Set()
    }
    if (burstActors.size === 0) burstTop = cursor
    burstActors.add(trace.actor.kind)
    rows.push({
      trace,
      lane: laneIndex.get(laneKeyOf(trace)) ?? 0,
      y: cursor,
      height,
      open,
      burst: null,
      live: false,
    })
    cursor += height
  }
  flushBurst(cursor)
  // Only the newest dot of an active lane pulses; idle lanes stay static.
  const lastLive = new Map<string, RowLayout>()
  for (const row of rows) lastLive.set(laneKeyOf(row.trace), row)
  for (const [key, row] of lastLive) if (activeActors.has(key)) row.live = true
  const links: Array<{ kind: 'lane' | 'cross'; x1: number; y1: number; x2: number; y2: number; color: string }> = []
  const previousByLane = new Map<number, { y: number }>()
  const taskOrigin = new Map<string, { lane: number; y: number }>()
  for (const row of rows) {
    const center = row.y + (row.open ? 28 : ROW_H / 2)
    const prev = previousByLane.get(row.lane)
    if (prev !== undefined) {
      links.push({
        kind: 'lane',
        x1: laneX(row.lane), y1: prev.y,
        x2: laneX(row.lane), y2: center,
        color: laneColor.get(laneKeyOf(row.trace)) ?? '#94a3b8',
      })
    }
    previousByLane.set(row.lane, { y: center })
    const taskIds = [row.trace.taskId, ...(row.trace.refs.taskIds ?? [])].filter((id): id is string => typeof id === 'string' && id.length > 0)
    for (const taskId of taskIds) {
      const origin = taskOrigin.get(taskId)
      if (origin !== undefined && origin.lane !== row.lane) {
        links.push({
          kind: 'cross',
          x1: laneX(origin.lane), y1: origin.y,
          x2: laneX(row.lane), y2: center,
          color: '#fbbf24',
        })
      }
      taskOrigin.set(taskId, { lane: row.lane, y: center })
    }
  }
  return { rows, links, bursts, laneX, graphWidth, totalHeight: cursor + PAD_TOP }
}
