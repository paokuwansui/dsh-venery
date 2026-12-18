/** Skill/MCP capability management: directory scan, catalog, MCP status, local planner. */
import type { ServiceEnv } from './types.js'
import { arr, bool, int, obj, str, stringArray } from '../validation/v.js'
import { scanSkills } from '../skills/skill-catalog.js'
import type { CapabilityRoleKey, SkillScanResult, SkillSummary } from '../../shared/capability-types.js'
import { CAPABILITY_ROLE_KEYS, defaultCapabilitySettings, DEFAULT_EXCLUDED_DIRS, type SkillDirectorySetting } from '../../shared/capability-types.js'
import { validation, VeneryError } from '../contracts/errors.js'
import { resolveModelRoute } from '../agent/model-routing.js'
import { extractAssistantText, extractUsage } from '../agent/adapter.js'
import { defaultPromptSettings } from './config-service.js'
import type { DshAgentHandle, DshAgents, DshContext, DshSessionEvent, DshSessionLike, DshSkillSummary, DshSkills } from '../contracts/dsh.js'
import { readFile } from 'node:fs/promises'
import { applyMcpRegistry } from '../skills/mcp-registry.js'
import { defaultRoleSkills, DEFAULT_ROLE_SKILLS, SPECIALIST_ROLES } from '../../shared/specialist-roles.js'

const DirectorySchema = obj({
  path: str({ min: 1, max: 1024 }),
  enabled: bool().default(true),
  recursive: bool().default(true),
  maxDepth: int({ min: 1, max: 32 }).default(8),
  followSymlinks: bool().default(false),
  excludeDirs: stringArray({ max: 50 }).default(DEFAULT_EXCLUDED_DIRS),
})
const ScanSchema = obj({
  refresh: str({ max: 10 }).default(''),
  directories: arr(DirectorySchema, { max: 20 }).optional(),
  maxFileBytes: int({ min: 1024, max: 4 * 1024 * 1024 }).optional(),
  maxSkills: int({ min: 1, max: 5000 }).optional(),
})
const NameSchema = obj({ name: str({ min: 1, max: 120 }) })
const ReadSchema = obj({ name: str({ min: 1, max: 120 }) })
const ApplySchema = obj({ definitions: obj({}).optional() })
const RecommendSchema = obj({
  tier: str({ max: 80 }).default('fast'),
  mode: str({ max: 20 }).default('merge'),
  maxSkillsPerRole: str({ max: 4 }).default('8'),
  maxMcpPerRole: str({ max: 4 }).default('4'),
  systemPrompt: str({ max: 16000 }).default(''),
  userPrompt: str({ max: 16000 }).default(''),
  feedback: str({ max: 4000 }).default(''),
  directories: arr(DirectorySchema, { max: 20 }).optional(),
  maxFileBytes: int({ min: 1024, max: 4 * 1024 * 1024 }).optional(),
  maxSkills: int({ min: 1, max: 5000 }).optional(),
})

interface McpManagerLike {
  register?: (name: string, entry: Record<string, unknown>) => () => void
  list?: () => Array<{ name: string; configured?: boolean; status?: string; toolCount?: number; error?: string }>
  probe?: (name: string, options?: { signal?: AbortSignal }) => Promise<unknown>
  restart?: (name: string) => Promise<void>
}

export class CapabilityService {
  private readonly env: ServiceEnv
  private cache: { at: number; key: string; result: SkillScanResult } | null = null
  constructor(env: ServiceEnv) { this.env = env }

  private async scan(force: boolean, input?: { directories?: SkillDirectorySetting[] | undefined; maxFileBytes?: number | undefined; maxSkills?: number | undefined }): Promise<SkillScanResult> {
    const settings = this.env.settings.get()
    const saved = settings.capability?.skills ?? defaultCapabilitySettings().skills
    const directories = input?.directories ?? saved.directories
    const maxFileBytes = input?.maxFileBytes ?? saved.maxFileBytes
    const maxSkills = input?.maxSkills ?? saved.maxSkills
    const key = JSON.stringify({ directories, maxFileBytes, maxSkills })
    if (!force && this.cache !== null && this.cache.key === key && Date.now() - this.cache.at < 30_000) {
      return { ...this.cache.result, diagnostics: { ...this.cache.result.diagnostics, cacheHit: true } }
    }
    const base = await scanSkills(directories, { maxFileBytes, maxSkills: Math.min(128, maxSkills), maxDirectories: 2000 })
    const result = await this.withDshSkills(base, Math.min(128, maxSkills))
    this.cache = { at: Date.now(), key, result }
    return result
  }

