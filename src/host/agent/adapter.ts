/**
 * Agent runner: the single execution surface between the kernel and DSH agents.
 *
 * Completion is event-driven: `turn/end`, `agent/status=idle`, `agent/error`,
 * or the run timeout. A run closes exactly once; late events are ignored.
 */

import type { Agent, TokenUsageTotals } from '../../shared/entities.js'
import type { AssistantStreamEvent } from '../../shared/streaming.js'
import type { ServiceEnv } from '../services/types.js'
import type { DshAgent, DshAgentContext, DshAgents, DshAgentStatusPayload, DshContext, DshSessionEvent, DshSessionLike, DshSkills, DshTools } from '../contracts/dsh.js'
import { RunTranscriptCollector } from './transcript.js'
import type { AgentRunLaunchMeta } from '../../shared/audit-types.js'
import type { RunBinding, RunServices } from './role-api.js'
import { RoleApi } from './role-api.js'
import { registerRunTools } from './tools.js'
import { resolveModelRoute } from './model-routing.js'
import { ROLE_TIMEOUT_MS, type ExecRole } from './roles.js'
import { emptyUsage } from '../domain/state.js'
import { VeneryError } from '../contracts/errors.js'
import { ensureDir } from '../storage/util.js'
import { readFile } from 'node:fs/promises'
import { scanSkills } from '../skills/skill-catalog.js'
import { routeSkills, RunSkillRuntime, type ExternalSkillSource } from '../skills/skill-router.js'
import { CAPABILITY_ROLE_KEYS, type CapabilityRoleKey } from '../../shared/capability-types.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'


const MAX_RUN_TEXT = 200_000
const MAX_RUN_REASONING = 200_000

export interface AssistantStreamSink {
  publishTransient(event: string, data: unknown): void
}

export interface RunInput {
  binding: RunBinding
  systemPrompt: string
  prompt: string
  allowedMcpServers?: string[]
  assignedSkills?: string[]
  taskText?: string
  actionCode?: string
  assetKinds?: string[]
  cwd: string
  timeoutMs?: number
  specialistRole?: string
  allowedTools?: string[]
}

export interface RunOutcome {
  runId: string
  agentId: string
  status: 'completed' | 'failed' | 'timeout'
  text: string
  reasoning?: string
  usage: TokenUsageTotals
  error?: string
}

export interface AgentRunner {
  install(): () => void
  run(input: RunInput): Promise<RunOutcome>
  abortRun(runId: string, reason: string): void
  abortAll(reason: string): void
  abortAllExcept?(reason: string, keepRunIds: ReadonlySet<string>): void
  activeRuns(): string[]
  isRunning(runId: string): boolean
  dispose(): void
}

interface ActiveRun {
  runId: string
  sessionId: string
  agentId: string
  agent: Agent
  role: ExecRole
  done: boolean
  abortedReason: string | null
  text: string
  reasoning: string
  usage: TokenUsageTotals
  resolve: (outcome: RunOutcome) => void
  handle?: { agent: DshAgent; dispose(): Promise<void> }
  timeoutHandle?: number
  timeoutMs: number
  toolDispose?: () => void
  skillRuntime?: RunSkillRuntime
  transcript?: RunTranscriptCollector
}

export class DshAgentRunner implements AgentRunner {
  private readonly ctx: DshContext
  private readonly env: ServiceEnv
  private readonly services: RunServices
  private readonly runs = new Map<string, ActiveRun>()
  private readonly bySession = new Map<string, string>()
  private readonly streamSink: AssistantStreamSink | undefined
  private disposed = false
  private generation = 0

  constructor(ctx: DshContext, env: ServiceEnv, services: RunServices, streamSink?: AssistantStreamSink) {
    this.ctx = ctx
    this.env = env
    this.services = services
    this.streamSink = streamSink
  }

