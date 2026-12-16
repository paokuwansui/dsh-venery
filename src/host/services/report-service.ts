/** Report artifact writer for the read-only report specialist role. */

import type { ServiceEnv } from './types.js'
import { obj, str } from '../validation/v.js'
import { conflict, validation } from '../contracts/errors.js'
import { requireTask } from '../domain/queries.js'
import { redactSecrets } from '../integration/redact.js'

const ReportSchema = obj({
  title: str({ min: 1, max: 200 }),
  markdown: str({ min: 1, max: 400_000 }),
  filename: str({ max: 80 }).optional(),
})

export class ReportService {
  private readonly env: ServiceEnv

  constructor(env: ServiceEnv) { this.env = env }

  register(): void {
    this.env.bus.register({
      op: 'report.write',
      capability: 'asset.write',
      write: true,
      schema: ReportSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'specialist') throw validation('只有专员角色可以产出报告')
        if (ctx.actor.taskId === undefined) throw conflict('报告必须绑定当前 Task')
        const task = requireTask(this.env.store.state, ctx.actor.taskId)
        if (task.role !== 'report') throw conflict('只有 report 角色可以写报告产物')
        const requested = ctx.payload.filename ?? `report-${task.id}-${ctx.now}.md`
        const filename = requested.includes(`-${ctx.now}`) ? requested : requested.replace(/\.(md|txt|json)$/i, `-${ctx.now}$&`)
        if (!/^[A-Za-z0-9._-]{1,80}$/.test(filename)) throw validation('报告文件名只能包含字母/数字/._-')
        const body = redactSecrets(ctx.payload.markdown)
        const written = await this.env.blobs.write('artifacts', filename, body)
        const trace = {
          id: this.env.ids.trace(),
          missionId: this.env.store.missionId,
          kind: 'execution' as const,
          actor: { kind: ctx.actor.kind, name: ctx.actor.name, agentId: ctx.actor.id },
          title: `报告产出：${ctx.payload.title}`,
          detail: `已写入 ${written.path}（${written.bytes} 字节，sha256=${written.sha256.slice(0, 16)}…）`,
          refs: { taskIds: [task.id], paths: [written.path] },
          taskId: task.id,
          ts: ctx.now,
        }
        return {
          data: { path: written.path, bytes: written.bytes, sha256: written.sha256 },
          suppressTrace: true,
          events: [{
            type: 'trace.recorded',
            payload: { trace },
            actor: ctx.actor,
          }],
        }
      },
    })
  }
}
