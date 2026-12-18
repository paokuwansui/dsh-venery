/** Run binding, service bundle, and the role-bound capability API. */

import type { Actor, Agent, Asset, BoardEntry, Finding, Memory, Task, Trace } from '../../shared/entities.js'
import type { ServiceEnv } from '../services/types.js'
import { agentActor } from '../services/actors.js'
import type { TaskService } from '../services/task-service.js'
import type { QaService } from '../services/qa-service.js'
import type { PlanService } from '../services/plan-service.js'
import type { AssetService } from '../services/asset-service.js'
import type { BoardService } from '../services/board-service.js'
import type { MemoryService } from '../services/memory-service.js'
import type { TraceService } from '../services/trace-service.js'
import type { MeetingService } from '../services/meeting-service.js'
import type { ExplorationService } from '../services/exploration-service.js'
import type { MissionService } from '../services/mission-service.js'
import type { ChatService } from '../services/chat-service.js'
import type { CommandExecutor } from '../integration/command-executor.js'
import type { ExecRole } from './roles.js'
import { requireTask, taskAssetIds } from '../domain/queries.js'
import { conflict, isVeneryError, validation } from '../contracts/errors.js'
import { sha256Hex, stableStringify } from '../storage/util.js'
import { boardRelevantToTask } from '../domain/board.js'
import { isSafeBlobPath } from '../domain/queries.js'
import { checkCommandScope, checkUrlScope } from '../integration/scope-guard.js'
import { resolveReferencedEvidence } from '../domain/evidence.js'
import type {
  BoardPostInput,
  BrowserInput,
  BrowserResult,
  CommanderApi,
  ExplorationMarkInput,
  ExplorationNextResult,
  FindingUpsertInput,
  GraphNeighborsInput,
  GraphQueryInput,
  GraphQueryResult,
  GraphSubgraph,
  HandoffInput,
  MemoryAddInput,
  MemorySearchInput,
  QaApi,
  QaEvidenceView,
  RoleApiBase,
  RunCommandInput,
  RunCommandResult,
  SpecialistApi,
  SpecialistTaskContext,
  StaffApi,
  TaskCreateInput,
  TaskSubmitInput,
  TraceRecordInput,
} from './api-types.js'

export interface RunServices {
  tasks: TaskService
  qa: QaService
  plan: PlanService
  assets: AssetService
  board: BoardService
  memory: MemoryService
  trace: TraceService
  meeting: MeetingService
  exploration: ExplorationService
  mission: MissionService
  chat: ChatService
  executor: CommandExecutor
}

export interface RunBinding {
  runId: string
  agent: Agent
  role: ExecRole
  taskId: string | null
  modelTier: string
}

export type TaskBinding = { readonly taskId: string }

export class RoleApi implements RoleApiBase, SpecialistApi, StaffApi, CommanderApi, QaApi {
  readonly role: ExecRole
  readonly actor: Actor
  private readonly env: ServiceEnv
  private readonly services: RunServices
  private readonly binding: RunBinding

  constructor(env: ServiceEnv, services: RunServices, binding: RunBinding) {
    this.env = env
    this.services = services
    this.binding = binding
    this.role = binding.role
    this.actor = agentActor(binding.agent, env.store.projectId, env.store.missionId, binding.taskId, binding.runId)
  }

  private get projectId(): string { return this.env.store.projectId }
  private get missionId(): string { return this.env.store.missionId }

  private callSeq = 0
  private nextCallSuffix(): string { this.callSeq += 1; return `call-${this.callSeq}` }

  private async dispatch<T>(op: string, payload: unknown, keySuffix?: string): Promise<T> {
    const key = `${this.binding.runId}:${op}:${keySuffix ?? sha256Hex(stableStringify(payload)).slice(0, 16)}`
    const result = await this.env.bus.dispatch<T>(op, {
      actor: this.actor,
      projectId: this.projectId,
      missionId: this.missionId,
      payload,
      idempotencyKey: key,
    })
    return result.data
  }

  /* ------------------------------------------------------------ reads */

