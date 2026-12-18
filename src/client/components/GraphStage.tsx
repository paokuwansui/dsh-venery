import { h, useCallback, useEffect, useMemo, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'

import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { GraphCanvas, type GraphSnapshot, type GraphStats } from '../graph/canvas-renderer.js'
import { Button, Empty, TextInput } from './ui.js'
import { actionText, resolveEntity } from '../display.js'
import { ASSET_ICON, ASSET_KIND_COLOR, EXPLORATION_STATUS_COLOR, SEVERITY_LABEL, TASK_STATUS_LABEL, TERMINATION_LABEL, assetKindLabel, explorationStatusLabel, roleLabel } from '../labels.js'

export interface GraphStageProps {
  state: UiState
  store: UiStore
  t: Translator
}

interface ContextMenuState {
  kind: 'asset' | 'edge'
  id: string
  x: number
  y: number
}

const ASSET_KINDS = ['all', 'root', 'domain', 'ip', 'cidr', 'service', 'url', 'endpoint', 'tech', 'cert', 'asset']
const EDGE_STATUSES = ['all', 'candidate', 'active', 'known', 'dead', 'blocked']

export function GraphStage({ state, store, t }: GraphStageProps): ReactNode {
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const rendererRef = useRef<GraphCanvas | null>(null)
  const [labels, setLabels] = useState(() => store.getSnapshot().settings?.appearance?.labels ?? true)
  const [showCandidates, setShowCandidates] = useState(false)
  const [legendPos, setLegendPos] = useState<{ x: number; y: number } | null>(() => {
    try {
      const raw = window.localStorage.getItem(`venery.legend.pos.v2.${store.getSnapshot().projectId ?? ''}`)
      const parsed = raw === null ? null : JSON.parse(raw) as { x?: number; y?: number }
      return parsed !== null && typeof parsed.x === 'number' && typeof parsed.y === 'number' ? { x: parsed.x, y: parsed.y } : null
    } catch { return null }
  })
  const legendPosRef = useRef<{ x: number; y: number } | null>(null)
  const legendDragRef = useRef<{ dx: number; dy: number; moved: boolean } | null>(null)
  const legendDraggedRef = useRef(false)
  const [legendCollapsed, setLegendCollapsed] = useState<boolean>(() => {
    try { return window.localStorage.getItem('venery.legend.collapsed') === '1' } catch { return false }
  })
  const [showArchived, setShowArchived] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(() => {
    try {
      const raw = window.localStorage.getItem(`venery.fold.${store.getSnapshot().projectId ?? ''}`)
      return new Set(raw === null ? [] : JSON.parse(raw) as string[])
    } catch { return new Set() }
  })
  const [highlightKind, setHighlightKind] = useState<string | null>(() => {
    try { return window.localStorage.getItem(`venery.highlight.${store.getSnapshot().projectId ?? ''}.${store.getSnapshot().view}`) } catch { return null }
  })
  const [stats, setStats] = useState<GraphStats>({ mode: 'assets', nodes: 0, realNodes: 0, candidateCards: 0, edges: 0, alpha: 0, candidateActions: 0, activeActions: 0, knownActions: 0, deadActions: 0, blockedActions: 0, frontier: 0, findings: 0, affectedAssets: 0, unboundFindings: 0 })
  const [menu, setMenu] = useState<ContextMenuState | null>(null)
  const fittedRef = useRef(false)
  const lastViewRef = useRef<string | null>(null)
  const projectIdRef = useRef<string | null>(state.projectId)
  const pendingSnapshotRef = useRef<GraphSnapshot | null>(null)
  const lastAssetCountRef = useRef<number>(0)
  const previousViewRef = useRef(state.view)

  useEffect(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (canvas === null || container === null) return
    projectIdRef.current = state.projectId
    const renderer = new GraphCanvas(canvas, {
      onSelect: (kind, id) => {
        store.select(kind === 'edge' ? { kind: 'edge', id } : { kind: 'asset', id })
        setMenu(null)
      },
      onClear: () => {
        const selected = store.getSnapshot().selected
        if (selected?.kind === 'asset' || selected?.kind === 'edge') store.select(null)
        setMenu(null)
      },
      onContextMenu: (kind, id, x, y) => {
        setMenu({ kind, id, x, y })
        store.select(kind === 'edge' ? { kind: 'edge', id } : { kind: 'asset', id })
      },
      onStats: (next) => setStats(next),
    })
    rendererRef.current = renderer
    try {
      const key = `venery.graph.${state.projectId ?? ''}.${store.getSnapshot().view}`
      const raw = window.localStorage.getItem(key)
      if (raw !== null) pendingSnapshotRef.current = JSON.parse(raw) as GraphSnapshot
    } catch {
      // Best-effort view restore.
    }
    const observer = new ResizeObserver(() => {
      const rect = container.getBoundingClientRect()
      renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1)
    })
    observer.observe(container)
    const rect = container.getBoundingClientRect()
    renderer.resize(rect.width, rect.height, window.devicePixelRatio || 1)
    return () => {
      try {
        const snapshot = renderer.snapshot()
        const view = snapshot.mode
        window.localStorage.setItem(`venery.graph.${projectIdRef.current ?? ''}.${view}`, JSON.stringify(snapshot))
      } catch {
        // Best-effort view persistence.
      }
      observer.disconnect()
      renderer.dispose()
      rendererRef.current = null
    }
  }, [state.projectId])

  const hiddenIds = useMemo(() => {
    const hidden = new Set<string>()
    if (collapsed.size === 0) return hidden
    const outgoing = new Map<string, string[]>()
    for (const edge of state.edges.values()) {
      const list = outgoing.get(edge.from) ?? []
      list.push(edge.to)
      outgoing.set(edge.from, list)
    }
    for (const folded of collapsed) {
      const queue = [...(outgoing.get(folded) ?? [])]
      while (queue.length > 0) {
        const id = queue.shift()
        if (id === undefined || hidden.has(id)) continue
        hidden.add(id)
        queue.push(...(outgoing.get(id) ?? []))
      }
    }
    return hidden
  }, [collapsed, state.edges])
  const visibleAssets = useMemo(() => [...state.assets.values()].filter((asset) => !hiddenIds.has(asset.id) && (showArchived || asset.archived !== true)), [state.assets, hiddenIds, showArchived])
  const visibleEdges = useMemo(() => {
    const ids = new Set(visibleAssets.map((asset) => asset.id))
    return [...state.edges.values()].filter((edge) => ids.has(edge.from) && ids.has(edge.to))
  }, [state.edges, visibleAssets])

  useEffect(() => {
    try { window.localStorage.setItem(`venery.fold.${state.projectId ?? ''}`, JSON.stringify([...collapsed])) } catch { /* best-effort */ }
  }, [collapsed, state.projectId])

  useEffect(() => {
    const renderer = rendererRef.current
    if (renderer === null) return
    renderer.setData({
      mode: state.view,
      assets: visibleAssets,
      edges: visibleEdges,
      exploration: state.exploration,
      assetKind: state.filters.assetKind,
      explorationStatus: state.filters.explorationStatus,
      search: state.filters.graphQuery,
      selectedId: state.selected?.id ?? null,
      highlightKind,
      foldedIds: [...collapsed],
      vulnAssetIds: [...new Set([...state.findings.values()].map((finding) => finding.assetId).filter((id) => id.length > 0))],
      vulnCounts: Object.fromEntries([...state.findings.values()].reduce<Array<[string, number]>>((rows, finding) => {
        if (finding.assetId.length > 0) {
          const existing = rows.find(([id]) => id === finding.assetId)
          if (existing !== undefined) existing[1] += 1
          else rows.push([finding.assetId, 1])
        }
        return rows
      }, [])),
      findingCount: state.findings.size,
      unboundFindingCount: [...state.findings.values()].filter((finding) => finding.assetId.length === 0).length,
      maxInlineCandidates: showCandidates ? (state.settings?.exploration.maxInlineCandidatesPerNode ?? 5) : 0,
    })
    if (pendingSnapshotRef.current !== null && pendingSnapshotRef.current.mode === state.view) {
      if (renderer.restore(pendingSnapshotRef.current)) fittedRef.current = true
      pendingSnapshotRef.current = null
    }
    const hasData = state.view === 'assets' ? state.assets.size > 0 : state.exploration !== null && state.exploration.nodes.length > 0
    if (lastViewRef.current !== state.view) {
      lastViewRef.current = state.view
      fittedRef.current = false
    }
    if (hasData && !fittedRef.current) {
      fittedRef.current = true
      renderer.fit()
    } else if (state.view === 'assets' && (lastAssetCountRef.current ?? 0) > 0
      && state.assets.size > (lastAssetCountRef.current ?? 0) * 1.25 + 6) {
      renderer.fit()
    }
    if (state.view === 'assets') lastAssetCountRef.current = state.assets.size
  }, [state.view, visibleAssets, visibleEdges, state.exploration, state.filters.assetKind, state.filters.explorationStatus, state.filters.graphQuery, state.selected, state.seq, highlightKind, collapsed, showCandidates])

  useEffect(() => {
    const renderer = rendererRef.current
    if (renderer === null || state.view !== 'exploration') return
    renderer.fit()
  }, [showCandidates, state.view])

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(`venery.legend.pos.v2.${state.projectId ?? ''}`)
      const parsed = raw === null ? null : JSON.parse(raw) as { x?: number; y?: number }
      if (parsed !== null && typeof parsed.x === 'number' && typeof parsed.y === 'number') setLegendPos({ x: parsed.x, y: parsed.y })
      else setLegendPos(null)
      legendPosRef.current = parsed !== null && typeof parsed.x === 'number' && typeof parsed.y === 'number' ? { x: parsed.x, y: parsed.y } : null
    } catch { /* best-effort */ }
  }, [state.projectId])

  useEffect(() => {
    rendererRef.current?.setLabels(labels)
  }, [labels])

  useEffect(() => {
    try { window.localStorage.setItem('venery.legend.collapsed', legendCollapsed ? '1' : '0') } catch { /* best-effort */ }
  }, [legendCollapsed])

  useEffect(() => {
    if (state.selected?.kind !== 'asset') return
    const id = window.requestAnimationFrame(() => rendererRef.current?.ensureSelectedVisible())
    return () => window.cancelAnimationFrame(id)
  }, [state.selected, state.view])

  useEffect(() => {
    try {
      const key = `venery.highlight.${state.projectId ?? ''}.${state.view}`
      if (highlightKind === null) window.localStorage.removeItem(key)
      else window.localStorage.setItem(key, highlightKind)
    } catch {
      // Best-effort UI preference.
    }
  }, [highlightKind, state.projectId, state.view])

  useEffect(() => {
    try {
      setHighlightKind(window.localStorage.getItem(`venery.highlight.${state.projectId ?? ''}.${state.view}`))
    } catch {
      setHighlightKind(null)
    }
  }, [state.projectId, state.view])

  useEffect(() => {
    if (highlightKind === null) return
    if (state.view === 'assets') {
      if (highlightKind !== '__vuln__' && ![...state.assets.values()].some((asset) => asset.kind === highlightKind)) setHighlightKind(null)
    } else if (highlightKind !== 'action' && !(state.exploration?.nodes.some((node) => node.kind === highlightKind) ?? false)) {
      setHighlightKind(null)
    }
  }, [highlightKind, state.view, state.assets, state.exploration])

  useEffect(() => {
    if (previousViewRef.current === state.view) return
    previousViewRef.current = state.view
    const selected = store.getSnapshot().selected
    if (selected?.kind === 'asset' || selected?.kind === 'edge') store.select(null)
    setMenu(null)
  }, [state.view, store])

  useEffect(() => {
    const appearance = state.settings?.appearance
    if (appearance === undefined) return
    setLabels(appearance.labels)
    rendererRef.current?.setMinimap(appearance.minimap)
    rendererRef.current?.setAnimationMode(appearance.graphAnimation ?? 'full')
    rendererRef.current?.setEdgeFlowDots(appearance.edgeFlowDots ?? true)
  }, [state.settings?.appearance])

  useEffect(() => {
    const close = (): void => setMenu(null)
    window.addEventListener('click', close)
    window.addEventListener('scroll', close, true)
    return () => {
      window.removeEventListener('click', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [])

  const selected = state.selected
  const detail = selected === null || (selected.kind !== 'asset' && selected.kind !== 'edge')
    ? null
    : selected.kind === 'asset'
      ? h(AssetDetail, { state, store, t, id: selected.id })
      : h(EdgeDetail, { state, store, t, id: selected.id })
  const exploration = state.exploration
  const activeTasks = state.view === 'exploration'
    ? [...state.tasks.values()]
      .filter((task) => ['approved', 'ready', 'running', 'review'].includes(task.status))
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(0, 4)
    : []
  const frontier = exploration === null
    ? []
    : exploration.frontier
      .map((id) => exploration.edges.find((edge) => edge.id === id))
      .filter((edge): edge is NonNullable<typeof edge> => edge !== undefined)
      .sort((a, b) => b.utility - a.utility)
      .slice(0, 6)

  return h('section', { className: 'v-graph', 'aria-label': state.view === 'assets' ? t('view.assets') : t('view.exploration') },
    h('div', { className: 'v-toolbar' },
      h('div', { className: 'v-group' },
        h(Button, { label: t('graph.zoomIn'), title: t('graph.zoomIn'), leadingIcon: null, size: 'sm', disabled: stats.nodes === 0, disabledReason: '画布还没有节点，无法缩放', onClick: () => rendererRef.current?.zoom(1.2) }),
        h(Button, { label: t('graph.zoomOut'), title: t('graph.zoomOut'), size: 'sm', disabled: stats.nodes === 0, disabledReason: '画布还没有节点，无法缩放', onClick: () => rendererRef.current?.zoom(1 / 1.2) }),
        h(Button, { label: t('graph.fit'), title: t('graph.fit'), size: 'sm', disabled: stats.nodes === 0, disabledReason: '画布还没有节点，无法适配视图', onClick: () => rendererRef.current?.fit() }),
        h(Button, {
          label: '重新排布',
          title: '重新排布',
          size: 'sm',
          disabled: stats.nodes === 0,
          disabledReason: '画布还没有节点，无法重新排布',
          onClick: () => {
            rendererRef.current?.reheat()
            window.setTimeout(() => rendererRef.current?.fit(), 320)
          },
        }),
        h(Button, { label: t('graph.fullscreen'), title: t('graph.fullscreen'), size: 'sm', leadingIcon: null, onClick: () => store.setFullscreen(!state.fullscreen) })),
      h('div', { className: 'v-group', style: { flex: '1 1 200px', minWidth: '160px' } },
        h(TextInput, {
          value: state.filters.graphQuery,
          onChange: (value) => store.setFilters({ graphQuery: value }),
          placeholder: t('graph.search'),
          ariaLabel: t('graph.search'),
        })),
      state.view === 'assets'
        ? h('select', {
            className: 'v-select',
            style: { width: '128px' },
            value: state.filters.assetKind,
            title: t('graph.filterKind'),
            'aria-label': t('graph.filterKind'),
            onChange: (event: { target: { value: string } }) => store.setFilters({ assetKind: event.target.value }),
          }, ASSET_KINDS.map((kind) => h('option', { key: kind, value: kind }, kind === 'all' ? '全部类型' : assetKindLabel(kind))))
        : h('select', {
            className: 'v-select',
            style: { width: '128px' },
            value: state.filters.explorationStatus,
            title: t('graph.filterStatus'),
            'aria-label': t('graph.filterStatus'),
            onChange: (event: { target: { value: string } }) => {
            const value = event.target.value as typeof state.filters.explorationStatus
            store.setFilters({ explorationStatus: value })
            if (value !== 'all' && value !== 'known') setShowCandidates(true)
          },
          }, EDGE_STATUSES.map((status) => h('option', { key: status, value: status }, status === 'all' ? '全部状态' : explorationStatusLabel(status)))),
      h('label', { className: 'v-chip', title: t('graph.labels') },
        h('input', {
          type: 'checkbox',
          checked: labels,
          'aria-label': t('graph.labels'),
          onChange: (event: { target: { checked: boolean } }) => setLabels(event.target.checked),
        }),
        t('graph.labels')),
      state.view === 'exploration'
        ? h('label', { className: 'v-chip', title: '显示候选动作卡；关闭时仍可在前沿队列查看' },
          h('input', {
            type: 'checkbox',
            checked: showCandidates,
            'aria-label': '显示候选动作卡',
            onChange: (event: { target: { checked: boolean } }) => setShowCandidates(event.target.checked),
          }),
          '候选动作')
        : null,
      state.view === 'exploration'
        ? h(Button, {
            label: t('graph.dispatch'),
            title: exploration?.frontier.length === 0 ? '当前没有可执行的探索动作，请先发现新资产或批准计划。' : `${exploration?.frontier.length ?? 0} 条可执行探索动作`,
            onClick: () => { void store.explorationNext() },
            variant: 'primary',
            state: {
              visible: true,
              enabled: (exploration?.frontier.length ?? 0) > 0 && state.mission?.status === 'running' && state.runtime.status !== 'paused',
              loading: state.pending.has('exploration.next'),
              disabledReason: exploration?.frontier.length === 0 ? '当前没有可执行的探索动作，请先发现新资产或批准计划。' : state.runtime.status === 'paused' ? '团队已暂停，继续后才能派发任务。' : 'Mission 尚未运行，请先批准计划。',
            },
          })
        : null),
    h('div', { className: 'v-graph-body', ref: containerRef },
      h('div', { className: 'v-graph-sweep', 'aria-hidden': 'true' }),
      h('canvas', {
        className: 'v-canvas',
        ref: canvasRef,
        'aria-label': state.view === 'assets' ? t('view.assets') : t('view.exploration'),
        role: 'img',
        tabIndex: 0,
        onKeyDown: (event: { key: string; shiftKey?: boolean; preventDefault: () => void }) => {
          if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
            event.preventDefault()
            rendererRef.current?.selectRelative(1)
          } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
            event.preventDefault()
            rendererRef.current?.selectRelative(-1)
          } else if (event.key === 'ContextMenu' || (event.shiftKey === true && event.key === 'F10')) {
            if (rendererRef.current?.openContextForSelected() === true) event.preventDefault()
          }
        },
      }),
      (state.view === 'assets' ? state.assets.size === 0 : explorationEmpty(exploration))
        ? h('div', { className: 'v-graph-empty' }, h('strong', null, state.view === 'assets' ? '还没有登记资产' : '还没有探索节点'), h('span', null, state.view === 'assets' ? '信息收集专员执行 DNS、端口或指纹任务后，资产会出现在这里。' : '批准计划后，任务和可执行动作会出现在探索图中。'))
        : null,
      state.view === 'exploration' && (exploration !== null || activeTasks.length > 0)
        ? h('div', { className: 'v-graph-marquee', role: 'status', 'aria-label': '探索目标与当前任务' },
          h('div', { className: 'v-marquee-track' },
            h('span', { className: 'v-marquee-content' },
              h('span', { className: 'v-marquee-label' }, '探索目标'),
              h('span', null, exploration?.goal.text || '尚未设置探索目标'),
              exploration?.goal.status === 'reached' ? h('em', { className: 'v-marquee-state', 'data-tone': 'success' }, '已达成') : null,
              exploration?.goal.status === 'blocked' ? h('em', { className: 'v-marquee-state', 'data-tone': 'danger' }, '已阻断') : null,
              exploration?.termination !== null && exploration?.termination !== undefined ? h('span', { className: 'v-marquee-muted' }, `状态：${TERMINATION_LABEL[exploration.termination] ?? exploration.termination}`) : null,
              h('i', { className: 'v-marquee-sep' }),
              h('span', { className: 'v-marquee-label' }, '当前任务'),
              activeTasks.length === 0
                ? h('span', { className: 'v-marquee-muted' }, '暂无进行中的任务')
                : activeTasks.map((task) => h('span', { key: task.id, className: 'v-marquee-task' },
                  h('b', null, roleLabel(task.role)), task.title, h('em', null, TASK_STATUS_LABEL[task.status] ?? task.status)))),
            h('span', { className: 'v-marquee-content', 'aria-hidden': 'true' },
              h('span', { className: 'v-marquee-label' }, '探索目标'),
              h('span', null, exploration?.goal.text || '尚未设置探索目标'),
              exploration?.goal.status === 'reached' ? h('em', { className: 'v-marquee-state', 'data-tone': 'success' }, '已达成') : null,
              exploration?.goal.status === 'blocked' ? h('em', { className: 'v-marquee-state', 'data-tone': 'danger' }, '已阻断') : null,
              exploration?.termination !== null && exploration?.termination !== undefined ? h('span', { className: 'v-marquee-muted' }, `状态：${TERMINATION_LABEL[exploration.termination] ?? exploration.termination}`) : null,
              h('i', { className: 'v-marquee-sep' }),
              h('span', { className: 'v-marquee-label' }, '当前任务'),
              activeTasks.length === 0
                ? h('span', { className: 'v-marquee-muted' }, '暂无进行中的任务')
                : activeTasks.map((task) => h('span', { key: `dup-${task.id}`, className: 'v-marquee-task' },
                  h('b', null, roleLabel(task.role)), task.title, h('em', null, TASK_STATUS_LABEL[task.status] ?? task.status))))))
        : null,
      state.view === 'exploration' && frontier.length > 0 && detail === null
        ? h('div', { className: 'v-frontier', 'aria-label': 'frontier queue' },
          h('div', { className: 'v-frontier-head' }, '前沿队列 · 效用排序'),
          frontier.map((edge) => h('button', {
            key: edge.id,
            type: 'button',
            className: 'v-frontier-item',
            'data-active': state.selected?.id === edge.id ? 'true' : 'false',
            title: `${actionText(edge)}\n风险 ${edge.risk}/5 · 信息收益 ${edge.infoGain}/5 · 置信度 ${Math.round(edge.confidence * 100)}%`,
            onClick: () => store.select({ kind: 'edge', id: edge.id }),
          },
          h('span', { className: 'v-frontier-rank' }, edge.utility.toFixed(2)),
          h('span', { className: 'v-frontier-name' }, actionText(edge)),
          h('span', { className: 'v-frontier-bar' }, h('i', { style: { width: `${Math.round(Math.min(1, Math.max(0, (edge.utility + 0.6) / 1.2)) * 100)}%` } })),
          h('span', { className: 'v-frontier-risk', 'data-risk': edge.risk }, `风险${edge.risk}`))))
        : null,
      h('div', { className: 'v-graph-controls', role: 'group', 'aria-label': '画布控制' },
        h('button', { type: 'button', title: stats.nodes === 0 ? '画布还没有节点，无法缩放' : '放大', disabled: stats.nodes === 0, onClick: () => rendererRef.current?.zoom(1.2) }, '＋'),
        h('button', { type: 'button', title: stats.nodes === 0 ? '画布还没有节点，无法缩放' : '缩小', disabled: stats.nodes === 0, onClick: () => rendererRef.current?.zoom(1 / 1.2) }, '－'),
        h('button', { type: 'button', title: stats.nodes === 0 ? '画布还没有节点，无法适配视图' : '适配视图', disabled: stats.nodes === 0, onClick: () => rendererRef.current?.fit() }, '⤢'),
        h('button', { type: 'button', title: stats.nodes === 0 ? '画布还没有节点，无法重新排布' : '重新排布', disabled: stats.nodes === 0, onClick: () => { rendererRef.current?.reheat(); window.setTimeout(() => rendererRef.current?.fit(), 320) } }, '⟲'),
        collapsed.size > 0 ? h('button', { type: 'button', title: '展开全部折叠子树', onClick: () => setCollapsed(new Set()) }, '⊞') : null,
        state.view === 'assets' ? h('button', { type: 'button', title: showArchived ? '隐藏归档资产' : '显示归档资产', 'data-active': showArchived ? 'true' : 'false', onClick: () => setShowArchived(!showArchived) }, '▣') : null),
      h('div', {
        className: 'v-graph-legend-panel',
        'aria-label': '图例',
        'data-collapsed': legendCollapsed ? 'true' : 'false',
        style: legendPos === null ? { left: '12px', top: '46px' } : { left: `${legendPos.x}px`, top: `${legendPos.y}px`, right: 'auto', bottom: 'auto' },
      },
        h('div', {
          className: 'v-legend-head',
          onClick: () => {
            if (legendDraggedRef.current) { legendDraggedRef.current = false; return }
            setLegendCollapsed(!legendCollapsed)
          },
          onPointerDown: (event: { clientX: number; clientY: number; pointerId?: number; currentTarget?: EventTarget; preventDefault: () => void }) => {
            event.preventDefault()
            const rect = containerRef.current?.getBoundingClientRect()
            if (rect === undefined) return
            const handle = event.currentTarget as HTMLElement | undefined
            handle?.setPointerCapture?.(event.pointerId as number)
            const panelRect = handle?.getBoundingClientRect()
            legendDragRef.current = { dx: event.clientX - (panelRect?.left ?? rect.left + 12), dy: event.clientY - (panelRect?.top ?? rect.top + 46), moved: false }
            const move = (moveEvent: PointerEvent): void => {
              const drag = legendDragRef.current
              if (drag === null || rect === undefined) return
              const panel = handle
              const width = panel?.offsetWidth ?? 240
              const height = panel?.offsetHeight ?? 120
              const x = Math.max(4, Math.min(rect.width - width - 4, moveEvent.clientX - rect.left - drag.dx))
              const y = Math.max(4, Math.min(rect.height - height - 4, moveEvent.clientY - rect.top - drag.dy))
              if (Math.abs(moveEvent.clientX - event.clientX) + Math.abs(moveEvent.clientY - event.clientY) > 4) {
                drag.moved = true
                legendDraggedRef.current = true
              }
              legendPosRef.current = { x, y }
              setLegendPos({ x, y })
            }
            const up = (): void => {
              if (event.pointerId !== undefined) handle?.releasePointerCapture?.(event.pointerId)
              legendDragRef.current = null
              window.removeEventListener('pointermove', move)
              window.removeEventListener('pointerup', up)
              window.removeEventListener('pointercancel', up)
              if (legendPosRef.current !== null && legendDraggedRef.current) {
                try { window.localStorage.setItem(`venery.legend.pos.v2.${state.projectId ?? ''}`, JSON.stringify(legendPosRef.current)) } catch { /* best-effort */ }
              }
            }
            window.addEventListener('pointermove', move)
            window.addEventListener('pointerup', up)
            window.addEventListener('pointercancel', up)
          },
          role: 'button',
          title: legendCollapsed ? '展开图例' : '折叠图例',
        },
          h('span', null, '图例'),
          h('em', null, state.view === 'assets' ? '资产图谱 · 节点类型' : '探索图 · 节点 / 动作'),
          h('b', { className: 'v-legend-toggle' }, legendCollapsed ? '展开 ▸' : '折叠 ▾')),
        legendCollapsed ? null : h('div', { className: 'v-legend-body' },
          h('div', { className: 'v-legend-stats' }, state.view === 'assets'
            ? `资产 ${visibleAssets.length} · 关系 ${stats.edges} · 漏洞 ${stats.findings}（影响资产 ${stats.affectedAssets}，未绑定 ${stats.unboundFindings}）`
            : `真实节点 ${stats.realNodes} · 候选动作 ${stats.candidateActions} · 前沿 ${stats.frontier} · 执行中 ${stats.activeActions}`),
          h('div', { className: 'v-legend-types' },
            legendKinds(state).map((kind) => {
              const count = state.view === 'assets'
                ? visibleAssets.filter((asset) => asset.kind === kind).length
                : kind === 'action'
                  ? stats.candidateActions
                  : (state.exploration?.nodes ?? []).filter((node) => node.kind === kind).length
              return h('button', {
                type: 'button', className: 'v-legend-type', key: kind,
                'data-active': highlightKind === kind ? 'true' : 'false',
                title: `点击高亮/取消高亮该类节点（${count}）`,
                onClick: () => setHighlightKind(highlightKind === kind ? null : kind),
              },
              h('i', { style: { background: ASSET_KIND_COLOR[kind] ?? '#22d3ee' } }, ASSET_ICON[kind] ?? '◆'),
              kind === 'action' ? '候选动作' : assetKindLabel(kind),
              h('em', null, String(count)))
            }),
            state.view === 'assets'
              ? h('button', {
                type: 'button', className: 'v-legend-type', 'data-active': highlightKind === '__vuln__' ? 'true' : 'false',
                title: '高亮所有带漏洞的资产',
                onClick: () => setHighlightKind(highlightKind === '__vuln__' ? null : '__vuln__'),
              }, h('i', { style: { background: '#fb7185' } }, '◆'), '漏洞', h('em', null, String(state.findings.size)))
              : null),
          state.view === 'exploration'
            ? h('div', { className: 'v-legend-rels' },
              h('span', { className: 'v-legend-caption' }, '边 / 动作'),
              [['known', '已证实'], ['active', '执行中'], ['candidate', '候选'], ['dead', '死路'], ['blocked', '阻断']].map(([status, label]) => h('span', { key: status },
                h('b', { style: { background: EXPLORATION_STATUS_COLOR[status ?? ''] ?? '#94a3b8' } }),
                label)))
            : h('div', { className: 'v-legend-rels' },
              h('span', { className: 'v-legend-caption' }, '关系边'),
              h('span', null, h('b', { style: { background: '#38bdf8' } }), '资产关系'),
              h('span', { className: 'v-legend-note' }, `${stats.edges} 条资产关系`)))),
      detail === null ? null : h('div', {
        className: 'v-graph-inspector',
        role: 'dialog',
        'aria-label': state.selected?.kind === 'edge' ? '探索边详情' : '节点详情',
      },
      h('div', { className: 'v-graph-modal-head' },
        h('span', null, state.selected?.kind === 'edge' ? (state.view === 'assets' ? '资产关系 · 右上角' : '探索边详情 · 右上角') : '节点详情 · 右上角'),
        state.view === 'assets' && state.selected?.kind === 'asset'
          ? h(Button, {
            label: collapsed.has(state.selected.id) ? '展开' : '折叠子树',
            variant: 'ghost',
            title: '折叠/展开该节点的下游子树',
            onClick: () => {
              const next = new Set(collapsed)
              if (next.has(state.selected!.id)) next.delete(state.selected!.id)
              else next.add(state.selected!.id)
              setCollapsed(next)
            },
          })
          : null,
        state.view === 'assets' && collapsed.size > 0
          ? h(Button, { label: '全部展开', variant: 'ghost', onClick: () => setCollapsed(new Set()) })
          : null,
        state.view === 'assets' && state.selected?.kind === 'asset' && state.capabilities.includes('asset.delete')
          ? (() => {
            const asset = state.assets.get(state.selected.id)
            if (asset === undefined) return null
            return h(Button, {
              label: asset.archived === true ? '恢复' : '归档',
              variant: 'ghost',
              title: asset.archived === true ? '恢复资产到图中' : '归档资产并从默认图中隐藏',
              onClick: () => { void store.archiveAsset(asset.id, asset.archived !== true) },
            })
          })()
          : null,
        h(Button, { label: '✕', variant: 'ghost', title: '关闭', onClick: () => store.select(null) })),
      detail)),
    menu === null ? null : h('div', {
      className: 'v-context-menu',
      style: { left: `${Math.min(menu.x, window.innerWidth - 190)}px`, top: `${Math.min(menu.y, window.innerHeight - 220)}px` },
      role: 'menu',
      onClick: (event: { stopPropagation: () => void }) => event.stopPropagation(),
    },
    menu.kind === 'asset' ? AssetMenu({ state, store, t, id: menu.id }) : EdgeMenu({ state, store, t, id: menu.id })))
}