  install(): () => void {
    const offSession = this.ctx.on('session/event', ((session: DshSessionLike, event: DshSessionEvent) => {
      this.onSessionEvent(session, event)
    }) as never)
    const offStream = this.ctx.on('agent/assistant-stream', ((payload: unknown) => {
      this.onAssistantStream(payload)
    }) as never)
    const offStatus = this.ctx.on('agent/status', ((payload: DshAgentStatusPayload) => {
      this.onAgentStatus(payload)
    }) as never)
    const offError = this.ctx.on('agent/error', ((payload: unknown) => {
      this.onAgentError(payload)
    }) as never)
    return () => {
      offSession()
      offStream()
      offStatus()
      offError()
      this.abortAll('adapter_disposed')
    }
  }

  async run(input: RunInput): Promise<RunOutcome> {
    if (this.disposed) throw new VeneryError('INTERNAL', 'AgentRunner 已销毁')
    const runId = input.binding.runId
    const sessionId = `venery-${this.env.store.projectId}-${runId}`
    const usage = emptyUsage()
    const timeoutMs = input.timeoutMs ?? ROLE_TIMEOUT_MS[input.binding.role]
    const actor = {
      kind: input.binding.role,
      id: input.binding.agent.id,
      name: input.binding.agent.name,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      ...(input.binding.taskId === null ? {} : { taskId: input.binding.taskId }),
      runId,
    }
    await this.env.store.append([{
      type: 'agent.run.started',
      payload: {
        runId,
        agentId: input.binding.agent.id,
        role: input.binding.role,
        taskId: input.binding.taskId,
        modelTier: input.binding.modelTier,
      },
      actor,
    }])

    const promise = new Promise<RunOutcome>((resolve) => {
      const active: ActiveRun = {
        runId,
        sessionId,
        agentId: input.binding.agent.id,
        agent: input.binding.agent,
        role: input.binding.role,
        done: false,
        abortedReason: null,
        text: '',
        reasoning: '',
        usage,
        resolve,
        timeoutMs,
      }
      this.runs.set(runId, active)
      this.bySession.set(sessionId, runId)
    })
    const active = this.runs.get(runId)
    if (active === undefined) throw new VeneryError('INTERNAL', 'run context missing')
    active.timeoutHandle = this.env.clock.setTimeout(timeoutMs, () => {
      this.timeout(active, timeoutMs)
    })

    try {
      let skillRuntime: RunSkillRuntime | undefined
      const dshSkills = this.ctx.get('skills') as DshSkills | undefined
      const externalSkills: ExternalSkillSource | undefined = dshSkills === undefined
        ? undefined
        : {
            list: async () => {
              try {
                const rows = await dshSkills.list({ cwd: input.cwd })
                return rows
                  .filter((row) => row.invocation.modelInvocable)
                  .map((row) => ({
                    name: row.name,
                    description: row.description,
                    ...(row.whenToUse === undefined ? {} : { whenToUse: row.whenToUse }),
                    modelInvocable: row.invocation.modelInvocable,
                  }))
              } catch {
                return []
              }
            },
            load: async (name) => {
              try {
                const row = await dshSkills.get(name, { cwd: input.cwd })
                return row === undefined ? null : { name: row.name, content: row.content }
              } catch {
                return null
              }
            },
          }
      if ((input.assignedSkills?.length ?? 0) > 0 || externalSkills !== undefined) {
        const settings = this.env.settings.get()
        const progressive = settings.capability.skills.progressive
        const scan = await scanSkills(settings.capability.skills.directories, { maxFileBytes: settings.capability.skills.maxFileBytes, maxSkills: settings.capability.skills.maxSkills })
        const allowed = new Set(input.assignedSkills ?? [])
        const candidates = scan.skills
        const taskRole = this.env.store.state.tasks.get(input.binding.taskId ?? '')?.role
        const roleKey = (input.binding.role === 'specialist' && taskRole !== undefined ? (canonicalSpecialistRole(taskRole) ?? taskRole) : input.binding.role) as CapabilityRoleKey
        const catalog = routeSkills({ candidates, allowed, roleKey, taskText: input.taskText ?? '', actionCode: input.actionCode ?? '', assetKinds: input.assetKinds ?? [], settings: progressive })
        if (!progressive.enabled) {
          let loadedCount = 0
          let loadedBytes = 0
          for (const entry of catalog) {
            if (!allowed.has(entry.name) && !progressive.autoIncludeUnassigned) continue
            if (loadedCount >= progressive.maxLoadedSkillsPerRun) break
            const skill = candidates.find((candidate) => candidate.name === entry.name)
            if (skill === undefined) continue
            try {
              const content = await readFile(skill.path, 'utf8')
              const bytes = Buffer.byteLength(content, 'utf8')
              if (bytes > progressive.maxSkillBytes || loadedBytes + bytes > progressive.maxLoadedBytesPerRun) {
                this.env.log('warn', 'skill skipped by budget', { name: skill.name, bytes })
                continue
              }
              loadedCount += 1
              loadedBytes += bytes
              input.systemPrompt = `${input.systemPrompt}\n\n${settings.prompts.templates.skillInjection.replace(/\{\{skillName\}\}/g, skill.name).replace(/\{\{skillDescription\}\}/g, skill.description).replace(/\{\{skillContent\}\}/g, content)}`
            } catch { /* missing skill is non-fatal */ }
          }
        } else {
          skillRuntime = new RunSkillRuntime(scan.skills, catalog, allowed, progressive, externalSkills)
        }
        const promptCatalog = skillRuntime === undefined ? catalog : await skillRuntime.promptCatalog()
        if (progressive.enabled && progressive.includeCatalogInPrompt && promptCatalog.length > 0) {
          input.systemPrompt = `${input.systemPrompt}\n\n## 可用技能目录（按需加载，不要假设正文）\n${promptCatalog.map((entry) => `- ${entry.name}：${entry.description}${entry.whenToUse.length > 0 ? `（${entry.whenToUse}）` : ''}`).join('\n')}\n需要正文时调用 venery_skill_load；需要更多候选时调用 venery_skill_search。`
        }
        for (const entry of catalog) {
          if (skillRuntime === undefined) break
          if (!scan.skills.find((skill) => skill.name === entry.name)?.routing.preload) continue
          const loaded = await skillRuntime.load(entry.name)
          if (loaded !== null) input.systemPrompt = `${input.systemPrompt}\n\n## 预加载技能：${loaded.name}\n${loaded.content}`
        }
      }
      if (skillRuntime !== undefined) active.skillRuntime = skillRuntime
      if (active.done) return await promise
      await ensureDir(input.cwd)
      const agents = this.ctx.get('agents') as DshAgents | undefined
      if (agents === undefined) throw new VeneryError('INTERNAL', 'DSH agents 服务不可用')
      const modelSelection = this.modelSelectionFor(input.binding.role, input.binding.modelTier)
      const task = input.binding.taskId === null ? null : this.env.store.state.tasks.get(input.binding.taskId) ?? null
      const launch: AgentRunLaunchMeta = {
        schemaVersion: 1, runId, agentId: input.binding.agent.id, role: input.binding.role,
        taskId: input.binding.taskId, modelTier: input.binding.modelTier,
        createdAt: this.env.clock.now(), cwd: input.cwd, timeoutMs,
        modelRoute: modelSelection ?? null,
        agent: {
          id: input.binding.agent.id, name: input.binding.agent.name, role: input.binding.agent.role,
          skills: [...input.binding.agent.skills], mcp: [...input.binding.agent.mcp],
          modelTier: input.binding.agent.modelTier, prompt: input.binding.agent.prompt, core: input.binding.agent.core,
        },
        task: task === null ? null : {
          id: task.id, title: task.title, role: task.role, goal: task.goal, acceptance: task.acceptance,
          status: task.status, planId: task.planId, dependsOn: [...task.dependsOn], assetIds: [...task.assetIds],
          explorationEdgeId: task.explorationEdgeId, evidence: task.evidence,
        },
        prompt: {
          injectedSystemPrompt: input.systemPrompt, userPrompt: input.prompt,
          taskText: input.taskText ?? '', actionCode: input.actionCode ?? '',
          assetKinds: input.assetKinds ?? [], assignedSkills: input.assignedSkills ?? [],
          allowedMcpServers: input.allowedMcpServers ?? [],
        },
      }
      active.transcript = new RunTranscriptCollector({
        env: this.env, runId, agentId: input.binding.agent.id, role: input.binding.role,
        taskId: input.binding.taskId, launch, now: () => this.env.clock.now(),
      })
      const roleApi = new RoleApi(this.env, this.services, input.binding)
      const handle = await agents.create({
        sessionId,
        meta: { cwd: input.cwd },
        ...(modelSelection === undefined ? {} : { agentOptions: modelSelection }),
        setup: (agentCtx: DshAgentContext) => {
          this.setupAgent(agentCtx, active, input, roleApi)
        },
      })
      active.handle = handle
      if (active.done) {
        await handle.dispose().catch(() => undefined)
        return await promise
      }
      handle.agent.followup({
        id: `${runId}-input` as never,
        role: 'user',
        content: [{ type: 'text', text: input.prompt }],
        source: { kind: 'user' },
      })
      return await promise
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      this.finish(active, 'failed', message)
      return await promise
    } finally {
      if (active.timeoutHandle !== undefined) this.env.clock.clearTimeout(active.timeoutHandle)
      active.toolDispose?.()
      this.runs.delete(runId)
      this.bySession.delete(sessionId)
      if (active.handle !== undefined) {
        await active.handle.dispose().catch(() => undefined)
      }
    }
  }