  /** Merge DSH-native skills (recon-pipeline, active-scan, fofa-recon, ...) into the UI/config catalog. */
  private async withDshSkills(base: SkillScanResult, maxSkills: number): Promise<SkillScanResult> {
    const dsh = this.env.ctx?.get('skills') as DshSkills | undefined
    if (dsh === undefined) return base
    let native: readonly DshSkillSummary[]
    try {
      native = await dsh.list()
    } catch {
      return base
    }
    const rolesBySkill = new Map<string, string[]>()
    for (const [role, names] of Object.entries(DEFAULT_ROLE_SKILLS)) {
      for (const name of names) {
        const list = rolesBySkill.get(name)
        if (list === undefined) rolesBySkill.set(name, [role])
        else list.push(role)
      }
    }
    const byName = new Map(base.skills.map((skill) => [skill.name, skill]))
    const now = this.env.clock.now()
    for (const row of native) {
      if (!row.invocation.modelInvocable || byName.has(row.name)) continue
      const path = row.path ?? ''
      const skill: SkillSummary = {
        name: row.name,
        description: row.description,
        whenToUse: row.whenToUse ?? '',
        modelInvocable: row.invocation.modelInvocable,
        userInvocable: row.invocation.userInvocable,
        source: row.source ?? 'custom',
        path,
        root: path.replace(/[/\\][^/\\]+$/, ''),
        bytes: 0,
        updatedAt: now,
        status: 'ready',
        routing: {
          roles: rolesBySkill.get(row.name) ?? [],
          actions: [],
          assetKinds: [],
          keywords: [],
          priority: 50,
          preload: false,
        },
      }
      byName.set(row.name, skill)
    }
    const skills = [...byName.values()].slice(0, maxSkills)
    return {
      ...base,
      skills,
      complete: base.complete && skills.length === byName.size,
      truncated: base.truncated || skills.length < byName.size,
    }
  }

