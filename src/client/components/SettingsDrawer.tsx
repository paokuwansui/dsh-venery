import { h, useEffect, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { AutomationRule } from '../../shared/entities.js'
import type { ConfigView, SettingsTab, UiState, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { Button, Empty, ErrorBoundary, Field, Modal, SectionTitle, TextArea, TextInput } from './ui.js'
import { ASSET_KIND_LABEL, AUTOMATION_EVENT_LABEL, SEVERITY_LABEL, roleLabel } from '../labels.js'
import { SPECIALIST_ROLE_KEYS, canonicalSpecialistRole } from '../../shared/specialist-roles.js'
import { previewRoute, routeSummary } from '../model-routing-preview.js'
import { CapabilityPanel } from './CapabilityPanel.js'
import { WechatPanel } from './WechatPanel.js'

const CORE_AUTOMATION_ROLE_KEYS = ['commander', 'staff'] as const

const AUTOMATION_COMMANDER_INSTRUCTION = [
  '定时巡检：只读查看当前计划、Task、探索图、资产与最近轨迹，识别待批准、待派发、阻塞和返工任务。',
  '按当前授权设置处理：授权全部开启时，批准并派发已就绪任务、处理阻塞；并调用 venery_request_staff_review 请参谋检查并优化当前任务流程（参谋忙时系统会排队）。',
  '授权全部关闭时，只向人类提出建议并等待确认。不要执行扫描，不要代替 QA 验收。',
].join('\n')

const AUTOMATION_STAFF_INSTRUCTION = [
  '定时流程优化：只读检查当前计划、Task DAG、阻塞/返工、探索图、资产与最近轨迹。',
  '识别流程缺口：可并行或重复任务、缺失阶段、长期阻塞、QA 反复驳回、候选动作不足、预算风险。',
  '用看板记录发现；有明确高价值补充时，调用 venery_task_create 创建 proposed 任务并说明理由；证据充分时调用 venery_candidate_propose。',
  '不要执行命令或扫描，不要修改已批准计划，不要直接派发，不要验收。',
].join('\n')

function coreAutomationRole(role: string): role is 'commander' | 'staff' {
  return role === 'commander' || role === 'staff'
}

function automationTargetLabel(role: string): string {
  return coreAutomationRole(role) ? `唤醒${roleLabel(role)}` : `创建${roleLabel(role)}任务`
}

function coreAutomationPreset(role: 'commander' | 'staff'): AutomationRule {
  const staff = role === 'staff'
  return {
    id: staff ? 'rule_core_staff_10m' : 'rule_core_commander_10m',
    enabled: true,
    eventType: 'interval.tick',
    filters: { kind: '', valuePattern: '', tag: '', status: '', minSeverity: '' },
    role,
    taskTemplate: {
      titleTemplate: staff ? '每 10 分钟检查并优化任务流程' : '每 10 分钟巡检并派发任务',
      goalTemplate: staff ? AUTOMATION_STAFF_INSTRUCTION : AUTOMATION_COMMANDER_INSTRUCTION,
      acceptanceTemplate: staff ? '由参谋给出可执行的流程优化建议' : '由总指挥按当前授权推进',
    },
    modelTier: '',
    skills: [],
    mcp: [],
    cooldownMs: 0,
    intervalMs: 600_000,
    dedupeKey: '',
    requiresApproval: false,
    maxAutomationDepth: 0,
    riskLevel: 0,
  }
}

const TABS: SettingsTab[] = ['operator', 'custom', 'models', 'roles', 'prompts', 'agents', 'capability', 'skills', 'mcp', 'wechat', 'security', 'secrets', 'exploration', 'environment', 'memory', 'report', 'automation', 'board', 'appearance']
const TAB_GROUPS: Array<{ id: string; label: string; icon: string; tabs: SettingsTab[] }> = [
  { id: 'identity', label: '身份与授权', icon: '◇', tabs: ['operator', 'security', 'secrets'] },
  { id: 'models', label: '模型与 Agent', icon: '⬡', tabs: ['custom', 'models', 'roles', 'agents', 'capability', 'skills', 'mcp', 'wechat', 'prompts'] },
  { id: 'runtime', label: '运行与自动化', icon: '☰', tabs: ['exploration', 'environment', 'automation'] },
  { id: 'content', label: '内容与报告', icon: '▤', tabs: ['memory', 'board', 'report'] },
  { id: 'system', label: '界面与系统', icon: '▣', tabs: ['appearance'] },
]
const TAB_DESC: Record<SettingsTab, string> = {
  operator: '操作者身份、授权范围与确认策略',
  security: '命令授权模式、超时与 Docker/sudo 边界',
  secrets: '本地工具令牌与 API Key（明文写入本机，不进入模型上下文）',
  custom: '自定义模型、Base URL、API Key 与协议',
  models: '档位绑定、路由预览与完整替换保存',
  roles: '角色档位、直接覆盖与解析结果',
  prompts: '全部系统提示词、上下文与模板',
  agents: 'Agent 默认身份与运行时参数',
  capability: '技能目录、MCP 状态、角色挂载与 AI 自动配置',
  wechat: '扫码对接微信 ClawBot，与总指挥实时对话',
  skills: '按专员角色配置默认技能',
  mcp: '按专员角色配置 MCP 服务名',
  exploration: '前沿上限、风险上限与自动扩展',
  environment: '执行后端、Docker 沙箱、工具安装与能力缺口',
  memory: '注入上限与项目记忆',
  report: '报告标题、语言、页脚与证据附录',
  automation: '自动创建专员任务，或定时唤醒总指挥/参谋处理',
  board: '看板上限与压缩说明',
  appearance: '主题、画布、轨迹与系统诊断',
}

const ROLES = ['commander', 'staff', 'specialist', 'qa'] as const
const MEMORY_SOURCE: Record<string, string> = { human: '人工录入', agent: '专员写入', system: '系统生成' }
const MEMORY_SCOPE: Record<string, string> = { project: '当前项目', global: '全局', mission: '当前 Mission' }
function confidenceLabel(value: number): string {
  const pct = Math.round(value * 100)
  const tier = value < 0.4 ? '低' : value < 0.7 ? '中' : value < 0.9 ? '较高' : '高'
  return `${pct}%（${tier}）`
}
const TAB_LABEL: Record<SettingsTab, string> = {
  operator: '操作者身份', security: '命令与安全', secrets: '密钥与令牌', custom: '模型注册表', models: '模型档位', roles: '角色路由', prompts: '提示词中心',
  agents: 'Agent 默认配置', capability: '技能与 MCP', wechat: '微信 ClawBot', skills: '技能', mcp: 'MCP', exploration: '探索策略', environment: '环境与能力', memory: '记忆', report: '报告输出',
  automation: '自动化规则', board: '看板与会议', appearance: '外观与主题',
}

const EMPTY_PROMPTS: ConfigView['prompts'] = {
  common: '', securityProtocol: '',
  capabilityPlanner: { system: '', user: '' },
  runtime: { commanderTurn: '', specialistTurn: '', qaTurn: '' },
  coreRoles: { commander: '', staff: '', specialist: '', qa: '' },
  specialistRoles: { recon: '', vuln: '', exploit: '', reverse: '', privesc: '', lateral: '', report: '' },
  templates: {
    missionContext: '', taskContext: '', qaReview: '', reportInjection: '', boardContext: '',
    assetContext: '', explorationContext: '', traceContext: '', memoryContext: '', specialistCatalog: '',
  },
  version: 1, updatedAt: 0,
}

function mergePrompts(savedValue: unknown, defaultValue: unknown): ConfigView['prompts'] {
  const saved = normalizePrompts(savedValue)
  const defaults = normalizePrompts(defaultValue)
  const pick = (value: string, fallback: string): string => value.trim().length > 0 ? value : fallback
  return {
    common: pick(saved.common, defaults.common),
    securityProtocol: pick(saved.securityProtocol, defaults.securityProtocol),
    capabilityPlanner: { system: pick(saved.capabilityPlanner.system, defaults.capabilityPlanner.system), user: pick(saved.capabilityPlanner.user, defaults.capabilityPlanner.user) },
    runtime: { commanderTurn: pick(saved.runtime.commanderTurn, defaults.runtime.commanderTurn), specialistTurn: pick(saved.runtime.specialistTurn, defaults.runtime.specialistTurn), qaTurn: pick(saved.runtime.qaTurn, defaults.runtime.qaTurn) },
    coreRoles: {
      commander: pick(saved.coreRoles.commander, defaults.coreRoles.commander),
      staff: pick(saved.coreRoles.staff, defaults.coreRoles.staff),
      specialist: pick(saved.coreRoles.specialist, defaults.coreRoles.specialist),
      qa: pick(saved.coreRoles.qa, defaults.coreRoles.qa),
    },
    specialistRoles: {
      recon: pick(saved.specialistRoles.recon, defaults.specialistRoles.recon),
      vuln: pick(saved.specialistRoles.vuln, defaults.specialistRoles.vuln),
      exploit: pick(saved.specialistRoles.exploit, defaults.specialistRoles.exploit),
      reverse: pick(saved.specialistRoles.reverse, defaults.specialistRoles.reverse),
      privesc: pick(saved.specialistRoles.privesc, defaults.specialistRoles.privesc),
      lateral: pick(saved.specialistRoles.lateral, defaults.specialistRoles.lateral),
      report: pick(saved.specialistRoles.report, defaults.specialistRoles.report),
    },
    templates: {
      missionContext: pick(saved.templates.missionContext ?? '', defaults.templates.missionContext ?? ''),
      taskContext: pick(saved.templates.taskContext ?? '', defaults.templates.taskContext ?? ''),
      qaReview: pick(saved.templates.qaReview ?? '', defaults.templates.qaReview ?? ''),
      reportInjection: pick(saved.templates.reportInjection ?? '', defaults.templates.reportInjection ?? ''),
      boardContext: pick(saved.templates.boardContext ?? '', defaults.templates.boardContext ?? ''),
      assetContext: pick(saved.templates.assetContext ?? '', defaults.templates.assetContext ?? ''),
      explorationContext: pick(saved.templates.explorationContext ?? '', defaults.templates.explorationContext ?? ''),
      traceContext: pick(saved.templates.traceContext ?? '', defaults.templates.traceContext ?? ''),
      memoryContext: pick(saved.templates.memoryContext ?? '', defaults.templates.memoryContext ?? ''),
      specialistCatalog: pick(saved.templates.specialistCatalog ?? '', defaults.templates.specialistCatalog ?? ''),
    },
    version: saved.version,
    updatedAt: saved.updatedAt,
  }
}

function normalizePrompts(value: unknown): ConfigView['prompts'] {
  const source = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
  const object = (key: string): Record<string, string> => {
    const raw = source[key]
    if (typeof raw !== 'object' || raw === null) return {}
    const out: Record<string, string> = {}
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) if (typeof v === 'string') out[k] = v
    return out
  }
  const core = object('coreRoles')
  const specialists = object('specialistRoles')
  const templates = object('templates')
  const text = (key: string): string => typeof source[key] === 'string' ? source[key] as string : ''
  return {
    common: text('common'),
    securityProtocol: text('securityProtocol'),
    capabilityPlanner: { system: String((source.capabilityPlanner as Record<string, unknown> | undefined)?.system ?? ''), user: String((source.capabilityPlanner as Record<string, unknown> | undefined)?.user ?? '') },
    runtime: { commanderTurn: String((source.runtime as Record<string, unknown> | undefined)?.commanderTurn ?? ''), specialistTurn: String((source.runtime as Record<string, unknown> | undefined)?.specialistTurn ?? ''), qaTurn: String((source.runtime as Record<string, unknown> | undefined)?.qaTurn ?? '') },
    coreRoles: {
      commander: core.commander ?? '', staff: core.staff ?? '', specialist: core.specialist ?? '', qa: core.qa ?? '',
    },
    specialistRoles: {
      recon: specialists.recon ?? '', vuln: specialists.vuln ?? '', exploit: specialists.exploit ?? '',
      reverse: specialists.reverse ?? '', privesc: specialists.privesc ?? '', lateral: specialists.lateral ?? '', report: specialists.report ?? '',
    },
    templates: {
      missionContext: templates.missionContext ?? '', taskContext: templates.taskContext ?? '', qaReview: templates.qaReview ?? '',
      reportInjection: templates.reportInjection ?? '', boardContext: templates.boardContext ?? '', assetContext: templates.assetContext ?? '',
      explorationContext: templates.explorationContext ?? '', traceContext: templates.traceContext ?? '',
      memoryContext: templates.memoryContext ?? '', specialistCatalog: templates.specialistCatalog ?? '',
    },
    version: typeof source.version === 'number' ? source.version : 1,
    updatedAt: typeof source.updatedAt === 'number' ? source.updatedAt : 0,
  }
}

export interface SettingsProps {
  state: UiState
  store: UiStore
  t: Translator
}

export function SettingsDrawer({ state, store, t }: SettingsProps): ReactNode {
  const config = state.settings
  const [visited, setVisited] = useState<Set<SettingsTab>>(() => new Set([state.settingsTab]))
  const [dirty, setDirty] = useState(false)
  const [draftRevision, setDraftRevision] = useState<number | null>(null)
  const [confirmClose, setConfirmClose] = useState(false)
  const markDirty = (): void => {
    setDirty((current) => { if (!current) setDraftRevision(state.settings?.revision ?? null); return true })
  }
  useEffect(() => { setVisited((current) => current.has(state.settingsTab) ? current : new Set([...current, state.settingsTab])) }, [state.settingsTab])
  const wasSavingRef = useRef(false)
  useEffect(() => {
    const saving = state.pending.has('config.set')
    if (wasSavingRef.current && !saving && state.lastError === null) { setDirty(false); setDraftRevision(null) }
    wasSavingRef.current = saving
  }, [state.pending, state.lastError])
  const requestClose = (): void => { if (dirty) setConfirmClose(true); else store.closeSettings() }
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== 'Escape') return
      if (confirmClose) setConfirmClose(false)
      else requestClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })
  const activeGroup = TAB_GROUPS.find((group) => group.tabs.includes(state.settingsTab)) ?? TAB_GROUPS[0]
  if (!state.settingsOpen) return null
  return h('div', null,
    h('div', { className: 'v-drawer-backdrop', onClick: requestClose }),
    h('aside', { className: 'v-drawer v-settings-center', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('settings.title') },
      h('div', { className: 'v-drawer-head' },
        h('strong', null, '设置中心'),
        h('span', { className: 'v-settings-breadcrumb' }, `${activeGroup?.label ?? ''} / ${t(TAB_LABEL[state.settingsTab] as never)}`),
        h('span', { className: 'v-spacer' }),
        h(Button, { label: dirty ? '● 未保存' : '✕', title: dirty ? '有未保存修改' : t('settings.close'), onClick: requestClose, variant: 'ghost', iconOnly: false })),
      h('div', { className: 'v-settings-layout' },
        h('nav', { className: 'v-settings-a', 'aria-label': '设置领域' },
          TAB_GROUPS.map((group) => {
            const active = group.tabs.includes(state.settingsTab)
            return h('button', {
              key: group.id, type: 'button', className: 'v-settings-a-item', 'data-active': active ? 'true' : 'false',
              'aria-current': active ? 'page' : undefined,
              onClick: () => store.setSettingsTab(group.tabs[0] as SettingsTab),
            }, h('span', { className: 'v-settings-a-icon' }, group.icon), h('span', null, group.label))
          })),
        h('nav', { className: 'v-settings-b', role: 'tablist', 'aria-label': '设置页面' },
          (activeGroup?.tabs ?? []).map((tab) => h('button', {
            key: tab, type: 'button', role: 'tab', className: 'v-settings-b-item',
            'data-active': state.settingsTab === tab ? 'true' : 'false',
            'aria-selected': state.settingsTab === tab,
            onClick: () => store.setSettingsTab(tab),
          }, h('strong', null, t(TAB_LABEL[tab] as never)), h('span', null, TAB_DESC[tab])))),
        h('div', { className: 'v-settings-c' },
          h('div', { className: 'v-settings-page-head' },
            h('h3', null, t(TAB_LABEL[state.settingsTab] as never)),
            h('p', null, TAB_DESC[state.settingsTab])),
          h('div', { className: 'v-settings-page-body', onChange: markDirty, onInput: markDirty },
            config === null ? h(Empty, { text: t('common.loading') }) : TABS.filter((tab) => visited.has(tab)).map((tab) => h('div', {
              key: tab, className: 'v-settings-page', style: { display: tab === state.settingsTab ? 'block' : 'none' },
            }, h(ErrorBoundary, null, h(SettingsPageContent, { key: `${tab}:${dirty ? draftRevision ?? config.revision : config.revision}`, tab, config, state, store, t })))))))),
    confirmClose ? h(Modal, {
      title: '未保存修改', onClose: () => setConfirmClose(false),
      actions: h('div', { className: 'v-inline' },
        h(Button, { label: '继续编辑', onClick: () => setConfirmClose(false) }),
        h(Button, { label: '放弃修改', variant: 'danger', onClick: () => { setConfirmClose(false); setDirty(false); setDraftRevision(null); store.closeSettings() } })),
    }, h('p', null, '当前设置页有未保存修改，关闭后这些修改会丢失。')) : null)
}

