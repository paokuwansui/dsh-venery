/** Human ↔ commander conversation. Chat is session fact, never task fact. */

import type { ChatMessage } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { obj, str, int } from '../validation/v.js'
import { requireMission } from '../domain/queries.js'
import type { UnsequencedEvent } from '../contracts/events.js'
import { buildCommandTrace } from './trace-text.js'

const SendSchema = obj({
  text: str({ min: 1, max: 8000 }),
  screenshotPaths: str({ max: 2000 }).default(''),
  tier: str({ max: 40 }).default(''),
  sourceUserId: str({ max: 200 }).default(''),
})

const StopSchema = obj({ runId: str({ max: 120 }).default('') })
const ClearSchema = obj({})
const ListSchema = obj({ limit: int({ min: 1, max: 1000 }).default(200) })

export class ChatService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) {
    this.env = env
  }

  register(): void {
    this.env.bus.register({
      op: 'chat.list',
      capability: 'chat.commander',
      write: false,
      schema: ListSchema,
      execute: async (ctx) => {
        return { data: this.env.store.state.chat.slice(-ctx.payload.limit), events: [] }
      },
    })

    this.env.bus.register({
      op: 'chat.send',
      capability: 'chat.commander',
      write: true,
      schema: SendSchema,
      execute: async (ctx) => {
        requireMission(this.env.store.state)
        const message: ChatMessage = {
          id: this.env.ids.next('msg'),
          missionId: this.env.store.missionId,
          role: 'human',
          content: ctx.payload.text,
          createdAt: ctx.now,
        }
        return {
          data: message,
          events: [{ type: 'chat.message', payload: { message }, actor: ctx.actor }],
          after: async () => {
            this.env.hooks.startCommanderRun(ctx.payload.text, ctx.payload.tier, ctx.payload.sourceUserId)
          },
        }
      },
    })

    this.env.bus.register({
      op: 'chat.stop',
      capability: 'chat.commander',
      write: true,
      schema: StopSchema,
      execute: async (ctx) => {
        return {
          data: { stopped: true },
          suppressTrace: true,
          events: [{
            type: 'trace.recorded',
            payload: {
              trace: buildCommandTrace({
                traceId: this.env.ids.trace(),
                missionId: this.env.store.missionId,
                actor: ctx.actor,
                op: 'chat.stop',
                payload: ctx.payload,
                data: { stopped: true },
                now: ctx.now,
              }),
            },
            actor: ctx.actor,
          }],
          after: async () => {
            this.env.hooks.stopCommanderRun()
          },
        }
      },
    })

    this.env.bus.register({
      op: 'chat.clear',
      capability: 'chat.commander',
      write: true,
      schema: ClearSchema,
      execute: async (ctx) => {
        return {
          data: { cleared: true },
          events: [{ type: 'chat.cleared', payload: { clearedAt: ctx.now }, actor: ctx.actor }],
        }
      },
    })
  }

  async appendCommanderMessage(content: string, runId: string, notice?: 'error' | 'stopped', reasoning?: string): Promise<ChatMessage | null> {
    const message: ChatMessage = {
      id: this.env.ids.next('msg'),
      missionId: this.env.store.missionId,
      role: 'commander',
      content,
      ...(reasoning === undefined || reasoning.trim().length === 0 ? {} : { reasoning: reasoning.slice(-200_000) }),
      createdAt: this.env.clock.now(),
      runId,
    }
    if (notice !== undefined) message.notice = notice
    try {
      const actor = {
        kind: 'system' as const,
        id: 'system',
        name: '总指挥',
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
      }
      await this.env.store.append([{ type: 'chat.message', payload: { message }, actor }])
      return message
    } catch (error) {
      this.env.log('error', 'failed to append commander message', { error: String(error) })
      return null
    }
  }

  messages(limit = 200): ChatMessage[] {
    return this.env.store.state.chat.slice(-limit)
  }
}