  register(): void {
    this.env.bus.register({
      op: 'skill.directory.scan', capability: 'config.read', write: false, schema: ScanSchema,
      execute: async (ctx) => ({ data: await this.scan(ctx.payload.refresh === 'true' || ctx.payload.refresh === '1', { directories: ctx.payload.directories as SkillDirectorySetting[] | undefined, maxFileBytes: ctx.payload.maxFileBytes, maxSkills: ctx.payload.maxSkills }), events: [], suppressTrace: true }),
    })
    this.env.bus.register({
      op: 'skill.catalog.list', capability: 'config.read', write: false, schema: obj({}),
      execute: async () => ({ data: await this.scan(false), events: [], suppressTrace: true }),
    })
    this.env.bus.register({
      op: 'skill.read', capability: 'config.read', write: false, schema: ReadSchema,
      execute: async (ctx) => {
        const scan = await this.scan(false)
        const skill = scan.skills.find((row) => row.name === ctx.payload.name)
        if (skill === undefined) throw validation(`技能不存在：${ctx.payload.name}`)
        let content: string | undefined
        if (skill.path.length > 0) {
          try { content = await readFile(skill.path, 'utf8') } catch { /* DSH-native skill may only be exposed through the skill service */ }
        }
        if (content === undefined) {
          const dsh = this.env.ctx?.get('skills') as DshSkills | undefined
          content = (await dsh?.get(skill.name))?.content
        }
        if (content === undefined) throw validation(`技能正文不可读：${ctx.payload.name}`)
        return { data: { name: skill.name, content: content.slice(0, 256 * 1024), path: skill.path }, events: [], suppressTrace: true }
      },
    })
    this.env.bus.register({
      op: 'mcp.service.list', capability: 'config.read', write: false, schema: obj({}),
      execute: async () => ({ data: this.mcpList(), events: [], suppressTrace: true }),
    })
    this.env.bus.register({
      op: 'mcp.service.apply', capability: 'config.write', write: false, schema: ApplySchema,
      execute: async () => ({ data: await applyMcpRegistry(this.env.ctx, this.env.settings, this.env.secrets), events: [], suppressTrace: true }),
    })
    this.env.bus.register({
      op: 'mcp.service.probe', capability: 'config.write', write: false, schema: NameSchema,
      execute: async (ctx) => {
        const manager = this.mcpManager()
        if (manager?.probe === undefined) return { data: { ok: false, message: '当前 DSH 环境没有启用 mcp-manager 服务', toolNames: [], truncated: false, durationMs: 0, closeConfirmed: false, serverInfo: null }, events: [], suppressTrace: true }
        const started = Date.now()
        try {
          const result = await manager.probe(ctx.payload.name)
          return { data: { ok: true, message: '探测成功', toolNames: this.toolNames(result), truncated: false, durationMs: Date.now() - started, closeConfirmed: true, serverInfo: this.serverInfo(result) ?? null }, events: [], suppressTrace: true }
        } catch (error) {
          return { data: { ok: false, message: (error as Error).message, toolNames: [], truncated: false, durationMs: Date.now() - started, closeConfirmed: false, serverInfo: null }, events: [], suppressTrace: true }
        }
      },
    })
    this.env.bus.register({
      op: 'mcp.service.restart', capability: 'config.write', write: false, schema: NameSchema,
      execute: async (ctx) => {
        const manager = this.mcpManager()
        if (manager?.restart === undefined) throw validation('当前 DSH 环境没有启用 mcp-manager 服务')
        await manager.restart(ctx.payload.name)
        return { data: { ok: true }, events: [], suppressTrace: true }
      },
    })
    this.env.bus.register({
      op: 'ai.capability.recommend', capability: 'config.write', write: false, schema: RecommendSchema,
      execute: async (ctx) => {
        const settings = this.env.settings.get()
        const capability = settings.capability ?? defaultCapabilitySettings()
        const scan = await this.scan(true, { directories: ctx.payload.directories as SkillDirectorySetting[] | undefined, maxFileBytes: ctx.payload.maxFileBytes, maxSkills: ctx.payload.maxSkills })
        if (scan.skills.length === 0) throw new VeneryError('VALIDATION', '没有可分析的技能')
        const tier = ctx.payload.tier
        const route = tier.length > 0 ? resolveModelRoute(settings, 'commander', tier) : undefined
        if (tier.length > 0 && route === undefined) throw new VeneryError('VALIDATION', tier === 'fast' ? '快速档（fast）尚未配置 provider/model；请补全 fast 档或选择跟随 DSH 默认' : 'AI 档位尚未配置 provider/model')
        const dsh = this.env.ctx
        const agentsService = dsh?.get('agents') as DshAgents | undefined
        if (dsh === undefined || agentsService === undefined) throw new VeneryError('VALIDATION', '当前 DSH 环境没有可用的 Agent 服务')
        const maxSkills = Math.max(1, Math.min(20, Number.parseInt(ctx.payload.maxSkillsPerRole, 10) || capability.ai.maxSkillsPerRole))
        const maxMcp = Math.max(1, Math.min(10, Number.parseInt(ctx.payload.maxMcpPerRole, 10) || capability.ai.maxMcpPerRole))
        const mode = ctx.payload.mode === 'replace' ? 'replace' : 'merge'
        const mcp = this.mcpList()
        const connected = mcp.services.filter((service) => service.status === 'connected' && service.configured === true)
        const skillsJson = scan.skills.slice(0, 120).map((skill) => ({ name: skill.name.slice(0, 80), description: skill.description.slice(0, 160), whenToUse: skill.whenToUse.slice(0, 120), modelInvocable: skill.modelInvocable, source: skill.source.slice(0, 40) }))
        const mcpJson = connected.slice(0, 50).map((service) => ({ name: service.name, status: service.status, toolCount: service.toolCount, configured: service.configured }))
        const rolesJson = CAPABILITY_ROLE_KEYS.map((key) => ({
          key, label: roleLabel(key),
          summary: ROLE_SUMMARY[key] ?? '',
          allowedFocus: ROLE_FOCUS[key] ?? [],
          currentSkills: (capability.skills.assignments[key]?.length ?? 0) > 0
            ? capability.skills.assignments[key] ?? []
            : [...defaultRoleSkills(key)],
          currentMcp: capability.mcp.assignments[key] ?? [],
        }))
        const promptSource = ctx.payload.systemPrompt.trim().length > 0 && ctx.payload.userPrompt.trim().length > 0
          ? { system: ctx.payload.systemPrompt, user: ctx.payload.userPrompt }
          : settings.prompts.capabilityPlanner.system.trim().length > 0 && settings.prompts.capabilityPlanner.user.trim().length > 0
            ? settings.prompts.capabilityPlanner
            : defaultPromptSettings(settings).capabilityPlanner
        const prompts = promptSource
        const render = (template: string): string => template
          .replace(/\{\{skillsJson\}\}/g, JSON.stringify(skillsJson))
          .replace(/\{\{mcpJson\}\}/g, JSON.stringify(mcpJson))
          .replace(/\{\{rolesJson\}\}/g, JSON.stringify(rolesJson))
          .replace(/\{\{maxSkillsPerRole\}\}/g, String(maxSkills))
          .replace(/\{\{maxMcpPerRole\}\}/g, String(maxMcp))
          .replace(/\{\{mode\}\}/g, mode)
        const sessionId = `venery-ai-capability-${this.env.store.projectId}-${Date.now()}`
        let text = ''
        const usage = { input: 0, output: 0 }
        const offSession = dsh.on('session/event', ((session: DshSessionLike, event: DshSessionEvent) => {
          if (session.id !== sessionId) return
          if (event.type === 'assistant/message') {
            text += extractAssistantText(event)
            const used = extractUsage(event)
            if (used !== null) { usage.input += used.input; usage.output += used.output }
          }
        }) as never)
        let handle: DshAgentHandle | undefined
        try {
          handle = await agentsService.create({
            sessionId,
            meta: { cwd: this.env.store.paths.work },
            ...(route === undefined ? {} : { agentOptions: route }),
            setup: (agentCtx) => {
              try {
                const systemPrompt = agentCtx.get('systemPrompt') as { section(section: { name: string; order: number; text: string }): unknown } | undefined
                systemPrompt?.section({ name: 'venery-ai-capability', order: 4902, text: render(prompts.system) })
              } catch (error) { throw new VeneryError('INTERNAL', `AI 配置提示词注入失败：${(error as Error).message}`) }
              const tools = agentCtx.get('tools') as { getAll(): ReadonlyArray<{ name: string }>; restrict(filter: { deny: string[] }): unknown; guard(guard: () => string | undefined): unknown } | undefined
              if (tools === undefined) throw new VeneryError('INTERNAL', 'AI 配置工具隔离失败：tools 服务不可用')
              const deny = tools.getAll().map((definition) => definition.name)
              if (deny.length > 0) tools.restrict({ deny })
              tools.guard(() => 'AI 配置 Agent 禁止调用任何工具，只输出 JSON')
            },
          })
          const feedback = ctx.payload.feedback.trim().length > 0 ? `\n\n## 人类反馈（必须按此调整）\n${ctx.payload.feedback}` : ''
          handle.agent.followup({ id: `${sessionId}-input` as never, role: 'user', content: [{ type: 'text', text: render(prompts.user) + feedback }], source: { kind: 'user' } })
          await this.waitForAgent(handle, sessionId, () => text)
        } catch (error) {
          throw error instanceof VeneryError ? error : new VeneryError('INTERNAL', `AI 配置失败：${(error as Error).message}`)
        } finally {
          offSession()
          if (handle !== undefined) await handle.dispose().catch(() => undefined)
        }
        const parsed = parsePlannerJson(text)
        if (parsed === null) throw new VeneryError('VALIDATION', 'AI 返回的配置格式无效：无法解析 JSON。未应用任何更改。')
        const knownSkills = new Set(scan.skills.filter((skill) => skill.modelInvocable).map((skill) => skill.name))
        const knownMcp = new Set(connected.map((service) => String(service.name)))
        const warnings: string[] = []
        const assignments: Record<string, { skills: string[]; mcp: string[] }> = {}
        const rawAssignments = (parsed.assignments ?? {}) as Record<string, { skills?: unknown; mcp?: unknown }>
        for (const key of CAPABILITY_ROLE_KEYS) {
          const row = rawAssignments[key]
          const skills = Array.isArray(row?.skills) ? [...new Set(row.skills.filter((name): name is string => typeof name === 'string' && knownSkills.has(name)))].slice(0, maxSkills) : []
          const servers = Array.isArray(row?.mcp) ? [...new Set(row.mcp.filter((name): name is string => typeof name === 'string' && knownMcp.has(name)))].slice(0, maxMcp) : []
          for (const name of Array.isArray(row?.skills) ? row.skills : []) if (typeof name === 'string' && !knownSkills.has(name)) warnings.push(`未知技能已忽略：${name}`)
          for (const name of Array.isArray(row?.mcp) ? row.mcp : []) if (typeof name === 'string' && !knownMcp.has(name)) warnings.push(`不可用 MCP 已忽略：${name}`)
          assignments[key] = { skills, mcp: servers }
        }
        return { data: { ok: true, assignments, summary: String(parsed.summary ?? 'AI 已生成挂载建议'), warnings, usage }, events: [], suppressTrace: true }
      },
    })
  }

