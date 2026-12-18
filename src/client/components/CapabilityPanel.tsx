import { Fragment, h, useEffect, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { ConfigView, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { Button, Empty, Field, Modal, SectionTitle, TextArea, TextInput } from './ui.js'
import { CAPABILITY_ROLE_KEYS, defaultCapabilitySettings, type CapabilityRoleKey, type CapabilitySettings, type SkillScanResult } from '../../shared/capability-types.js'
import { roleLabel } from '../labels.js'
import { previewRoute, routeSummary } from '../model-routing-preview.js'

type CapTab = 'skills' | 'mcp' | 'assign' | 'ai'
const TABS: Array<{ id: CapTab; label: string }> = [
  { id: 'skills', label: '技能库' },
  { id: 'mcp', label: 'MCP 服务' },
  { id: 'assign', label: 'Agent 挂载' },
  { id: 'ai', label: 'AI 自动配置' },
]

function Checkbox({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }): ReactNode {
  return h('label', { className: 'v-check' }, h('input', { type: 'checkbox', checked, onChange: (event: { target: { checked: boolean } }) => onChange(event.target.checked) }), label)
}

function normalizeCapability(value: unknown): CapabilitySettings {
  const base = defaultCapabilitySettings()
  const raw = typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
  const skills = typeof raw.skills === 'object' && raw.skills !== null ? raw.skills as Record<string, unknown> : {}
  const mcp = typeof raw.mcp === 'object' && raw.mcp !== null ? raw.mcp as Record<string, unknown> : {}
  const ai = typeof raw.ai === 'object' && raw.ai !== null ? raw.ai as Record<string, unknown> : {}
  const assignments = (source: unknown): Record<CapabilityRoleKey, string[]> => {
    const out = { ...base.skills.assignments }
    if (typeof source === 'object' && source !== null) {
      for (const key of CAPABILITY_ROLE_KEYS) {
        const value = (source as Record<string, unknown>)[key]
        out[key] = Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
      }
    }
    return out
  }
  return {
    skills: {
      ...base.skills,
      progressive: { ...base.skills.progressive, ...(typeof skills.progressive === 'object' && skills.progressive !== null ? skills.progressive : {}) },
      directories: Array.isArray(skills.directories) ? skills.directories.filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null).map((row) => ({
        path: String(row.path ?? ''), enabled: row.enabled !== false, recursive: row.recursive !== false,
        maxDepth: Math.max(1, Math.min(32, Number(row.maxDepth) || 8)), followSymlinks: row.followSymlinks === true,
        excludeDirs: Array.isArray(row.excludeDirs) ? row.excludeDirs.filter((item): item is string => typeof item === 'string') : [],
      })) : [],
      assignments: assignments(skills.assignments),
      maxFileBytes: Number(skills.maxFileBytes) || base.skills.maxFileBytes,
      maxSkills: Number(skills.maxSkills) || base.skills.maxSkills,
      lastScanAt: typeof skills.lastScanAt === 'number' ? skills.lastScanAt : null,
    },
    mcp: {
      assignments: assignments(mcp.assignments),
      servers: Array.isArray(mcp.servers) ? mcp.servers.filter((row): row is Record<string, unknown> => typeof row === 'object' && row !== null) as unknown as CapabilitySettings['mcp']['servers'] : [],
    },
    ai: {
      tier: typeof ai.tier === 'string' ? ai.tier : '',
      maxSkillsPerRole: Number(ai.maxSkillsPerRole) || base.ai.maxSkillsPerRole,
      maxMcpPerRole: Number(ai.maxMcpPerRole) || base.ai.maxMcpPerRole,
      mode: ai.mode === 'replace' ? 'replace' : 'merge',
    },
  }
}

export function CapabilityPanel({ config, store, t, initialTab = 'skills' }: { config: ConfigView; store: UiStore; t: Translator; initialTab?: CapTab }): ReactNode {
  const initial = normalizeCapability(config.capability)
  const [tab, setTab] = useState<CapTab>(initialTab)
  const [directories, setDirectories] = useState(initial.skills.directories)
  const [progressive, setProgressive] = useState(initial.skills.progressive)
  const [maxSkills, setMaxSkills] = useState(initial.skills.maxSkills)
  const [skillAssign, setSkillAssign] = useState<Record<string, string[]>>({ ...initial.skills.assignments })
  const [mcpAssign, setMcpAssign] = useState<Record<string, string[]>>({ ...initial.mcp.assignments })
  const [servers, setServers] = useState(initial.mcp.servers)
  const [serverDraft, setServerDraft] = useState<Record<string, unknown>>({ name: '', transport: 'streamable-http', command: '', args: '', env: '', url: '', headers: '', startupTimeoutMs: 30000 })
  const [addingServer, setAddingServer] = useState(false)
  const [editingServer, setEditingServer] = useState<string | null>(null)
  const initialTier = (() => {
    const saved = initial.ai.tier
    if (saved.length === 0) return ''
    return previewRoute(config, 'commander', saved).valid ? saved : ''
  })()
  const [ai, setAi] = useState({ ...initial.ai, tier: initialTier })
  const [scan, setScan] = useState<SkillScanResult | null>(null)
  const [mcp, setMcp] = useState<{ available: boolean; services: Array<Record<string, unknown>>; error: string | null } | null>(null)
  const [newPath, setNewPath] = useState('')
  const [viewSkill, setViewSkill] = useState<{ name: string; content: string } | null>(null)
  const [editingRole, setEditingRole] = useState<CapabilityRoleKey | null>(null)
  const [aiResult, setAiResult] = useState<Record<string, unknown> | null>(null)
  const [systemPrompt, setSystemPrompt] = useState((config.prompts?.capabilityPlanner?.system ?? '').trim() || (config as { promptDefaults?: { capabilityPlanner?: { system?: string } } }).promptDefaults?.capabilityPlanner?.system || '')
  const [userPrompt, setUserPrompt] = useState((config.prompts?.capabilityPlanner?.user ?? '').trim() || (config as { promptDefaults?: { capabilityPlanner?: { user?: string } } }).promptDefaults?.capabilityPlanner?.user || '')
  const [feedback, setFeedback] = useState('')
  const [busy, setBusy] = useState('')
  const load = async (): Promise<void> => {
    const [nextScan, nextMcp] = await Promise.all([store.scanSkills({ refresh: false, directories }), store.listMcpServices()])
    if (nextScan !== null) setScan(nextScan)
    if (nextMcp !== null) setMcp(nextMcp)
  }
  useEffect(() => { void load() }, [])
  const skillList = (scan?.skills ?? []) as unknown as Array<Record<string, unknown>>
  const mcpServices = Array.isArray(mcp?.services) ? mcp.services : []
  const save = (): void => {
    const capability: CapabilitySettings = {
      skills: { ...initial.skills, directories, progressive, maxSkills: Math.max(1, Math.min(128, maxSkills)), assignments: skillAssign as Record<CapabilityRoleKey, string[]> },
      mcp: { assignments: mcpAssign as Record<CapabilityRoleKey, string[]>, servers },
      ai,
    }
    void store.saveConfig({ capability }).then((ok) => { if (!ok) return; void store.scanSkills({ refresh: true, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills }).then((result) => { if (result !== null) { setScan(result); store.notify('success', `设置已保存，扫描完成：${result.skills.length} 个技能`) } }); void store.applyMcp().then((result) => { if (result !== null && result.errors.length > 0) store.notify('error', result.errors.join('；')) }) })
  }
  const openSkill = async (name: string): Promise<void> => {
    const result = await store.readSkill(name)
    if (result !== null) setViewSkill({
      name: result.name,
      content: result.content,
    })
  }
  const aiTier = ai.tier
  const tierRoute = aiTier.length === 0 ? null : previewRoute({ ...config, modelTiers: config.modelTiers ?? {}, roleTiers: config.roleTiers ?? {} }, 'commander', aiTier)
  const aiValid = aiTier.length === 0 || tierRoute?.valid === true
  const mcpCards = mcpServices.map((service) => h('div', { key: String(service.name), className: 'v-capability-card' },
    h('div', { className: 'v-card-head' },
      h('strong', { className: 'v-card-title', style: { flex: 1 } }, String(service.name)),
      h('span', { className: 'v-badge', 'data-tone': String(service.statusTone) }, String(service.statusLabel))),
    h('div', { className: 'v-card-sub' }, `工具 ${service.toolCount ?? '?'} 个 · ${service.configured ? 'DSH 已配置' : '未配置'}${service.lastError ? ` · ${String(service.lastError)}` : ''}`),
    h('div', { className: 'v-inline' },
      h(Button, { label: busy === `probe-${String(service.name)}` ? '探测中…' : '探测', size: 'sm', loading: busy === `probe-${String(service.name)}`, onClick: () => {
        setBusy(`probe-${String(service.name)}`)
        void store.probeMcp(String(service.name)).finally(() => setBusy(''))
      } }),
      h(Button, { label: '重启', size: 'sm', variant: 'danger', disabled: busy.startsWith('probe-'), onClick: () => {
        if (!window.confirm(`重启 MCP 服务「${String(service.name)}」？`)) return
        setBusy(`restart-${String(service.name)}`)
        void store.restartMcp(String(service.name)).then(() => load()).finally(() => setBusy(''))
      } }))))
  const configuredMcpCards = servers.map((server) => h('div', { key: String(server.name), className: 'v-capability-card' },
    h('div', { className: 'v-card-head' },
      h('strong', { className: 'v-card-title', style: { flex: 1 } }, String(server.name)),
      h('span', { className: 'v-badge', 'data-tone': server.enabled === false ? 'neutral' : 'success' }, server.enabled === false ? '已停用' : '已启用')),
    h('div', { className: 'v-card-sub' }, `${String(server.transport ?? 'streamable-http')} · ${server.url ? String(server.url) : String(server.command ?? '')}`),
    h('div', { className: 'v-inline' },
      h(Button, { label: '编辑', size: 'sm', onClick: () => {
        setEditingServer(String(server.name))
        setServerDraft({
          name: String(server.name), transport: String(server.transport ?? 'streamable-http'),
          command: String(server.command ?? ''), args: Array.isArray(server.args) ? server.args.join(' ') : '',
          env: Object.entries((server.env ?? {}) as Record<string, string>).map(([key, value]) => `${key}=${value}`).join('\n'),
          url: String(server.url ?? ''),
          headers: Object.entries((server.headers ?? {}) as Record<string, string>).map(([key, value]) => `${key}=${value}`).join('\n'),
          startupTimeoutMs: Number(server.startupTimeoutMs) || 30000,
        } as Record<string, unknown>)
        setAddingServer(true)
      } }),
      h(Button, { label: server.enabled === false ? '启用' : '停用', size: 'sm', variant: 'ghost', onClick: () => setServers(servers.map((row) => row.name === server.name ? { ...row, enabled: row.enabled === false } : row)) }),
      h(Button, { label: '删除', size: 'sm', variant: 'danger', onClick: () => { if (window.confirm(`删除 MCP 服务「${String(server.name)}」？保存后生效。`)) setServers(servers.filter((row) => row.name !== server.name)) } }))))
  const mcpContent = mcp === null
    ? h(Empty, { text: '正在读取 MCP 服务…' })
    : mcp.available === false
      ? h('div', { className: 'v-warning-box' }, mcp.error ?? '当前 DSH 环境没有启用 mcp-manager 服务')
      : mcpServices.length === 0
        ? h(Empty, { text: 'DSH 中还没有可用的 MCP 服务。请先在 DSH 的 MCP 管理器中配置。' })
        : h('div', null, ...mcpCards)

  return h('div', null,
    h('div', { className: 'v-prompt-subtabs' }, TABS.map((item) => h('button', {
      key: item.id, type: 'button', className: 'v-tab', 'data-active': tab === item.id ? 'true' : 'false',
      onClick: () => setTab(item.id),
    }, item.label))),
    tab === 'skills' ? h('div', null,
      h('div', { className: 'v-inline', style: { marginBottom: '10px' } },
        h(TextInput, { value: newPath, onChange: setNewPath, placeholder: '技能目录绝对路径，例如 /opt/skills', ariaLabel: '技能目录' }),
        h(Button, { label: '添加目录', size: 'sm', disabled: busy === 'scan', onClick: () => {
          const path = newPath.trim()
          if (!path.startsWith('/')) { store.notify('error', '必须是绝对路径'); return }
          if (directories.some((row) => row.path === path)) { store.notify('error', '该目录已添加'); return }
          const next = [...directories, { path, enabled: true, recursive: true, maxDepth: 8, followSymlinks: false, excludeDirs: [] }]
          setDirectories(next)
          setNewPath('')
          setBusy('scan')
          void store.scanSkills({ refresh: true, directories: next }).then((result) => { if (result !== null) setScan(result) }).finally(() => setBusy(''))
        } }),
        h(Button, { label: busy === 'scan' ? '扫描中…' : '重新扫描', size: 'sm', loading: busy === 'scan', disabled: busy === 'scan', onClick: () => { setBusy('scan'); void store.scanSkills({ refresh: true, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills }).then((result) => { if (result !== null) { setScan(result); store.notify(result.skills.length > 0 ? 'success' : 'error', result.skills.length > 0 ? `扫描完成：${result.skills.length} 个技能，${result.invalid.length} 个无效条目` : `扫描完成：0 个技能。已检查 ${(result.diagnostics?.totalDirectoriesVisited ?? 0)} 个目录、${(result.diagnostics?.totalFilesInspected ?? 0)} 个文件。`) } }).finally(() => setBusy('')) } })),
      scan === null ? null : h('div', { className: 'v-capability-meta', style: { padding: '4px 0 8px' } }, `上次扫描：${new Date(scan.scannedAt).toLocaleTimeString()} · ${scan.directories.length} 个目录 · ${scan.skills.length} 个技能 · ${scan.invalid.length} 个无效 · ${scan.diagnostics?.elapsedMs ?? 0}ms${scan.diagnostics?.cacheHit ? ' · 缓存' : ''}`),
      h(SectionTitle, { text: `加载目录（${directories.length}）` }),
      directories.length === 0 ? h(Empty, { text: '还没有技能加载目录。添加一个包含 SKILL.md 或 <name>.md 的目录，然后重新扫描。' })
        : directories.map((directory, index) => {
          const row = (scan?.directories ?? []).find((item) => item.path === directory.path)
          return h('div', { key: directory.path, className: 'v-capability-dir' },
            h('div', { className: 'v-capability-row' },
              h(Checkbox, { label: '', checked: directory.enabled, onChange: (value: boolean) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, enabled: value } : item)) }),
              h('code', { className: 'v-capability-path' }, directory.path),
              h('span', { className: 'v-badge', 'data-tone': row?.status === 'ok' ? 'success' : row?.status === 'no-skills' ? 'warning' : 'danger' }, row === undefined ? '未扫描' : ({ ok: '可读', 'no-skills': '无技能', missing: '不存在', 'not-directory': '不是目录', 'permission-denied': '无权限', 'scan-failed': '扫描失败' } as Record<string, string>)[row.status] ?? row.status),
              h('span', { className: 'v-capability-meta' }, row === undefined ? '' : `${row.skillCount} 技能 · ${row.directoriesVisited} 目录 · ${row.filesInspected} 文件`),
              h(Button, { label: '↑', size: 'sm', disabled: index === 0, onClick: () => { const next = [...directories]; const tmp = next[index - 1]!; next[index - 1] = next[index]!; next[index] = tmp; setDirectories(next) } }),
              h(Button, { label: '↓', size: 'sm', disabled: index === directories.length - 1, onClick: () => { const next = [...directories]; const tmp = next[index + 1]!; next[index + 1] = next[index]!; next[index] = tmp; setDirectories(next) } }),
              h(Button, { label: '删除', size: 'sm', variant: 'danger', disabled: busy === 'scan', onClick: () => setDirectories(directories.filter((item) => item.path !== directory.path)) })),
            h('div', { className: 'v-capability-dir-options' },
              h(Checkbox, { label: '递归扫描', checked: directory.recursive, onChange: (value: boolean) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, recursive: value } : item)) }),
              h('label', { className: 'v-check' }, '最大深度', h('input', { className: 'v-input', style: { width: '64px', height: '26px' }, type: 'number', value: directory.maxDepth, disabled: !directory.recursive, onChange: (event: { target: { value: string } }) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, maxDepth: Math.max(1, Math.min(32, Number(event.target.value) || 8)) } : item)) })),
              h(Checkbox, { label: '跟随符号链接', checked: directory.followSymlinks, onChange: (value: boolean) => setDirectories(directories.map((item) => item.path === directory.path ? { ...item, followSymlinks: value } : item)) }),
              row !== undefined && (row.warnings ?? []).length > 0 ? h('span', { className: 'v-capability-meta' }, `诊断 ${(row.warnings ?? []).length} 条`) : null),
            row !== undefined && (row.warnings ?? []).length > 0 ? h('details', { className: 'v-capability-warnings' }, h('summary', null, `查看诊断 (${(row.warnings ?? []).length})`), ...(row.warnings ?? []).map((warning, warningIndex) => h('div', { key: warningIndex, className: 'v-muted' }, `- ${warning}`))) : null)
        }),
      h('details', { className: 'v-capability-help' },
        h('summary', null, '为什么目录里有 Skill 却扫描不到？'),
        h('div', { className: 'v-muted' }, '1. 目录是否启用「递归扫描」？'),
        h('div', { className: 'v-muted' }, '2. 支持 根目录/<name>/SKILL.md、根目录/category/<name>/SKILL.md、根目录/<name>.md。'),
        h('div', { className: 'v-muted' }, '3. 文件是否超过最大文件大小？'),
        h('div', { className: 'v-muted' }, '4. frontmatter 是否包含 name（kebab-case）和 description？'),
        h('div', { className: 'v-muted' }, '5. 目录是否在排除列表中（node_modules、.git、dist 等）？'),
        h('div', { className: 'v-muted' }, '6. 是否超过最大递归深度或最大技能数？'),
        h('div', { className: 'v-muted' }, '7. 扩展名是否为 .md（大小写不敏感）？')),
      h(SectionTitle, { text: '渐进式加载' }),
      h(Checkbox, { label: '启用渐进式加载（只注入目录，Agent 按需加载正文）', checked: progressive.enabled, onChange: (value: boolean) => setProgressive({ ...progressive, enabled: value }) }),
      h('div', { className: 'v-form-grid' },
        h(Field, { label: '目录条数上限（1-128）' }, h(TextInput, { value: String(progressive.catalogSize), onChange: (value) => setProgressive({ ...progressive, catalogSize: Math.max(1, Math.min(128, Number(value) || 8)) }), ariaLabel: '目录条数' })),
        h(Field, { label: '单次运行最多加载（1-128）' }, h(TextInput, { value: String(progressive.maxLoadedSkillsPerRun), onChange: (value) => setProgressive({ ...progressive, maxLoadedSkillsPerRun: Math.max(1, Math.min(128, Number(value) || 4)) }), ariaLabel: '最多加载技能' })),
        h(Field, { label: '加载总字节上限' }, h(TextInput, { value: String(progressive.maxLoadedBytesPerRun), onChange: (value) => setProgressive({ ...progressive, maxLoadedBytesPerRun: Math.max(1024, Number(value) || 131072) }), ariaLabel: '加载字节上限' })),
        h(Field, { label: '扫描技能总数上限（1-128）' }, h(TextInput, { value: String(maxSkills), onChange: (value) => setMaxSkills(Math.max(1, Math.min(128, Number(value) || 128))), ariaLabel: '技能总数上限' }))),
      h(SectionTitle, { text: `技能（${skillList.length}）` }),
      skillList.length === 0 ? h(Empty, { text: '还没有扫描到技能。添加目录后点击重新扫描。' })
        : skillList.map((skill) => h('div', { key: String(skill.name), className: 'v-capability-card' },
          h('div', { className: 'v-card-head' },
            h('strong', { className: 'v-card-title', style: { flex: 1 } }, String(skill.name)),
            h('span', { className: 'v-badge', 'data-tone': skill.modelInvocable ? 'success' : 'warning' }, skill.modelInvocable ? '可模型调用' : '仅用户调用')),
          h('div', { className: 'v-muted' }, String(skill.description)),
          h('div', { className: 'v-card-sub' }, `${String(skill.path)} · ${Math.round(Number(skill.bytes) / 1024 * 10) / 10} KB`),
          h('div', { className: 'v-inline' },
            h(Button, { label: '查看指令', size: 'sm', onClick: () => { void openSkill(String(skill.name)) } }),
            h(Button, { label: '复制名称', size: 'sm', variant: 'ghost', onClick: () => { void navigator.clipboard?.writeText(String(skill.name)); store.notify('success', '技能名已复制') } })))),
      (scan?.invalid.length ?? 0) > 0 ? h('div', null,
        h(SectionTitle, { text: `无法加载的条目（${scan?.invalid.length ?? 0}）` }),
        ...(scan?.invalid ?? []).map((entry, index) => h('div', { key: `${entry.path}-${index}`, className: 'v-capability-row' },
          h('span', { className: 'v-badge', 'data-tone': 'danger' }, '错误'),
          h('code', { className: 'v-capability-path' }, entry.path),
          h('span', { className: 'v-capability-meta' }, entry.reason)))) : null)
      : null,
    tab === 'mcp' ? h('div', null,
      h('p', { className: 'v-muted' }, 'MCP 服务由 DSH 全局管理。本页只读取状态、探测/重启，并决定哪些 Agent 可以使用。环境变量/请求头中可用 ${secret:FOFA_KEY} 引用“设置 → 密钥与令牌”保存的值；这些值不会写进 MCP 配置本身。'),
      h('div', { className: 'v-inline', style: { marginBottom: '10px' } },
        h(Button, { label: '添加 MCP 服务', size: 'sm', onClick: () => { setEditingServer(null); setServerDraft({ name: '', transport: 'streamable-http', command: '', args: '', env: '', url: '', headers: '', startupTimeoutMs: 30000 }); setAddingServer(true) } }),
        h(Button, { label: '刷新状态', size: 'sm', variant: 'ghost', onClick: () => { void load() } })),
      configuredMcpCards.length > 0 ? h('div', { style: { marginBottom: '12px' } }, h('div', { className: 'v-card-sub' }, '已配置的插件侧 MCP 服务'), configuredMcpCards) : null,
      mcpContent)
      : null,
    tab === 'assign' ? h('div', null,
      h('p', { className: 'v-muted' }, '决定每个角色可以使用哪些技能和 MCP。技能会在运行前注入提示词；MCP 只放行已分配服务的工具。'),
      ...CAPABILITY_ROLE_KEYS.map((role) => h('div', { key: role, className: 'v-assign-row' },
        h('div', { className: 'v-assign-role' }, h('strong', null, roleLabel(role)), h('span', null, `${(skillAssign[role] ?? []).length} 技能 · ${(mcpAssign[role] ?? []).length} MCP`)),
        h('div', { className: 'v-assign-chips' }, ...[...(skillAssign[role] ?? []).slice(0, 2).map((name) => h('span', { key: name, className: 'v-chip' }, name)),
          ...(mcpAssign[role] ?? []).slice(0, 2).map((name) => h('span', { key: `m-${name}`, className: 'v-chip' }, `MCP:${name}`))]),
        h(Button, { label: '编辑挂载', size: 'sm', onClick: () => setEditingRole(role) })))) : null,
    tab === 'ai' ? h('div', null,
      h('div', { className: 'v-warning-box' }, 'AI 根据技能描述、MCP 状态和角色职责生成挂载建议；建议不会自动保存，必须确认后保存。'),
      h('div', { className: 'v-form-grid' },
        h(Field, { label: 'AI 模型档位' }, h('select', { className: 'v-select', value: ai.tier, onChange: (event: { target: { value: string } }) => setAi({ ...ai, tier: event.target.value }) },
          h('option', { value: '' }, '跟随 DSH 默认'),
          ...['fast', 'deep', 'vision', 'dsh'].map((key) => {
            const tier = config.modelTiers[key]
            const ok = tier !== undefined && tier.provider.trim().length > 0 && tier.model.trim().length > 0
            return h('option', { key, value: key }, `${key} · ${tier?.label ?? key}${ok ? '' : '（未配置）'}`)
          }),
          ...Object.entries((config.modelTiers ?? {}) as Record<string, { label: string }>).filter(([key]) => !['fast', 'deep', 'vision', 'dsh'].includes(key)).map(([key, tier]) => h('option', { key, value: key }, `${key} · ${tier.label}`)))),
        h(Field, { label: '分配模式' }, h('select', { className: 'v-select', value: ai.mode, onChange: (event: { target: { value: string } }) => setAi({ ...ai, mode: event.target.value === 'replace' ? 'replace' : 'merge' }) },
          h('option', { value: 'merge' }, '合并补齐'), h('option', { value: 'replace' }, '完全重排'))),
        h(Field, { label: '每角色技能上限' }, h(TextInput, { value: String(ai.maxSkillsPerRole), onChange: (value) => setAi({ ...ai, maxSkillsPerRole: Math.max(1, Math.min(20, Number(value) || 8)) }), ariaLabel: 'AI 技能上限' })),
        h(Field, { label: '每角色 MCP 上限' }, h(TextInput, { value: String(ai.maxMcpPerRole), onChange: (value) => setAi({ ...ai, maxMcpPerRole: Math.max(1, Math.min(10, Number(value) || 4)) }), ariaLabel: 'AI MCP 上限' }))),
      h('p', { className: 'v-muted' }, aiTier.length === 0 ? '实际模型：跟随 DSH 默认模型' : aiValid ? `实际模型：${routeSummary(tierRoute!)}` : aiTier === 'fast' ? '快速档（fast）尚未配置 provider/model。请先在模型档位补全，或选择“跟随 DSH 默认”。' : `档位 ${aiTier} 尚未配置 provider/model。`),
      h(SectionTitle, { text: '发给 AI 的提示词（可直接编辑）' }),
      h(Field, { label: 'System 提示词', className: 'v-prompt-box-field' }, h(TextArea, { value: systemPrompt, onChange: setSystemPrompt, rows: 30, className: 'v-prompt-input v-prompt-box', ariaLabel: 'AI System 提示词' })),
      h(Field, { label: 'User 提示词（模板变量：{{skillsJson}} {{mcpJson}} {{rolesJson}} {{maxSkillsPerRole}} {{maxMcpPerRole}} {{mode}}）', className: 'v-prompt-box-field' }, h(TextArea, { value: userPrompt, onChange: setUserPrompt, rows: 30, className: 'v-prompt-input v-prompt-box', ariaLabel: 'AI User 提示词' })),
      h(Field, { label: '如果这次配得不好，告诉 AI 怎么改（可选）', className: 'v-prompt-box-field' }, h(TextArea, { value: feedback, onChange: setFeedback, rows: 9, className: 'v-prompt-box', placeholder: '例如：信息收集不要挂 MCP；漏洞探测多给 web 技能；报告角色只保留报告技能', ariaLabel: 'AI 反馈' })),
      h(Button, { label: busy === 'ai' ? 'AI 分析中…' : 'AI 自动配置', size: 'lg', loading: busy === 'ai', disabled: !aiValid || skillList.length === 0, disabledReason: !aiValid ? (aiTier === 'fast' ? '快速档 fast 尚未配置 provider/model；可改用跟随 DSH 或先补全 fast 档' : 'AI 档位缺少 provider/model') : '没有可分析的技能', onClick: () => { setBusy('ai'); void store.scanSkills({ refresh: true, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills }).then((current) => { if (current === null || current.skills.length === 0) { store.notify('error', '没有可分析的技能。请检查目录、递归扫描和扫描诊断。'); return null } setScan(current); return store.recommendCapability({ tier: aiTier, mode: ai.mode, maxSkillsPerRole: String(ai.maxSkillsPerRole), maxMcpPerRole: String(ai.maxMcpPerRole), systemPrompt, userPrompt, feedback, directories, maxFileBytes: initial.skills.maxFileBytes, maxSkills: initial.skills.maxSkills }) }).then((result) => { if (result !== null?.['assignments'] !== undefined) setAiResult(result) }).finally(() => setBusy('')) } }),
      aiResult === null ? null : h('div', null,
        h('p', { className: 'v-muted' }, String(aiResult.summary ?? '已生成建议')),
        h(Button, { label: '应用建议', variant: 'primary', onClick: () => {
          const assignments = aiResult.assignments as Record<string, { skills: string[]; mcp: string[] }> | undefined
          if (assignments !== undefined) {
            const validSkills = new Set(skillList.filter((skill) => skill.modelInvocable === true).map((skill) => String(skill.name)))
            const validMcp = new Set(mcpServices.filter((service) => service.status === 'connected').map((service) => String(service.name)))
            let ignored = 0
            setSkillAssign(Object.fromEntries(Object.entries(assignments).map(([key, value]) => [key, (ai.mode === 'replace' ? [] : skillAssign[key] ?? []).concat(value.skills.filter((name) => { const ok = validSkills.has(name); if (!ok) ignored++; return ok })).filter((item, index, list) => list.indexOf(item) === index)])))
            setMcpAssign(Object.fromEntries(Object.entries(assignments).map(([key, value]) => [key, (ai.mode === 'replace' ? [] : mcpAssign[key] ?? []).concat(value.mcp.filter((name) => { const ok = validMcp.has(name); if (!ok) ignored++; return ok })).filter((item, index, list) => list.indexOf(item) === index)])))
            store.notify(ignored > 0 ? 'error' : 'success', ignored > 0 ? `已忽略 ${ignored} 个已失效技能/MCP，请重新扫描后再确认` : 'AI 建议已应用，尚未保存')
          }
          setAiResult(null)
          setTab('assign')
        } }))) : null,
    h('div', { className: 'v-form-actions' }, h(Button, { label: '保存技能与 MCP 设置', variant: 'primary', onClick: save })),
    addingServer ? h(Modal, {
      title: editingServer === null ? '添加 MCP 服务' : '编辑 MCP 服务',
      onClose: () => { setAddingServer(false); setEditingServer(null) },
      actions: [
        h(Button, { key: 'cancel', label: '取消', variant: 'ghost', onClick: () => { setAddingServer(false); setEditingServer(null) } }),
        h(Button, { key: 'ok', label: editingServer === null ? '添加' : '保存', variant: 'primary', onClick: () => {
          const name = String(serverDraft.name ?? '').trim()
          if (!/^[A-Za-z0-9_-]{1,64}$/.test(name)) { store.notify('error', '服务名只能包含字母、数字、_、-'); return }
          if (servers.some((row) => row.name === name && row.name !== editingServer)) { store.notify('error', '服务名已存在'); return }
          const transport = serverDraft.transport === 'stdio' ? 'stdio' : 'streamable-http'
          if (transport === 'stdio' && String(serverDraft.command ?? '').trim().length === 0) { store.notify('error', 'stdio 必须填写命令'); return }
          if (transport === 'streamable-http' && String(serverDraft.url ?? '').trim().length === 0) { store.notify('error', 'HTTP/SSE 必须填写 URL'); return }
          const parseMap = (value: unknown): Record<string, string> => Object.fromEntries(String(value ?? '').split('\n').map((line) => line.split('=')).filter((parts) => parts.length >= 2).map(([key, ...rest]) => [key!.trim(), rest.join('=').trim()]))
          const envMap = parseMap(serverDraft.env)
          const headerMap = parseMap(serverDraft.headers)
          const secretLike = Object.entries({ ...envMap, ...headerMap }).some(([key, value]) => !value.includes('${credential:') && !value.includes('${secret:') && (/authorization|cookie|token|secret|password|api[-_]?key/i.test(key) || /^(bearer\s+)?[A-Za-z0-9_\-]{24,}$/.test(value)))
          if (secretLike) store.notify('info', '检测到疑似明文凭据：将按当前个人本地插件策略明文保存，请注意 settings.json 本机可见。')
          const nextServer: CapabilitySettings['mcp']['servers'][number] = { name, enabled: true, transport, command: String(serverDraft.command ?? ''), args: String(serverDraft.args ?? '').split(/\s+/).filter(Boolean), env: envMap, cwd: '', url: String(serverDraft.url ?? ''), headers: headerMap, startupTimeoutMs: Number(serverDraft.startupTimeoutMs) || 30000 }
          setServers(editingServer === null ? [...servers, nextServer] : servers.map((row) => row.name === editingServer ? { ...nextServer, enabled: row.enabled !== false } : row))
          setAddingServer(false)
          setEditingServer(null)
          setServerDraft({ name: '', transport: 'streamable-http', command: '', args: '', env: '', url: '', headers: '', startupTimeoutMs: 30000 })
        } }),
      ],
    }, h('div', null,
      h(Field, { label: '服务名 / 工具命名空间' }, h(TextInput, { value: String(serverDraft.name ?? ''), onChange: (value) => setServerDraft({ ...serverDraft, name: value }), ariaLabel: 'MCP 服务名', placeholder: '如 github' })),
      h(Field, { label: '传输范式' }, h('select', { className: 'v-select', value: String(serverDraft.transport), onChange: (event: { target: { value: string } }) => setServerDraft({ ...serverDraft, transport: event.target.value }) },
        h('option', { value: 'streamable-http' }, 'Streamable HTTP（兼容 SSE/HTTP MCP）'),
        h('option', { value: 'stdio' }, 'stdio（本地进程）'))),
      String(serverDraft.transport) === 'stdio' ? h(Fragment, null,
        h(Field, { label: '命令' }, h(TextInput, { value: String(serverDraft.command ?? ''), onChange: (value) => setServerDraft({ ...serverDraft, command: value }), ariaLabel: 'MCP 命令' })),
        h(Field, { label: '参数（空格分隔）' }, h(TextInput, { value: String(serverDraft.args ?? ''), onChange: (value) => setServerDraft({ ...serverDraft, args: value }), ariaLabel: 'MCP 参数' })),
        h(Field, { label: '环境变量（每行 key=value；可用 ${secret:KEY}）' }, h(TextArea, { value: String(serverDraft.env ?? ''), onChange: (value: string) => setServerDraft({ ...serverDraft, env: value }), rows: 3, ariaLabel: 'MCP 环境变量' }))) : h(Fragment, null,
        h(Field, { label: 'MCP URL' }, h(TextInput, { value: String(serverDraft.url ?? ''), onChange: (value) => setServerDraft({ ...serverDraft, url: value }), ariaLabel: 'MCP URL', placeholder: 'https://host/mcp' })),
        h(Field, { label: '请求头（每行 key=value；可用 ${secret:KEY}）' }, h(TextArea, { value: String(serverDraft.headers ?? ''), onChange: (value: string) => setServerDraft({ ...serverDraft, headers: value }), rows: 3, ariaLabel: 'MCP 请求头' }))),
      h(Field, { label: '启动超时（毫秒）' }, h(TextInput, { value: String(serverDraft.startupTimeoutMs ?? 30000), onChange: (value) => setServerDraft({ ...serverDraft, startupTimeoutMs: value }), ariaLabel: 'MCP 启动超时' })))) : null,
    viewSkill === null ? null : h(Modal, {
      title: `技能指令：${viewSkill.name}`,
      onClose: () => setViewSkill(null),
      actions: [h(Button, { key: 'copy', label: '复制完整指令', onClick: () => { void navigator.clipboard?.writeText(viewSkill.content); store.notify('success', '技能指令已复制') } }), h(Button, { key: 'close', label: '关闭', variant: 'ghost', onClick: () => setViewSkill(null) })],
    }, h('pre', { className: 'v-code-block', style: { maxHeight: '520px', overflow: 'auto' } }, viewSkill.content)),
    editingRole === null ? null : h(Modal, {
      title: `配置「${roleLabel(editingRole)}」的挂载`,
      onClose: () => setEditingRole(null),
      actions: [h(Button, { key: 'cancel', label: '取消', variant: 'ghost', onClick: () => setEditingRole(null) }), h(Button, { key: 'ok', label: '保存挂载', variant: 'primary', onClick: () => setEditingRole(null) })],
    }, h('div', { className: 'v-assign-editor' },
      h('h4', null, '技能'),
      ...skillList.filter((skill) => skill.modelInvocable === true).map((skill) => h(Checkbox, { key: String(skill.name), label: `${String(skill.name)} · ${String(skill.description)}`, checked: (skillAssign[editingRole] ?? []).includes(String(skill.name)), onChange: (value: boolean) => setSkillAssign({ ...skillAssign, [editingRole]: value ? [...(skillAssign[editingRole] ?? []), String(skill.name)] : (skillAssign[editingRole] ?? []).filter((name) => name !== String(skill.name)) }) })),
      h('h4', null, 'MCP 服务'),
      ...mcpServices.filter((service) => service.status === 'connected').map((service) => h(Checkbox, { key: String(service.name), label: String(service.name), checked: (mcpAssign[editingRole] ?? []).includes(String(service.name)), onChange: (value: boolean) => setMcpAssign({ ...mcpAssign, [editingRole]: value ? [...(mcpAssign[editingRole] ?? []), String(service.name)] : (mcpAssign[editingRole] ?? []).filter((name) => name !== String(service.name)) }) })))
    )
  )
}
