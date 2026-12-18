import { h, useEffect, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { AgentSpecView, ChatMessage, Task } from '../../shared/entities.js'
import type { UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import {
  openMeeting,
  reviewTasks,
  selectDispatchTask,
  selectQaAccept,
  selectQaReject,
  selectStopAgent,
  taskProgress,
  tasksSorted,
} from '../store/selectors.js'
import { Badge, Button, Empty, Field, TextArea, TextInput, statusText } from './ui.js'
import { roleLabel, TIER_LABEL } from '../labels.js'
import { SPECIALIST_ROLE_KEYS } from '../../shared/specialist-roles.js'
import { previewRoute, routeSummary } from '../model-routing-preview.js'
import { agentRoleDisplayLabel } from '../specialist-display.js'

export interface DockProps {
  state: UiState
  store: UiStore
  t: Translator
  height?: number
}

export function BottomDock({ state, store, t, height }: DockProps): ReactNode {
  const collapsible = state.dockCollapsed
  return h('section', {
    className: 'v-dock',
    'data-collapsed': collapsible ? 'true' : 'false',
    'aria-label': t('dock.chat'),
    style: collapsible ? undefined : (height === undefined ? undefined : { height: `${height}px` }),
  },
    h('div', { className: 'v-dock-head' },
      h('div', { className: 'v-tabs', role: 'tablist' },
        (['chat', 'tasks', 'team'] as const).map((tab) => h('button', {
          key: tab,
          type: 'button',
          role: 'tab',
          className: 'v-tab',
          'data-active': state.dockTab === tab ? 'true' : 'false',
          'aria-selected': state.dockTab === tab,
          onClick: () => store.setDockTab(tab),
        }, tab === 'chat' ? t('dock.chat') : tab === 'tasks' ? `${t('dock.tasks')} (${state.tasks.size})` : `${t('dock.team')} (${state.agents.size})`))),
      h('span', { className: 'v-spacer' }),
      h('span', { className: 'v-muted', style: { fontSize: '11px' } },
        `${t('tasks.stats')}：${taskProgress(state).passed}/${taskProgress(state).total} 已通过`),
      h(Button, {
        label: collapsible ? '▲' : '▼',
        variant: 'ghost',
        title: collapsible ? '展开' : '收起',
        onClick: () => store.toggleDock(),
      })),
    collapsible
      ? null
      : h('div', { className: 'v-dock-body' },
        state.dockTab === 'chat'
          ? h(ChatPanel, { state, store, t })
          : state.dockTab === 'tasks'
            ? h(TaskPanel, { state, store, t })
            : h(TeamPanel, { state, store, t })))
}

function ReasoningBlock({ reasoning, live }: { reasoning: string; live: boolean }): ReactNode {
  if (live) {
    return h('div', { className: 'v-msg-reasoning', 'data-live': 'true' },
      h('div', { className: 'v-msg-reasoning-title' }, '思考过程'),
      h('div', { className: 'v-msg-reasoning-body' }, reasoning))
  }
  return h('details', { className: 'v-msg-reasoning', open: true },
    h('summary', null, '思考过程'),
    h('div', { className: 'v-msg-reasoning-body' }, reasoning))
}

function MessageBody({ message }: { message: ChatMessage }): ReactNode {
  return h('div', { className: 'v-msg-body' },
    message.reasoning !== undefined && message.reasoning.length > 0
      ? h(ReasoningBlock, { reasoning: message.reasoning, live: false })
      : null,
    h('div', { className: 'v-msg-content' }, message.content))
}

function ChatPanel({ state, store, t }: DockProps): ReactNode {
  const [text, setText] = useState('')
  const [chatTier, setChatTier] = useState('')
  const logRef = useRef<HTMLDivElement>(null)
  const streaming = state.streaming
  useEffect(() => {
    const element = logRef.current
    if (element !== null) element.scrollTop = element.scrollHeight
  }, [state.chat.length, streaming?.content.length, streaming?.reasoning.length])
  const send = (): void => {
    if (text.trim().length === 0) return
    void store.sendChat(text, chatTier).then((ok) => { if (ok) setText('') })
  }
  const busy = state.pending.has('chat.send')
  const commanderRunning = [...state.agents.values()].some((agent) => agent.role === 'commander' && agent.core && agent.status === 'running')
  const chatRoute = state.settings === null ? null : previewRoute(state.settings, 'commander', chatTier)
  return h('div', { className: 'v-chat' },
    h('div', { className: 'v-chat-log', ref: logRef, role: 'log', 'aria-label': t('dock.chat') },
      state.chat.length === 0 && streaming === null
        ? h(Empty, { text: t('chat.empty') })
        : state.chat.map((message) => h('div', {
          key: message.id,
          className: 'v-msg',
          'data-role': message.role,
          'data-notice': message.notice,
        }, h(MessageBody, { message }))),
      streaming !== null
        ? h('div', {
          key: `stream:${streaming.runId}`,
          className: 'v-msg v-msg-streaming',
          'data-role': 'commander',
          'data-streaming': 'true',
          'aria-live': 'polite',
        },
        h('div', { className: 'v-msg-streaming-head' }, streaming.status === 'done' ? '总指挥已输出，等待写入对话…' : '总指挥正在回复…'),
        streaming.reasoning.length > 0
          ? h(ReasoningBlock, { reasoning: streaming.reasoning, live: true })
          : null,
        streaming.content.length > 0
          ? h('div', { className: 'v-msg-content' }, streaming.content, streaming.status === 'streaming' ? h('span', { className: 'v-stream-caret', 'aria-hidden': 'true' }) : null)
          : streaming.status === 'streaming'
            ? h('div', { className: 'v-msg-streaming-wait' }, streaming.reasoning.length > 0 ? '正在生成回复…' : '正在思考…')
            : null)
        : null),
    h('div', { className: 'v-composer' },
      h('div', { className: 'v-chat-tier' },
        h('span', { className: 'v-label' }, '模型档位'),
        h('select', {
          className: 'v-select',
          value: chatTier,
          'aria-label': '对话模型档位',
          title: '仅影响总指挥本轮对话；留空跟随角色档位',
          onChange: (event: { target: { value: string } }) => setChatTier(event.target.value),
        },
        h('option', { value: '' }, '跟随角色档位'),
        ...Object.entries(state.settings?.modelTiers ?? {}).map(([key, tier]) => h('option', { key, value: key }, `${key} · ${tier.label}`))),
      chatRoute === null ? null : h('div', { className: 'v-route-result', title: chatRoute.warning ?? '' }, `本轮使用：${routeSummary(chatRoute)}`)),
      h(TextArea, {
        value: text,
        onChange: setText,
        placeholder: t('chat.placeholder'),
        ariaLabel: t('chat.placeholder'),
        rows: 2,
        onKeyDown: (event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            send()
          }
        },
      }),
      h('div', { className: 'v-group', style: { flexDirection: 'column' } },
        h(Button, {
          label: t('chat.send'),
          variant: 'primary',
          onClick: send,
          state: {
            visible: true,
            enabled: text.trim().length > 0 && !busy,
            loading: busy,
            disabledReason: text.trim().length === 0 ? t('chat.placeholder') : busy ? t('common.loading') : null,
          },
        }),
        h(Button, {
          label: t('chat.stop'),
          onClick: () => { void store.stopChat() },
          state: {
            visible: true,
            enabled: commanderRunning && !busy && state.connection !== 'offline',
            loading: state.pending.has('chat.stop'),
            disabledReason: state.connection === 'offline' ? t('connection.offline') : !commanderRunning ? '当前没有运行中的总指挥' : null,
          },
        }),
        h(Button, { label: t('chat.clear'), variant: 'ghost', onClick: () => { void store.clearChat() } }))))
}

function TaskPanel({ state, store, t }: DockProps): ReactNode {
  const [showForm, setShowForm] = useState(false)
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const [acceptance, setAcceptance] = useState('')
  const [role, setRole] = useState('vuln')
  const [tier, setTier] = useState('')
  const tierOptions = Object.entries(state.settings?.modelTiers ?? {})
  const progress = taskProgress(state)
  const meeting = openMeeting(state)
  const tasks = tasksSorted(state)
  const formValid = title.trim().length > 0 && goal.trim().length > 0 && acceptance.trim().length > 0
  return h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
    h('div', { className: 'v-stats' },
      h('span', { className: 'v-chip' }, `${t('status.proposed')} ${progress.proposed}`),
      h('span', { className: 'v-chip' }, `${t('status.ready')} ${progress.ready}`),
      h('span', { className: 'v-chip' }, `${t('status.running')} ${progress.running}`),
      h('span', { className: 'v-chip' }, `${t('status.review')} ${progress.review}`),
      h('span', { className: 'v-chip' }, `${t('status.blocked')} ${progress.blocked}`),
      state.capabilities.includes('task.approve') ? null : h('span', { className: 'v-chip', title: '人类不能替代总指挥/QA：请在对话中让总指挥批准/派发，QA 自动验收' }, '生命周期由总指挥/QA 执行'),
      state.mission?.status === 'planning' ? h('span', { className: 'v-chip', title: '计划需要批准后 Mission 才会进入 running' }, '计划待批准') : null,
      state.mission?.status === 'bootstrapping' ? h('span', { className: 'v-chip', title: '第一个 Task 正在探测本机、DSH、Docker 与技能工具；通过后才能写计划' }, '环境初始化中') : null,
      h('span', { className: 'v-spacer' }),
      state.mission?.status === 'planning'
        ? h(Button, {
          label: '批准计划',
          variant: 'primary',
          title: '批准参谋计划，Mission 进入 running 并开始派发',
          onClick: () => { void store.approvePlan() },
          state: {
            visible: true,
            enabled: state.capabilities.includes('plan.approve') && !state.pending.has('plan.approve'),
            loading: state.pending.has('plan.approve'),
            disabledReason: state.capabilities.includes('plan.approve') ? null : '当前角色没有计划批准权限',
          },
        })
        : null,
      h(Button, { label: t('tasks.newTask'), variant: 'primary', onClick: () => setShowForm(!showForm) }),
      meeting === undefined
        ? h(Button, { label: t('tasks.convene'), onClick: () => { void store.conveneMeeting('人类请求会议') } })
        : h(Button, {
          label: `${t('tasks.closeMeeting')}：${meeting.trigger.slice(0, 18)}`,
          onClick: () => {
            const decision = store.getSnapshot().settings?.operator.confirmDestructive === false ? '' : window.prompt('会议结论（留空表示未形成新方案）', '')
            if (decision === null) return
            void store.closeMeeting(decision.trim().length > 0 ? decision.trim() : '未形成新方案（人工关闭）')
          },
        }),
      h(Button, {
        label: t('tasks.finish'),
        onClick: () => {
          if (store.getSnapshot().settings?.operator.confirmDestructive !== false && !window.confirm('强制收尾会停止派发并冻结 Mission。确认收尾？')) return
          void store.closeMission('人类从驾驶舱收尾 Mission（二次确认）', true)
        },
        state: {
          visible: state.mission?.status === 'running',
          enabled: state.mission !== null,
          loading: state.pending.has('mission.close'),
          disabledReason: state.mission === null ? t('reason.noMission') : null,
        },
      })),
    meeting === undefined ? null : h('div', { className: 'v-meeting-bar' },
      h('span', null, `${t('tasks.meeting')}：${meeting.trigger}`),
      h('span', { className: 'v-muted' }, `已收到 ${meeting.briefs.length} 份角色意见`)),
    showForm
      ? h('div', { className: 'v-task-form', style: { padding: '8px 10px', borderBottom: '1px solid var(--v-line)' } },
        h('div', { className: 'v-form-grid v-task-form-grid' },
          h(Field, { label: '任务标题' }, h(TextInput, { value: title, onChange: setTitle, placeholder: '例如：检查登录接口鉴权', ariaLabel: '任务标题', autoFocus: true })),
          h(Field, { label: '执行角色' }, h('select', {
            className: 'v-select',
            value: role,
            'aria-label': '执行角色',
            onChange: (event: { target: { value: string } }) => setRole(event.target.value),
          }, SPECIALIST_ROLE_KEYS.map((value) => h('option', { key: value, value }, roleLabel(value))))),
          h(Field, { label: '模型档位' }, h('select', {
            className: 'v-select',
            value: tier,
            'aria-label': '模型档位',
            title: '只影响本任务；留空跟随角色档位',
            onChange: (event: { target: { value: string } }) => setTier(event.target.value),
          },
          h('option', { value: '' }, '跟随角色档位（推荐）'),
          tierOptions.map(([key, value]) => h('option', { key, value }, `${key} · ${value.label}`))))),
        h('div', { className: 'v-form-grid v-form-grid-wide' },
          h(Field, { label: '目标' }, h(TextArea, { value: goal, onChange: setGoal, placeholder: '例如：确认未授权请求是否可访问管理员数据', ariaLabel: '目标', rows: 2 })),
          h(Field, { label: '验收标准' }, h(TextArea, { value: acceptance, onChange: setAcceptance, placeholder: '例如：提交请求命令、响应摘要和明确结论', ariaLabel: '验收标准', rows: 2 })),
          h('span', { className: 'v-form-hint' }, '没有可复核证据的任务不能通过 QA。')),
        (() => {
          const route = state.settings === null ? null : previewRoute(state.settings, role === 'commander' || role === 'staff' || role === 'qa' ? role : 'specialist', tier)
          return route === null ? null : h('div', { className: 'v-route-result', title: route.warning ?? '' }, `任务模型：${routeSummary(route)}${route.valid ? '' : '（会回退）'}`)
        })(),
        h('div', { className: 'v-inline', style: { marginTop: '6px', justifyContent: 'flex-end' } },
          h(Button, { label: t('common.cancel'), variant: 'ghost', onClick: () => setShowForm(false) }),
          h(Button, {
            label: t('common.save'),
            variant: 'primary',
            onClick: () => {
              void store.createTask({ title, goal, acceptance, role, tier }).then((ok) => {
                if (ok) {
                  setShowForm(false)
                  setTitle('')
                  setGoal('')
                  setAcceptance('')
                }
              })
            },
            state: {
              visible: true,
              enabled: formValid,
              loading: state.pending.has('task.create'),
              disabledReason: formValid ? null : t('reason.noTaskForm'),
            },
          })))
      : null,
    tasks.length === 0
      ? h(Empty, { text: t('tasks.empty') })
      : h('div', { className: 'v-tasks' },
        tasks.map((task) => h(TaskCard, { key: task.id, state, store, t, task }))))
}