function SettingsPageContent({ tab, config, state, store, t }: SettingsProps & { tab: SettingsTab; config: ConfigView }): ReactNode {
  switch (tab) {
    case 'prompts': return h(PromptsTab, { config, store, t })
    case 'operator': return h(OperatorTab, { config, store, t })
    case 'agents': return h(AgentsTab, { config, store, t })
    case 'capability': return h(CapabilityPanel, { config, store, t })
    case 'wechat': return h(WechatPanel, { config, store, t })
    case 'security': return h(SecurityTab, { config, store, t })
    case 'secrets': return h(SecretsTab, { store })
    case 'exploration': return h(ExplorationTab, { config, store, t })
    case 'environment': return h(EnvironmentTab, { config, state, store, t })
    case 'report': return h(ReportTab, { config, store, t })
    case 'appearance': return h(AppearanceTab, { config, store, t })
    case 'custom': return h(CustomModelsTab, { config, store, t })
    case 'models': return h(ModelsTab, { config, store, t })
    case 'roles': return h(RolesTab, { config, store, t })
    case 'memory': return h(MemoryTab, { config, state, store, t })
    case 'automation': return h(AutomationTab, { config, store, state, t })
    case 'board': return h(BoardTab, { config, store, t })
    case 'skills': return h(SkillsTab, { config, store, t })
    case 'mcp': return h(McpTab, { config, store, t })
  }
}

function SaveButton({ store, t, patch }: { store: UiStore; t: Translator; patch: Record<string, unknown> }): ReactNode {
  return h(Button, {
    label: t('settings.save'), variant: 'primary',
    onClick: () => { void store.saveConfig(patch) },
    state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null },
  })
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }): ReactNode {
  return h('label', { className: 'v-check' }, h('input', { type: 'checkbox', checked, onChange: (event: { target: { checked: boolean } }) => onChange(event.target.checked) }), label)
}

function state_pendingPlaceholder(store: UiStore, key: string): { visible: boolean; enabled: boolean; loading: boolean; disabledReason: string | null } {
  const loading = store.getSnapshot().pending.has(key)
  return { visible: true, enabled: !loading, loading, disabledReason: null }
}

function num(value: string, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

function OperatorTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(config.operator)
  return h('div', null,
    h('p', { className: 'v-muted' }, '操作者信息会写入 Agent 上下文与报告，不作为登录凭据。'),
    h(SectionTitle, { text: '显示身份' }),
    h(Field, { label: '操作者名称' }, h(TextInput, { value: form.displayName, onChange: (value) => setForm({ ...form, displayName: value }), ariaLabel: '操作者名称' })),
    h(Field, { label: '组织 / 团队' }, h(TextInput, { value: form.organization, onChange: (value) => setForm({ ...form, organization: value }), ariaLabel: '组织' })),
    h(Field, { label: '默认 scope（新建项目预填）' }, h(TextInput, { value: form.defaultScope, onChange: (value) => setForm({ ...form, defaultScope: value }), ariaLabel: '默认 scope' })),
    h(Check, { label: '默认全部授权（无需逐项询问，指挥官下发的任务均视为已授权）', checked: form.autoAuthorizeAll, onChange: (value) => setForm({ ...form, autoAuthorizeAll: value }) }),
    h(Field, { label: '长期授权说明（写入上下文）' }, h(TextArea, { value: form.authorizationNote, onChange: (value) => setForm({ ...form, authorizationNote: value }), rows: 3, ariaLabel: '授权说明' })),
    h(Check, { label: '危险操作需要人工二次确认', checked: form.confirmDestructive, onChange: (value) => setForm({ ...form, confirmDestructive: value }) }),
    h(SaveButton, { store, t, patch: { operator: form } }))
}

function agentDefaultSpec(config: ConfigView, role: (typeof SPECIALIST_ROLE_KEYS)[number]): { name: string; prompt: string; skills: string[]; mcp: string[]; tier: string } {
  const spec = config.agentDefaults[role] as { name?: string; prompt?: string; skills?: string[]; mcp?: string[]; tier?: string } | undefined
  return {
    name: spec?.name?.trim() || `专员·${roleLabel(role)}`,
    prompt: spec?.prompt ?? '',
    skills: spec?.skills !== undefined && spec.skills.length > 0 ? spec.skills : [role],
    mcp: spec?.mcp ?? [],
    tier: spec?.tier ?? '',
  }
}

function AgentsTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(() => ({
    maxConcurrentSpecialists: String(config.agents.maxConcurrentSpecialists),
    maxAutomationAgents: String(config.agents.maxAutomationAgents),
    enableAgents: config.agents.enableAgents,
    commander: String(config.agents.timeoutMs.commander),
    staff: String(config.agents.timeoutMs.staff),
    specialist: String(config.agents.timeoutMs.specialist),
    qa: String(config.agents.timeoutMs.qa),
    maxStepsPerSpecialist: String(config.agents.maxStepsPerSpecialist),
    maxMinutesPerSpecialist: String(config.agents.maxMinutesPerSpecialist),
    maxCommandsPerSpecialist: String(config.agents.maxCommandsPerSpecialist),
    maxTokensPerSpecialist: String(config.agents.maxTokensPerSpecialist),
    maxReworkDepth: String(config.agents.maxReworkDepth),
    maxQaNoConclusionAttempts: String(config.agents.maxQaNoConclusionAttempts),
  }))
  const [defaults, setDefaults] = useState<Record<string, { name: string; prompt: string; skills: string; mcp: string; tier: string }>>(() => {
    const initial: Record<string, { name: string; prompt: string; skills: string; mcp: string; tier: string }> = {}
    for (const role of SPECIALIST_ROLE_KEYS) {
      const spec = agentDefaultSpec(config, role)
      initial[role] = {
        name: spec.name, prompt: spec.prompt,
        skills: spec.skills.join(', '), mcp: spec.mcp.join(', '),
        tier: spec.tier,
      }
    }
    return initial
  })
  const save = (): void => {
    const agentDefaults: Record<string, unknown> = {}
    for (const role of SPECIALIST_ROLE_KEYS) {
      const row = defaults[role]
      if (row === undefined) continue
      agentDefaults[role] = {
        name: row.name, prompt: row.prompt, tier: row.tier,
        skills: row.skills.split(',').map((item) => item.trim()).filter(Boolean),
        mcp: row.mcp.split(',').map((item) => item.trim()).filter(Boolean),
      }
    }
    void store.saveConfig({
      agentDefaults,
      agents: {
        maxConcurrentSpecialists: num(form.maxConcurrentSpecialists, config.agents.maxConcurrentSpecialists),
        maxAutomationAgents: num(form.maxAutomationAgents, config.agents.maxAutomationAgents),
        enableAgents: form.enableAgents,
        timeoutMs: {
          commander: num(form.commander, config.agents.timeoutMs.commander),
          staff: num(form.staff, config.agents.timeoutMs.staff),
          specialist: num(form.specialist, config.agents.timeoutMs.specialist),
          qa: num(form.qa, config.agents.timeoutMs.qa),
        },
        maxStepsPerSpecialist: num(form.maxStepsPerSpecialist, config.agents.maxStepsPerSpecialist),
        maxMinutesPerSpecialist: num(form.maxMinutesPerSpecialist, config.agents.maxMinutesPerSpecialist),
        maxCommandsPerSpecialist: num(form.maxCommandsPerSpecialist, config.agents.maxCommandsPerSpecialist),
        maxTokensPerSpecialist: num(form.maxTokensPerSpecialist, config.agents.maxTokensPerSpecialist),
        maxReworkDepth: num(form.maxReworkDepth, config.agents.maxReworkDepth),
        maxQaNoConclusionAttempts: num(form.maxQaNoConclusionAttempts, config.agents.maxQaNoConclusionAttempts),
      },
    })
  }
  return h('div', null,
    h('p', { className: 'v-muted' }, '运行时参数即时生效（新 Task/新 run）。'),
    h('div', { className: 'v-inline' },
      h(Field, { label: '并发专员上限' }, h(TextInput, { value: form.maxConcurrentSpecialists, onChange: (value) => setForm({ ...form, maxConcurrentSpecialists: value }), ariaLabel: '并发专员' })),
      h(Field, { label: '自动化并发' }, h(TextInput, { value: form.maxAutomationAgents, onChange: (value) => setForm({ ...form, maxAutomationAgents: value }), ariaLabel: '自动化并发' }))),
    h(Check, { label: '启用 Agent 自动派发', checked: form.enableAgents, onChange: (value) => setForm({ ...form, enableAgents: value }) }),
    h(SectionTitle, { text: 'Agent 超时（毫秒）' }),
    h('div', { className: 'v-inline' },
      h(Field, { label: '总指挥' }, h(TextInput, { value: form.commander, onChange: (value) => setForm({ ...form, commander: value }), ariaLabel: '总指挥超时' })),
      h(Field, { label: '参谋' }, h(TextInput, { value: form.staff, onChange: (value) => setForm({ ...form, staff: value }), ariaLabel: '参谋超时' })),
      h(Field, { label: '专员' }, h(TextInput, { value: form.specialist, onChange: (value) => setForm({ ...form, specialist: value }), ariaLabel: '专员超时' })),
      h(Field, { label: 'QA' }, h(TextInput, { value: form.qa, onChange: (value) => setForm({ ...form, qa: value }), ariaLabel: 'QA 超时' }))),
    h(SectionTitle, { text: '专员 Task 预算（新建 Task 默认值）' }),
    h('div', { className: 'v-form-grid' },
      h(Field, { label: '专员最大步数（1-1000）' }, h(TextInput, { value: form.maxStepsPerSpecialist, onChange: (value) => setForm({ ...form, maxStepsPerSpecialist: value }), ariaLabel: '最大步数' })),
      h(Field, { label: '专员最大分钟（1-2880）' }, h(TextInput, { value: form.maxMinutesPerSpecialist, onChange: (value) => setForm({ ...form, maxMinutesPerSpecialist: value }), ariaLabel: '最大分钟' })),
      h(Field, { label: '专员最大命令数（1-2000）' }, h(TextInput, { value: form.maxCommandsPerSpecialist, onChange: (value) => setForm({ ...form, maxCommandsPerSpecialist: value }), ariaLabel: '最大命令数' })),
      h(Field, { label: '专员最大 Tokens（1k-5M）' }, h(TextInput, { value: form.maxTokensPerSpecialist, onChange: (value) => setForm({ ...form, maxTokensPerSpecialist: value }), ariaLabel: '最大 Tokens' })),
      h(Field, { label: '最大返工轮次（0-5）' }, h(TextInput, { value: form.maxReworkDepth, onChange: (value) => setForm({ ...form, maxReworkDepth: value }), ariaLabel: '最大返工轮次' })),
      h(Field, { label: 'QA 无结论上限（1-5）' }, h(TextInput, { value: form.maxQaNoConclusionAttempts, onChange: (value) => setForm({ ...form, maxQaNoConclusionAttempts: value }), ariaLabel: 'QA 无结论上限' }))),
    h(SectionTitle, { text: '专员默认配置（新建 Agent 时应用）' }),
    ...SPECIALIST_ROLE_KEYS.map((role) => {
      const row = defaults[role]
      if (row === undefined) return null
      const update = (patch: Partial<typeof row>): void => setDefaults({ ...defaults, [role]: { ...row, ...patch } })
      return h('div', { key: `def-${role}`, className: 'v-card', style: { marginBottom: '18px' } },
        h('div', { className: 'v-card-head' }, h('strong', { className: 'v-card-title', style: { flex: 1 } }, roleLabel(role))),
        h('div', { className: 'v-inline' },
          h(TextInput, { value: row.name, onChange: (value) => update({ name: value }), placeholder: '默认代号', ariaLabel: `${role} 名称` }),
          h('select', { className: 'v-select', value: row.tier, onChange: (event: { target: { value: string } }) => update({ tier: event.target.value }) },
            h('option', { value: '' }, '跟随角色档位'),
            ...Object.entries(config.modelTiers).map(([key, tier]) => h('option', { key, value: key }, `${key} · ${tier.label}`)))),
        h('div', { className: 'v-card-sub' }, `技能：${row.skills.trim().length === 0 ? 0 : row.skills.split(',').filter(Boolean).length} 个（由「技能与 MCP」统一管理）`),
        h('div', { className: 'v-card-sub' }, `MCP：${row.mcp.trim().length === 0 ? 0 : row.mcp.split(',').filter(Boolean).length} 个（由「技能与 MCP」统一管理）`),
        h(TextArea, { value: row.prompt, onChange: (value) => update({ prompt: value }), placeholder: '默认追加提示词', ariaLabel: `${role} 默认提示词`, rows: 6, className: 'v-prompt-box' }))
    }),
    h(Button, { label: t('settings.save'), variant: 'primary', onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null } }))
}

function SecurityTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(() => ({
    commandMode: config.security.commandMode ?? 'host',
    commandTimeoutMs: String(config.security.commandTimeoutMs),

  }))
  const save = (): void => {
    void store.saveConfig({
      security: {
        commandMode: form.commandMode,
        commandTimeoutMs: num(form.commandTimeoutMs, config.security.commandTimeoutMs),
      },
    })
  }
  return h('div', null,
    h('p', { className: 'v-muted' }, '默认沙箱：只允许 Docker，禁止宿主挂载、特权容器和宿主命名空间。切换到“跟随主机用户”后，DSH 进程能执行的命令都可执行，风险自担。'),
    h(Field, { label: '命令执行模式' },
      h('select', {
        className: 'v-select', value: form.commandMode,
        onChange: (event: { target: { value: string } }) => setForm({ ...form, commandMode: event.target.value === 'host' ? 'host' : 'sandbox' }),
      }, h('option', { value: 'sandbox' }, '沙箱模式（仅 Docker）'), h('option', { value: 'host' }, '跟随主机用户'))),
    h('p', { className: 'v-muted' }, form.commandMode === 'host'
      ? '跟随主机：DSH 以哪个系统用户运行，就拥有该用户能执行的全部命令权限。'
      : '沙箱：只允许 Docker，可下载镜像、创建/运行容器、在容器内以 root 安装和执行命令；禁止任何宿主目录挂载、特权容器和宿主命名空间。'),
    h(Field, { label: '命令超时（毫秒；0 = 不超时，最大 86400000）' }, h(TextInput, { value: form.commandTimeoutMs, onChange: (value) => setForm({ ...form, commandTimeoutMs: value }), ariaLabel: '命令超时' })),
    h(Check, { label: '不限制命令超时（等同于 0，适合长时间扫描）', checked: Number(form.commandTimeoutMs) === 0, onChange: (value: boolean) => setForm({ ...form, commandTimeoutMs: value ? '0' : String(config.security.commandTimeoutMs || 3_600_000) }) }),
    h(Button, { label: t('settings.save'), variant: 'primary', onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null } }))
}