function legendKinds(state: UiState): string[] {
  const order = ['root', 'domain', 'ip', 'cidr', 'service', 'url', 'endpoint', 'tech', 'cert', 'finding', 'asset', 'task']
  if (state.view === 'assets') {
    const present = new Set<string>([...state.assets.values()].map((asset) => asset.kind))
    const kinds = order.filter((kind) => present.has(kind))
    return kinds.length > 0 ? kinds : ['root', 'domain', 'service', 'url', 'finding']
  }
  const present = new Set<string>((state.exploration?.nodes ?? []).map((node) => node.kind))
  const kinds = order.filter((kind) => present.has(kind))
  if ((state.exploration?.frontier.length ?? 0) > 0 || (state.exploration?.edges.some((edge) => edge.status === 'candidate')) === true) kinds.push('action')
  return kinds.length > 0 ? kinds : ['root', 'domain', 'service', 'url', 'finding', 'action']
}

function explorationEmpty(exploration: UiState['exploration']): boolean {
  return exploration === null || (exploration.nodes.length === 0 && exploration.edges.length === 0)
}

function AssetMenu({ state, store, t, id }: { state: UiState; store: UiStore; t: Translator; id: string }): ReactNode {
  const asset = state.assets.get(id)
  if (asset === undefined) return h('span', { className: 'v-muted' }, t('common.unknown'))
  return [
    h('button', { key: 'focus', type: 'button', role: 'menuitem', onClick: () => { store.select({ kind: 'asset', id }); store.clearToast() } }, t('graph.focus')),
    h('button', {
      key: 'copy',
      type: 'button',
      role: 'menuitem',
      onClick: () => {
        const clipboard = navigator.clipboard
        if (clipboard !== undefined) {
          void clipboard.writeText(asset.value).catch(() => undefined)
        }
      },
    }, `${t('common.copy')} ${asset.value.slice(0, 24)}`),
    h('button', {
      key: 'delete',
      type: 'button',
      role: 'menuitem',
      disabled: !state.capabilities.includes('asset.delete'),
      title: state.capabilities.includes('asset.delete') ? t('graph.delete') : t('reason.permission'),
      onClick: () => {
        void store.deleteAsset(id, 'human_deleted')
      },
    }, t('graph.delete')),
  ]
}