  async graphQuery(input: GraphQueryInput): Promise<GraphQueryResult> {
    return this.dispatch<GraphQueryResult>('graph.query', {
      q: input.q ?? '',
      ...(input.kind === undefined ? {} : { kind: input.kind }),
      limit: input.limit ?? 200,
    }, 'read')
  }

  async graphNeighbors(input: GraphNeighborsInput): Promise<GraphSubgraph> {
    return this.dispatch<GraphSubgraph>('graph.neighbors', { nodeId: input.nodeId, depth: input.depth ?? 1 }, 'read')
  }

  async findingList(input: { severity?: string; status?: string; limit?: number }): Promise<Finding[]> {
    return this.dispatch<Finding[]>('finding.list', { ...(input.severity === undefined ? {} : { severity: input.severity }), ...(input.status === undefined ? {} : { status: input.status }), limit: input.limit ?? 500 }, 'read')
  }

  async boardPost(input: BoardPostInput): Promise<BoardEntry> {
    return this.dispatch<BoardEntry>('board.post', {
      kind: input.kind,
      summary: input.summary,
      detail: input.detail,
      refs: input.refs ?? {},
    }, this.nextCallSuffix())
  }

  async traceRecord(input: TraceRecordInput): Promise<Trace> {
    return this.dispatch<Trace>('trace.record', {
      kind: input.kind,
      title: input.title,
      detail: input.detail ?? '',
      refs: input.refs ?? {},
      ...(input.commandId === undefined ? {} : { commandId: input.commandId }),
      ...(this.binding.taskId === null ? {} : { taskId: this.binding.taskId }),
    }, this.nextCallSuffix())
  }

  async memorySearch(input: MemorySearchInput): Promise<Memory[]> {
    return this.dispatch<Memory[]>('memory.search', {
      q: input.q ?? '',
      role: this.role,
      ...(this.binding.taskId === null ? {} : { taskId: this.binding.taskId }),
      limit: input.limit ?? 8,
    }, 'read')
  }

  async taskList(): Promise<Task[]> {
    return this.dispatch<Task[]>('task.list', { limit: 500, role: '' })
  }

  async taskContext(): Promise<SpecialistTaskContext> {
    const state = this.env.store.state
    if (this.binding.taskId === null) throw validation('当前运行没有绑定 Task')
    const task = requireTask(state, this.binding.taskId)
    const references = resolveReferencedEvidence(state, task)
    return {
      task,
      evidence: {
        referencedCommands: await Promise.all(references.commands.map(async (reference) => {
          let outputPreview = ''
          try { outputPreview = (await this.services.executor.readOutput(reference.command.id)).redacted.slice(-4000) } catch { /* output may still be writing */ }
          return {
            id: reference.command.id,
            command: reference.command.command,
            originTaskId: reference.originTaskId,
            originTaskTitle: reference.originTaskTitle,
            via: reference.via,
            exitCode: reference.command.exitCode,
            outputPreview,
            outputTruncated: outputPreview.length >= 4000,
          }
        })),
        sourceTasks: references.sourceTasks.map((source) => ({ id: source.id, title: source.title, status: source.status })),
        commands: task.evidence.commandIds
          .map((id) => state.commands.get(id))
          .filter((command): command is NonNullable<typeof command> => command !== undefined)
          .map((command) => ({
            id: command.id,
            command: command.command,
            purpose: command.purpose,
            exitCode: command.exitCode,
            outputPath: command.outputPath,
          })),
        assets: task.evidence.nodeIds
          .map((id) => state.assets.get(id))
          .filter((asset): asset is Asset => asset !== undefined),
        findings: task.evidence.vulnIds
          .map((id) => state.findings.get(id))
          .filter((finding): finding is Finding => finding !== undefined),
      },
      board: boardRelevantToTask(state.board, task.id, taskAssetIds(state, task), 8),
      traces: state.traces.filter((trace) => trace.taskId === task.id).slice(-10),
      memories: this.services.memory.relevant({ role: this.role, taskId: task.id, query: '' }),
      scope: state.mission?.scope ?? [],
    }
  }