function EnvironmentTab({ config, state, store, t }: { config: ConfigView; state: UiState; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(() => ({
    allowToolInstall: config.environment.allowToolInstall,
    allowToolAuthoring: config.environment.allowToolAuthoring,
    allowHostInstall: config.environment.allowHostInstall,
    executionBackend: config.environment.executionBackend,
    dockerImage: config.environment.dockerImage,
    dockerNetwork: config.environment.dockerNetwork,
  }))
  const manifest = state.environment
  return h('div', null,
    h(SectionTitle, { text: '环境与能力' }),
    manifest === null
      ? h('p', { className: 'v-muted' }, '环境初始化尚未完成。首任务完成后，这里会显示执行后端、沙箱、工具、技能和缺口。')
      : h('div', null,
        h('p', null, `执行后端：${manifest.backend}（${manifest.backendSource}）`),
        h('p', null, `控制面：${manifest.controlPlane.os} / ${manifest.controlPlane.arch} / shell=${manifest.controlPlane.shell} / DSH=${manifest.controlPlane.dshVersion} / commandMode=${manifest.controlPlane.commandMode}`),
        h('p', null, `网络：${manifest.controlPlane.network.join('、') || '无'}`),
        h('p', null, `沙箱：${manifest.sandbox === null ? '无' : `${manifest.sandbox.engine} ${manifest.sandbox.image} ${manifest.sandbox.containerName} (${manifest.sandbox.status})`}`),
        h('p', null, `工具：可用 ${manifest.tools.filter((tool) => tool.status === 'available').length} / 缺失 ${manifest.tools.filter((tool) => tool.status === 'missing').length}`),
        h('div', { className: 'v-env-tools' },
          manifest.tools.filter((tool) => tool.kind === 'generated' || tool.kind === 'installed' || tool.status === 'available').slice(0, 80).map((tool) =>
            h('span', { key: tool.id, className: 'v-chip', title: `${tool.kind} ${tool.path} ${tool.notes}` }, `${tool.name}${tool.kind === 'generated' ? '·生成' : tool.kind === 'installed' ? '·安装' : ''}`))),
        h('p', null, `能力：${manifest.capabilities.map((capability) => `${capability.id}=${capability.status}`).join('；')}`),
        h('p', null, `技能：可用 ${manifest.skills.filter((skill) => skill.available).length} 个；来源 ${[...new Set(manifest.skills.map((skill) => skill.source))].join('、') || '仅内置'}`),
        manifest.gaps.length > 0 ? h('p', { className: 'v-danger-text' }, `缺口：${manifest.gaps.map((gap) => gap.capability).join('、')}`) : null,
        manifest.warnings.length > 0 ? h('p', { className: 'v-danger-text' }, `警告：${manifest.warnings.join('；')}`) : null,
        h('div', { className: 'v-task-actions', style: { marginTop: '6px' } },
          h(Button, { label: '重新探测', variant: 'ghost', onClick: () => { void store.refreshEnvironment() } }))),
    h(SectionTitle, { text: '安装与生成策略' }),
    h(Check, { label: '允许自动安装工具（Docker 沙箱内自动；宿主优先下载到工作目录）', checked: form.allowToolInstall, onChange: (value) => setForm({ ...form, allowToolInstall: value }) }),
    h(Check, { label: '允许生成小型 Python 工具', checked: form.allowToolAuthoring, onChange: (value) => setForm({ ...form, allowToolAuthoring: value }) }),
    h(Check, { label: '允许宿主系统级安装（默认关闭，需显式开启）', checked: form.allowHostInstall, onChange: (value) => setForm({ ...form, allowHostInstall: value }) }),
    h(Field, { label: '执行后端' }, h('select', { value: form.executionBackend, onChange: (event: { target: { value: string } }) => setForm({ ...form, executionBackend: event.target.value as 'auto' | 'host' | 'docker' }) },
      h('option', { value: 'auto' }, '自动'), h('option', { value: 'host' }, '宿主'), h('option', { value: 'docker' }, 'Docker 沙箱'))),
    h(Field, { label: 'Docker 基础镜像' }, h(TextInput, { value: form.dockerImage, onChange: (value) => setForm({ ...form, dockerImage: value }), ariaLabel: 'Docker 基础镜像' })),
    h(Field, { label: 'Docker 网络' }, h(TextInput, { value: form.dockerNetwork, onChange: (value) => setForm({ ...form, dockerNetwork: value }), ariaLabel: 'Docker 网络' })),
    h(SaveButton, { store, t, patch: { environment: { ...form, dockerImage: form.dockerImage.trim() || config.environment.dockerImage, dockerNetwork: form.dockerNetwork.trim() || config.environment.dockerNetwork } } }))
}

function SettingRow({ label, hint, children }: { label: string; hint?: string; children: ReactNode }): ReactNode {
  return h('label', { className: 'v-settings-row' },
    h('span', { className: 'v-settings-label' },
      h('span', { className: 'v-settings-label-text' }, label),
      hint === undefined ? null : h('small', { className: 'v-settings-hint' }, hint)),
    h('span', { className: 'v-settings-control' }, children))
}

function ToggleSetting({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (value: boolean) => void }): ReactNode {
  return h(SettingRow, { label, ...(hint === undefined ? {} : { hint }) },
    h('span', { className: 'v-settings-toggle' },
      h('input', { type: 'checkbox', checked, onChange: (event: { target: { checked: boolean } }) => onChange(event.target.checked) }),
      h('span', { className: 'v-settings-toggle-state' }, checked ? '已开启' : '已关闭')))
}

function SettingsGridHeader(): ReactNode {
  return h('div', { className: 'v-settings-row v-settings-row-head' },
    h('span', null, '设置项'), h('span', null, '值'))
}

function ExplorationTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(() => ({
    frontierLimit: String(config.exploration.frontierLimit),
    riskCeiling: String(config.exploration.riskCeiling),
    autoExpand: config.exploration.autoExpand,
    autoApproveRisk: String(config.exploration.autoApproveRisk),
    parallelBatchMax: String(config.exploration.parallelBatchMax),
    maxInlineCandidatesPerNode: String(config.exploration.maxInlineCandidatesPerNode),
    staffReviewEnabled: config.exploration.staffReviewEnabled,
    staffReviewBatchMax: String(config.exploration.staffReviewBatchMax),
    unlimitedTokens: config.exploration.unlimitedTokens,
    tokenBudget: String(config.exploration.tokenBudget),
    stallRecoveryEnabled: config.exploration.stallRecoveryEnabled,
    stallIdleWaitMs: String(config.exploration.stallIdleWaitMs),
    stallFailureThreshold: String(config.exploration.stallFailureThreshold),
    stallCheckTimeoutMs: String(config.exploration.stallCheckTimeoutMs),
    allHandsEnabled: config.exploration.allHandsEnabled,
    allHandsReportTimeoutMs: String(config.exploration.allHandsReportTimeoutMs),
    allHandsStaffTimeoutMs: String(config.exploration.allHandsStaffTimeoutMs),
    allHandsDecisionTimeoutMs: String(config.exploration.allHandsDecisionTimeoutMs),
    allHandsMaxParticipants: String(config.exploration.allHandsMaxParticipants),
  }))
  return h('div', null,
    h('p', { className: 'v-muted' }, '按“设置项 / 值”两列排列；风险范围 0–5，未标注的数值均为正整数。'),
    h(SectionTitle, { text: '探索与扩展' }),
    h('div', { className: 'v-settings-grid' },
      h(SettingsGridHeader),
      h(SettingRow, { label: '前沿上限', hint: '探索前沿最多保留的候选数量' },
        h(TextInput, { value: form.frontierLimit, onChange: (value) => setForm({ ...form, frontierLimit: value }), ariaLabel: '前沿上限' })),
      h(SettingRow, { label: '风险上限', hint: '0–5' },
        h(TextInput, { value: form.riskCeiling, onChange: (value) => setForm({ ...form, riskCeiling: value }), ariaLabel: '风险上限' })),
      h(SettingRow, { label: '自动批准风险', hint: '0–5' },
        h(TextInput, { value: form.autoApproveRisk, onChange: (value) => setForm({ ...form, autoApproveRisk: value }), ariaLabel: '自动批准风险' })),
      h(SettingRow, { label: '并行批次上限', hint: '一次并行处理的批次数' },
        h(TextInput, { value: form.parallelBatchMax, onChange: (value) => setForm({ ...form, parallelBatchMax: value }), ariaLabel: '并行批次上限' })),
      h(SettingRow, { label: '每节点候选卡上限', hint: '同一节点最多展示的候选动作' },
        h(TextInput, { value: form.maxInlineCandidatesPerNode, onChange: (value) => setForm({ ...form, maxInlineCandidatesPerNode: value }), ariaLabel: '每节点候选卡上限' })),
      h(SettingRow, { label: '参谋评审批次上限', hint: '每批交给参谋评审的候选动作数量' },
        h(TextInput, { value: form.staffReviewBatchMax, onChange: (value) => setForm({ ...form, staffReviewBatchMax: value }), ariaLabel: '参谋评审批次上限' })),
      h(ToggleSetting, { label: '自动扩展探索前沿', hint: '允许系统自动扩展候选动作', checked: form.autoExpand, onChange: (value) => setForm({ ...form, autoExpand: value }) }),
      h(ToggleSetting, { label: '允许参谋为目标补充候选动作', hint: '允许参谋动态补充针对性动作', checked: form.staffReviewEnabled, onChange: (value) => setForm({ ...form, staffReviewEnabled: value }) })),
    h(SectionTitle, { text: '预算' }),
    h('div', { className: 'v-settings-grid' },
      h(SettingsGridHeader),
      h(ToggleSetting, { label: '无限 Token 预算', hint: '默认开启；开启后忽略下方预算', checked: form.unlimitedTokens, onChange: (value) => setForm({ ...form, unlimitedTokens: value }) }),
      h(SettingRow, { label: 'Token 预算', hint: '关闭无限时生效' },
        h(TextInput, { value: form.tokenBudget, onChange: (value) => setForm({ ...form, tokenBudget: value }), ariaLabel: 'Token 预算' }))),
    h(SectionTitle, { text: '停滞恢复' }),
    h('div', { className: 'v-settings-grid' },
      h(SettingsGridHeader),
      h(ToggleSetting, { label: '长时间无活动时自动恢复检查', hint: '默认开启', checked: form.stallRecoveryEnabled, onChange: (value) => setForm({ ...form, stallRecoveryEnabled: value }) }),
      h(SettingRow, { label: '停止检查等待', hint: '毫秒' },
        h(TextInput, { value: form.stallIdleWaitMs, onChange: (value) => setForm({ ...form, stallIdleWaitMs: value }), ariaLabel: '停止检查等待' })),
      h(SettingRow, { label: '连续失败触发阈值', hint: '连续失败达到该次数触发恢复' },
        h(TextInput, { value: form.stallFailureThreshold, onChange: (value) => setForm({ ...form, stallFailureThreshold: value }), ariaLabel: '连续失败触发阈值' })),
      h(SettingRow, { label: '总指挥检查超时', hint: '毫秒' },
        h(TextInput, { value: form.stallCheckTimeoutMs, onChange: (value) => setForm({ ...form, stallCheckTimeoutMs: value }), ariaLabel: '总指挥检查超时' }))),
    h(SectionTitle, { text: '全员大会' }),
    h('div', { className: 'v-settings-grid' },
      h(SettingsGridHeader),
      h(ToggleSetting, { label: '允许卡壳时自动召开全员大会', hint: '默认开启', checked: form.allHandsEnabled, onChange: (value) => setForm({ ...form, allHandsEnabled: value }) }),
      h(SettingRow, { label: '全员会汇报超时', hint: '毫秒' },
        h(TextInput, { value: form.allHandsReportTimeoutMs, onChange: (value) => setForm({ ...form, allHandsReportTimeoutMs: value }), ariaLabel: '全员会汇报超时' })),
      h(SettingRow, { label: '参谋方案超时', hint: '毫秒' },
        h(TextInput, { value: form.allHandsStaffTimeoutMs, onChange: (value) => setForm({ ...form, allHandsStaffTimeoutMs: value }), ariaLabel: '参谋方案超时' })),
      h(SettingRow, { label: '总指挥决议超时', hint: '毫秒' },
        h(TextInput, { value: form.allHandsDecisionTimeoutMs, onChange: (value) => setForm({ ...form, allHandsDecisionTimeoutMs: value }), ariaLabel: '总指挥决议超时' })),
      h(SettingRow, { label: '全员会参与上限', hint: '人' },
        h(TextInput, { value: form.allHandsMaxParticipants, onChange: (value) => setForm({ ...form, allHandsMaxParticipants: value }), ariaLabel: '全员会参与上限' }))),
    h('div', { className: 'v-form-actions' },
      h(SaveButton, { store, t, patch: { exploration: { frontierLimit: num(form.frontierLimit, config.exploration.frontierLimit), riskCeiling: num(form.riskCeiling, config.exploration.riskCeiling), autoExpand: form.autoExpand, autoApproveRisk: num(form.autoApproveRisk, config.exploration.autoApproveRisk), parallelBatchMax: num(form.parallelBatchMax, config.exploration.parallelBatchMax), maxInlineCandidatesPerNode: num(form.maxInlineCandidatesPerNode, config.exploration.maxInlineCandidatesPerNode), staffReviewEnabled: form.staffReviewEnabled, staffReviewBatchMax: num(form.staffReviewBatchMax, config.exploration.staffReviewBatchMax), unlimitedTokens: form.unlimitedTokens, tokenBudget: num(form.tokenBudget, config.exploration.tokenBudget), stallRecoveryEnabled: form.stallRecoveryEnabled, stallIdleWaitMs: num(form.stallIdleWaitMs, config.exploration.stallIdleWaitMs), stallFailureThreshold: num(form.stallFailureThreshold, config.exploration.stallFailureThreshold), stallCheckTimeoutMs: num(form.stallCheckTimeoutMs, config.exploration.stallCheckTimeoutMs), allHandsEnabled: form.allHandsEnabled, allHandsReportTimeoutMs: num(form.allHandsReportTimeoutMs, config.exploration.allHandsReportTimeoutMs), allHandsStaffTimeoutMs: num(form.allHandsStaffTimeoutMs, config.exploration.allHandsStaffTimeoutMs), allHandsDecisionTimeoutMs: num(form.allHandsDecisionTimeoutMs, config.exploration.allHandsDecisionTimeoutMs), allHandsMaxParticipants: num(form.allHandsMaxParticipants, config.exploration.allHandsMaxParticipants) } } })))
}

function ReportTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(config.report)
  return h('div', null,
    h(Field, { label: '标题前缀' }, h(TextInput, { value: form.titlePrefix, onChange: (value) => setForm({ ...form, titlePrefix: value }), ariaLabel: '标题前缀' })),
    h(Field, { label: '页脚' }, h(TextArea, { value: form.footer, onChange: (value) => setForm({ ...form, footer: value }), rows: 2, ariaLabel: '页脚' })),
    h('div', { className: 'v-inline' },
      h(Field, { label: '语言' }, h('select', { className: 'v-select', value: form.language, onChange: (event: { target: { value: string } }) => setForm({ ...form, language: event.target.value === 'en' ? 'en' : 'zh' }) }, h('option', { value: 'zh' }, '中文'), h('option', { value: 'en' }, 'English'))),
      h(Check, { label: '包含证据附录', checked: form.includeEvidence, onChange: (value) => setForm({ ...form, includeEvidence: value }) })),
    h(SaveButton, { store, t, patch: { report: form } }))
}

function AppearanceTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [form, setForm] = useState(config.appearance)
  return h('div', null,
    h('p', { className: 'v-muted' }, t('settings.appearance.hint')),
    h('div', { className: 'v-inline' },
      h(Field, { label: '主色' }, h('input', { type: 'color', value: form.accent, onChange: (event: { target: { value: string } }) => setForm({ ...form, accent: event.target.value }) })),
      h(Field, { label: '辅色' }, h('input', { type: 'color', value: form.accent2, onChange: (event: { target: { value: string } }) => setForm({ ...form, accent2: event.target.value }) }))),
    h('div', { className: 'v-inline' },
      h(Check, { label: '雷达扫描线', checked: form.radarScanline, onChange: (value) => setForm({ ...form, radarScanline: value }) }),
      h(Check, { label: '从上至下扫描线', checked: form.verticalScanline, onChange: (value) => setForm({ ...form, verticalScanline: value }) }),
      h(Check, { label: '连接线移动点', checked: form.edgeFlowDots, onChange: (value) => setForm({ ...form, edgeFlowDots: value }) }),
      h(Check, { label: '网格背景', checked: form.grid, onChange: (value) => setForm({ ...form, grid: value }) }),
      h(Check, { label: '导航小地图', checked: form.minimap, onChange: (value) => setForm({ ...form, minimap: value }) }),
      h(Check, { label: '节点标签', checked: form.labels, onChange: (value) => setForm({ ...form, labels: value }) }),
      h(Check, { label: '跟随 DSH 主题', checked: form.followTheme === true, onChange: (value) => setForm({ ...form, followTheme: value }) })),
    h(Field, { label: '图谱动画' }, h('select', { className: 'v-select', value: form.graphAnimation ?? 'full', onChange: (event: { target: { value: string } }) => setForm({ ...form, graphAnimation: event.target.value === 'off' ? 'off' : event.target.value === 'subtle' ? 'subtle' : 'full' }) }, h('option', { value: 'off' }, '关闭'), h('option', { value: 'subtle' }, '轻微'), h('option', { value: 'full' }, '完整'))),
    h(Field, { label: '密度' }, h('select', { className: 'v-select', value: form.density, onChange: (event: { target: { value: string } }) => setForm({ ...form, density: event.target.value === 'compact' ? 'compact' : event.target.value === 'comfortable' ? 'comfortable' : 'normal' }) },
      h('option', { value: 'compact' }, '紧凑'), h('option', { value: 'normal' }, '标准'), h('option', { value: 'comfortable' }, '宽松'))),
    h(Field, { label: '轨迹显示上限（100–5000）' }, h(TextInput, { value: String(form.traceLimit ?? 500), onChange: (value) => setForm({ ...form, traceLimit: Math.max(100, Math.min(5000, Number.parseInt(value, 10) || 500)) }), ariaLabel: '轨迹显示上限' })),
    h(SaveButton, { store, t, patch: { appearance: form } }))
}

