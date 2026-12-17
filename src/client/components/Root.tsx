import { h, Fragment, useEffect, useRef, useState, useSyncExternalStore } from '../react.js'
import type { ReactNode } from 'react'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { TopBar } from './TopBar.js'
import { TracePanel } from './TracePanel.js'
import { GraphStage } from './GraphStage.js'
import { RightPanel } from './RightPanel.js'
import { BottomDock } from './BottomDock.js'
import { SettingsDrawer } from './SettingsDrawer.js'
import { EntityDetailDrawer } from './EntityDetailDrawer.js'
import { AgentAuditPanel } from './AgentAuditPanel.js'
import { Button, Empty, Field, Modal, TextArea, TextInput } from './ui.js'

export interface RootProps {
  store: UiStore
  t: Translator
}

type DialogKind = 'none' | 'create' | 'scope' | 'delete'
type ResizeSide = 'left' | 'right'
type LayoutMode = 'wide' | 'medium' | 'compact'

interface MainLayout {
  left: number
  right: number
  dock: number
}

const DEFAULT_LAYOUT: MainLayout = { left: 288, right: 344, dock: 252 }
const MIN_LEFT = 240
const MAX_LEFT = 560
const MIN_RIGHT = 300
const MAX_RIGHT = 640
const MIN_CENTER = 440
const MIN_DOCK = 180
const SPLITTER_SIZE = 6
const MAIN_PADDING = 8