  async evidenceRead(): Promise<QaEvidenceView> {
    const state = this.env.store.state
    if (this.binding.taskId === null) throw validation('当前运行没有绑定 Task')
    const task = requireTask(state, this.binding.taskId)
    const references = resolveReferencedEvidence(state, task)
    return {
      task,
      referencedCommands: await Promise.all(references.commands.map(async (reference) => {
        let outputPreview = ''
        try { outputPreview = (await this.services.executor.readOutput(reference.command.id)).redacted.slice(-4000) } catch { /* output may still be writing */ }
        return {
          id: reference.command.id,
          command: reference.command.command,
          originTaskId: reference.originTaskId,
          originTaskTitle: reference.originTaskTitle,
          via: reference.via,
          exitCode: reference.command.exitCode,
          outputPreview,
          outputTruncated: outputPreview.length >= 4000,
        }
      })),
      sourceTasks: references.sourceTasks.map((source) => ({ id: source.id, title: source.title, status: source.status })),
      commands: await Promise.all(task.evidence.commandIds
        .map((id) => state.commands.get(id))
        .filter((command): command is NonNullable<typeof command> => command !== undefined)
        .map(async (command) => {
          let outputPreview = ''
          try {
            const output = await this.services.executor.readOutput(command.id)
            outputPreview = output.redacted.slice(-4000)
          } catch { /* output may still be writing */ }
          return {
            id: command.id,
            command: command.command,
            purpose: command.purpose,
            exitCode: command.exitCode,
            outputPath: command.outputPath,
            outputPreview,
            outputTruncated: outputPreview.length >= 4000,
          }
        })),
      assets: task.evidence.nodeIds
        .map((id) => state.assets.get(id))
        .filter((asset): asset is Asset => asset !== undefined),
      findings: task.evidence.vulnIds
        .map((id) => state.findings.get(id))
        .filter((finding): finding is Finding => finding !== undefined),
      traces: state.traces
        .filter((trace) => trace.taskId === task.id)
        .slice(-20)
        .map((trace) => ({ id: trace.id, kind: trace.kind, title: trace.title, ts: trace.ts })),
      acceptance: task.acceptance,
    }
  }

  /* ------------------------------------------------------------ specialist */

  async runCommand(input: RunCommandInput): Promise<RunCommandResult> {
    if (this.binding.taskId === null) throw validation('专员运行必须绑定 Task')
    try {
      const result = await this.services.executor.run({
        actor: this.actor,
        taskId: this.binding.taskId,
        command: input.command,
        purpose: input.purpose,
        ...(input.timeoutMs === undefined ? {} : { timeoutMs: input.timeoutMs }),
        ...(input.signal === undefined ? {} : { signal: input.signal }),
      })
      return result
    } catch (error) {
      if (isVeneryError(error) && (error.code === 'SCOPE_VIOLATION' || error.code === 'DIRECTIVE_VIOLATION')) {
        await this.blockQuietly(`scope_denied: ${error.message}`)
      }
      if (isVeneryError(error) && error.code === 'TIMEOUT') {
        await this.blockQuietly(`tool_timeout: ${error.message}`)
      }
      throw error
    }
  }