function TaskCard({ state, store, t, task }: DockProps & { task: Task }): ReactNode {
  const evidenceCount = task.evidence.commandIds.length + (task.evidence.sourceTaskIds ?? []).length + task.evidence.nodeIds.length + task.evidence.vulnIds.length + task.evidence.paths.length
  const owner = task.owner === null ? undefined : state.agents.get(task.owner)
  return h('div', {
    className: 'v-task-card', 'data-status': task.status, role: 'button', tabIndex: 0,
    'aria-label': task.title,
    onClick: () => store.select({ kind: 'task', id: task.id }),
    onKeyDown: (event: { key: string }) => { if (event.key === 'Enter' || event.key === ' ') store.select({ kind: 'task', id: task.id }) },
  },
    h('div', { className: 'v-card-head' },
      h('span', { className: 'v-card-title', style: { flex: 1 } }, task.reworkDepth > 0 ? `返工 #${task.reworkDepth} · ${task.title.replace(/^返工 #\d+：/, '')}` : task.title),
      h(Badge, { text: statusText(t, task.status), status: task.status }),
      h(Badge, { text: roleLabel(task.role) })),
    h('div', { className: 'v-card-sub' }, `${t('tasks.goal')}：${task.goal.slice(0, 160)}`),
    h('div', { className: 'v-card-sub' }, `${t('tasks.acceptance')}：${task.acceptance.slice(0, 160)}`),
    h('div', { className: 'v-card-sub' },
      `${t('tasks.owner')}：${owner?.name ?? '尚未分配'} · 证据 ${evidenceCount} 项 · 模型：${TIER_LABEL[task.agent.tier] ?? '跟随角色档位'}`,
      task.blockedReason === null ? '' : ` · ${task.blockedReason}`),
    h('div', { className: 'v-task-actions', onClick: (event: { stopPropagation: () => void }) => event.stopPropagation() },
      task.status === 'proposed'
        ? h(Button, { label: t('common.approve'), onClick: () => { void store.approveTask(task.id) }, state: { visible: state.capabilities.includes('task.approve'), enabled: true, loading: state.pending.has('task.approve'), disabledReason: null } })
        : null,
      task.status === 'ready'
        ? h(Button, { label: t('tasks.dispatch'), variant: 'primary', onClick: () => { void store.dispatchTask(task.id) }, state: { ...selectDispatchTask(task, state, t), visible: state.capabilities.includes('task.assign') } })
        : null,
      task.status === 'failed' || task.status === 'blocked'
        ? h(Button, { label: t('common.reopen'), onClick: () => { void store.reopenTask(task.id, 'human_reopen') }, state: { visible: true, enabled: state.capabilities.includes('task.reopen'), loading: false, disabledReason: state.capabilities.includes('task.reopen') ? null : t('reason.permission') } })
        : null,
      task.status === 'review'
        ? h(Button, { label: t('tasks.qaAccept'), variant: 'primary', onClick: () => { void store.qaAccept(task.id, 'UI 验收') }, state: { ...selectQaAccept(task, state, t), visible: state.capabilities.includes('task.qaAccept') } })
        : null,
      task.status === 'review'
        ? h(Button, {
          label: t('tasks.qaReject'), variant: 'danger',
          onClick: () => {
            const reason = window.prompt('请指出具体哪块有错误/疏漏（必填）：', '')
            if (reason === null || reason.trim().length === 0) return
            const raw = window.prompt('请列出至少一条成功条件/必须补充的证据（每行一条）：', '')
            if (raw === null) return
            const required = raw.split(/\r?\n/).map((item) => item.trim()).filter((item) => item.length > 0)
            if (required.length === 0) return
            void store.qaReject(task.id, reason.trim(), required)
          },
          state: { ...selectQaReject(task, state, t), visible: state.capabilities.includes('task.qaReject') },
        })
        : null,
      task.status === 'review' && task.lastSubmissionOutcome === 'unobtainable'
        ? h(Button, {
          label: '无法完成通过', variant: 'ghost',
          onClick: () => {
            const note = window.prompt('请写明依据：专员提交的哪些证据证明目标不可达/实在无法完成？', '')
            if (note === null || note.trim().length === 0) return
            void store.qaAccept(task.id, note.trim(), 'unobtainable')
          },
          state: { ...selectQaAccept(task, state, t), visible: state.capabilities.includes('task.qaAccept') },
        })
        : null,
      (task.status === 'proposed' || task.status === 'ready') && !state.capabilities.includes('task.assign')
        ? h(Button, {
          label: '交给总指挥',
          variant: 'ghost',
          title: '人类不能直接批准/派发；把你的意图发给总指挥，由它执行并留下轨迹',
          onClick: () => {
            void store.sendChat(`请批准并派发任务「${task.title}」。\n目标：${task.goal}\n验收标准：${task.acceptance}`)
          },
        })
        : null,
      task.status === 'proposed' || task.status === 'approved' || task.status === 'ready'
        ? h(Button, { label: t('common.cancelTask'), variant: 'ghost', onClick: () => { void store.cancelTask(task.id, 'human_cancel') }, state: { visible: true, enabled: state.capabilities.includes('task.cancel'), loading: false, disabledReason: state.capabilities.includes('task.cancel') ? null : t('reason.permission') } })
        : null))
}

