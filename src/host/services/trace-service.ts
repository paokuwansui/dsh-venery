/** Trace service: immutable audit records with permission-trimmed reads. */

import type { BoardAuthor, Trace, TraceId, TraceKind } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { int, obj, oneOf, str, stringArray } from '../validation/v.js'
import { actorLabel } from './actors.js'
import { validation } from '../contracts/errors.js'

const RecordSchema = obj({
  kind: oneOf(['decision', 'execution', 'discovery', 'qa', 'exception', 'system'] as const),
  title: str({ min: 1, max: 200 }),
  detail: str({ max: 4000 }).default(''),
  refs: obj({
    nodeIds: stringArray().default([]),
    vulnIds: stringArray().default([]),
    commandIds: stringArray().default([]),
    taskIds: stringArray().default([]),
  }).default({ nodeIds: [], vulnIds: [], commandIds: [], taskIds: [] }),
  commandId: str({ max: 120 }).optional(),
  taskId: str({ max: 120 }).optional(),
})

const ListSchema = obj({
  kind: oneOf(['decision', 'execution', 'discovery', 'qa', 'exception', 'system'] as const).optional(),
  limit: int({ min: 1, max: 5000 }).default(500),
  actor: str({ max: 80 }).default(''),
  taskId: str({ max: 120 }).default(''),
})

export class TraceService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'trace.record',
      capability: 'trace.record',
      write: true,
      schema: RecordSchema,
      execute: async (ctx) => {
        const state = this.env.store.state
        for (const id of ctx.payload.refs.nodeIds) if (!state.assets.has(id)) throw validation(`引用资产不存在：${id}`)
        for (const id of ctx.payload.refs.vulnIds) if (!state.findings.has(id)) throw validation(`引用漏洞不存在：${id}`)
        for (const id of ctx.payload.refs.commandIds) if (!state.commands.has(id)) throw validation(`引用命令不存在：${id}`)
        for (const id of ctx.payload.refs.taskIds) if (!state.tasks.has(id)) throw validation(`引用 Task 不存在：${id}`)
        if (ctx.payload.commandId !== undefined && !state.commands.has(ctx.payload.commandId)) throw validation(`顶层 commandId 不存在：${ctx.payload.commandId}`)
        if (ctx.payload.taskId !== undefined && !state.tasks.has(ctx.payload.taskId)) throw validation(`顶层 taskId 不存在：${ctx.payload.taskId}`)
        if (ctx.payload.kind === 'qa' && ctx.actor.kind !== 'qa') throw validation('qa 轨迹只能由 QA 写入')
        const trace = this.makeTrace({
          missionId: this.env.store.missionId,
          kind: ctx.payload.kind,
          actor: ctx.actor,
          title: ctx.payload.title,
          detail: ctx.payload.detail,
          refs: {
            nodeIds: ctx.payload.refs.nodeIds,
            vulnIds: ctx.payload.refs.vulnIds,
            commandIds: ctx.payload.refs.commandIds,
            taskIds: ctx.payload.refs.taskIds,
          },
          now: ctx.now,
          commandId: ctx.payload.commandId,
          taskId: ctx.payload.taskId,
        })
        return { data: trace, events: [{ type: 'trace.recorded', payload: { trace }, actor: ctx.actor }] }
      },
    })

    this.env.bus.register({
      op: 'trace.list',
      capability: 'trace.read',
      write: false,
      schema: ListSchema,
      execute: async (ctx) => {
        const actorFilter = ctx.payload.actor.trim()
        let traces = this.env.store.state.traces
        if (ctx.payload.kind !== undefined) traces = traces.filter((trace) => trace.kind === ctx.payload.kind)
        if (actorFilter.length > 0) {
          traces = traces.filter((trace) => trace.actor.name === actorFilter || trace.actor.kind === actorFilter)
        }
        if (ctx.payload.taskId.length > 0) {
          traces = traces.filter((trace) => trace.taskId === ctx.payload.taskId || trace.refs.taskIds?.includes(ctx.payload.taskId))
        }
        return { data: traces.slice(-ctx.payload.limit).map((trace) => ({ ...trace })), events: [] }
      },
    })
  }

  makeTrace(input: {
    missionId: string
    kind: TraceKind
    actor: { kind: BoardAuthor['kind']; id: string; name: string }
    title: string
    detail: string
    refs: Record<string, string[]>
    now: number
    commandId?: string | undefined
    taskId?: string | undefined
  }): Trace {
    const author: BoardAuthor = { kind: input.actor.kind, name: input.actor.name }
    if (input.actor.kind !== 'human' && input.actor.kind !== 'system') author.agentId = input.actor.id
    const trace: Trace = {
      id: this.env.ids.trace() as TraceId,
      missionId: input.missionId,
      kind: input.kind,
      actor: author,
      title: input.title,
      detail: input.detail,
      refs: input.refs,
      ts: input.now,
    }
    if (input.commandId !== undefined) trace.commandId = input.commandId
    if (input.taskId !== undefined) trace.taskId = input.taskId
    return trace
  }

  recent(limit = 20): Trace[] {
    return this.env.store.state.traces.slice(-limit)
  }

  search(query: string, limit = 20): Trace[] {
    const q = query.toLowerCase()
    return this.env.store.state.traces
      .filter((trace) => `${trace.title}\n${trace.detail}`.toLowerCase().includes(q))
      .slice(-limit)
  }
}