  async browser(input: BrowserInput): Promise<BrowserResult> {
    if (input.action === 'screenshot') {
      return { ok: false, commandId: null, text: '浏览器截图适配未启用；请改用命令取证或 DSH Web 工具。' }
    }
    const url = input.url ?? ''
    if (url.length === 0) throw validation('browser.fetch 需要 url')
    const mission = this.env.store.state.mission
    if (this.env.settings.get().operator.autoAuthorizeAll !== true) {
      const decision = checkUrlScope(url, mission?.scope ?? [])
      if (!decision.ok) throw conflict(`URL 不在授权 scope：${decision.reason ?? url}`)
    }
    const response = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: 'manual' })
    const text = (await response.text()).slice(0, 200_000)
    const blob = await this.env.blobs.write('artifacts', `${this.binding.runId}_${Date.now()}.txt`, text)
    return {
      ok: response.ok,
      commandId: null,
      text: [
        `HTTP ${response.status} ${response.url}`,
        `artifact: ${blob.path}`,
        '<<<UNTRUSTED_DATA source="browser" trust="none">>>',
        text.slice(0, 8000),
        '<<<END_UNTRUSTED_DATA>>>',
      ].join('\n'),
    }
  }

  async assetUpsert(input: {
    kind: Asset['kind']; value: string; label?: string; ip?: string; port?: string; proto?: string;
    tech?: string[]; tags?: string[]; note?: string; commandId: string
  }): Promise<Asset> {
    return this.dispatch<Asset>('asset.upsert', {
      kind: input.kind,
      value: input.value,
      label: input.label ?? '',
      ip: input.ip ?? '',
      port: input.port ?? '',
      proto: input.proto ?? '',
      tech: input.tech ?? [],
      tags: input.tags ?? [],
      note: input.note ?? '',
      commandId: input.commandId,
    })
  }

  async assetLink(input: {
    from: string; to: string; type: string; label?: string; note?: string; commandId: string
  }): Promise<import('../../shared/entities.js').AssetEdge> {
    return this.dispatch('asset.link', {
      from: input.from,
      to: input.to,
      type: input.type,
      label: input.label ?? '',
      note: input.note ?? '',
      commandId: input.commandId,
    })
  }

  async findingUpsert(input: FindingUpsertInput): Promise<Finding> {
    return this.dispatch<Finding>('finding.upsert', {
      assetId: input.assetId ?? '',
      title: input.title,
      severity: input.severity,
      type: input.type,
      endpoint: input.endpoint ?? '',
      param: input.param ?? '',
      payload: input.payload ?? '',
      cve: input.cve ?? '',
      description: input.description ?? '',
      commandIds: input.commandIds,
    })
  }

  async reportWrite(input: { title: string; markdown: string; filename?: string }): Promise<{ path: string; bytes: number; sha256: string }> {
    return this.dispatch<{ path: string; bytes: number; sha256: string }>('report.write', {
      title: input.title,
      markdown: input.markdown,
      ...(input.filename === undefined ? {} : { filename: input.filename }),
    }, this.nextCallSuffix())
  }

  async taskSubmit(input: TaskSubmitInput): Promise<Task> {
    if (this.binding.taskId === null) throw validation('当前运行没有绑定 Task')
    const paths = input.paths ?? []
    for (const path of paths) if (!isSafeBlobPath(path)) throw validation(`证据路径非法：${path}`)
    return this.dispatch<Task>('task.submit', {
      taskId: this.binding.taskId,
      evidence: {
        commandIds: input.commandIds ?? [],
        sourceTaskIds: input.sourceTaskIds ?? [],
        nodeIds: input.nodeIds ?? [],
        vulnIds: input.vulnIds ?? [],
        paths,
      },
      summary: input.summary,
      ...(input.outcome === undefined ? {} : { outcome: input.outcome }),
    })
  }

  async taskBlock(input: { reason: string }): Promise<Task> {
    if (this.binding.taskId === null) throw validation('当前运行没有绑定 Task')
    return this.dispatch<Task>('task.block', { taskId: this.binding.taskId, reason: input.reason })
  }

  async handoffWrite(input: HandoffInput): Promise<{ id: string }> {
    const entry = await this.boardPost({ kind: 'handoff', summary: input.summary, detail: input.detail })
    return { id: entry.id }
  }

  private async blockQuietly(reason: string): Promise<void> {
    try {
      await this.taskBlock({ reason })
    } catch {
      // A blocked task may already be blocked/submitted; the trace above still records the denial.
    }
  }

  /* ------------------------------------------------------------ staff / commander */

  async memoryAdd(input: MemoryAddInput): Promise<Memory> {
    return this.dispatch<Memory>('memory.add', {
      title: input.title,
      content: input.content,
      tags: input.tags ?? [],
      scope: input.scope ?? 'project',
      source: input.source,
      confidence: input.confidence ?? 0.6,
    }, this.nextCallSuffix())
  }

  async explorationNext(): Promise<ExplorationNextResult> {
    return this.dispatch<ExplorationNextResult>('exploration.next', {}, this.nextCallSuffix())
  }

  async environmentGet(): Promise<import('../../shared/environment.js').EnvironmentManifest | null> {
    return this.dispatch<import('../../shared/environment.js').EnvironmentManifest | null>('environment.get', {})
  }

  async environmentProbe(): Promise<import('../../shared/environment.js').EnvironmentManifest> {
    return this.dispatch<import('../../shared/environment.js').EnvironmentManifest>('environment.probe', {})
  }

  async environmentDeclare(): Promise<{ manifest: import('../../shared/environment.js').EnvironmentManifest; memoryId: string }> {
    return this.dispatch<{ manifest: import('../../shared/environment.js').EnvironmentManifest; memoryId: string }>('environment.declare', {})
  }

  async environmentPrepare(): Promise<import('../../shared/environment.js').EnvironmentManifest> {
    return this.dispatch<import('../../shared/environment.js').EnvironmentManifest>('environment.prepare', {})
  }

  async environmentTaskStart(): Promise<{ taskId: string; title: string; status: 'ready' }> {
    return this.dispatch<{ taskId: string; title: string; status: 'ready' }>('environment.taskStart', {})
  }

  async toolRegister(input: { name: string; kind: 'installed' | 'generated'; capabilityIds: string[]; path: string; version: string; notes: string }): Promise<import('../../shared/environment.js').EnvironmentManifest> {
    return this.dispatch<import('../../shared/environment.js').EnvironmentManifest>('environment.registerTool', {
      name: input.name,
      kind: input.kind,
      capabilityIds: input.capabilityIds,
      path: input.path,
      version: input.version,
      notes: input.notes,
    })
  }

  async explorationMark(input: ExplorationMarkInput): Promise<unknown> {
    return this.dispatch('exploration.mark', {
      edgeId: input.edgeId,
      status: input.status,
      commandIds: input.commandIds ?? [],
      note: input.note ?? '',
    })
  }

  async candidatePropose(input: import('./api-types.js').CandidateProposeInput): Promise<import('./api-types.js').CandidateProposeResult> {
    return this.dispatch('exploration.propose', {
      nodeId: input.nodeId,
      rationale: input.rationale ?? '',
      actions: input.actions.map((action) => ({
        action: action.action,
        label: action.label,
        role: action.role,
        goal: action.goal,
        acceptance: action.acceptance,
        rationale: action.rationale ?? '',
        requiredEvidence: action.requiredEvidence ?? [],
        risk: action.risk,
        cost: action.cost,
        infoGain: action.infoGain,
        confidence: action.confidence,
      })),
    })
  }

  async meetingReport(input: import('./api-types.js').MeetingReportInput): Promise<unknown> {
    return this.dispatch('meeting.brief', {
      meetingId: input.meetingId,
      text: input.text,
      stage: input.stage,
      taskId: input.taskId ?? '',
    }, `meeting-${input.stage}`)
  }

  async recoveryAnswer(input: import('./api-types.js').RecoveryAnswerInput): Promise<unknown> {
    return this.dispatch('recovery.answer', {
      decision: input.decision,
      summary: input.summary,
      allHandsRequested: input.allHandsRequested ?? false,
      stuckPoints: input.stuckPoints ?? [],
    }, 'recovery-answer')
  }

  async planGet(input: { planId?: string }): Promise<unknown> {
    return this.dispatch('plan.get', { planId: input.planId ?? '' })
  }

  async planSupersede(input: { planId?: string; reason?: string }): Promise<unknown> {
    return this.dispatch('plan.supersede', { planId: input.planId ?? '', reason: input.reason ?? 'plan superseded' })
  }

  async planWrite(input: import('./api-types.js').PlanWriteInput): Promise<{ planId: string; taskIds: string[] }> {
    return this.dispatch('plan.write', {
      summary: input.summary,
      phases: input.phases,
      tasks: input.tasks.map((task) => ({
        title: task.title,
        goal: task.goal,
        acceptance: task.acceptance,
        role: task.role,
        dependsOnTitles: task.dependsOnTitles ?? [],
        assetIds: task.assetIds ?? [],
        priority: task.priority ?? 50,
      })),
      assumptions: input.assumptions ?? [],
      risks: input.risks ?? [],
    })
  }

  async taskCreate(input: TaskCreateInput): Promise<Task> {
    const state = this.env.store.state
    const mission = state.mission
    if (mission === null) throw validation('Mission 不存在')
    return this.dispatch<Task>('task.create', {
      missionId: mission.id,
      title: input.title,
      goal: input.goal,
      acceptance: input.acceptance,
      role: input.role,
      dependsOn: input.dependsOn ?? [],
      assetIds: input.assetIds ?? [],
      agent: input.agent ?? { name: '', prompt: '', skills: [], mcp: [], tier: '' },
      priority: input.priority ?? 50,
    }, this.nextCallSuffix())
  }

  async planApprove(input: { planId?: string }): Promise<unknown> {
    return this.dispatch('plan.approve', { planId: input.planId ?? '' })
  }

  async taskApprove(input: { taskId: string }): Promise<Task> {
    return this.dispatch<Task>('task.approve', { taskId: input.taskId })
  }

  async taskReady(input: { taskId: string }): Promise<Task> {
    return this.dispatch<Task>('task.ready', { taskId: input.taskId }, 'write')
  }

  async taskAssign(input: { taskId: string; agentId?: string }): Promise<Task> {
    return this.dispatch<Task>('task.assign', { taskId: input.taskId, agentId: input.agentId ?? '' })
  }

  async taskReopen(input: { taskId: string; reason: string }): Promise<Task> {
    return this.dispatch<Task>('task.reopen', { taskId: input.taskId, reason: input.reason })
  }

  async meetingRequest(input: { reason: string; agenda?: string }): Promise<unknown> {
    return this.dispatch('meeting.convene', { reason: input.reason, agenda: input.agenda ?? '' }, this.nextCallSuffix())
  }

  async meetingClose(input: { meetingId?: string; decision: string; action?: 'none' | 'reopen' | 'cancel' | 'fail'; taskId?: string }): Promise<unknown> {
    return this.dispatch('meeting.close', { meetingId: input.meetingId ?? '', decision: input.decision, action: input.action ?? 'none', taskId: input.taskId ?? '' })
  }

  async missionClose(input: { report: string; force?: boolean }): Promise<unknown> {
    return this.dispatch('mission.close', { report: input.report, force: input.force ?? false })
  }

  async agentStop(input: { agentId: string; reason: string }): Promise<unknown> {
    return this.dispatch('agent.stop', { agentId: input.agentId, reason: input.reason })
  }

  async requestPlan(input: { goal: string }): Promise<{ requested: boolean }> {
    this.env.hooks.requestPlan(input.goal)
    return { requested: true }
  }

  async requestStaffReview(input: { instruction?: string }): Promise<{ requested: boolean }> {
    const requested = this.env.hooks.requestStaffReview?.(input.instruction ?? '') ?? false
    return { requested }
  }

  /* ------------------------------------------------------------ qa */

  async qaAccept(input: { taskId?: string; note?: string; outcome?: 'completed' | 'unobtainable' }): Promise<{ task: Task; verifiedFindingIds: string[] }> {
    const taskId = input.taskId ?? this.binding.taskId
    if (taskId === null) throw validation('QA 运行没有绑定 Task')
    return this.dispatch<{ task: Task; verifiedFindingIds: string[] }>('task.qaAccept', {
      taskId,
      note: input.note ?? '',
      ...(input.outcome === undefined ? {} : { outcome: input.outcome }),
    })
  }

  async qaReject(input: { taskId?: string; reason: string; requiredEvidence?: string[]; suggestedRole?: string; recoverableBySameRole?: boolean }): Promise<{ task: Task; rework: Task | null }> {
    const taskId = input.taskId ?? this.binding.taskId
    if (taskId === null) throw validation('QA 运行没有绑定 Task')
    return this.dispatch('task.qaReject', {
      taskId,
      reason: input.reason,
      requiredEvidence: input.requiredEvidence ?? [],
      ...(input.suggestedRole === undefined ? {} : { suggestedRole: input.suggestedRole }),
      ...(input.recoverableBySameRole === undefined ? {} : { recoverableBySameRole: input.recoverableBySameRole }),
    })
  }
}