function EdgeMenu({ state, store, t, id }: { state: UiState; store: UiStore; t: Translator; id: string }): ReactNode {
  const edge = state.exploration?.edges.find((candidate) => candidate.id === id)
  if (edge === undefined) return h('span', { className: 'v-muted' }, t('common.unknown'))
  const terminal = edge.status === 'dead' || edge.status === 'blocked'
  const canMark = state.capabilities.includes('exploration.mark') && !terminal
  return [
    h('button', {
      key: 'dead', type: 'button', role: 'menuitem', disabled: !canMark,
      title: canMark ? t('graph.markDead') : t('reason.permission'),
      onClick: () => { void store.explorationMark(id, 'dead', 'human_marked_dead') },
    }, '标记为死路'),
    h('button', {
      key: 'blocked', type: 'button', role: 'menuitem', disabled: !canMark,
      title: canMark ? t('graph.markBlocked') : t('reason.permission'),
      onClick: () => { void store.explorationMark(id, 'blocked', 'human_marked_blocked') },
    }, '标记为阻断'),
  ]
}

function AssetDetail({ state, store, t, id }: { state: UiState; store: UiStore; t: Translator; id: string }): ReactNode {
  const asset = state.assets.get(id)
  if (asset === undefined) {
    const node = state.exploration?.nodes.find((candidate) => candidate.id === id)
    if (node === undefined) return null
    return h('div', { className: 'v-node-detail' },
      h('h4', null, node.label),
      h('dl', { className: 'v-kv' },
        h('dt', null, '类型'), h('dd', null, assetKindLabel(node.kind)),
        h('dt', null, '值'), h('dd', null, node.value),
        h('dt', null, '状态'), h('dd', null, explorationStatusLabel(node.status))))
  }
  const findings = [...state.findings.values()].filter((finding) => finding.assetId === asset.id)
  const edges = [...state.edges.values()].filter((edge) => edge.from === asset.id || edge.to === asset.id)
  return h('div', { className: 'v-node-detail', role: 'region', 'aria-label': t('graph.detail') },
    h('h4', null, asset.label.length > 0 ? asset.label : asset.value),
    h('dl', { className: 'v-kv' },
      h('dt', null, '类型'), h('dd', null, assetKindLabel(asset.kind)),
      h('dt', null, '值'), h('dd', null, asset.value),
      asset.ip === undefined ? null : h('dt', null, 'IP'),
      asset.ip === undefined ? null : h('dd', null, asset.ip),
      asset.port === undefined ? null : h('dt', null, '端口'),
      asset.port === undefined ? null : h('dd', null, `${asset.port}/${asset.proto ?? ''}`),
      asset.tech.length === 0 ? null : h('dt', null, '技术栈'),
      asset.tech.length === 0 ? null : h('dd', null, asset.tech.join(', ')),
      ),
    findings.length > 0 ? h('div', { style: { marginTop: '6px' } },
      h('div', { className: 'v-label' }, t('findings.title')),
      findings.slice(0, 4).map((finding) => h('button', {
        key: finding.id,
        type: 'button',
        className: 'v-ref',
        onClick: () => store.select({ kind: 'finding', id: finding.id }),
      }, `${SEVERITY_LABEL[finding.severity] ?? finding.severity} · ${finding.title}`))) : null,
    edges.length > 0 ? h('div', { style: { marginTop: '6px' } },
      h('div', { className: 'v-label' }, t('situation.edges')),
      h('div', { className: 'v-entity-refs' }, edges.slice(0, 5).map((edge) => {
        const target = resolveEntity(state, 'edge', edge.id)
        return h('button', { key: edge.id, type: 'button', className: 'v-ref', onClick: () => store.select({ kind: 'edge', id: edge.id }) }, target?.title ?? edge.label)
      }))) : null)
}