  private setupAgent(agentCtx: DshAgentContext, active: ActiveRun, input: RunInput, roleApi: RoleApi): void {
    try {
      const systemPrompt = agentCtx.get('systemPrompt') as
        | { section(section: { name: string; order: number; text: string }): () => void }
        | undefined
      if (systemPrompt !== undefined) {
        systemPrompt.section({ name: `venery-${active.role}`, order: 4902, text: input.systemPrompt })
      }
    } catch {
      // A missing systemPrompt service changes prompt placement only, never permissions.
    }
    const tools = agentCtx.get('tools') as DshTools | undefined
    if (tools === undefined) {
      throw new VeneryError('INTERNAL', '工具服务不可用：无法建立 Agent 工具隔离，已拒绝启动该 run')
    }
    // Deny every globally registered tool by its real name (never a guessed blacklist).
    // Scoped venery_* tools live in this agent's own layer and stay visible.
    restrictToVeneryTools(tools, input.allowedMcpServers ?? [])
    const boundTask = input.binding.taskId === null ? undefined : this.env.store.state.tasks.get(input.binding.taskId)
    const specialistRole = input.specialistRole ?? (boundTask === undefined ? undefined : canonicalSpecialistRole(boundTask.role) ?? boundTask.role)
    active.toolDispose = registerRunTools(agentCtx, {
      role: active.role,
      taskId: input.binding.taskId,
      ...(specialistRole === undefined ? {} : { specialistRole }),
      ...(input.allowedTools === undefined ? {} : { allowedTools: input.allowedTools }),
      ...(active.skillRuntime === undefined ? {} : { skillRuntime: active.skillRuntime }),
      toolTimeoutMs: (() => { const configured = this.env.settings.get().security.commandTimeoutMs; return configured <= 0 ? 86_400_000 : Math.min(86_400_000, configured + 60_000) })(),
      api: roleApi,
    })
  }