  private async waitForAgent(handle: DshAgentHandle, sessionId: string, text: () => string): Promise<void> {
    const dsh = this.env.ctx
    if (dsh === undefined) throw new VeneryError('INTERNAL', 'DSH 上下文不可用')
    await new Promise<void>((resolve, reject) => {
      let settled = false
      let turnEnded = false
      const toolCalls: string[] = []
      const finish = (error?: Error): void => {
        if (settled) return
        settled = true
        cleanup()
        if (error !== undefined) reject(error)
        else resolve()
      }
      const offSession = dsh.on('session/event', ((session: DshSessionLike, event: DshSessionEvent) => {
        if (session.id !== sessionId) return
        if (event.type === 'turn/end') {
          turnEnded = true
          const data = recordOf(event.data)
          const reason = recordOf(data?.reason)
          const kind = typeof reason?.kind === 'string' ? reason.kind : 'unknown'
          if (kind === 'error') {
            const errorRecord = recordOf(reason?.error)
            const message = typeof errorRecord?.message === 'string' ? errorRecord.message : '模型调用失败'
            finish(new VeneryError('INTERNAL', `AI 模型调用失败：${message}`, { finishReason: kind }))
            return
          }
          if (kind === 'aborted' || kind === 'blocked') {
            finish(new VeneryError('INTERNAL', `AI 运行被中止：${kind}`, { finishReason: kind }))
            return
          }
          // Allow late assistant/message after turn/end to land.
          setTimeout(() => {
            if (text().trim().length === 0) {
              finish(new VeneryError('INTERNAL', toolCalls.length > 0 ? `AI 尝试调用工具（${toolCalls.join(', ')}）但没有返回 JSON` : 'AI 已完成但未返回可解析文本', { finishReason: kind, toolCalls }))
            } else finish()
          }, 80)
        }
      }) as never)
      const offTools = dsh.on('tool/start', ((event: { name?: string } | undefined) => {
        if (typeof event?.name === 'string') toolCalls.push(event.name)
      }) as never)
      const offStatus = dsh.on('agent/status', ((payload: { agent?: { id?: string }; status?: string }) => {
        if (!turnEnded && payload.agent?.id === handle.agent.id && payload.status === 'idle' && text().trim().length > 0) finish()
      }) as never)
      const timer = setTimeout(() => finish(new VeneryError('TIMEOUT', `AI 配置超时（${Math.round(this.env.settings.get().agents.timeoutMs.commander / 1000)} 秒），未应用任何更改`)), this.env.settings.get().agents.timeoutMs.commander)
      const cleanup = (): void => { offSession(); offTools(); offStatus(); clearTimeout(timer) }
    })
  }