function EdgeDetail({ state, store, t, id }: { state: UiState; store: UiStore; t: Translator; id: string }): ReactNode {
  const edge = state.exploration?.edges.find((candidate) => candidate.id === id)
  if (edge === undefined) {
    const relation = state.edges.get(id)
    if (relation === undefined) return null
    return h('div', { className: 'v-node-detail', role: 'region', 'aria-label': '资产关系' },
      h('h4', null, relation.label.length > 0 ? relation.label : relation.type),
      h('dl', { className: 'v-kv' },
        h('dt', null, '关系'), h('dd', null, relation.label || relation.type),
        h('dt', null, '起点'), h('dd', null, state.assets.get(relation.from)?.label || state.assets.get(relation.from)?.value || '未知起点'),
        h('dt', null, '终点'), h('dd', null, state.assets.get(relation.to)?.label || state.assets.get(relation.to)?.value || '未知终点'),
        relation.commandId.length === 0 ? null : h('dt', null, '命令'),
        relation.commandId.length === 0 ? null : h('dd', null, resolveEntity(state, 'command', relation.commandId)?.title ?? '执行记录')))
  }
  const terminal = edge.status === 'dead' || edge.status === 'blocked'
  const canMark = state.capabilities.includes('exploration.mark') && !terminal
  const relatedTask = terminal
    ? [...state.tasks.values()].find((task) => task.explorationEdgeId === edge.id && (task.status === 'blocked' || task.status === 'failed'))
    : undefined
  return h('div', { className: 'v-node-detail', role: 'region', 'aria-label': '探索边详情' },
    h('h4', null, actionText(edge)),
    h('dl', { className: 'v-kv' },
      h('dt', null, '状态'), h('dd', null, explorationStatusLabel(edge.status)),
      h('dt', null, '起点'), h('dd', null, state.exploration?.nodes.find((node) => node.id === edge.from)?.label ?? '未知起点'),
      h('dt', null, '终点'), h('dd', null, state.exploration?.nodes.find((node) => node.id === edge.to)?.label ?? '待发现目标'),
      h('dt', null, '风险'), h('dd', null, `${edge.risk}/5`),
      h('dt', null, '效用'), h('dd', null, edge.utility.toFixed(2)),
      h('dt', null, '信息收益'), h('dd', null, `${edge.infoGain}/5`),
      h('dt', null, '置信度'), h('dd', null, `${Math.round(edge.confidence * 100)}%`),
      edge.note.length === 0 ? null : h('dt', null, '说明'),
      edge.note.length === 0 ? null : h('dd', { className: 'v-muted' }, edge.note),
      edge.commandIds.length === 0 ? null : h('dt', null, '命令'),
      edge.commandIds.length === 0 ? null : h('dd', null, edge.commandIds.map((commandId) => resolveEntity(state, 'command', commandId)?.title ?? commandId).join('、'))),
    h('div', { className: 'v-task-actions', style: { marginTop: '6px' } },
      relatedTask !== undefined && state.capabilities.includes('task.reopen')
        ? h(Button, { label: '重开关联任务', onClick: () => { void store.reopenTask(relatedTask.id, 'human_reopen_edge') }, variant: 'primary' })
        : null,
      h(Button, { label: '死路', onClick: () => { void store.explorationMark(id, 'dead', 'human_marked_dead') }, variant: 'ghost', disabled: !canMark, disabledReason: !canMark ? t('reason.permission') : null })))
}