  private modelSelectionFor(role: ExecRole, modelTier: string): { provider: string; model: string; reasoningEffort?: string; maxTokens?: number } | undefined {
    const routed = resolveModelRoute(this.env.settings.get(), role, modelTier)
    if (routed !== undefined) return routed
    try {
      const service = this.ctx.get('agentDefaultModel') as { currentSelection?(): { provider?: string; model?: string } | undefined } | undefined
      const selection = service?.currentSelection?.()
      if (selection?.provider !== undefined && selection.model !== undefined) {
        return { provider: selection.provider, model: selection.model }
      }
    } catch {
      // Fall back to Host defaults.
    }
    return undefined
  }

  private onSessionEvent(session: DshSessionLike, event: DshSessionEvent): void {
    const sessionId = session.id
    const runId = this.bySession.get(sessionId)
    if (runId === undefined) return
    const active = this.runs.get(runId)
    if (active === undefined || active.done) return
    active.transcript?.onSessionEvent(event)
    if (event.type === 'assistant/message') {
      const text = extractAssistantText(event)
      if (text.length > 0) {
        active.text = (active.text + text).slice(-MAX_RUN_TEXT)
      }
      const reasoning = extractAssistantReasoning(event)
      if (reasoning.length > 0) {
        active.reasoning = (active.reasoning + reasoning).slice(-MAX_RUN_REASONING)
      }
      const usage = extractUsage(event)
      if (usage !== null) {
        active.usage.input += usage.input
        active.usage.output += usage.output
        active.usage.cacheRead += usage.cacheRead
        active.usage.cacheWrite += usage.cacheWrite
        active.usage.reasoning += usage.reasoning
      }
      return
    }
    if (event.type === 'turn/end') {
      const kind = turnEndKind(event)
      if (active.abortedReason !== null) {
        this.finish(active, 'failed', active.abortedReason)
      } else if (kind === 'error' || kind === 'blocked') {
        const data = recordOf(event.data)
        const errorRecord = recordOf(data?.reason)
        this.finish(active, 'failed', typeof errorRecord?.message === 'string' ? errorRecord.message : `turn_${kind ?? 'unknown'}`)
      } else if (kind === 'aborted') {
        this.finish(active, 'failed', 'turn_aborted')
      } else {
        this.finish(active, 'completed')
      }
    }
  }