const SECRET_PRESETS: Array<{ name: string; description: string }> = [
  { name: 'FOFA_KEY', description: 'FOFA API Key（fofa-recon 资产测绘）' },
  { name: 'GITHUB_TOKEN', description: 'GitHub Token（GitHub API / 脚本）' },
  { name: 'GH_TOKEN', description: 'GitHub CLI token（gh 命令）' },
  { name: 'REDTEAM_VPS_HOST', description: 'VPS 登录地址 user@host（redteam 技能）' },
  { name: 'REDTEAM_VPS_KEY', description: 'VPS 私钥文件路径（redteam 技能）' },
]
type SecretRow = { name: string; description: string; masked: string; updatedAt: number }

function SecretsTab({ store }: { store: UiStore }): ReactNode {
  const [items, setItems] = useState<SecretRow[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [value, setValue] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const refresh = async (): Promise<void> => {
    setLoading(true)
    const result = await store.listSecrets()
    if (result !== null) setItems(result.secrets)
    setLoading(false)
  }
  useEffect(() => { void refresh() }, [])
  const reset = (): void => { setEditing(null); setName(''); setDescription(''); setValue('') }
  const choosePreset = (preset: { name: string; description: string }): void => { setEditing(null); setName(preset.name); setDescription(preset.description); setValue('') }
  const edit = (row: SecretRow): void => { setEditing(row.name); setName(row.name); setDescription(row.description); setValue('') }
  const save = async (): Promise<void> => {
    const trimmedName = name.trim().toUpperCase()
    if (trimmedName.length === 0) { store.notify('error', '请先填写密钥名，例如 FOFA_KEY'); return }
    if (editing === null && value.trim().length === 0) { store.notify('error', '新密钥必须填写值'); return }
    const ok = await store.saveSecret({
      name: trimmedName,
      description,
      ...(value.length === 0 ? {} : { value }),
    })
    if (ok) { reset(); await refresh() }
  }
  const remove = async (row: SecretRow): Promise<void> => {
    if (!window.confirm(`删除密钥 ${row.name}？`)) return
    if (await store.removeSecret(row.name)) {
      if (editing === row.name) reset()
      await refresh()
    }
  }
  return h('div', null,
    h('p', { className: 'v-muted' }, '在这里保存 FOFA_KEY、GitHub Token、VPS 登录信息等工具密钥。保存后明文写入本机 secrets.json（权限 600），并在专员执行命令时作为同名环境变量注入；密钥值不会进入模型上下文，只向 Agent 暴露变量名。'),
    h('div', { className: 'v-warning-box' }, '注意：这是本机明文密钥。能读取本机文件的人可以读取这些值；不要把这里用于共享账户或生产主密钥。模型 API Key 仍在“模型注册表”中由 DSH credentials 管理。'),
    h('div', { className: 'v-inline', style: { alignItems: 'center', flexWrap: 'wrap', marginBottom: '10px' } },
      h('span', { className: 'v-muted' }, '快捷添加：'),
      ...SECRET_PRESETS.map((preset) => h(Button, { key: preset.name, label: preset.name, size: 'sm', variant: 'ghost', onClick: () => choosePreset(preset) }))),
    h('div', { className: 'v-card', style: { marginBottom: '12px' } },
      h('div', { className: 'v-card-head' }, h('strong', { className: 'v-card-title', style: { flex: 1 } }, editing === null ? '添加密钥' : `修改密钥：${editing}`)),
      h('div', { className: 'v-inline' },
        h(Field, { label: '密钥名（写入命令环境变量，匹配时可用 $FOFA_KEY 等引用）' }, h(TextInput, { value: name, onChange: (next) => setName(next.toUpperCase()), placeholder: 'FOFA_KEY', ariaLabel: '密钥名', disabled: editing !== null })),
        h(Field, { label: '说明（可选）' }, h(TextInput, { value: description, onChange: setDescription, placeholder: '这个密钥用于什么', ariaLabel: '密钥说明' }))),
      h(Field, { label: editing === null ? '密钥值（明文保存）' : '新密钥值（留空表示保持原值；不会回显旧值）' },
        h(TextArea, { value, onChange: setValue, rows: 3, placeholder: '粘贴 token / API key / 私钥内容；保存后只在命令环境变量中出现', ariaLabel: '密钥值' })),
      h('div', { className: 'v-model-actions' },
        h(Button, { label: editing === null ? '保存新密钥' : '保存修改', variant: 'primary', onClick: () => { void save() }, loading: loading, disabled: name.trim().length === 0, disabledReason: name.trim().length === 0 ? '先填写密钥名' : null }),
        editing === null ? null : h(Button, { label: '取消修改', variant: 'ghost', onClick: reset }))),
    h('div', { className: 'v-card-sub', style: { marginBottom: '6px' } }, `已保存密钥（${items.length}）`),
    items.length === 0
      ? h('p', { className: 'v-muted' }, '还没有保存任何工具密钥。')
      : h('div', { style: { display: 'grid', gap: '6px' } }, ...items.map((row) => h('div', { key: row.name, className: 'v-card', style: { marginBottom: 0 } },
        h('div', { className: 'v-card-head' },
          h('strong', { className: 'v-card-title', style: { flex: 1 } }, row.name),
          h('span', { className: 'v-chip' }, row.masked),
          h(Button, { label: '修改', size: 'sm', variant: 'ghost', onClick: () => edit(row) }),
          h(Button, { label: '删除', size: 'sm', variant: 'danger', onClick: () => { void remove(row) } })),
        row.description.length === 0 ? null : h('div', { className: 'v-card-sub' }, row.description)))))
}

function CustomModelsTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [rows, setRows] = useState(() => config.customModels.map((row) => ({ ...row, apiKey: '' })))
  const [modelLists, setModelLists] = useState<Record<string, { status: 'idle' | 'loading' | 'ok' | 'error'; models: string[]; message: string }>>({})
  const [modelTests, setModelTests] = useState<Record<string, { status: 'idle' | 'loading' | 'ok' | 'error'; message: string }>>({})
  const update = (index: number, patch: Record<string, unknown>): void => {
    const row = rows[index]
    setRows(rows.map((candidate, i) => i === index ? { ...candidate, ...patch } : candidate))
    if (row === undefined) return
    if ('baseURL' in patch || 'protocol' in patch || 'apiKey' in patch) {
      setModelLists((current) => {
        if (!(row.id in current)) return current
        const next = { ...current }
        delete next[row.id]
        return next
      })
      setModelTests((current) => ({ ...current, [row.id]: { status: 'idle', message: '' } }))
    } else if ('model' in patch) {
      setModelTests((current) => ({ ...current, [row.id]: { status: 'idle', message: '' } }))
    }
  }
  const save = (): void => {
    void store.saveConfig({
      customModels: rows.map((row) => ({
        id: row.id, name: row.name, baseURL: row.baseURL, protocol: row.protocol,
        model: row.model, reasoning: row.reasoning, provider: row.provider, keyRef: row.keyRef,
        ...(row.apiKey.trim().length === 0 ? {} : { apiKey: row.apiKey.trim() }),
      })),
    })
  }
  const discover = async (row: typeof rows[number]): Promise<void> => {
    setModelLists((current) => ({ ...current, [row.id]: { status: 'loading', models: current[row.id]?.models ?? [], message: '正在获取模型列表…' } }))
    const result = await store.discoverModels({
      baseURL: row.baseURL, protocol: row.protocol, apiKey: row.apiKey.trim(), keyRef: row.keyRef,
    })
    if (result === null) {
      const message = store.getSnapshot().lastError?.message ?? '获取模型列表失败'
      setModelLists((current) => ({ ...current, [row.id]: { status: 'error', models: [], message } }))
      return
    }
    if (result.error !== null) {
      setModelLists((current) => ({ ...current, [row.id]: { status: 'error', models: [], message: result.error ?? '获取模型列表失败' } }))
      store.notify('error', result.error)
      return
    }
    setModelLists((current) => ({ ...current, [row.id]: { status: 'ok', models: result.models, message: `获取到 ${result.models.length} 个模型` } }))
    store.notify('success', `获取到 ${result.models.length} 个模型`)
  }
  const test = async (row: typeof rows[number]): Promise<void> => {
    setModelTests((current) => ({ ...current, [row.id]: { status: 'loading', message: '正在让模型回复“测试成功”…' } }))
    const result = await store.testModel({
      baseURL: row.baseURL, protocol: row.protocol, apiKey: row.apiKey.trim(), keyRef: row.keyRef, model: row.model,
    })
    if (result === null) {
      const message = store.getSnapshot().lastError?.message ?? '模型测试失败'
      setModelTests((current) => ({ ...current, [row.id]: { status: 'error', message } }))
      return
    }
    if (!result.ok) {
      const message = result.error ?? '模型没有回复“测试成功”'
      setModelTests((current) => ({ ...current, [row.id]: { status: 'error', message } }))
      store.notify('error', message)
      return
    }
    setModelTests((current) => ({ ...current, [row.id]: { status: 'ok', message: `模型回复「${result.reply}」，用时 ${result.elapsedMs}ms` } }))
    store.notify('success', '模型测试通过：模型已回复“测试成功”')
  }
  return h('div', null,
    h('p', { className: 'v-muted' }, '添加模型：名称 → Base URL → API Key → 协议 → 模型 id → 思考深度。保存后会注册到 DSH 的 llm-pi-ai provider；档位再按名称绑定。API Key 只写入 DSH 凭据库，不写进插件设置。'),
    h('p', { className: 'v-muted' }, '“获取模型”会请求当前 Base URL 的模型列表；“测试模型”会发送测试请求，只有模型回复“测试成功”才算配置成功。测试使用的是当前表单值，不会自动保存。'),
    ...rows.map((row, index) => {
      const keyReady = row.apiKey.trim().length > 0 || row.hasKey
      const baseReady = row.baseURL.trim().length > 0
      const listState = modelLists[row.id]
      const testState = modelTests[row.id]
      const testTone = testState?.status === 'ok' ? 'success' : testState?.status === 'error' ? 'danger' : testState?.status === 'loading' ? 'info' : 'neutral'
      const testLabel = testState?.status === 'ok' ? '配置成功' : testState?.status === 'error' ? '配置失败' : testState?.status === 'loading' ? '测试中' : '未测试'
      return h('div', { key: row.id, className: 'v-card', style: { marginBottom: '8px' } },
        h('div', { className: 'v-card-head' },
          h('strong', { className: 'v-card-title', style: { flex: 1 } }, row.name || '未命名模型'),
          h('span', { className: 'v-chip' }, row.hasKey ? 'Key 已保存' : 'Key 未保存'),
          h('span', { className: 'v-badge', 'data-tone': testTone }, testLabel),
          h(Button, { label: '删除', variant: 'ghost', onClick: () => setRows(rows.filter((_, i) => i !== index)) })),
        h(Field, { label: '名称（档位下拉显示，必须唯一）' }, h(TextInput, { value: row.name, onChange: (value) => update(index, { name: value }), ariaLabel: '模型名称' })),
        h('div', { className: 'v-inline' },
          h(Field, { label: 'Base URL' }, h(TextInput, { value: row.baseURL, onChange: (value) => update(index, { baseURL: value }), placeholder: 'https://api.example.com/v1', ariaLabel: 'Base URL' })),
          h(Field, { label: '模型 id' }, h(TextInput, { value: row.model, onChange: (value) => update(index, { model: value }), placeholder: 'gpt-4o-mini', ariaLabel: '模型 id' }))),
        h('div', { className: 'v-inline' },
          h(Field, { label: '协议' }, h('select', { className: 'v-select', value: row.protocol, onChange: (event: { target: { value: string } }) => update(index, { protocol: event.target.value }) },
            h('option', { value: 'openai-completions' }, 'OpenAI Completions'), h('option', { value: 'openai-responses' }, 'OpenAI Responses'), h('option', { value: 'anthropic-messages' }, 'Anthropic Messages'))),
          h(Field, { label: '思考深度' }, h('select', { className: 'v-select', value: row.reasoning, onChange: (event: { target: { value: string } }) => update(index, { reasoning: event.target.value }) },
            h('option', { value: 'off' }, 'off'), h('option', { value: 'low' }, 'low'), h('option', { value: 'medium' }, 'medium'), h('option', { value: 'high' }, 'high'), h('option', { value: 'max' }, 'max')))),
        h(Field, { label: 'API Key' }, h(TextInput, { value: row.apiKey, onChange: (value) => update(index, { apiKey: value }), placeholder: row.hasKey ? '已保存，留空不修改' : '必填', ariaLabel: 'API Key', type: 'password' })),
        h('div', { className: 'v-inline', style: { alignItems: 'center', flexWrap: 'wrap' } },
          h(Button, {
            label: '获取模型', onClick: () => { void discover(row) }, loading: listState?.status === 'loading',
            disabled: !baseReady || !keyReady,
            disabledReason: !baseReady ? '先填写 Base URL' : (!keyReady ? '先填写或保存 API Key' : null),
          }),
          h(Button, {
            label: '测试模型', onClick: () => { void test(row) }, loading: testState?.status === 'loading',
            disabled: !baseReady || !keyReady || row.model.trim().length === 0,
            disabledReason: !baseReady ? '先填写 Base URL' : (!keyReady ? '先填写或保存 API Key' : (row.model.trim().length === 0 ? '先填写模型 id' : null)),
          }),
          listState !== undefined ? h('span', { className: 'v-card-sub', style: { margin: 0 } }, listState.message) : null),
        listState !== undefined && listState.models.length > 0
          ? h(Field, { label: '可用模型（从当前 Base URL 获取，选择后填入模型 id）' },
            h('select', {
              className: 'v-select',
              value: listState.models.includes(row.model) ? row.model : '',
              onChange: (event: { target: { value: string } }) => update(index, { model: event.target.value }),
            }, h('option', { value: '' }, '选择模型'), ...listState.models.map((model) => h('option', { key: model, value: model }, model))))
          : null,
        testState !== undefined && testState.message.length > 0
          ? h('div', { className: 'v-card-sub', 'data-tone': testTone }, testState.message)
          : null,
        h('div', { className: 'v-card-sub' }, `provider 路由：${row.provider || '保存后生成'}`))
    }),
    h('div', { className: 'v-model-actions' },
      h(Button, {
        label: '添加模型', onClick: () => {
          const id = `cm_${Date.now().toString(36)}`
          setRows([...rows, { id, name: '', provider: `venery-${id}`, keyRef: `VENERY_MODEL_${id.toUpperCase()}`, baseURL: '', protocol: 'openai-completions', model: '', reasoning: 'medium', hasKey: false, createdAt: Date.now(), apiKey: '' }])
        },
      }),
      h(Button, { label: t('settings.save'), variant: 'primary', onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null } })))
}

