import { h, Fragment, useEffect, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { BoardKind, FindingStatus } from '../../shared/entities.js'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { filteredBoard, filteredFindings, severityRank } from '../store/selectors.js'
import { Badge, Button, Empty, Field, Modal, TextArea, TextInput, statusText } from './ui.js'
import { resolveEntity } from '../display.js'
import { BOARD_KIND_LABEL, roleLabel } from '../labels.js'
import { humanTime } from '../display.js'

const SEVERITIES = ['all', 'critical', 'high', 'medium', 'low', 'info'] as const
const FINDING_STATUSES = ['all', 'open', 'verified', 'false-positive', 'fixed'] as const
const BOARD_KINDS: BoardKind[] = ['decision', 'fact', 'finding', 'technique', 'blocker', 'handoff', 'plan', 'question', 'answer', 'meeting', 'note']
const SEVERITY_LABEL: Record<string, string> = { critical: '严重', high: '高危', medium: '中危', low: '低危', info: '信息' }

export interface RightPanelProps {
  state: UiState
  store: UiStore
  t: Translator
}

export function RightPanel({ state, store, t }: RightPanelProps): ReactNode {
  const [top, setTop] = useState(() => {
    try {
      const raw = Number(window.localStorage.getItem('venery.right.split'))
      return Number.isFinite(raw) && raw >= 20 && raw <= 80 ? raw : 52
    } catch { return 52 }
  })
  const dragRef = useRef<{ startY: number; startPct: number; height: number } | null>(null)
  const persist = (value: number): void => {
    setTop(value)
    try { window.localStorage.setItem('venery.right.split', String(value)) } catch { /* best-effort */ }
  }
  const startResize = (event: { clientY: number; preventDefault: () => void; currentTarget: HTMLDivElement }): void => {
    event.preventDefault()
    const parent = event.currentTarget.parentElement
    const height = parent?.getBoundingClientRect().height ?? 600
    dragRef.current = { startY: event.clientY, startPct: top, height }
    const move = (moveEvent: PointerEvent): void => {
      const drag = dragRef.current
      if (drag === null) return
      const next = Math.max(20, Math.min(80, drag.startPct + ((moveEvent.clientY - drag.startY) / drag.height) * 100))
      persist(Math.round(next))
    }
    const up = (): void => {
      dragRef.current = null
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
  }
  return h('aside', { className: 'v-panel v-right', 'aria-label': '漏洞与看板' },
    h('div', { className: 'v-right-split' },
      h('div', { className: 'v-right-section', style: { height: `${top}%` } }, h(FindingsPanel, { state, store, t })),
      h('div', {
        className: 'v-right-splitter',
        role: 'separator',
        'aria-orientation': 'horizontal',
        'aria-label': '拖动调整漏洞/看板比例，双击复位',
        title: '拖动调整漏洞/看板比例，双击复位',
        onPointerDown: startResize,
        onDoubleClick: () => persist(52),
      }, h('i', null)),
      h('div', { className: 'v-right-section v-board-section', style: { flex: '1 1 0', minHeight: 0 } }, h(BoardPanel, { state, store, t }))))
}

function FindingsPanel({ state, store, t }: RightPanelProps): ReactNode {
  const findings = filteredFindings(state)
  return h(Fragment, null,
  h('div', { style: { display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 } },
    h('div', { className: 'v-panel-head v-finding-tools' },
      h('span', { className: 'v-board-label' }, `漏洞 ${findings.length}`),
      h('div', { className: 'v-inline' },
        h('select', {
          className: 'v-select',
          value: state.filters.severity,
          'aria-label': t('findings.severity'),
          title: t('findings.severity'),
          onChange: (event: { target: { value: string } }) => store.setFilters({ severity: event.target.value as typeof state.filters.severity }),
        }, SEVERITIES.map((severity) => h('option', { key: severity, value: severity }, severity === 'all' ? '全部严重度' : (SEVERITY_LABEL[severity] ?? severity)))),
        h('select', {
          className: 'v-select',
          value: state.filters.findingStatus,
          'aria-label': t('findings.status'),
          title: t('findings.status'),
          onChange: (event: { target: { value: string } }) => store.setFilters({ findingStatus: event.target.value as typeof state.filters.findingStatus }),
        }, FINDING_STATUSES.map((status) => h('option', { key: status, value: status }, status === 'all' ? '全部状态' : statusText(t, status)))))),
    h('div', { className: 'v-scroll' },
      findings.length === 0
        ? h(Empty, { text: t('findings.empty') })
        : h('div', { className: 'v-list' },
          findings.map((finding) => h('div', {
            key: finding.id,
            className: 'v-card',
            'data-clickable': 'true',
            role: 'button',
            tabIndex: 0,
            'aria-label': finding.title,
            onClick: () => store.select({ kind: 'finding', id: finding.id }),
            onKeyDown: (event: { key: string }) => {
              if (event.key === 'Enter') store.select({ kind: 'finding', id: finding.id })
            },
          },
          h('div', { className: 'v-card-head' },
            h(Badge, { text: SEVERITY_LABEL[finding.severity] ?? finding.severity, severity: finding.severity }),
            h('span', { className: 'v-card-title', style: { flex: 1 } }, finding.title),
            h(Badge, { text: statusText(t, finding.status), status: finding.status })),
          h('div', { className: 'v-card-context' },
            `影响资产：${finding.assetId.length === 0 ? '未绑定资产' : (state.assets.get(finding.assetId)?.value ?? '该关联对象已被删除')} · 类型：${finding.type}`),
          h('div', { className: 'v-card-meta' },
            finding.cve.length > 0 ? finding.cve : '无 CVE',
            ` · 证据 ${finding.commandIds.length} 条 · 更新于 ${humanTime(finding.updatedAt)}`),
          h('div', { className: 'v-detail-cta' }, '查看详情 →')))))),
  )
}

function BoardPanel({ state, store, t }: RightPanelProps): ReactNode {
  const entries = filteredBoard(state)
  const [kind, setKind] = useState<BoardKind>('decision')
  const [summary, setSummary] = useState('')
  const [detail, setDetail] = useState('')
  const [composeOpen, setComposeOpen] = useState(false)
  const [compactOpen, setCompactOpen] = useState(false)
  const [compactCount, setCompactCount] = useState('50')
  const canPost = summary.trim().length > 0
  const authorCounts = new Map<string, number>()
  for (const entry of state.board) authorCounts.set(entry.author.name, (authorCounts.get(entry.author.name) ?? 0) + 1)
  const authors = [...authorCounts.entries()].sort((a, b) => b[1] - a[1])

  const cards = entries.map((entry) => h('div', {
    key: entry.id,
    className: 'v-card v-board-card',
    'data-human': entry.author.kind === 'human' ? 'true' : 'false',
    'data-clickable': 'true',
    role: 'button',
    tabIndex: 0,
    onClick: () => store.select({ kind: 'board', id: entry.id }),
    onKeyDown: (event: { key: string }) => {
      if (event.key === 'Enter' || event.key === ' ') store.select({ kind: 'board', id: entry.id })
    },
  },
  h('div', { className: 'v-card-head' },
    h(Badge, { text: BOARD_KIND_LABEL[entry.kind] ?? entry.kind }),
    h('span', { className: 'v-card-title', style: { flex: 1 } }, entry.summary),
    entry.immutable ? h(Badge, { text: t('board.immutable') }) : null),
  h('div', { className: 'v-card-sub' }, `${entry.author.name}（${roleLabel(entry.author.kind)}） · ${humanTime(entry.createdAt)}`),
  entry.detail.length > 0 ? h('div', { className: 'v-board-preview' }, entry.detail) : null,
  h('div', { className: 'v-detail-cta' }, '查看详情 →'),
  (() => {
    const refs = [
      ...entry.refs.taskIds.map((id) => ({ kind: 'task' as const, id })),
      ...entry.refs.nodeIds.map((id) => ({ kind: 'asset' as const, id })),
      ...entry.refs.vulnIds.map((id) => ({ kind: 'finding' as const, id })),
      ...entry.refs.commandIds.map((id) => ({ kind: 'command' as const, id })),
    ].slice(0, 3)
    if (refs.length === 0) return null
    return h('div', { className: 'v-refs' }, refs.map((ref) => {
      const target = resolveEntity(state, ref.kind, ref.id)
      if (target === null) return h('span', { key: `${ref.kind}:${ref.id}`, className: 'v-ref' }, '该关联对象已被删除')
      return h('button', {
        key: `${ref.kind}:${ref.id}`, type: 'button', className: 'v-ref',
        onClick: (event: { stopPropagation: () => void }) => { event.stopPropagation(); store.select({ kind: ref.kind, id: ref.id }) },
      }, `${target.typeLabel}：${target.title}`)
    }))
  })()))

  const toolbar = h('div', { className: 'v-panel-head v-board-tools' },
    h('span', { className: 'v-board-label', title: '记录决策、发现、交接和会议结论' }, '看板'),
    h('select', {
      className: 'v-select v-board-kind',
      value: state.filters.boardKind,
      'aria-label': '看板类型',
      title: '按看板类型筛选',
      onChange: (event: { target: { value: string } }) => store.setFilters({ boardKind: event.target.value }),
    },
    h('option', { value: 'all' }, '全部类型'),
    BOARD_KINDS.map((value) => h('option', { key: value, value }, BOARD_KIND_LABEL[value] ?? value))),
    h('select', {
      className: 'v-select v-board-author',
      value: state.filters.boardAuthor,
      title: '按作者筛选',
      'aria-label': '按作者筛选',
      onChange: (event: { target: { value: string } }) => store.setFilters({ boardAuthor: event.target.value }),
    },
    h('option', { value: '' }, '全部作者'),
    authors.map(([name, count]) => h('option', { key: name, value: name }, `${name} · ${count}`))),
    h('span', { className: 'v-spacer' }),
    h(Button, {
      label: '压缩',
      variant: 'ghost',
      title: '手动压缩最早的 N 条 agent 看板记录；人类发言不参与',
      onClick: () => setCompactOpen(true),
      state: { visible: true, enabled: state.capabilities.includes('board.post'), loading: state.pending.has('board.compact'), disabledReason: state.capabilities.includes('board.post') ? null : t('reason.permission') },
    }),
    h(Button, {
      label: '写看板',
      variant: 'primary',
      onClick: () => setComposeOpen(true),
      state: { visible: true, enabled: true, loading: false, disabledReason: null },
    }))

  const list = h('div', { className: 'v-scroll' },
    entries.length === 0
      ? h(Empty, { text: t('board.empty') })
      : h('div', { className: 'v-list v-board-timeline' }, cards))

  const compact = compactOpen
    ? h(Modal, {
      title: '压缩看板记录',
      onClose: () => setCompactOpen(false),
      actions: [
        h(Button, { key: 'cancel', label: '取消', variant: 'ghost', onClick: () => setCompactOpen(false) }),
        h(Button, {
          key: 'ok', label: '确认压缩', variant: 'danger',
          onClick: () => {
            const count = Math.max(1, Math.min(500, Number.parseInt(compactCount, 10) || 50))
            void store.compactBoard(count).then(() => setCompactOpen(false))
          },
        }),
      ],
    },
    h('div', { className: 'v-board-compose' },
      h(Field, { label: '压缩条数' }, h(TextInput, { value: compactCount, onChange: setCompactCount, ariaLabel: '压缩条数' })),
      h('p', { className: 'v-muted' }, '只压缩最早的 agent 记录，人类发言不参与；操作会写入看板压缩摘要。')))
    : null

  const compose = composeOpen
    ? h(Modal, {
      title: '写看板',
      onClose: () => setComposeOpen(false),
      wide: true,
      actions: [
        h(Button, { key: 'cancel', label: t('common.cancel'), variant: 'ghost', onClick: () => setComposeOpen(false) }),
        h(Button, {
          key: 'send', label: t('board.post'), variant: 'primary',
          onClick: () => {
            void store.postBoard(kind, summary, detail).then((ok) => {
              if (!ok) return
              setSummary('')
              setDetail('')
              setComposeOpen(false)
            })
          },
          state: {
            visible: true, enabled: canPost, loading: state.pending.has('board.post'),
            disabledReason: canPost ? null : t('board.summary'),
          },
        }),
      ],
    },
    h('div', { className: 'v-board-compose' },
      h(Field, { label: '类型' },
        h('select', {
          className: 'v-select', value: kind,
          'aria-label': t('board.kind'),
          onChange: (event: { target: { value: string } }) => setKind(event.target.value as BoardKind),
        }, BOARD_KINDS.map((value) => h('option', { key: value, value }, BOARD_KIND_LABEL[value] ?? value)))),
      h(Field, { label: t('board.summary') },
        h(TextInput, { value: summary, onChange: setSummary, placeholder: t('board.summary'), ariaLabel: t('board.summary'), autoFocus: true })),
      h(Field, { label: t('board.detail') },
        h(TextArea, { value: detail, onChange: setDetail, placeholder: t('board.detail'), ariaLabel: t('board.detail'), rows: 7 }))))
    : null

  return h(Fragment, null,
    h('div', { style: { display: 'flex', flexDirection: 'column', minHeight: 0, flex: 1 } }, toolbar, list),
    compact,
    compose)
}
