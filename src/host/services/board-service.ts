/** Board: two-layer collaboration memory with deterministic compaction. */

import type { BoardAuthor, BoardEntry, BoardRefs } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, oneOf, str, stringArray, int, arr } from '../validation/v.js'
import { BoardKindSchema, BoardRefsSchema } from './schemas.js'
import { boardDigest, boardRelevantToTask, planCompaction, planManualCompaction } from '../domain/board.js'
import type { Actor } from '../../shared/entities.js'
import { conflict, notFound, validation } from '../contracts/errors.js'

const EMPTY_REFS_VALUE: BoardRefs = { nodeIds: [], vulnIds: [], commandIds: [], taskIds: [], traceIds: [] }

const PostSchema = obj({
  kind: BoardKindSchema,
  summary: str({ min: 1, max: 400 }),
  detail: str({ max: 8000 }).default(''),
  scope: str({ max: 200 }).default('project'),
  refs: BoardRefsSchema.default(EMPTY_REFS_VALUE),
  shots: arr(str({ max: 500 }), { max: 20 }).default([]),
})

const ListSchema = obj({
  kind: BoardKindSchema.optional(),
  author: str({ max: 80 }).default(''),
  limit: int({ min: 1, max: 500 }).default(200),
})

const ViewSchema = obj({ entryId: str({ min: 1 }) })
const CompactSchema = obj({ count: int({ min: 1, max: 500 }).default(50) })

const SearchSchema = obj({
  q: str({ max: 300 }).default(''),
  taskId: str({ max: 120 }).default(''),
  assetIds: stringArray({ max: 50 }).default([]),
  limit: int({ min: 1, max: 100 }).default(20),
})

export class BoardService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'board.post',
      capability: 'board.post',
      write: true,
      schema: PostSchema,
      execute: async (ctx) => {
        const entry = this.buildEntry(ctx.actor, {
          kind: ctx.payload.kind,
          summary: ctx.payload.summary,
          detail: ctx.payload.detail,
          scope: ctx.payload.scope,
          refs: ctx.payload.refs,
          shots: ctx.payload.shots,
        }, ctx.now)
        const events: import('../contracts/events.js').UnsequencedEvent[] = [
          { type: 'board.posted', payload: { entry }, actor: ctx.actor },
        ]
        const limit = this.limit()
        let working = [...this.env.store.state.board, entry]
        for (let pass = 0; pass < 8 && working.length > limit; pass++) {
          const plan = planCompaction(working, limit)
          if (plan === null) break
          const summaryEntry = this.buildEntry({ kind: 'system', id: 'system', name: '系统', projectId: ctx.actor.projectId }, {
            kind: plan.summary.kind,
            summary: plan.summary.summary,
            detail: plan.summary.detail,
            scope: 'project',
            refs: plan.summary.refs,
            shots: [],
          }, ctx.now)
          events.push({
            type: 'board.compacted',
            payload: {
              removedIds: plan.removedIds,
              summaryEntry,
              retainedCount: working.length - plan.removedIds.length,
            },
            actor: { kind: 'system', id: 'system', name: '系统', projectId: ctx.actor.projectId },
          })
          const removed = new Set(plan.removedIds)
          working = working.filter((candidate) => !removed.has(candidate.id)).concat(summaryEntry)
        }
        return { data: entry, events }
      },
    })

    this.env.bus.register({
      op: 'board.compact',
      capability: 'board.post',
      write: true,
      schema: CompactSchema,
      execute: async (ctx) => {
        const board = [...this.env.store.state.board]
        const plan = planManualCompaction(board, ctx.payload.count)
        if (plan === null) throw conflict('没有可压缩的 agent 看板条目')
        const summaryEntry = this.buildEntry(
          { kind: 'system', id: 'system', name: '系统', projectId: ctx.actor.projectId },
          {
            kind: plan.summary.kind,
            summary: plan.summary.summary,
            detail: plan.summary.detail,
            scope: 'project',
            refs: plan.summary.refs,
            shots: [],
          },
          ctx.now,
        )
        return {
          data: summaryEntry,
          events: [{
            type: 'board.compacted',
            payload: { removedIds: plan.removedIds, summaryEntry, retainedCount: board.length - plan.removedIds.length },
            actor: { kind: 'system', id: 'system', name: '系统', projectId: ctx.actor.projectId },
          }],
        }
      },
    })

    this.env.bus.register({
      op: 'board.list',
      capability: 'board.read',
      write: false,
      schema: ListSchema,
      execute: async (ctx) => {
        let entries = [...this.env.store.state.board]
        if (ctx.payload.kind !== undefined) entries = entries.filter((entry) => entry.kind === ctx.payload.kind)
        if (ctx.payload.author.length > 0) entries = entries.filter((entry) => entry.author.name === ctx.payload.author)
        entries.sort((a, b) => b.createdAt - a.createdAt)
        return { data: entries.slice(0, ctx.payload.limit), events: [] }
      },
    })

    this.env.bus.register({
      op: 'board.view',
      capability: 'board.read',
      write: false,
      schema: ViewSchema,
      execute: async (ctx) => {
        const entry = this.env.store.state.board.find((candidate) => candidate.id === ctx.payload.entryId)
        if (entry === undefined) throw notFound('看板条目', ctx.payload.entryId)
        return { data: entry, events: [] }
      },
    })

  }

  limit(): number {
    return this.env.settings.get().board.limit
  }

  buildEntry(actor: Actor, input: {
    kind: BoardEntry['kind']
    summary: string
    detail: string
    scope: string
    refs: BoardRefs
    shots: string[]
  }, now: number): BoardEntry {
    const isHuman = actor.kind === 'human'
    if (!isHuman && input.detail.trim().length === 0) {
      throw validation('Agent 看板条目必须同时提供 summary 与 detail')
    }
    const author: BoardAuthor = { kind: actor.kind, name: actor.name }
    if (actor.kind !== 'human' && actor.kind !== 'system') author.agentId = actor.id
    return {
      id: this.env.ids.board(),
      missionId: this.env.store.missionId,
      scope: input.scope,
      kind: input.kind,
      author,
      summary: input.summary,
      detail: input.detail,
      refs: {
        nodeIds: [...input.refs.nodeIds],
        vulnIds: [...input.refs.vulnIds],
        commandIds: [...input.refs.commandIds],
        taskIds: [...input.refs.taskIds],
        traceIds: [...input.refs.traceIds],
      },
      shots: [...input.shots],
      visibility: ['all'],
      immutable: isHuman,
      createdAt: now,
    }
  }

  digest(maxChars: number): string {
    return boardDigest(this.env.store.state.board, { maxChars, now: this.env.clock.now() })
  }

  relevant(taskId: string, assetIds: string[], limit: number): BoardEntry[] {
    return boardRelevantToTask(this.env.store.state.board, taskId, assetIds, limit)
  }

  async postSystem(input: { kind: BoardEntry['kind']; summary: string; detail: string; refs?: BoardRefs }): Promise<void> {
    const actor: Actor = {
      kind: 'system',
      id: 'system',
      name: '系统',
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
    }
    await this.env.bus.dispatch('board.post', {
      actor,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: {
        kind: input.kind,
        summary: input.summary,
        detail: input.detail,
        scope: 'project',
        refs: input.refs ?? EMPTY_REFS_VALUE,
        shots: [],
      },
      idempotencyKey: `sys:board:${input.kind}:${input.summary.slice(0, 40)}:${this.env.store.state.seq}`,
    })
  }
}