  private onAssistantStream(payload: unknown): void {
    if (this.streamSink === undefined) return
    const root = recordOf(payload)
    const agent = recordOf(root?.agent)
    const frame = recordOf(root?.frame)
    const agentRef = typeof agent?.id === 'string' ? agent.id : undefined
    const frameType = typeof frame?.type === 'string' ? frame.type : undefined
    if (agentRef === undefined || frame === null || frameType === undefined) return
    const runId = this.bySession.get(agentRef) ?? [...this.runs.values()].find((run) => run.agentId === agentRef)?.runId
    if (runId === undefined) return
    const active = this.runs.get(runId)
    if (active === undefined || active.done || active.role !== 'commander') return
    const attemptId = typeof frame.attemptId === 'string' ? frame.attemptId : undefined
    const revision = typeof frame.revision === 'number' ? frame.revision : undefined
    const publish = (event: Omit<AssistantStreamEvent, 'runId' | 'agentId' | 'role'>): void => {
      this.streamSink?.publishTransient('assistant-stream', {
        ...event,
        runId: active.runId,
        agentId: active.agentId,
        role: active.role,
      })
    }
    if (frameType === 'start') {
      publish({
        type: 'start',
        baseContent: active.text,
        baseReasoning: active.reasoning,
        ...(attemptId === undefined ? {} : { attemptId }),
        ...(revision === undefined ? {} : { revision }),
      })
      return
    }
    if (frameType === 'chunk') {
      const chunk = recordOf(frame.chunk)
      const chunkType = typeof chunk?.type === 'string' ? chunk.type : undefined
      const text = typeof chunk?.text === 'string' ? chunk.text : ''
      if (text.length === 0) return
      if (chunkType === 'text-delta') {
        publish({ type: 'text', delta: text, ...(attemptId === undefined ? {} : { attemptId }), ...(revision === undefined ? {} : { revision }) })
      } else if (chunkType === 'reasoning-delta') {
        publish({ type: 'reasoning', delta: text, ...(attemptId === undefined ? {} : { attemptId }), ...(revision === undefined ? {} : { revision }) })
      }
      return
    }
    if (frameType === 'end') {
      const outcome = recordOf(frame.outcome)
      publish({
        type: 'end',
        outcome: outcome?.kind === 'committed' ? 'committed' : 'abandoned',
        ...(attemptId === undefined ? {} : { attemptId }),
        ...(revision === undefined ? {} : { revision }),
      })
    }
  }