function TeamPanel({ state, store, t }: DockProps): ReactNode {
  const agents = [...state.agents.values()].sort((a, b) => (a.core === b.core ? a.name.localeCompare(b.name) : a.core ? -1 : 1))
  const [codename, setCodename] = useState('')
  const [role, setRole] = useState('vuln')
  const [prompt, setPrompt] = useState('')
  const [title, setTitle] = useState('')
  const [goal, setGoal] = useState('')
  const valid = title.trim().length > 0 && goal.trim().length > 0
  // Only specialists who are actually executing a run count toward the
  // concurrency meter. Core seats (commander/staff/qa) are excluded, and a
  // specialist whose task merely sits in review is NOT running.
  const specialists = agents.filter((agent) => agent.role === 'specialist' && !agent.core)
  const running = specialists.filter((agent) => agent.status === 'running' || agent.currentTaskId !== null).length
  const ready = [...state.tasks.values()].filter((task) => task.status === 'ready').length
  const review = [...state.tasks.values()].filter((task) => task.status === 'review').length
  const proposed = [...state.tasks.values()].filter((task) => task.status === 'proposed').length
  const active = [...state.tasks.values()].some((task) => ['ready', 'running', 'review', 'proposed'].includes(task.status))
  const stalled = state.mission?.status === 'running' && state.runtime.status === 'running' && state.tasks.size > 0 && !active
  const hardLimit = state.bootstrap?.limits.maxConcurrentSpecialists ?? 0
  const configuredLimit = state.settings?.agents.maxConcurrentSpecialists ?? hardLimit
  const limit = hardLimit > 0 && configuredLimit > 0 ? Math.min(hardLimit, configuredLimit) : (configuredLimit || hardLimit)
  return h('div', { style: { display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 } },
    h('div', { className: 'v-stats' },
      h('span', { className: 'v-chip' }, `成员 ${agents.length}`),
      h('span', { className: 'v-chip', title: '正在实际执行的专员数 / 有效并发上限（核心席位与待验收任务不计入）' }, `专员运行 ${running}/${limit || '?'}`),
      h('span', { className: 'v-chip' }, `待派发 ${ready}`),
      h('span', { className: 'v-chip' }, `待验收 ${review}`),
      proposed === 0 ? null : h('span', { className: 'v-chip' }, `待审批 ${proposed}`),
      h('span', { className: 'v-chip', title: 'Mission 仍在运行，但当前没有 running/ready/review/proposed Task' }, stalled ? '调度停滞' : '调度空闲'),
      h('span', { className: 'v-spacer' }),
      h(Button, {
        label: '暂停团队',
        variant: 'danger',
        onClick: () => { void store.pauseTeam() },
        state: {
          visible: true,
          enabled: (state.mission?.status === 'running' || state.mission?.status === 'bootstrapping') && state.runtime.status !== 'paused' && state.runtime.status !== 'deadline',
          loading: state.pending.has('runtime.pause'),
          disabledReason: state.runtime.status === 'paused'
            ? t('reason.paused')
            : state.runtime.status === 'deadline'
              ? t('reason.deadline')
              : state.mission?.status !== 'running' ? t('reason.notRunning') : null,
        },
      })),
    h('div', { className: 'v-team' },
      agents.map((agent) => h(MemberCard, { key: agent.id, state, store, t, agent })),
      h('div', { className: 'v-member' },
        h('div', { className: 'v-card-title' }, '创建任务'),
        h('div', { className: 'v-inline' },
          h(TextInput, { value: codename, onChange: setCodename, placeholder: t('team.codename'), ariaLabel: t('team.codename') }),
          h('select', {
            className: 'v-select',
            style: { width: '96px' },
            value: role,
            'aria-label': t('team.role'),
            onChange: (event: { target: { value: string } }) => setRole(event.target.value),
          }, SPECIALIST_ROLE_KEYS.map((value) => h('option', { key: value, value }, roleLabel(value))))),
        h(TextInput, { value: title, onChange: setTitle, placeholder: t('team.taskTitle'), ariaLabel: t('team.taskTitle') }),
        h(TextArea, { value: goal, onChange: setGoal, placeholder: t('team.taskGoal'), ariaLabel: t('team.taskGoal'), rows: 2 }),
        h(TextArea, { value: prompt, onChange: setPrompt, placeholder: t('team.prompt'), ariaLabel: t('team.prompt'), rows: 2 }),
        h(Button, {
          label: '创建任务',
          variant: 'primary',
          onClick: () => {
            void store.createTask({ title: codename.length > 0 ? `${codename}·${title}` : title, goal, acceptance: '给出可复核证据或明确阻塞原因', role, agentName: codename, agentPrompt: prompt }).then((ok) => {
              if (ok) {
                setTitle('')
                setGoal('')
                setPrompt('')
                setCodename('')
              }
            })
          },
          state: { visible: true, enabled: valid, loading: state.pending.has('task.create'), disabledReason: valid ? null : t('reason.noTaskForm') },
        }))))
}

