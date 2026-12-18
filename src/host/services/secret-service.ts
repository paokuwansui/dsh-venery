/** Settings operations for plaintext local tool/API keys. Values never leave the host or enter model prompts. */

import type { ServiceEnv } from './types.js'
import { obj, str } from '../validation/v.js'
import { conflict, validation } from '../contracts/errors.js'

const SetSchema = obj({
  name: str({ min: 1, max: 64 }),
  value: str({ max: 200_000 }).optional(),
  description: str({ max: 300 }).default(''),
})
const RemoveSchema = obj({ name: str({ min: 1, max: 64 }) })

export class SecretService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) { this.env = env }

  register(): void {
    this.env.bus.register({
      op: 'secret.list', capability: 'config.read', write: false, schema: obj({}),
      execute: async () => ({ data: { secrets: this.env.secrets.list() }, events: [], suppressTrace: true }),
    })
    this.env.bus.register({
      op: 'secret.set', capability: 'config.write', write: false, schema: SetSchema,
      execute: async (ctx) => {
        const name = ctx.payload.name.trim().toUpperCase()
        const prior = this.env.secrets.get(name)
        const value = typeof ctx.payload.value === 'string' && ctx.payload.value.length > 0 ? ctx.payload.value : prior
        if (value === undefined) throw validation(`新密钥 ${name} 必须填写值`)
        if (prior === undefined && ctx.payload.value === undefined) throw validation(`新密钥 ${name} 必须填写值`)
        await this.env.secrets.set(name, value, ctx.payload.description)
        return { data: { name, saved: true, description: ctx.payload.description }, events: [], suppressTrace: true }
      },
    })
    this.env.bus.register({
      op: 'secret.remove', capability: 'config.write', write: false, schema: RemoveSchema,
      execute: async (ctx) => {
        const name = ctx.payload.name.trim().toUpperCase()
        const removed = await this.env.secrets.remove(name)
        if (!removed) throw conflict(`密钥不存在：${name}`)
        return { data: { name, removed: true }, events: [], suppressTrace: true }
      },
    })
  }
}