function loadLayout(): MainLayout {
  try {
    const raw = window.localStorage.getItem('venery.layout.v3')
    if (raw === null) return { ...DEFAULT_LAYOUT }
    const parsed = JSON.parse(raw) as Partial<MainLayout>
    return {
      left: clamp(Number(parsed.left) || DEFAULT_LAYOUT.left, MIN_LEFT, MAX_LEFT),
      right: clamp(Number(parsed.right) || DEFAULT_LAYOUT.right, MIN_RIGHT, MAX_RIGHT),
      dock: clamp(Number(parsed.dock) || DEFAULT_LAYOUT.dock, MIN_DOCK, 620),
    }
  } catch {
    return { ...DEFAULT_LAYOUT }
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function saveLayout(layout: MainLayout): void {
  try {
    window.localStorage.setItem('venery.layout.v3', JSON.stringify(layout))
  } catch {
    // Layout persistence is best-effort.
  }
}

export function Root({ store, t }: RootProps): ReactNode {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const [dialog, setDialog] = useState<DialogKind>('none')
  const [auditOpen, setAuditOpen] = useState(false)
  const [layout, setLayout] = useState<MainLayout>(() => loadLayout())
  const dragRef = useRef<{ side: ResizeSide; startX: number; left: number; right: number } | null>(null)
  const dockDragRef = useRef<{ startY: number; dock: number } | null>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const mainRef = useRef<HTMLDivElement>(null)
  const layoutRef = useRef(layout)
  const [rootSize, setRootSize] = useState({ width: 1440, height: 900 })
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)
  layoutRef.current = layout
  const layoutMode: LayoutMode = rootSize.width >= 1180 ? 'wide' : rootSize.width >= 900 ? 'medium' : 'compact'
  useEffect(() => {
    if (layoutMode === 'wide') { setLeftOpen(false); setRightOpen(false) }
  }, [layoutMode])

  const persist = (next: MainLayout, save = true): void => {
    setLayout(next)
    layoutRef.current = next
    if (save) saveLayout(next)
  }

  useEffect(() => {
    const element = rootRef.current
    if (element === null) return
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0]
      if (entry === undefined) return
      setRootSize({ width: entry.contentRect.width, height: entry.contentRect.height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (rootSize.width <= 0) return
    const usable = rootSize.width - MAIN_PADDING * 2 - SPLITTER_SIZE * 2
    const maxLeft = Math.min(MAX_LEFT, usable - layout.right - MIN_CENTER)
    const maxRight = Math.min(MAX_RIGHT, usable - layout.left - MIN_CENTER)
    const next = { ...layout, left: clamp(layout.left, MIN_LEFT, Math.max(MIN_LEFT, maxLeft)), right: clamp(layout.right, MIN_RIGHT, Math.max(MIN_RIGHT, maxRight)) }
    if (next.left !== layout.left || next.right !== layout.right) persist(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rootSize.width])

  const startResize = (side: ResizeSide, event: { clientX: number; pointerId?: number; currentTarget?: EventTarget; preventDefault: () => void }): void => {
    event.preventDefault()
    const main = mainRef.current
    if (main === null) return
    const rect = main.getBoundingClientRect()
    const usable = rect.width - MAIN_PADDING * 2 - SPLITTER_SIZE * 2
    const startX = event.clientX
    const startLeft = layout.left
    const startRight = layout.right
    const pointerId = event.pointerId
    const handle = event.currentTarget as HTMLElement | undefined
    if (pointerId !== undefined) handle?.setPointerCapture?.(pointerId)
    document.body.classList.add('v-is-resizing')
    document.body.style.cursor = 'col-resize'
    let frame = 0
    let pending: MainLayout | null = null
    const apply = (): void => {
      frame = 0
      if (pending !== null) { persist(pending, false); pending = null }
    }
    const move = (moveEvent: PointerEvent): void => {
      if (pointerId !== undefined && moveEvent.pointerId !== pointerId) return
      const dx = moveEvent.clientX - startX
      const base = layoutRef.current ?? DEFAULT_LAYOUT
      if (side === 'left') {
        const maxLeft = Math.min(MAX_LEFT, usable - startRight - MIN_CENTER)
        pending = { left: clamp(startLeft + dx, MIN_LEFT, Math.max(MIN_LEFT, maxLeft)), right: base.right, dock: base.dock }
      } else {
        const maxRight = Math.min(MAX_RIGHT, usable - startLeft - MIN_CENTER)
        pending = { left: base.left, right: clamp(startRight - dx, MIN_RIGHT, Math.max(MIN_RIGHT, maxRight)), dock: base.dock }
      }
      if (frame === 0) frame = window.requestAnimationFrame(apply)
    }
    const finish = (): void => {
      if (pointerId !== undefined) handle?.releasePointerCapture?.(pointerId)
      document.body.classList.remove('v-is-resizing')
      document.body.style.cursor = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      if (frame !== 0) window.cancelAnimationFrame(frame)
      if (pending !== null) persist(pending)
      else saveLayout(layoutRef.current ?? DEFAULT_LAYOUT)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }

  const startDockResize = (event: { clientY: number; pointerId?: number; currentTarget?: EventTarget; preventDefault: () => void }): void => {
    event.preventDefault()
    const startY = event.clientY
    const startDock = layout.dock
    const pointerId = event.pointerId
    const handle = event.currentTarget as HTMLElement | undefined
    if (pointerId !== undefined) handle?.setPointerCapture?.(pointerId)
    document.body.classList.add('v-is-resizing')
    document.body.style.cursor = 'row-resize'
    const maxDock = Math.max(MIN_DOCK, Math.min(Math.round(rootSize.height * 0.55), rootSize.height - 160))
    const move = (moveEvent: PointerEvent): void => {
      if (pointerId !== undefined && moveEvent.pointerId !== pointerId) return
      const base = layoutRef.current ?? DEFAULT_LAYOUT
      persist({ left: base.left, right: base.right, dock: clamp(startDock + (startY - moveEvent.clientY), MIN_DOCK, maxDock) }, false)
    }
    const finish = (): void => {
      if (pointerId !== undefined) handle?.releasePointerCapture?.(pointerId)
      document.body.classList.remove('v-is-resizing')
      document.body.style.cursor = ''
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', finish)
      window.removeEventListener('pointercancel', finish)
      saveLayout(layoutRef.current ?? DEFAULT_LAYOUT)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', finish)
    window.addEventListener('pointercancel', finish)
  }

  const resetLayout = (): void => persist({ ...DEFAULT_LAYOUT })

  useEffect(() => {
    void store.init()
    // The plugin owns the store lifetime; unmounting the panel only stops its own work.
    return () => undefined
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape' && auditOpen) setAuditOpen(false)
      if (event.key === 'Escape' && state.settingsOpen) store.closeSettings()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [state.settingsOpen, auditOpen])

  const banner = state.connection === 'offline'
    ? t('connection.offline')
    : state.connection === 'reconnecting'
      ? t('connection.reconnecting')
      : null
  const recovery = state.runtime.recovery
  const bootstrapBanner = state.mission?.status === 'bootstrapping'
    ? '环境初始化：第一个任务正在探测本机、DSH、Docker 沙箱、技能和工具。完成后参谋才能制定计划。'
    : null
  const recoveryBanner = recovery === undefined || recovery.marker !== 1
    ? null
    : recovery.phase === 'commander_check' || recovery.phase === 'commander_answered'
      ? '恢复检查：总指挥正在确认是否结束'
      : recovery.phase === 'meeting_pending'
        ? '恢复检查：准备召开全员大会'
        : recovery.phase === 'meeting_reports'
          ? '全员大会：专员汇报卡壳点'
          : recovery.phase === 'meeting_synthesis'
            ? '全员大会：参谋正在综合方案'
            : recovery.phase === 'meeting_decision'
              ? '全员大会：总指挥正在决策'
              : recovery.phase === 'waiting_human'
                ? '恢复已暂停，等待人类确认'
                : null

  const appearance = state.settings?.appearance
  const rootStyle = {
    ...(appearance === undefined ? {} : { '--v-accent': appearance.accent, '--v-accent-2': appearance.accent2 }),
    '--v-dock': `${layout.dock}px`,
  }
  return h('div', {
    ref: rootRef,
    className: 'venery-root',
    lang: 'zh-CN',
    style: rootStyle,
    'data-scanlines': appearance?.scanlines === false ? 'false' : 'true',
    'data-grid': appearance?.grid === false ? 'false' : 'true',
    'data-density': appearance?.density ?? 'normal',
    'data-follow-theme': appearance?.followTheme === true ? 'true' : 'false',
  },
    banner === null ? null : h('div', { className: 'v-banner', 'data-kind': state.connection === 'offline' ? 'error' : 'info', role: 'status' },
      h('span', null, banner),
      h('span', { className: 'v-spacer' }),
      state.connection === 'offline' ? h(Button, { label: t('common.retry'), variant: 'ghost', onClick: () => { void store.reloadSnapshot() } }) : null),
    recoveryBanner === null ? null : h('div', { className: 'v-banner', 'data-kind': 'info', role: 'status' },
      h('span', null, recoveryBanner),
      recovery !== undefined && recovery.meetingId !== null ? h('span', { className: 'v-muted' }, `会议 ${recovery.meetingId}`) : null),
    bootstrapBanner === null ? null : h('div', { className: 'v-banner', 'data-kind': 'info', role: 'status' }, h('span', null, bootstrapBanner)),
    h(TopBar, {
      state,
      store,
      t,
      onNewProject: () => setDialog('create'),
      onEditScope: () => setDialog('scope'),
      onDeleteProject: () => setDialog('delete'),
      auditOpen,
      onOpenAudit: () => setAuditOpen(true),
    }),
    state.lastError === null ? null : h('div', { className: 'v-error-box', role: 'alert' },
      `${state.lastError.code}: ${state.lastError.message}`,
      h('span', { className: 'v-spacer' }),
      h(Button, { label: t('common.retry'), variant: 'ghost', onClick: () => { void store.retryConnection() } }),
      h(Button, { label: '✕', variant: 'ghost', onClick: () => store.clearError() })),
    state.connection === 'empty' || state.project === null
      ? h(EmptyState, { store, t, onCreate: () => setDialog('create') })
      : h('div', {
        className: 'v-main',
        ref: mainRef,
        'data-layout': layoutMode,
        'data-fullscreen': state.fullscreen ? 'true' : 'false',
        style: {
          '--v-left': `${layout.left}px`,
          '--v-right': `${layout.right}px`,
          '--v-dock': `${layout.dock}px`,
        },
      },
      h(TracePanel, { state, store, t }),
      h(ResizeHandle, { orientation: 'vertical', label: '拖动调整轨迹栏宽度，双击重置', onStart: (e) => startResize('left', e), onReset: resetLayout }),
      h(GraphStage, { key: state.projectId ?? 'no-project', state, store, t }),
      h(ResizeHandle, { orientation: 'vertical', label: '拖动调整情报栏宽度，双击重置', onStart: (e) => startResize('right', e), onReset: resetLayout }),
      h(RightPanel, { state, store, t })),
    layoutMode === 'wide' || state.settingsOpen ? null : h('div', { className: 'v-layout-drawer-toggles' },
      h(Button, { label: '轨迹', size: 'sm', leadingIcon: null, onClick: () => setLeftOpen(true) }),
      h(Button, { label: '情报', size: 'sm', variant: 'primary', onClick: () => setRightOpen(true) })),
    leftOpen && layoutMode !== 'wide' ? h('div', { className: 'v-side-drawer-backdrop', onClick: () => setLeftOpen(false) },
      h('aside', { className: 'v-side-drawer left', onClick: (event: { stopPropagation: () => void }) => event.stopPropagation(), role: 'dialog', 'aria-label': '轨迹' },
        h(TracePanel, { state, store, t }))) : null,
    rightOpen && layoutMode !== 'wide' ? h('div', { className: 'v-side-drawer-backdrop', onClick: () => setRightOpen(false) },
      h('aside', { className: 'v-side-drawer right', onClick: (event: { stopPropagation: () => void }) => event.stopPropagation(), role: 'dialog', 'aria-label': '情报' },
        h(RightPanel, { state, store, t }))) : null,
    state.project === null ? null : h(Fragment, null,
      h(ResizeHandle, {
        orientation: 'horizontal',
        label: '拖动调整底部指挥台高度，双击重置',
        onStart: (e) => startDockResize(e),
        onReset: resetLayout,
      }),
      h(BottomDock, { state, store, t, height: layout.dock })),
    h('div', { className: 'v-frame', 'aria-hidden': 'true' },
      h('i', { className: 'v-frame-c tl' }),
      h('i', { className: 'v-frame-c tr' }),
      h('i', { className: 'v-frame-c bl' }),
      h('i', { className: 'v-frame-c br' })),
    h(SettingsDrawer, { state, store, t }),
    auditOpen ? h(AgentAuditPanel, { state, store, t, onClose: () => setAuditOpen(false) }) : null,
    state.selected !== null && state.selected.kind !== 'asset' && state.selected.kind !== 'edge'
      ? h(EntityDetailDrawer, { key: `${state.selected.kind}:${state.selected.id}`, state, store, t })
      : null,
    dialog === 'create' ? h(CreateDialog, { store, t, onClose: () => setDialog('none') }) : null,
    dialog === 'scope' ? h(ScopeDialog, { state, store, t, onClose: () => setDialog('none') }) : null,
    dialog === 'delete' ? h(DeleteDialog, { state, store, t, onClose: () => setDialog('none') }) : null,
    state.toast === null ? null : h('div', {
      className: 'v-toast',
      'data-kind': state.toast.kind,
      role: 'status',
      onClick: () => store.clearToast(),
    }, state.toast.text))
}

function EmptyState({ store, t, onCreate }: { store: UiStore; t: Translator; onCreate: () => void }): ReactNode {
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const busy = state.pending.has('project.create')
  const loading = state.connection === 'loading'
  return h('div', { style: { flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '32px' } },
    h('div', { style: { maxWidth: '520px', textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '12px', alignItems: 'center' } },
      loading ? null : h('div', { className: 'v-empty-radar', 'aria-hidden': 'true' }, h('span', null, '◎')),
      h('h2', { className: 'v-empty-title' }, loading ? t('common.loading') : t('empty.title')),
      loading ? null : h('p', { className: 'v-muted', style: { whiteSpace: 'pre-wrap' } }, t('empty.desc')),
      loading
        ? h('div', { className: 'v-progress' }, h('i', { style: { width: '40%' } }))
        : h('div', null,
          h(Button, {
            label: busy ? t('common.loading') : t('empty.create'),
            variant: 'primary',
            onClick: onCreate,
            state: { visible: true, enabled: !busy, loading: busy, disabledReason: busy ? t('common.loading') : null },
          }))))
}

function CreateDialog({ store, t, onClose }: { store: UiStore; t: Translator; onClose: () => void }): ReactNode {
  const [name, setName] = useState('')
  const [scope, setScope] = useState(() => store.getSnapshot().settings?.operator.defaultScope ?? '')
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const busy = state.pending.has('project.create')
  const submit = (): void => {
    const scopeText = scope.trim().length > 0 ? scope : name
    void store.createProject(name, scopeText).then((ok) => {
      if (ok) onClose()
    })
  }
  return h(Modal, {
    title: t('project.new'),
    onClose,
    actions: [
      h(Button, { key: 'cancel', label: t('common.cancel'), variant: 'ghost', onClick: onClose }),
      h(Button, {
        key: 'ok',
        label: t('common.confirm'),
        variant: 'primary',
        onClick: submit,
        state: { visible: true, enabled: name.trim().length > 0 && !busy, loading: busy, disabledReason: name.trim().length === 0 ? t('project.name') : busy ? t('common.loading') : null },
      }),
    ],
  },
  h(Field, { label: t('project.name') }, h(TextInput, { value: name, onChange: setName, autoFocus: true, ariaLabel: t('project.name') })),
  h(Field, { label: t('project.scopeHint') }, h(TextInput, { value: scope, onChange: setScope, placeholder: scope.length === 0 ? name : '', ariaLabel: t('project.scopeHint') })))
}

function ScopeDialog({ state, store, t, onClose }: { state: UiState; store: UiStore; t: Translator; onClose: () => void }): ReactNode {
  const [scope, setScope] = useState((state.mission?.scope ?? state.project?.scope ?? []).join(', '))
  const busy = state.pending.has('project.setScope')
  return h(Modal, {
    title: t('project.scope'),
    onClose,
    actions: [
      h(Button, { key: 'cancel', label: t('common.cancel'), variant: 'ghost', onClick: onClose }),
      h(Button, {
        key: 'ok',
        label: t('common.save'),
        variant: 'primary',
        onClick: () => { void store.setScope(scope).then((ok) => { if (ok) onClose() }) },
        state: { visible: true, enabled: scope.trim().length > 0 && !busy, loading: busy, disabledReason: busy ? t('common.loading') : null },
      }),
    ],
  },
  h('p', { className: 'v-muted' }, 'scope 只影响目标校验，不会修改已有资产；越界命令会被服务端拒绝。'),
  h(Field, { label: t('project.scopeHint') }, h(TextArea, { value: scope, onChange: setScope, rows: 3, ariaLabel: t('project.scopeHint') })))
}

function DeleteDialog({ state, store, t, onClose }: { state: UiState; store: UiStore; t: Translator; onClose: () => void }): ReactNode {
  const [confirm, setConfirm] = useState('')
  const name = state.project?.name ?? ''
  const busy = state.pending.has('project.delete')
  return h(Modal, {
    title: t('project.delete'),
    onClose,
    actions: [
      h(Button, { key: 'cancel', label: t('common.cancel'), variant: 'ghost', onClick: onClose }),
      h(Button, {
        key: 'ok',
        label: t('common.delete'),
        variant: 'danger',
        onClick: () => { void store.deleteProject(confirm).then((ok) => { if (ok) onClose() }) },
        state: { visible: true, enabled: confirm.trim().toLowerCase() === name.trim().toLowerCase() && name.length > 0 && !busy, loading: busy, disabledReason: confirm.trim().toLowerCase() !== name.trim().toLowerCase() ? t('project.deleteConfirm') : busy ? t('common.loading') : null },
      }),
    ],
  },
  h('p', { className: 'v-muted' }, t('project.deleteConfirm')),
  h(Field, { label: name }, h(TextInput, { value: confirm, onChange: setConfirm, autoFocus: true, ariaLabel: t('project.deleteConfirm') })))
}

function ResizeHandle({ orientation, label, onStart, onReset }: {
  orientation: 'vertical' | 'horizontal'
  label: string
  onStart: (event: { clientX: number; clientY: number; pointerId?: number; currentTarget?: EventTarget; preventDefault: () => void }) => void
  onReset: () => void
}): ReactNode {
  return h('div', {
    className: orientation === 'vertical' ? 'v-splitter' : 'v-splitter-h',
    role: 'separator',
    'aria-orientation': orientation,
    'aria-label': label,
    title: label,
    tabIndex: 0,
    onPointerDown: (event: React.PointerEvent<HTMLDivElement>) => onStart(event as unknown as { clientX: number; clientY: number; pointerId: number; currentTarget: EventTarget; preventDefault: () => void }),
    onDoubleClick: onReset,
    onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => {
      if (event.key === 'Home') {
        event.preventDefault()
        onReset()
      }
    },
  }, h('i', null))
}