  private mcpManager(): McpManagerLike | undefined {
    try { return this.env.ctx?.get('mcpManager') as McpManagerLike | undefined } catch { return undefined }
  }

  private mcpList(): { available: boolean; services: Array<Record<string, unknown>>; error: string | null } {
    const manager = this.mcpManager()
    if (manager?.list === undefined) return { available: false, services: [], error: '当前 DSH 环境没有启用 mcp-manager 服务' }
    try {
      const services = (manager.list() ?? []).map((row) => {
        const status = String(row.status ?? 'unknown')
        return {
          name: row.name, configured: row.configured !== false, status,
          statusLabel: MCP_STATUS[status] ?? status, statusTone: MCP_TONE[status] ?? 'neutral',
          toolCount: typeof row.toolCount === 'number' ? row.toolCount : null, lastError: row.error ?? null,
        }
      })
      return { available: true, services, error: null }
    } catch (error) { return { available: false, services: [], error: (error as Error).message } }
  }

  private toolNames(result: unknown): string[] {
    const record = result as { tools?: unknown[]; toolNames?: string[] } | undefined
    if (Array.isArray(record?.toolNames)) return record.toolNames.slice(0, 200)
    if (Array.isArray(record?.tools)) return record.tools.map((tool) => typeof tool === 'string' ? tool : String((tool as { name?: string }).name ?? '')).filter(Boolean).slice(0, 200)
    return []
  }