  private onAgentStatus(payload: DshAgentStatusPayload): void {
    if (payload.status !== 'idle') return
    const agentId = payload.agent.id
    // DSH's agent.id is the session id on this surface; resolve through the session map first.
    const runId = this.bySession.get(agentId) ?? [...this.runs.values()].find((run) => run.agentId === agentId)?.runId
    if (runId === undefined) return
    const active = this.runs.get(runId)
    if (active === undefined || active.done) return
    if (active.abortedReason !== null) this.finish(active, 'failed', active.abortedReason)
    else this.finish(active, 'completed')
  }

  private onAgentError(payload: unknown): void {
    const record = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {}
    const agentId = typeof record.agent === 'object' && record.agent !== null
      ? (record.agent as Record<string, unknown>).id
      : undefined
    const sessionId = typeof record.sessionId === 'string' ? record.sessionId : undefined
    const message = record.error instanceof Error
      ? record.error.message
      : typeof record.error === 'string' ? record.error : 'agent error'
    for (const active of this.runs.values()) {
      if (active.done) continue
      if (active.agentId === agentId || active.sessionId === sessionId) {
        this.finish(active, 'failed', message)
        return
      }
    }
  }

  private timeout(active: ActiveRun, timeoutMs: number): void {
    if (active.done) return
    active.abortedReason = `timeout:${timeoutMs}`
    try {
      active.handle?.agent.cancel({ kind: 'user' })
    } catch {
      // Cancellation is best-effort; the run still closes as timeout.
    }
    this.finish(active, 'timeout', `agent timeout after ${timeoutMs}ms`)
  }

  private finish(active: ActiveRun, status: RunOutcome['status'], error?: string): void {
    if (active.done) return
    active.done = true
    const actor = {
      kind: active.role,
      id: active.agentId,
      name: active.agent.name,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      ...(active.agent.currentTaskId === null ? {} : { taskId: active.agent.currentTaskId }),
      runId: active.runId,
    }
    const write = (async () => {
      const artifact = await active.transcript?.finish(status === 'completed' ? 'completed' : status === 'timeout' ? 'timeout' : 'failed')
        .catch((reason: unknown) => { this.env.log('warn', 'transcript finalize failed', { runId: active.runId, error: String(reason) }); return undefined })
      if (status === 'completed') {
        await this.env.store.append([{ type: 'agent.run.completed', payload: { runId: active.runId, text: active.text, usage: active.usage, ...(artifact === undefined ? {} : { artifact }) }, actor }])
      } else if (status === 'timeout') {
        await this.env.store.append([{ type: 'agent.run.timeout', payload: { runId: active.runId, timeoutMs: active.timeoutMs, ...(artifact === undefined ? {} : { artifact }) }, actor }])
      } else {
        await this.env.store.append([{ type: 'agent.run.failed', payload: { runId: active.runId, error: error ?? status, ...(artifact === undefined ? {} : { artifact }) }, actor }])
      }
    })()
    const totalTokens = active.usage.input + active.usage.output + active.usage.cacheRead + active.usage.cacheWrite + active.usage.reasoning
    if (totalTokens > 0) {
      void this.env.bus.dispatch('exploration.account', {
        actor: {
          kind: 'system', id: 'system', name: 'runtime',
          projectId: this.env.store.projectId, missionId: this.env.store.missionId,
        },
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: { tokens: totalTokens },
        idempotencyKey: `sys:budget:tokens:${active.runId}`,
      }).catch(() => undefined)
    }
    const outcome: RunOutcome = {
      runId: active.runId,
      agentId: active.agentId,
      status,
      text: active.text,
      ...(active.reasoning.length === 0 ? {} : { reasoning: active.reasoning }),
      usage: active.usage,
    }
    if (error !== undefined) outcome.error = error
    void write.then(() => active.resolve(outcome)).catch((reason) => {
      this.env.log('error', 'failed to persist agent run outcome', { runId: active.runId, error: (reason as Error).message })
      active.resolve({ ...outcome, status: 'failed', error: `run_write_failed: ${(reason as Error).message}` })
    })
  }

