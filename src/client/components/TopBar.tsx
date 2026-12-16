import { h, useEffect, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import {
  selectDeleteProjectButton,
  selectExport,
  selectFullscreen,
  selectPauseButton,
  selectResumeButton,
  selectSettings,
} from '../store/selectors.js'
import { Button, Chip } from './ui.js'

export interface TopBarProps {
  state: UiState
  store: UiStore
  t: Translator
  onNewProject: () => void
  onEditScope: () => void
  onDeleteProject: () => void
  auditOpen: boolean
  onOpenAudit: () => void
}

function TopIcon({ name }: { name: 'plus' | 'edit' | 'trash' | 'full' | 'export' | 'pause' | 'play' | 'settings' | 'audit' }): ReactNode {
  const paths: Record<string, string> = {
    plus: 'M8 3v10M3 8h10',
    edit: 'M3 13l1-4 7-7 3 3-7 7-4 1z',
    trash: 'M3 5h10M6 5V3h4v2M5 5l1 9h4l1-9',
    full: 'M3 7V3h4M13 7V3H9M3 9v4h4M13 9v4H9',
    export: 'M8 3v8M5 8l3 3 3-3M3 13h10',
    pause: 'M6 4v8M10 4v8',
    play: 'M6 4l7 4-7 4z',
    settings: 'M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM8 2v2M8 12v2M2 8h2M12 8h2M3.8 3.8l1.4 1.4M10.8 10.8l1.4 1.4M12.2 3.8l-1.4 1.4M5.2 10.8l-1.4 1.4',
  }
  if (name === 'audit') return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, h('path', { d: 'M2 8s2.5-4 6-4 6 4 6 4-2.5 4-6 4S2 8 2 8z' }), h('circle', { cx: 8, cy: 8, r: 2 }))
  return h('svg', { width: 16, height: 16, viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.5, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }, h('path', { d: paths[name] ?? '' }))
}

export function TopBar({ state, store, t, onNewProject, onEditScope, onDeleteProject, auditOpen, onOpenAudit }: TopBarProps): ReactNode {
  const paused = state.runtime.status === 'paused'
  const projectOptions = state.projects.map((project) => ({ value: project.id, label: project.name }))
  return h('header', { className: 'v-top' },
    h('div', { className: 'v-brand' },
      h('div', { className: 'v-brand-mark', 'aria-hidden': 'true' }, h('span', null, 'V')),
      h('div', { className: 'v-brand-text' },
        h('strong', null, '狩猎'),
        h('span', null, '红队探索指挥舱 // DSH'))),
    h('div', { className: 'v-group', role: 'group', 'aria-label': t('project') },
      h('span', { className: 'v-label' }, t('project')),
      projectOptions.length === 0
        ? h('span', { className: 'v-chip' }, t('project.none'))
        : h('select', {
            className: 'v-select',
            style: { width: '190px' },
            value: state.projectId ?? '',
            title: state.project === null ? '尚未选择项目' : `授权范围：${state.project.scope.length === 0 ? '尚未设置' : state.project.scope.slice(0, 4).join('、')}`,
            'aria-label': t('project.pick'),
            onChange: (event: { target: { value: string } }) => { void store.selectProject(event.target.value) },
          }, projectOptions.map((option) => h('option', { key: option.value, value: option.value }, option.label))),
      h(Button, { label: t('project.new'), title: t('project.new'), onClick: onNewProject, variant: 'primary', leadingIcon: h(TopIcon, { name: 'plus' }), iconOnly: true }),
      h(Button, {
        label: t('project.scope'),
        title: t('project.scope'),
        leadingIcon: h(TopIcon, { name: 'edit' }),
        iconOnly: true,
        onClick: onEditScope,
        state: {
          visible: state.project !== null,
          enabled: state.project !== null,
          loading: false,
          disabledReason: state.project === null ? t('reason.noProject') : null,
        },
      }),
      h(Button, {
        label: t('project.delete'),
        title: t('project.delete'),
        leadingIcon: h(TopIcon, { name: 'trash' }),
        iconOnly: true,
        onClick: onDeleteProject,
        variant: 'danger',
        state: selectDeleteProjectButton(state, t),
      })),
    h('div', { className: 'v-group v-metrics', role: 'group', 'aria-label': t('situation.live') },
      h(Chip, { label: t('situation.assets'), value: state.counts.assets, title: '已登记的资产节点数量' }),
      h(Chip, { label: t('situation.edges'), value: state.counts.edges, title: '资产之间的关联关系数量' }),
      h(Chip, { label: t('situation.findings'), value: state.counts.findings, title: '已登记漏洞数量；只有 QA 验证通过的才可交付' }),
      h(Chip, { label: t('situation.commands'), value: state.counts.commands, title: '当前 Mission 记录的执行命令数量' }),
      h(Chip, { label: '任务', value: state.tasks.size, title: '当前 Mission 的任务总数' }),
      h(Chip, { label: '看板', value: state.board.length, title: '决策、发现、交接等协作记录数量' }),
      h('span', { className: 'v-chip', title: t('connection.online') },
        h('i', { className: 'v-dot', 'data-live': state.connection === 'ready' ? 'true' : 'false' }),
        state.connection === 'ready' ? t('situation.live') : t('connection.offline')),
    ),
    h('span', { className: 'v-spacer' }),
    h(Clock),
    h('div', { className: 'v-group v-actions', role: 'group', 'aria-label': '项目与视图操作' },
      h(Button, { label: t('view.assets'), onClick: () => store.setView('assets'), active: state.view === 'assets', variant: 'ghost' }),
      h(Button, { label: t('view.exploration'), onClick: () => store.setView('exploration'), active: state.view === 'exploration', variant: 'ghost' }),
      h(Button, { label: '审计', title: '角色审计：查看总指挥/参谋/QA/专员从创建到生命周期结束的完整上下文', leadingIcon: h(TopIcon, { name: 'audit' }), variant: 'ghost', active: auditOpen, onClick: onOpenAudit, auditTrigger: true, state: { visible: state.project !== null, enabled: state.project !== null, loading: false, disabledReason: null } }),
      h(Button, { label: t('view.fullscreen'), title: t('view.fullscreen'), leadingIcon: h(TopIcon, { name: 'full' }), iconOnly: true, onClick: () => store.setFullscreen(!state.fullscreen), state: selectFullscreen(state) }),
      h(Button, { label: t('view.export'), title: t('view.export'), leadingIcon: h(TopIcon, { name: 'export' }), iconOnly: true, onClick: () => { void store.exportGraph('json') }, state: selectExport(state) }),
      paused
        ? h(Button, { label: t('runtime.resume'), title: t('runtime.resume'), leadingIcon: h(TopIcon, { name: 'play' }), iconOnly: true, onClick: () => { void store.resumeTeam() }, state: selectResumeButton(state, t), variant: 'primary' })
         : h(Button, { label: t('runtime.pause'), title: t('runtime.pause'), leadingIcon: h(TopIcon, { name: 'pause' }), iconOnly: true, onClick: () => { void store.pauseTeam() }, state: selectPauseButton(state, t) }),
      h(Button, { label: t('settings'), title: t('settings'), leadingIcon: h(TopIcon, { name: 'settings' }), iconOnly: true, onClick: () => store.openSettings(), state: selectSettings(state) })))
}

function Clock(): ReactNode {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000)
    return () => window.clearInterval(timer)
  }, [])
  const text = now.toLocaleTimeString('zh-CN', { hour12: false })
  return h('span', { className: 'v-clock', title: '本机时间' }, text)
}