const PROMPT_GROUPS = [
  { id: 'global', label: '全局与安全' },
  { id: 'core', label: '核心角色' },
  { id: 'specialists', label: '专员角色' },
  { id: 'templates', label: '上下文模板' },
  { id: 'runtime', label: '本轮运行规则' },
  { id: 'planner', label: 'AI 编排' },
  { id: 'preview', label: '最终预览' },
] as const
type PromptGroup = typeof PROMPT_GROUPS[number]['id']

function PromptsTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [savedPrompts] = useState(() => normalizePrompts(config.prompts))
  const [prompts, setPrompts] = useState(() => normalizePrompts(config.prompts))
  const [group, setGroup] = useState<PromptGroup>('global')
  const [previewTarget, setPreviewTarget] = useState('commander')
  const set = (path: string[], value: string): void => {
    setPrompts((current) => {
      const next = JSON.parse(JSON.stringify(current)) as Record<string, unknown>
      let node = next
      for (const key of path.slice(0, -1)) node = node[key] as Record<string, unknown>
      node[path[path.length - 1] as string] = value
      return next as ConfigView['prompts']
    })
  }
  const field = (path: string[], label: string, rows = 14): ReactNode => {
    const value = path.reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], prompts)
    const text = typeof value === 'string' ? value : ''
    const savedValue = path.reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], savedPrompts)
    const isEmpty = text.trim().length === 0
    return h(Field, { key: path.join('.'), className: 'v-prompt-field', label: `${label}${isEmpty ? '（已关闭 / 空）' : '（已编辑）'}` },
      h(TextArea, { value: text, onChange: (next) => set(path, next), placeholder: `留空表示不注入该段提示词`, ariaLabel: label, rows, className: 'v-prompt-input' }))
  }
  const emptyCount = [
    savedPrompts.common, savedPrompts.securityProtocol,
    ...Object.values(savedPrompts.coreRoles), ...Object.values(savedPrompts.specialistRoles), ...Object.values(savedPrompts.templates),
  ].filter((value) => String(value).trim().length === 0).length
  const PREVIEW_TARGETS: Array<{ key: string; label: string; exec: 'commander' | 'staff' | 'specialist' | 'qa'; taskRole?: (typeof SPECIALIST_ROLE_KEYS)[number] }> = [
    { key: 'commander', label: '总指挥', exec: 'commander' },
    { key: 'staff', label: '参谋', exec: 'staff' },
    { key: 'specialist', label: '专员（通用）', exec: 'specialist' },
    { key: 'qa', label: 'QA', exec: 'qa' },
    ...SPECIALIST_ROLE_KEYS.map((role) => ({ key: role, label: `${roleLabel(role)}专员`, exec: 'specialist' as const, taskRole: role })),
  ]
  const target = PREVIEW_TARGETS.find((item) => item.key === previewTarget) ?? PREVIEW_TARGETS[0]!
  const agentExtra = target.taskRole === undefined ? '' : (() => {
    const spec = config.agentDefaults[target.taskRole] as { prompt?: string } | undefined
    return spec?.prompt ?? ''
  })()
  const previewSections: Array<{ title: string; text: string }> = target === undefined ? [] : [
    { title: '安全与不可信数据协议', text: String(prompts.securityProtocol) },
    { title: '公共指引', text: String(prompts.common) },
    { title: `${roleLabel(target.exec)} 核心提示词`, text: String(prompts.coreRoles[target.exec] ?? '') },
    { title: '本轮运行规则', text: String(target.exec === 'commander' ? prompts.runtime.commanderTurn : target.exec === 'qa' ? prompts.runtime.qaTurn : prompts.runtime.specialistTurn) },
    ...(target.taskRole === undefined ? [] : [
      { title: `${roleLabel(target.taskRole)} 专员提示词`, text: String(prompts.specialistRoles[target.taskRole] ?? '') },
      { title: `${roleLabel(target.taskRole)} Agent 追加提示词`, text: agentExtra },
      ...(target.taskRole === 'report' ? [{ title: '报告输出注入', text: String(prompts.templates.reportInjection ?? '') }] : []),
    ]),
  ]
  const preview = previewSections.map((section) => section.text.trim()).filter((value) => value.length > 0).join('\n\n')
  return h('div', null,
    h('div', { className: 'v-prompt-subtabs' }, PROMPT_GROUPS.map((item) => h('button', {
      key: item.id, type: 'button', className: 'v-tab', 'data-active': group === item.id ? 'true' : 'false',
      onClick: () => setGroup(item.id),
    }, item.label))),
    h('p', { className: 'v-muted' }, `${emptyCount} 个字段仍为默认值；输入框显示当前实际生效内容，编辑并保存后新 Run 使用保存值。保存会完整替换全部提示词。`),
    group === 'global' ? h('div', null,
      field(['securityProtocol'], '安全与不可信数据协议', 16),
      field(['common'], '公共指引（所有角色）', 16)) : null,
    group === 'core' ? h('div', null,
      ...ROLES.map((role) => field(['coreRoles', role], `${roleLabel(role)}提示词`, 16))) : null,
    group === 'specialists' ? h('div', null,
      ...SPECIALIST_ROLE_KEYS.map((role) => field(['specialistRoles', role], `${roleLabel(role)}专员提示词`, 14))) : null,
    group === 'templates' ? h('div', null,
      ...[
        ['missionContext', 'Mission 上下文模板'], ['taskContext', 'Task 上下文模板'], ['qaReview', 'QA 复核模板'],
        ['reportInjection', '报告设置注入模板'], ['boardContext', '看板摘要模板'], ['assetContext', '资产摘要模板'],
        ['explorationContext', '探索摘要模板'], ['traceContext', '轨迹摘要模板'], ['memoryContext', '记忆摘要模板'],
        ['specialistCatalog', '专员目录模板'], ['skillInjection', '技能注入模板'], ['chatDigest', '最近对话模板'], ['agentExtra', '角色追加要求模板'],
      ].map(([key, label]) => field(['templates', key as string], label as string, 10))) : null,
    group === 'runtime' ? h('div', null,
      field(['runtime', 'commanderTurn'], '总指挥本轮规则', 14),
      field(['runtime', 'specialistTurn'], '专员本轮规则', 14),
      field(['runtime', 'qaTurn'], 'QA 本轮规则', 14)) : null,
    group === 'planner' ? h('div', null,
      field(['capabilityPlanner', 'system'], 'AI 编排 System 提示词', 16),
      field(['capabilityPlanner', 'user'], 'AI 编排 User 提示词', 16)) : null,
    group === 'preview' ? h('div', null,
      h('div', { className: 'v-inline', style: { marginBottom: '10px' } },
        h('span', { className: 'v-preview-select-label' }, '被派发对象'),
        h('select', {
          className: 'v-select', value: previewTarget, 'aria-label': '选择被派发对象',
          onChange: (event: { target: { value: string } }) => setPreviewTarget(event.target.value),
        }, PREVIEW_TARGETS.map((item) => h('option', { key: item.key, value: item.key }, item.label)))),
      h('p', { className: 'v-muted' }, '按「安全协议 → 公共指引 → 核心角色 → 专员角色 → Agent 追加」顺序拼接；空段不注入。'),
      h('h4', { className: 'v-preview-heading' }, '最终发送的系统提示词'),
      h('pre', { className: 'v-code-block v-preview-final' }, preview || '已关闭（所有段为空）'),
      h('h4', { className: 'v-preview-heading' }, '分段内容'),
      ...previewSections.map((section, index) => h('div', { key: `${section.title}-${index}`, className: 'v-preview-section' },
        h('div', { className: 'v-preview-section-head' }, section.title, h('span', null, `${section.text.length} 字符`)),
        h('pre', { className: 'v-code-block' }, section.text.trim().length > 0 ? section.text : '（空，此段不会注入）'))),
      h('h4', { className: 'v-preview-heading' }, '运行时上下文模板'),
      ...([
        ['missionContext', 'Mission 上下文'],
        ...(target?.taskRole !== undefined || target?.exec === 'specialist' || target?.exec === 'qa' ? [['taskContext', 'Task 上下文']] : []),
        ...(target?.exec === 'qa' ? [['qaReview', 'QA 复核']] : []),
        ...(target?.taskRole === 'report' ? [['reportInjection', '报告设置注入']] : []),
        ['boardContext', '看板摘要'], ['assetContext', '资产摘要'], ['explorationContext', '探索摘要'],
        ['traceContext', '轨迹摘要'], ['memoryContext', '记忆摘要'],
      ] as Array<[string, string]>).map(([key, label]) => h('div', { key, className: 'v-preview-section' },
        h('div', { className: 'v-preview-section-head' }, label, h('span', null, `${String(prompts.templates[key] ?? '').length} 字符`)),
        h('pre', { className: 'v-code-block' }, String(prompts.templates[key] ?? '').trim().length > 0 ? String(prompts.templates[key]) : '（空，此段不会注入）')))) : null,
    h(Button, { label: '保存提示词', variant: 'primary', onClick: () => { void store.saveConfig({ prompts, replacePrompts: true }) } }))
}

const BUILTIN_TIERS = new Set(['fast', 'deep', 'vision', 'dsh'])

function ModelsTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [tiers, setTiers] = useState<Record<string, { label: string; modelRef: string; provider: string; model: string; reasoningEffort: string; maxTokens: number }>>(() => ({ ...config.modelTiers }))
  const [roleTiers, setRoleTiers] = useState<Record<string, string>>(() => ({ ...config.roleTiers }))
  const [newKey, setNewKey] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [deleteTierKey, setDeleteTierKey] = useState<string | null>(null)
  const previewConfig = { ...config, modelTiers: tiers, roleTiers }
  const setTier = (key: string, patch: Partial<typeof tiers[string]>): void => setTiers({ ...tiers, [key]: { ...tiers[key], ...patch } as typeof tiers[string] })
  const save = (): void => {
    void store.saveConfig({ modelTiers: tiers, roleTiers, replaceModelRoutes: true })
  }
  const addTier = (): void => {
    const key = newKey.trim()
    if (!/^[a-z0-9][a-z0-9_-]{0,39}$/.test(key) || tiers[key] !== undefined) {
      window.alert('档位 key 只能使用小写字母、数字、_、-，不能重复。')
      return
    }
    if (newLabel.trim().length === 0) {
      window.alert('请填写档位显示名。')
      return
    }
    setTiers({ ...tiers, [key]: { label: newLabel.trim(), modelRef: '', provider: '', model: '', reasoningEffort: '', maxTokens: 0 } })
    setNewKey('')
    setNewLabel('')
  }
  return h('div', null,
    h('p', { className: 'v-muted' }, '路由优先级：任务指定档位 → 角色档位 → 角色直接覆盖 → DSH 默认。保存后只影响新的对话和任务；运行中的 Agent 不会被强制切换。'),
    h(SectionTitle, { text: '路由预览' }),
    h('div', { className: 'v-route-table' }, ...ROLES.map((role) => {
      const route = previewRoute(previewConfig, role)
      return h('div', { key: `preview-${role}`, className: 'v-route-row', 'data-invalid': route.valid ? undefined : 'true' },
        h('span', { className: 'v-route-role' }, roleLabel(role)),
        h('span', { className: 'v-route-tier' }, route.tierKey.length === 0 ? '跟随 DSH' : (tiers[route.tierKey]?.label ?? route.tierKey)),
        h('span', { className: 'v-route-result', title: route.warning ?? routeSummary(route) }, routeSummary(route)),
        h('span', { className: 'v-badge', 'data-tone': route.valid ? (route.source === 'dsh-default' ? 'neutral' : 'success') : 'warning' }, route.valid ? (route.source === 'dsh-default' ? '跟随默认' : '已生效') : '未生效'))
    })),
    h(SectionTitle, { text: '模型档位' }),
    ...Object.entries(tiers).map(([key, tier]) => {
      const rolesUsing = ROLES.filter((role) => roleTiers[role] === key)
      const route = previewRoute(previewConfig, 'commander', key)
      return h('div', { key, className: 'v-card', style: { marginBottom: '8px' } },
        h('div', { className: 'v-card-head' },
          h('strong', { className: 'v-card-title', style: { flex: 1 } }, `${tier.label || key} · ${key}`),
          h('span', { className: 'v-badge', 'data-tone': BUILTIN_TIERS.has(key) ? 'neutral' : 'info' }, BUILTIN_TIERS.has(key) ? '内置' : '自定义'),
          h('span', { className: 'v-badge', 'data-tone': route.valid ? 'success' : 'warning' }, route.valid ? '已配置' : '未配置'),
          BUILTIN_TIERS.has(key) ? null : h(Button, {
            label: '删除', variant: 'ghost',
            onClick: () => setDeleteTierKey(key),
          })),
        h('div', { className: 'v-form-grid' },
          h(Field, { label: '显示名' }, h(TextInput, { value: tier.label, onChange: (value) => setTier(key, { label: value }), ariaLabel: `${key} 显示名` })),
          h(Field, { label: '绑定模型注册表' }, h('select', {
            className: 'v-select', value: tier.modelRef,
            onChange: (event: { target: { value: string } }) => {
              const ref = event.target.value
              const model = config.customModels.find((row) => row.id === ref)
              setTier(key, { modelRef: ref, ...(model === undefined ? {} : { provider: model.provider, model: model.model, reasoningEffort: model.reasoning }) })
            },
          }, h('option', { value: '' }, '直接填写 provider / model'), config.customModels.map((row) => h('option', { key: row.id, value: row.id }, row.name)))),
          h(Field, { label: 'Provider' }, h(TextInput, { value: tier.provider, onChange: (value) => setTier(key, { provider: value }), placeholder: '如 deepseek / acme-gateway', ariaLabel: `${key} provider` })),
          h(Field, { label: 'Model' }, h(TextInput, { value: tier.model, onChange: (value) => setTier(key, { model: value }), placeholder: '如 deepseek-chat', ariaLabel: `${key} model` })),
          h(Field, { label: '推理强度' }, h('select', {
            className: 'v-select', value: tier.reasoningEffort,
            onChange: (event: { target: { value: string } }) => setTier(key, { reasoningEffort: event.target.value }),
          }, h('option', { value: '' }, '跟随默认'), h('option', { value: 'off' }, 'off（关闭）'), h('option', { value: 'low' }, 'low（低）'), h('option', { value: 'medium' }, 'medium（中）'), h('option', { value: 'high' }, 'high（高）'), h('option', { value: 'max' }, 'max（最大）'))),
          h(Field, { label: 'Max Tokens（0=默认）' }, h(TextInput, { value: String(tier.maxTokens), onChange: (value) => setTier(key, { maxTokens: num(value, 0) }), ariaLabel: `${key} maxTokens` }))),
        h('div', { className: 'v-card-sub' }, `使用角色：${rolesUsing.map(roleLabel).join('、') || '暂无'} · ${tier.modelRef.length > 0 ? '来源：模型注册表' : '来源：直接填写'} · ${route.valid ? '解析有效' : (route.warning ?? '未配置完整')}`),
        tier.provider.length > 0 !== tier.model.length > 0 ? h('div', { className: 'v-danger-text' }, 'provider 与 model 必须同时填写，否则该档位不会生效。') : null)
    }),
    h(SectionTitle, { text: '新增档位' }),
    h('div', { className: 'v-inline' },
      h(TextInput, { value: newKey, onChange: setNewKey, placeholder: '档位 key，如 local-fast', ariaLabel: '新增档位 key' }),
      h(TextInput, { value: newLabel, onChange: setNewLabel, placeholder: '显示名，如 本地快速', ariaLabel: '新增档位显示名' }),
      h(Button, { label: '新增档位', onClick: addTier })),
    h(SectionTitle, { text: '角色 → 档位' }),
    ...ROLES.map((role) => {
      const route = previewRoute(previewConfig, role)
      return h('div', { key: role, className: 'v-entity-inline-row' },
        h('span', { className: 'v-route-role' }, roleLabel(role)),
        h('select', {
          className: 'v-select',
          value: roleTiers[role] ?? '',
          onChange: (event: { target: { value: string } }) => setRoleTiers({ ...roleTiers, [role]: event.target.value }),
        }, h('option', { value: '' }, '跟随 DSH 默认模型'), Object.entries(tiers).map(([key, tier]) => h('option', { key, value: key }, `${tier.label || key}（${key}）`))),
        h('span', { className: 'v-route-result', title: route.warning ?? routeSummary(route) }, routeSummary(route)),
        h('span', { className: 'v-badge', 'data-tone': route.valid ? 'success' : 'warning' }, route.valid ? '已生效' : '未生效'))
    }),
    h(Button, { label: '保存模型设置', variant: 'primary', onClick: save, state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null } }),
    deleteTierKey === null ? null : h(Modal, {
      title: '删除档位',
      onClose: () => setDeleteTierKey(null),
      actions: [
        h(Button, { key: 'cancel', label: '取消', variant: 'ghost', onClick: () => setDeleteTierKey(null) }),
        h(Button, { key: 'ok', label: '确认删除', variant: 'danger', onClick: () => {
          const next = { ...tiers }
          delete next[deleteTierKey]
          setTiers(next)
          setDeleteTierKey(null)
        } }),
      ],
    }, h('p', null, `删除档位「${tiers[deleteTierKey]?.label ?? deleteTierKey}」？所有使用该档位的角色将回退到下一优先级模型。此操作保存后生效。`)))
}


function RolesTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [prompts, setPrompts] = useState<Record<string, string>>(() => ({ ...config.prompts.coreRoles }))
  const [common, setCommon] = useState(config.prompts.common)
  return h('div', { className: 'v-role-prompt-page' },
    h('p', { className: 'v-muted' }, '角色硬约束不可覆盖；这里只追加指引。'),
    h(SectionTitle, { text: '通用指引（所有角色）' }),
    h(TextArea, { value: common, onChange: setCommon, placeholder: '所有角色共享的工作要求和输出规范', ariaLabel: 'common prompt', rows: 12, className: 'v-role-prompt' }),
    ...ROLES.map((role) => h('div', { key: role },
      h(SectionTitle, { text: roleLabel(role) }),
      h(TextArea, {
        value: prompts[role] ?? '',
        onChange: (value) => setPrompts({ ...prompts, [role]: value }),
        placeholder: `${role} 追加指引`,
        ariaLabel: `${role} prompt`,
        rows: 12,
        className: 'v-role-prompt',
      }))),
    h(Button, {
      label: t('settings.save'),
      variant: 'primary',
      onClick: () => { void store.saveConfig({ prompts: { ...config.prompts, common, coreRoles: prompts } }) },
      state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null },
    }))
}

function MemoryTab({ config, state, store, t }: SettingsProps & { config: ConfigView }): ReactNode {
  const [limits, setLimits] = useState({ maxEntries: String(config.memory.maxEntries), maxChars: String(config.memory.maxChars) })
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [scope, setScope] = useState('project')
  const [source, setSource] = useState('human')
  const [confidence, setConfidence] = useState('0.7')
  const valid = title.trim().length > 0 && content.trim().length > 0 && source.trim().length > 0
  return h('div', null,
    h(SectionTitle, { text: '注入上限' }),
    h('div', { className: 'v-form-grid' },
      h(Field, { label: '最多条数' }, h(TextInput, { value: limits.maxEntries, onChange: (value) => setLimits({ ...limits, maxEntries: value }), ariaLabel: '记忆条数' })),
      h(Field, { label: '最多字符' }, h(TextInput, { value: limits.maxChars, onChange: (value) => setLimits({ ...limits, maxChars: value }), ariaLabel: '记忆字符' }))),
    h(SaveButton, { store, t, patch: { memory: { maxEntries: num(limits.maxEntries, config.memory.maxEntries), maxChars: num(limits.maxChars, config.memory.maxChars) } } }),
    h(SectionTitle, { text: `${t('settings.memory')} (${state.memories.length})` }),
    state.memories.length === 0
      ? h(Empty, { text: t('settings.memory.empty') })
      : state.memories.map((memory) => h('div', { key: memory.id, className: 'v-card', style: { marginBottom: '6px' } },
        h('div', { className: 'v-card-head' },
          h('span', { className: 'v-card-title', style: { flex: 1 } }, memory.title),
          h('span', { className: 'v-badge' }, MEMORY_SCOPE[memory.scope] ?? memory.scope)),
        h('div', { className: 'v-muted', style: { whiteSpace: 'pre-wrap' } }, memory.content),
        h('div', { className: 'v-card-sub' }, `来源：${MEMORY_SOURCE[memory.source] ?? memory.source} · 置信度 ${confidenceLabel(memory.confidence)} · ${memory.author}`),
        h(Button, {
          label: t('settings.memory.delete'),
          variant: 'danger',
          onClick: () => { void store.removeMemory(memory.id) },
          state: { visible: true, enabled: state.capabilities.includes('memory.write'), loading: false, disabledReason: state.capabilities.includes('memory.write') ? null : t('reason.permission') },
        }))),
    h(SectionTitle, { text: t('settings.memory.add') }),
    h(Field, { label: t('settings.memory.title') }, h(TextInput, { value: title, onChange: setTitle, ariaLabel: t('settings.memory.title') })),
    h(Field, { label: t('settings.memory.content') }, h(TextArea, { value: content, onChange: setContent, ariaLabel: t('settings.memory.content'), rows: 3 })),
    h('div', { className: 'v-inline' },
      h(Field, { label: t('settings.memory.scope') }, h('select', { className: 'v-select', value: scope, onChange: (event: { target: { value: string } }) => setScope(event.target.value), ariaLabel: t('settings.memory.scope') }, Object.entries(MEMORY_SCOPE).map(([value, label]) => h('option', { key: value, value }, label)))),
      h(Field, { label: t('settings.memory.source') }, h('select', { className: 'v-select', value: source, onChange: (event: { target: { value: string } }) => setSource(event.target.value), ariaLabel: t('settings.memory.source') }, Object.entries(MEMORY_SOURCE).map(([value, label]) => h('option', { key: value, value }, label)))),
      h(Field, { label: t('settings.memory.confidence') }, h('select', { className: 'v-select', value: confidence, onChange: (event: { target: { value: string } }) => setConfidence(event.target.value), ariaLabel: t('settings.memory.confidence') }, ['0.3', '0.5', '0.7', '0.9', '1'].map((value) => h('option', { key: value, value }, `${Math.round(Number(value) * 100)}%（${Number(value) < 0.4 ? '低' : Number(value) < 0.7 ? '中' : Number(value) < 0.9 ? '较高' : '高'}）`))))),
    h(Button, {
      label: t('settings.memory.add'),
      variant: 'primary',
      onClick: () => {
        void store.addMemory({
          title,
          content,
          tags: [],
          scope,
          source,
          confidence: Number.parseFloat(confidence) || 0.5,
        }).then((ok) => {
          if (ok) {
            setTitle('')
            setContent('')
          }
        })
      },
      state: { visible: true, enabled: valid && state.capabilities.includes('memory.write'), loading: state.pending.has('memory.add'), disabledReason: !state.capabilities.includes('memory.write') ? t('reason.permission') : !valid ? t('reason.noTaskForm') : null },
    }))
}

function SkillsTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [rows, setRows] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const role of SPECIALIST_ROLE_KEYS) {
      const spec = agentDefaultSpec(config, role)
      initial[role] = spec.skills.join(', ')
    }
    return initial
  })
  return h('div', null,
    h('p', { className: 'v-muted' }, '技能列表写入 AgentSpec，用于角色匹配与派发；实际 Skill 由 DSH 技能目录提供。'),
    ...SPECIALIST_ROLE_KEYS.map((role) => h(Field, { key: role, label: roleLabel(role) },
      h(TextInput, { value: rows[role] ?? '', onChange: (value) => setRows({ ...rows, [role]: value }), placeholder: '用英文逗号分隔，例如 dns、port-scan', ariaLabel: `${role} skills` }))),
    h(Button, {
      label: t('settings.save'), variant: 'primary',
      onClick: () => {
        const existing = config.agentDefaults
        const next: Record<string, unknown> = {}
        for (const role of SPECIALIST_ROLE_KEYS) {
          const spec = existing[role] as Record<string, unknown> | undefined
          next[role] = { ...(spec ?? {}), skills: (rows[role] ?? '').split(',').map((item) => item.trim()).filter(Boolean) }
        }
        void store.saveConfig({ agentDefaults: next })
      },
      state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null },
    }))
}

function McpTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [rows, setRows] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {}
    for (const role of SPECIALIST_ROLE_KEYS) {
      const spec = config.agentDefaults[role] as { mcp?: string[] } | undefined
      initial[role] = (spec?.mcp ?? []).join(', ')
    }
    return initial
  })
  return h('div', null,
    h('p', { className: 'v-muted' }, 'MCP 名称写入 AgentSpec 并展示给专员；MCP 服务与工具暴露由 DSH 配置管理。'),
    ...SPECIALIST_ROLE_KEYS.map((role) => h(Field, { key: role, label: roleLabel(role) },
      h(TextInput, { value: rows[role] ?? '', onChange: (value) => setRows({ ...rows, [role]: value }), placeholder: '只填写已配置的 MCP 服务名', ariaLabel: `${role} mcp` }))),
    h(Button, {
      label: t('settings.save'), variant: 'primary',
      onClick: () => {
        const existing = config.agentDefaults
        const next: Record<string, unknown> = {}
        for (const role of SPECIALIST_ROLE_KEYS) {
          const spec = existing[role] as Record<string, unknown> | undefined
          next[role] = { ...(spec ?? {}), mcp: (rows[role] ?? '').split(',').map((item) => item.trim()).filter(Boolean) }
        }
        void store.saveConfig({ agentDefaults: next })
      },
      state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null },
    }))
}

function AutomationTab({ config, store, state, t }: { config: ConfigView; store: UiStore; state: UiState; t: Translator }): ReactNode {
  const rules = config.automation.rules
  const [eventType, setEventType] = useState<AutomationRule['eventType']>('node.created')
  const [role, setRole] = useState('vuln')
  const [title, setTitle] = useState('自动检查 {{value}}')
  const [goal, setGoal] = useState('对 {{value}} 做只读指纹与未授权检查')
  const [acceptance, setAcceptance] = useState('给出 commandId 与结论')
  const [risk, setRisk] = useState('1')
  const [cooldown, setCooldown] = useState('45')
  const [interval, setInterval] = useState('60')
  const [modelTier, setModelTier] = useState('')
  const [depth, setDepth] = useState('2')
  const [filterKind, setFilterKind] = useState('')
  const [filterSeverity, setFilterSeverity] = useState('')
  const [skills, setSkills] = useState('')
  const [mcp, setMcp] = useState('')
  const [requiresApproval, setRequiresApproval] = useState(true)
  const isCore = coreAutomationRole(role)
  const valid = title.trim().length > 0 && goal.trim().length > 0 && (isCore || acceptance.trim().length > 0)
  const canWrite = state.capabilities.includes('automation.write')
  return h('div', null,
    rules.length === 0
      ? h(Empty, { text: t('settings.automation.empty') })
      : rules.map((rule) => h('div', { key: rule.id, className: 'v-card', style: { marginBottom: '6px' } },
        h('div', { className: 'v-card-head' },
          h('span', { className: 'v-card-title', style: { flex: 1 } }, `${AUTOMATION_EVENT_LABEL[rule.eventType] ?? rule.eventType}时 · ${automationTargetLabel(rule.role)}`),
          h('button', {
            type: 'button',
            className: 'v-btn',
            'data-variant': rule.enabled ? 'primary' : 'ghost',
            disabled: !canWrite,
            title: canWrite ? t('settings.automation.enabled') : t('reason.permission'),
            onClick: () => { void store.toggleRule(rule.id, !rule.enabled) },
          }, rule.enabled ? '已启用' : '已停用')),
        h('div', { className: 'v-card-sub' }, `${AUTOMATION_EVENT_LABEL[rule.eventType] ?? rule.eventType} → ${automationTargetLabel(rule.role)} · 冷却 ${Math.round(rule.cooldownMs / 1000)} 秒${coreAutomationRole(rule.role) ? ` · 间隔 ${Math.round((rule.intervalMs ?? 60_000) / 1000)} 秒` : ` · 风险 ${rule.riskLevel}`}`),
        h('div', { className: 'v-muted' }, rule.taskTemplate.titleTemplate),
        h(Button, {
          label: t('settings.automation.remove'),
          variant: 'danger',
          onClick: () => {
            if (store.getSnapshot().settings?.operator.confirmDestructive === false || window.confirm(`确认删除自动化规则「${AUTOMATION_EVENT_LABEL[rule.eventType] ?? rule.eventType}时 · ${automationTargetLabel(rule.role)}」？此操作不可撤销。`)) void store.removeRule(rule.id)
          },
          state: { visible: true, enabled: canWrite, loading: false, disabledReason: canWrite ? null : t('reason.permission') },
        }))),
    h(SectionTitle, { text: '快捷模板' }),
    h('div', { className: 'v-inline', style: { marginBottom: '8px' } },
      h(Button, {
        label: '每 10 分钟 · 总指挥巡检并派发',
        variant: 'ghost',
        onClick: () => { void store.upsertRule(coreAutomationPreset('commander')) },
        state: { visible: true, enabled: canWrite, loading: state.pending.has('automation.upsert'), disabledReason: canWrite ? null : t('reason.permission') },
      }),
      h(Button, {
        label: '每 10 分钟 · 参谋优化任务流程',
        variant: 'ghost',
        onClick: () => { void store.upsertRule(coreAutomationPreset('staff')) },
        state: { visible: true, enabled: canWrite, loading: state.pending.has('automation.upsert'), disabledReason: canWrite ? null : t('reason.permission') },
      })),
    h('p', { className: 'v-muted' }, '核心席位规则不会创建专员 Task，而是唤醒总指挥/参谋处理；总指挥是否直接批准派发取决于当前“授权全部”设置。'),
    h(SectionTitle, { text: t('settings.automation.add') }),
    h('div', { className: 'v-inline' },
      h('select', {
        className: 'v-select',
        value: eventType,
        'aria-label': t('settings.automation.eventType'),
        onChange: (event: { target: { value: string } }) => setEventType(event.target.value as AutomationRule['eventType']),
      }, ['node.created', 'node.updated', 'vuln.created', 'command.finished', 'interval.tick'].map((value) => h('option', { key: value, value }, AUTOMATION_EVENT_LABEL[value] ?? value))),
      h('select', {
        className: 'v-select',
        value: canonicalSpecialistRole(role) ?? role,
        'aria-label': t('settings.automation.role'),
        onChange: (event: { target: { value: string } }) => setRole(event.target.value),
      }, [...CORE_AUTOMATION_ROLE_KEYS, ...SPECIALIST_ROLE_KEYS].map((value) => h('option', { key: value, value },
        coreAutomationRole(value) ? `${roleLabel(value)}（唤醒）` : `${roleLabel(value)}（任务）`))),
      isCore ? null : h(TextInput, { value: risk, onChange: setRisk, ariaLabel: t('settings.automation.risk') })),
    h(Field, { label: isCore ? '规则名称 / 指令标题' : t('settings.automation.titleTemplate') }, h(TextInput, { value: title, onChange: setTitle, ariaLabel: isCore ? '规则名称 / 指令标题' : t('settings.automation.titleTemplate') })),
    h(Field, { label: isCore ? '唤醒指令（支持 {{value}} 等事件占位）' : t('settings.automation.goalTemplate') }, h(TextArea, { value: goal, onChange: setGoal, ariaLabel: isCore ? '唤醒指令' : t('settings.automation.goalTemplate'), rows: 4 })),
    isCore ? null : h(Field, { label: t('settings.automation.acceptanceTemplate') }, h(TextInput, { value: acceptance, onChange: setAcceptance, ariaLabel: t('settings.automation.acceptanceTemplate') })),
    h('div', { className: 'v-inline' },
      h(Field, { label: '冷却（秒）' }, h(TextInput, { value: cooldown, onChange: setCooldown, ariaLabel: '冷却秒' })),
      h(Field, { label: '间隔（秒，interval.tick 用）' }, h(TextInput, { value: interval, onChange: setInterval, ariaLabel: '间隔秒' })),
      h(Field, { label: '递归上限' }, h(TextInput, { value: depth, onChange: setDepth, ariaLabel: '递归上限' })),
      h(Field, { label: '过滤资产类型' }, h('select', {
        className: 'v-select', value: filterKind, ariaLabel: '过滤类型',
        onChange: (event: { target: { value: string } }) => setFilterKind(event.target.value),
      }, h('option', { value: '' }, '全部资产类型'), ...Object.entries(ASSET_KIND_LABEL).map(([value, label]) => h('option', { key: value, value }, label)))),
      h(Field, { label: '最低严重度' }, h('select', {
        className: 'v-select', value: filterSeverity, ariaLabel: '最低严重度',
        onChange: (event: { target: { value: string } }) => setFilterSeverity(event.target.value),
      }, h('option', { value: '' }, '不限制'), ...Object.entries(SEVERITY_LABEL).map(([value, label]) => h('option', { key: value, value }, label))))),
    isCore ? null : h('div', { className: 'v-inline' },
      h(Field, { label: '模型档位' }, h('select', { className: 'v-select', value: modelTier, onChange: (event: { target: { value: string } }) => setModelTier(event.target.value) },
        h('option', { value: '' }, '跟随角色档位'), ...Object.entries(config.modelTiers).map(([key, tier]) => h('option', { key, value: key }, `${key} · ${tier.label}`)))),
      h(Field, { label: '技能（逗号）' }, h(TextInput, { value: skills, onChange: setSkills, ariaLabel: '自动化技能' })),
      h(Field, { label: 'MCP（逗号）' }, h(TextInput, { value: mcp, onChange: setMcp, ariaLabel: '自动化 MCP' }))),
    isCore ? null : h(Check, { label: '需要人类/总指挥批准后才派发', checked: requiresApproval, onChange: setRequiresApproval }),
    h(Button, {
      label: t('settings.automation.add'),
      variant: 'primary',
      onClick: () => {
        const riskLevel = Math.max(0, Math.min(5, Number.parseInt(risk, 10) || 0))
        void store.upsertRule({
          id: '',
          enabled: true,
          eventType,
          filters: { kind: filterKind, valuePattern: '', tag: '', status: '', minSeverity: filterSeverity },
          role,
          taskTemplate: { titleTemplate: title, goalTemplate: goal, acceptanceTemplate: isCore ? `由${roleLabel(role)}按指令自行处理` : acceptance },
          modelTier,
          skills: skills.split(',').map((item) => item.trim()).filter(Boolean),
          mcp: mcp.split(',').map((item) => item.trim()).filter(Boolean),
          cooldownMs: Math.max(0, Number.parseInt(cooldown, 10) || 0) * 1000,
          intervalMs: Math.max(1, Number.parseInt(interval, 10) || 60) * 1000,
          dedupeKey: '',
          requiresApproval,
          maxAutomationDepth: Math.max(0, Math.min(10, Number.parseInt(depth, 10) || 0)),
          riskLevel,
        })
      },
      state: { visible: true, enabled: valid && canWrite, loading: state.pending.has('automation.upsert'), disabledReason: !canWrite ? t('reason.permission') : !valid ? t('reason.noTaskForm') : null },
    }))
}

function BoardTab({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const [limit, setLimit] = useState(String(config.board.limit))
  return h('div', null,
    h(Field, { label: '看板上限（50..1000；超限自动压缩最早一半 Agent 条目）' },
      h(TextInput, { value: limit, onChange: setLimit, ariaLabel: '看板上限' })),
    h(Button, {
      label: t('settings.save'),
      variant: 'primary',
      onClick: () => { void store.saveConfig({ board: { limit: Number.parseInt(limit, 10) } }) },
      state: { visible: true, enabled: true, loading: state_pendingPlaceholder(store, 'config.set'), disabledReason: null },
    }))
}