  private serverInfo(result: unknown): { name: string; version: string } | undefined {
    const info = (result as { serverInfo?: { name?: string; version?: string } } | undefined)?.serverInfo
    return info === undefined ? undefined : { name: String(info.name ?? ''), version: String(info.version ?? '') }
  }
}

const MCP_STATUS: Record<string, string> = { connected: '已连接', connecting: '连接中…', reconnecting: '重连中', 'waiting-credentials': '等待凭据', disabled: '已停用', closed: '已关闭', failed: '失败' }
const MCP_TONE: Record<string, string> = { connected: 'success', connecting: 'info', reconnecting: 'warning', 'waiting-credentials': 'warning', disabled: 'neutral', closed: 'neutral', failed: 'danger' }

function roleLabel(role: string): string {
  return ({ commander: '总指挥', staff: '参谋', qa: 'QA', recon: '信息收集', vuln: '漏洞探测', exploit: '漏洞利用', reverse: '逆向审计', privesc: '内网提权', lateral: '内网横向', report: '报告产出' } as Record<string, string>)[role] ?? role
}


function parsePlannerJson(text: string): { assignments?: unknown; summary?: unknown; warnings?: unknown } | null {
  const trimmed = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/i, '').trim()
  try {
    const parsed = JSON.parse(trimmed) as unknown
    return typeof parsed === 'object' && parsed !== null ? parsed as { assignments?: unknown; summary?: unknown; warnings?: unknown } : null
  } catch { return null }
}


const ROLE_SUMMARY: Record<string, string> = {
  commander: '人类唯一对话接口；理解目标、批准计划、派发 Task、收尾 Mission；不执行扫描。',
  staff: '规划与搜索；构建探索图、frontier、Task DAG；不执行命令。',
  qa: '只读复核；依据证据 accept/reject；不补证据。',
  ...Object.fromEntries(Object.entries(SPECIALIST_ROLES).map(([key, role]) => [key, (role as { summary?: string }).summary ?? ''])),
}
const ROLE_FOCUS: Record<string, string[]> = {
  commander: ['goal', 'planning', 'approval', 'reporting'], staff: ['planning', 'exploration', 'task-dag'],
  qa: ['evidence', 'acceptance', 'audit'],
  recon: ['dns', 'subdomain', 'port', 'fingerprint', 'asset-registration'],
  vuln: ['vulnerability', 'verification', 'poc'],
  exploit: ['exploit', 'impact', 'evidence'],
  reverse: ['reverse', 'binary', 'javascript', 'traffic'],
  privesc: ['privilege-escalation', 'local-enumeration'],
  lateral: ['lateral-movement', 'credential', 'trust'],
  report: ['report', 'summary', 'evidence'],
}


function recordOf(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null
}
