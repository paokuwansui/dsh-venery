/** Memory: long-term reference facts with scope/role/expiry filtering. */

import type { Memory } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str, int, num, stringArray } from '../validation/v.js'
import { selectMemories, memoryDigest } from '../domain/memory.js'
import { validation, forbidden } from '../contracts/errors.js'
import { redactSecrets } from '../integration/redact.js'
import { MemoryAddSchema, MemorySearchSchema } from './schemas.js'

const UpdateSchema = obj({
  id: str({ min: 1 }),
  patch: obj({
    title: str({ min: 1, max: 200 }).optional(),
    content: str({ min: 1, max: 8000 }).optional(),
    tags: stringArray({ max: 30 }).optional(),
    scope: str({ max: 200 }).optional(),
    source: str({ min: 1, max: 500 }).optional(),
    confidence: num({ min: 0, max: 1 }).optional(),
    expiresAt: int({ min: 0 }).nullable().optional(),
  }),
})

const RemoveSchema = obj({ id: str({ min: 1 }) })

const ListSchema = obj({
  q: str({ max: 300 }).default(''),
  scope: str({ max: 200 }).default(''),
  limit: int({ min: 1, max: 200 }).default(100),
})

export class MemoryService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'memory.add',
      capability: 'memory.write',
      write: true,
      schema: MemoryAddSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'human' && ctx.actor.kind !== 'commander' && ctx.actor.kind !== 'staff') {
          throw validation('只有人类、总指挥、参谋可以写记忆')
        }
        const now = ctx.now
        const memory: Memory = {
          id: this.env.ids.memory(),
          title: ctx.payload.title,
          content: redactSecrets(ctx.payload.content),
          tags: ctx.payload.tags,
          scope: ctx.payload.scope,
          source: redactSecrets(ctx.payload.source),
          confidence: ctx.payload.confidence,
          projectId: this.env.store.projectId,
          createdAt: now,
          updatedAt: now,
          expiresAt: ctx.payload.expiresAt ?? null,
          author: ctx.actor.name,
        }
        return { data: memory, events: [{ type: 'memory.added', payload: { memory }, actor: ctx.actor }] }
      },
    })

    this.env.bus.register({
      op: 'memory.update',
      capability: 'memory.write',
      write: true,
      schema: UpdateSchema,
      execute: async (ctx) => {
        const existing = this.env.store.state.memories.get(ctx.payload.id)
        if (existing === undefined) throw validation('记忆不存在')
        const patch = ctx.payload.patch
        const memory: Memory = {
          ...existing,
          title: patch.title ?? existing.title,
          content: patch.content === undefined ? existing.content : redactSecrets(patch.content),
          tags: patch.tags ?? existing.tags,
          scope: patch.scope ?? existing.scope,
          source: patch.source === undefined ? existing.source : redactSecrets(patch.source),
          confidence: patch.confidence ?? existing.confidence,
          expiresAt: patch.expiresAt === undefined ? existing.expiresAt : patch.expiresAt,
          updatedAt: ctx.now,
          author: ctx.actor.name,
        }
        return { data: memory, events: [{ type: 'memory.updated', payload: { memory }, actor: ctx.actor }] }
      },
    })

    this.env.bus.register({
      op: 'memory.remove',
      capability: 'memory.write',
      write: true,
      schema: RemoveSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'human') throw validation('只有人类可以删除记忆')
        const existing = this.env.store.state.memories.get(ctx.payload.id)
        if (existing === undefined) throw validation('记忆不存在')
        return { data: { id: ctx.payload.id }, events: [{ type: 'memory.removed', payload: { memoryId: ctx.payload.id }, actor: ctx.actor }] }
      },
    })

    this.env.bus.register({
      op: 'memory.search',
      capability: 'memory.read',
      write: false,
      schema: MemorySearchSchema,
      execute: async (ctx) => {
        const task = ctx.payload.taskId !== undefined ? this.env.store.state.tasks.get(ctx.payload.taskId) : undefined
        const memories = selectMemories({
          memories: this.env.store.state.memories.values(),
          projectId: this.env.store.projectId,
          role: ctx.actor.kind,
          query: ctx.payload.q,
          now: this.env.clock.now(),
          ...(task === undefined ? {} : { task }),
          limit: Math.min(8, ctx.payload.limit),
          maxChars: Math.min(20000, this.env.settings.get().memory.maxChars),
        })
        return { data: memories, events: [] }
      },
    })

    this.env.bus.register({
      op: 'memory.list',
      capability: 'memory.read',
      write: false,
      schema: ListSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind === 'specialist' || ctx.actor.kind === 'qa') throw forbidden('专员/QA 只能通过 memory.search 读取相关记忆')
        const q = ctx.payload.q.trim().toLowerCase()
        let memories = [...this.env.store.state.memories.values()]
        if (ctx.payload.scope.length > 0) memories = memories.filter((memory) => memory.scope === ctx.payload.scope)
        if (q.length > 0) {
          memories = memories.filter((memory) => `${memory.title}\n${memory.content}\n${memory.tags.join(' ')}`.toLowerCase().includes(q))
        }
        memories.sort((a, b) => b.updatedAt - a.updatedAt)
        return { data: memories.slice(0, ctx.payload.limit), events: [] }
      },
    })
  }

  /** Context injection for one role/task, bounded by the configured limits. */
  relevant(input: { role: string; taskId?: string; query: string; assetIds?: string[] }): Memory[] {
    const task = input.taskId === undefined ? undefined : this.env.store.state.tasks.get(input.taskId)
    return selectMemories({
      memories: this.env.store.state.memories.values(),
      projectId: this.env.store.projectId,
      role: input.role,
      query: input.query,
      now: this.env.clock.now(),
      ...(task === undefined ? {} : { task }),
      limit: this.env.settings.get().memory.maxEntries,
      maxChars: this.env.settings.get().memory.maxChars,
    })
  }

  digest(memories: Memory[]): string {
    return memoryDigest(memories)
  }

  all(): Memory[] {
    return [...this.env.store.state.memories.values()]
  }
}