  abortRun(runId: string, reason: string): void {
    const active = this.runs.get(runId)
    if (active === undefined || active.done) return
    active.abortedReason = reason
    active.transcript?.markAborted(reason)
    try {
      active.handle?.agent.cancel({ kind: 'user' })
    } catch {
      // Ignore cancellation errors.
    }
    this.finish(active, 'failed', reason)
  }

  abortAll(reason: string): void {
    for (const active of [...this.runs.values()]) {
      this.abortRun(active.runId, reason)
    }
  }

  abortAllExcept(reason: string, keepRunIds: ReadonlySet<string>): void {
    for (const active of [...this.runs.values()]) {
      if (!keepRunIds.has(active.runId)) this.abortRun(active.runId, reason)
    }
  }

  activeRuns(): string[] {
    return [...this.runs.values()].filter((run) => !run.done).map((run) => run.runId)
  }

  isRunning(runId: string): boolean {
    const active = this.runs.get(runId)
    return active !== undefined && !active.done
  }

  dispose(): void {
    this.disposed = true
    this.generation++
    this.abortAll('runner_disposed')
  }
}

export function extractAssistantText(event: DshSessionEvent): string {
  const data = recordOf(event.data)
  const message = data?.message ?? event.message
  if (typeof message === 'string') return message
  if (typeof message === 'object' && message !== null) {
    const content = (message as Record<string, unknown>).content
    if (typeof content === 'string') return content
    if (Array.isArray(content)) {
      let text = ''
      for (const block of content) {
        if (typeof block === 'string') { text += block; continue }
        if (typeof block !== 'object' || block === null) continue
        const record = block as Record<string, unknown>
        if (typeof record.text === 'string' && (record.type === 'text' || record.type === 'output_text')) text += record.text
        else if (typeof record.delta === 'string') text += record.delta
        else if (typeof record.delta === 'object' && record.delta !== null && typeof (record.delta as Record<string, unknown>).text === 'string') text += (record.delta as Record<string, unknown>).text as string
      }
      return text
    }
  }
  const delta = data?.delta
  if (typeof delta === 'string') return delta
  return ''
}

export function extractAssistantReasoning(event: DshSessionEvent): string {
  const data = recordOf(event.data)
  const message = data?.message ?? event.message
  if (typeof message !== 'object' || message === null) return ''
  const content = (message as Record<string, unknown>).content
  if (!Array.isArray(content)) return ''
  let text = ''
  for (const block of content) {
    if (typeof block !== 'object' || block === null) continue
    const record = block as Record<string, unknown>
    if ((record.type === 'reasoning' || record.type === 'thinking') && typeof record.text === 'string') text += record.text
  }
  return text
}

export function extractUsage(event: DshSessionEvent): TokenUsageTotals | null {
  const data = recordOf(event.data)
  const candidate = data?.usage ?? event.usage ?? (typeof event.message === 'object' && event.message !== null
    ? recordOf((event.message as Record<string, unknown>).usage)
    : undefined)
  const record = recordOf(candidate)
  if (record === null) return null
  const pick = (keys: string[]): number => {
    for (const key of keys) {
      const value = record[key]
      if (typeof value === 'number' && Number.isFinite(value)) return value
    }
    return 0
  }
  return {
    input: pick(['inputTokens', 'input', 'promptTokens']),
    output: pick(['outputTokens', 'output', 'completionTokens']),
    cacheRead: pick(['cacheReadTokens', 'cacheRead']),
    cacheWrite: pick(['cacheWriteTokens', 'cacheWrite']),
    reasoning: pick(['reasoningTokens', 'reasoning']),
  }
}

function recordOf(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null
}

export function turnEndKind(event: DshSessionEvent): string | null {
  const data = recordOf(event.data)
  const reason = recordOf(data?.reason)
  return typeof reason?.kind === 'string' ? reason.kind : null
}

/**
 * Deny every real global tool by its registered name, then add an execution-time
 * guard. Exported so the isolation contract can be regression-tested.
 */