function MemberCard({ state, store, t, agent }: DockProps & { agent: AgentSpecView }): ReactNode {
  const task = agent.currentTaskId === null ? undefined : state.tasks.get(agent.currentTaskId)
  return h('div', { className: 'v-member', role: 'button', tabIndex: 0, onClick: () => store.select({ kind: 'agent', id: agent.id }), onKeyDown: (event: { key: string }) => { if (event.key === 'Enter' || event.key === ' ') store.select({ kind: 'agent', id: agent.id }) } },
    h('div', { className: 'v-card-head' },
      h('span', { className: 'v-card-title', style: { flex: 1 } }, agent.name),
      h(Badge, { text: agentRoleDisplayLabel(state, agent) }),
      h(Badge, { text: statusText(t, agent.status), status: agent.status })),
    h('div', { className: 'v-card-sub' }, `${t('tasks.owner')}：${task === undefined ? '当前没有任务' : task.title}`),
    agent.skills.length === 0 ? null : h('div', { className: 'v-card-sub' }, `技能：${agent.skills.join('、')}`),
    h('div', { className: 'v-card-sub' }, `模型：${TIER_LABEL[agent.modelTier] ?? '跟随角色档位'}`),
    h('div', { className: 'v-task-actions', onClick: (event: { stopPropagation: () => void }) => event.stopPropagation() },
      h(Button, { label: t('team.stop'), onClick: () => { void store.stopAgent(agent.id, 'human_stop') }, state: selectStopAgent(agent, state, t) })))
}