export function restrictToVeneryTools(tools: DshTools, allowedMcpServers: string[] = []): void {
  const prefixes = allowedMcpServers.filter((name) => /^[A-Za-z0-9_-]{1,64}$/.test(name)).map((name) => `mcp__${name}__`)
  const globals = tools.getAll().map((definition) => definition.name).filter((name) => !name.startsWith('venery_') && !prefixes.some((prefix) => name.startsWith(prefix)))
  if (globals.length > 0) tools.restrict({ deny: globals })
  tools.guard((execution) => execution.name.startsWith('venery_') || prefixes.some((prefix) => execution.name.startsWith(prefix))
    ? undefined
    : `工具 ${execution.name} 不在狩猎白名单内`)
}

/* ------------------------------------------------------------------ fake runner */

export interface FakeRunnerBehaviour {
  onStart?: (input: RunInput) => Promise<void> | void
  status?: 'completed' | 'failed' | 'timeout'
}

/** Deterministic runner for tests and the acceptance suite. */
export class FakeAgentRunner implements AgentRunner {
  readonly inputs: RunInput[] = []
  private readonly pending = new Map<string, { input: RunInput; resolve: (outcome: RunOutcome) => void }>()
  private behaviour: FakeRunnerBehaviour = {}

  setBehaviour(behaviour: FakeRunnerBehaviour): void {
    this.behaviour = behaviour
  }

  install(): () => void {
    return () => undefined
  }

  async run(input: RunInput): Promise<RunOutcome> {
    this.inputs.push(input)
    const outcome = await new Promise<RunOutcome>((resolve) => {
      this.pending.set(input.binding.runId, { input, resolve })
    })
    return outcome
  }

  /** Complete a pending run by id; when omitted, the oldest pending run. */
  complete(runId?: string, text = 'fake run completed', reasoning?: string): boolean {
    const entry = this.take(runId)
    if (entry === undefined) return false
    entry.resolve({
      runId: entry.input.binding.runId,
      agentId: entry.input.binding.agent.id,
      status: 'completed',
      text,
      ...(reasoning === undefined ? {} : { reasoning }),
      usage: emptyUsage(),
    })
    return true
  }

  fail(runId?: string, error = 'fake run failed'): boolean {
    const entry = this.take(runId)
    if (entry === undefined) return false
    entry.resolve({
      runId: entry.input.binding.runId,
      agentId: entry.input.binding.agent.id,
      status: 'failed',
      text: '',
      usage: emptyUsage(),
      error,
    })
    return true
  }

  timeout(runId?: string): boolean {
    const entry = this.take(runId)
    if (entry === undefined) return false
    entry.resolve({
      runId: entry.input.binding.runId,
      agentId: entry.input.binding.agent.id,
      status: 'timeout',
      text: '',
      usage: emptyUsage(),
      error: 'timeout',
    })
    return true
  }

  pendingRunIds(): string[] {
    return [...this.pending.keys()]
  }

  abortRun(runId: string, reason: string): void {
    const entry = this.pending.get(runId)
    if (entry === undefined) return
    this.pending.delete(runId)
    entry.resolve({
      runId,
      agentId: entry.input.binding.agent.id,
      status: 'failed',
      text: '',
      usage: emptyUsage(),
      error: reason,
    })
  }

  abortAll(reason: string): void {
    for (const runId of [...this.pending.keys()]) this.abortRun(runId, reason)
  }

  abortAllExcept(reason: string, keepRunIds: ReadonlySet<string>): void {
    for (const runId of [...this.pending.keys()]) {
      if (!keepRunIds.has(runId)) this.abortRun(runId, reason)
    }
  }

  activeRuns(): string[] {
    return [...this.pending.keys()]
  }

  isRunning(runId: string): boolean {
    return this.pending.has(runId)
  }

  dispose(): void {
    this.abortAll('runner_disposed')
  }

  private take(runId?: string): { input: RunInput; resolve: (outcome: RunOutcome) => void } | undefined {
    const id = runId ?? [...this.pending.keys()][0]
    if (id === undefined) return undefined
    const entry = this.pending.get(id)
    this.pending.delete(id)
    return entry
  }
}
