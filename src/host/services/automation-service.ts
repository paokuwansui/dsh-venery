/**
 * Automation: rules create Tasks through the same command surface. Rules never
 * execute tools, never bypass scope/risk, and are bounded by dedupe/cooldown/depth.
 */

import type { Actor, AutomationRule, Severity } from '../../shared/entities.js'
import type { ServiceEnv } from './types.js'
import { bool, obj, oneOf, str, int } from '../validation/v.js'
import { AutomationRuleSchema, AgentSpecSchema } from './schemas.js'
import { hashId } from '../domain/exploration.js'
import type { AnyEvent } from '../contracts/events.js'
import { forbidden, validation } from '../contracts/errors.js'
import { buildCommandTrace } from './trace-text.js'

const ListSchema = obj({})
const UpsertSchema = obj({ rule: AutomationRuleSchema })
const ToggleSchema = obj({ ruleId: str({ min: 1 }), enabled: bool() })

const FireSchema = obj({
  ruleId: str({ min: 1, max: 120 }),
  dedupeKey: str({ min: 1, max: 200 }),
  cooldownKey: str({ max: 200 }).default(''),
  depth: int({ min: 0, max: 10 }),
  status: oneOf(['proposed', 'approved'] as const).default('approved'),
  title: str({ min: 1, max: 160 }),
  goal: str({ min: 1, max: 2000 }),
  acceptance: str({ min: 1, max: 2000 }),
  role: str({ min: 1, max: 40 }),
  sourceEventId: str({ min: 1, max: 120 }),
  agentSpec: AgentSpecSchema.optional(),
})

const SeatSchema = obj({
  ruleId: str({ min: 1, max: 120 }),
  dedupeKey: str({ min: 1, max: 200 }),
  cooldownKey: str({ max: 200 }).default(''),
  depth: int({ min: 0, max: 10 }),
  role: oneOf(['commander', 'staff'] as const),
  title: str({ min: 1, max: 160 }),
  instruction: str({ min: 1, max: 8000 }),
  sourceEventId: str({ min: 1, max: 120 }),
})

const SEVERITY_RANK: Record<string, number> = { info: 1, low: 2, medium: 3, high: 4, critical: 5 }

export class AutomationService {
  private readonly env: ServiceEnv
  private readonly tasks: import('./task-service.js').TaskService
  private intervalTimer: ReturnType<typeof setTimeout> | null = null
  private readonly intervalLastFired = new Map<string, number>()

  constructor(env: ServiceEnv, tasks: import('./task-service.js').TaskService) {
    this.env = env
    this.tasks = tasks
  }

  start(): void { this.scheduleInterval() }

  private scheduleInterval(): void {
    if (this.intervalTimer !== null) return
    this.intervalTimer = setTimeout(() => {
      this.intervalTimer = null
      void this.fireIntervals().finally(() => { if (this.intervalTimer === null) this.scheduleInterval() })
    }, 15_000)
    this.intervalTimer.unref?.()
  }

  dispose(): void {
    if (this.intervalTimer !== null) {
      clearTimeout(this.intervalTimer)
      this.intervalTimer = null
    }
  }

  private async fireIntervals(): Promise<void> {
    if (this.env.store.state.mission?.status !== 'running') return
    const rules = this.env.settings.get().automation.rules.filter((rule) => rule.enabled && rule.eventType === 'interval.tick')
    const now = this.env.clock.now()
    for (const rule of rules) {
      const intervalMs = rule.intervalMs ?? 60_000
      const last = this.intervalLastFired.get(rule.id) ?? 0
      if (now - last < intervalMs) continue
      this.intervalLastFired.set(rule.id, now)
      const entity = { kind: 'interval', id: rule.id, value: new Date(now).toISOString(), tags: [], severity: null, status: null }
      if (!this.matches(rule, {} as AnyEvent, entity)) continue
      const dedupeKey = `auto:${hashId([rule.id, 'interval', String(Math.floor(now / intervalMs)), rule.dedupeKey].join('|'))}`
      if (this.env.store.state.automationFired.has(dedupeKey)) continue
      const cooldownKey = `cd:${hashId(`${rule.id}|${rule.id}|interval.tick`)}`
      const previous = this.env.store.state.automationFired.get(cooldownKey)
      if (previous !== undefined && now - previous < rule.cooldownMs) continue
      await this.fireRule(rule, entity, {
        dedupeKey,
        cooldownKey,
        depth: 1,
        sourceEventId: `interval:${rule.id}:${Math.floor(now / intervalMs)}`,
        title: render(rule.taskTemplate.titleTemplate, entity),
        goal: render(rule.taskTemplate.goalTemplate, entity),
        acceptance: render(rule.taskTemplate.acceptanceTemplate, entity),
      })
    }
  }

  register(): void {
    this.env.bus.register({
      op: 'automation.list',
      capability: 'automation.read',
      write: false,
      schema: ListSchema,
      execute: async () => {
        return { data: this.env.settings.get().automation.rules, events: [] }
      },
    })

    this.env.bus.register({
      op: 'automation.upsert',
      capability: 'automation.write',
      write: true,
      schema: UpsertSchema,
      execute: async (ctx) => {
        const { agentSpec, ...rest } = ctx.payload.rule
        const rule: AutomationRule = {
          ...rest,
          id: ctx.payload.rule.id.length > 0 ? ctx.payload.rule.id : `rule_${hashId(ctx.payload.rule.eventType + ctx.payload.rule.taskTemplate.titleTemplate)}`,
          ...(agentSpec === undefined ? {} : { agentSpec }),
        }
        if (rule.role === 'qa') {
          throw validation('自动化核心席位仅支持总指挥或参谋')
        }
        if (rule.riskLevel >= 2) rule.requiresApproval = true
        await this.env.settings.update((current) => {
          const rules = current.automation.rules.filter((candidate) => candidate.id !== rule.id)
          rules.push(rule)
          current.automation.rules = rules
        })
        return {
          data: rule,
          suppressTrace: true,
          events: [this.settingsTrace(ctx.actor, ctx.now, 'automation.upsert', rule.id)],
        }
      },
    })

    this.env.bus.register({
      op: 'automation.toggle',
      capability: 'automation.write',
      write: true,
      schema: ToggleSchema,
      execute: async (ctx) => {
        const enabled = ctx.payload.enabled
        const rules = this.env.settings.get().automation.rules
        const rule = rules.find((candidate) => candidate.id === ctx.payload.ruleId)
        if (rule === undefined) throw validation('规则不存在')
        await this.env.settings.update((current) => {
          current.automation.rules = current.automation.rules.map((candidate) =>
            candidate.id === rule.id ? { ...candidate, enabled } : candidate)
        })
        return {
          data: { ...rule, enabled },
          suppressTrace: true,
          events: [this.settingsTrace(ctx.actor, ctx.now, 'automation.toggle', `${rule.id}:${String(enabled)}`)],
        }
      },
    })

    this.env.bus.register({
      op: 'automation.remove',
      capability: 'automation.write',
      write: true,
      schema: obj({ ruleId: str({ min: 1 }) }),
      execute: async (ctx) => {
        const exists = this.env.settings.get().automation.rules.some((rule) => rule.id === ctx.payload.ruleId)
        if (!exists) throw validation('规则不存在')
        await this.env.settings.update((current) => {
          current.automation.rules = current.automation.rules.filter((rule) => rule.id !== ctx.payload.ruleId)
        })
        return {
          data: { removed: ctx.payload.ruleId },
          suppressTrace: true,
          events: [this.settingsTrace(ctx.actor, ctx.now, 'automation.remove', ctx.payload.ruleId)],
        }
      },
    })

    this.env.bus.register({
      op: 'automation.seat',
      capability: 'agent.write',
      write: true,
      schema: SeatSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'system') throw forbidden('automation.seat 仅限系统内部调用')
        const payload = ctx.payload
        return {
          data: { ruleId: payload.ruleId, role: payload.role, title: payload.title, queued: true },
          events: [{
            type: 'automation.seat_triggered',
            payload: {
              ruleId: payload.ruleId,
              eventId: payload.sourceEventId as import('../../shared/entities.js').EventId,
              role: payload.role,
              depth: payload.depth,
              dedupeKey: payload.dedupeKey,
              cooldownKey: payload.cooldownKey,
              firedAt: ctx.now,
            },
            actor: ctx.actor,
          }],
          after: async () => {
            this.env.hooks.requestCoreAutomation?.(payload.role, payload.instruction, {
              ruleId: payload.ruleId,
              title: payload.title,
              dedupeKey: payload.dedupeKey,
            })
          },
        }
      },
    })

    this.env.bus.register({
      op: 'automation.fire',
      capability: 'task.create',
      write: true,
      schema: FireSchema,
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'system') throw forbidden('automation.fire 仅限系统内部调用')
        const built = this.tasks.buildAutomationEvents({
          actor: ctx.actor,
          now: ctx.now,
          title: ctx.payload.title,
          goal: ctx.payload.goal,
          acceptance: ctx.payload.acceptance,
          role: ctx.payload.role,
          ...(ctx.payload.agentSpec === undefined ? {} : { agentSpec: ctx.payload.agentSpec }),
          ruleId: ctx.payload.ruleId,
          depth: ctx.payload.depth,
          status: ctx.payload.status,
          dedupeKey: ctx.payload.dedupeKey,
          cooldownKey: ctx.payload.cooldownKey,
          sourceEventId: ctx.payload.sourceEventId,
        })
        return { data: built.task, events: built.events }
      },
    })
  }

  /** Dispatcher consumer: match enabled rules against a newly persisted event. */
  async handleEvent(event: AnyEvent): Promise<void> {
    if (event.type === 'exploration.updated' || event.type === 'trace.recorded' || event.type === 'timer.due') return
    const rules = this.env.settings.get().automation.rules.filter((rule) => rule.enabled)
    if (rules.length === 0) return
    const entity = entityOf(event)
    if (entity === null) return
    for (const rule of rules) {
      if (rule.eventType !== event.type) continue
      if (!this.matches(rule, event, entity)) continue
      const dedupeKey = `auto:${hashId([rule.id, event.eventId, entity.kind, entity.id, rule.dedupeKey].join('|'))}`
      if (this.env.store.state.automationFired.has(dedupeKey)) continue
      const cooldownKey = `cd:${hashId(`${rule.id}|${entity.id}|${rule.eventType}`)}`
      const lastFired = this.env.store.state.automationFired.get(cooldownKey)
      if (lastFired !== undefined && this.env.clock.now() - lastFired < rule.cooldownMs) continue
      const depth = (event.automationDepth ?? 0) + 1
      if (depth > rule.maxAutomationDepth) {
        await this.postBlocker(rule, event, depth)
        continue
      }
      await this.fireRule(rule, entity, {
        dedupeKey,
        cooldownKey,
        depth,
        sourceEventId: event.eventId,
        title: render(rule.taskTemplate.titleTemplate, entity),
        goal: render(rule.taskTemplate.goalTemplate, entity),
        acceptance: render(rule.taskTemplate.acceptanceTemplate, entity),
      })
    }
  }

  private async fireRule(
    rule: AutomationRule,
    _entity: EntityView,
    input: {
      dedupeKey: string
      cooldownKey: string
      depth: number
      sourceEventId: string
      title: string
      goal: string
      acceptance: string
    },
  ): Promise<void> {
    const system: Actor = {
      kind: 'system',
      id: 'system',
      name: '自动化',
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
    }
    if (rule.role === 'commander' || rule.role === 'staff') {
      await this.env.bus.dispatch('automation.seat', {
        actor: system,
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: {
          ruleId: rule.id,
          dedupeKey: input.dedupeKey,
          cooldownKey: input.cooldownKey,
          depth: input.depth,
          role: rule.role,
          title: input.title,
          instruction: input.goal,
          sourceEventId: input.sourceEventId,
        },
        idempotencyKey: `sys:automation:seat:${input.dedupeKey}`,
      }).catch((error: unknown) => {
        this.env.log('warn', 'automation core seat wake failed', { error: String(error), ruleId: rule.id, role: rule.role })
      })
      return
    }
    const requiresApproval = rule.requiresApproval || rule.riskLevel >= 2
    const agentSpec = rule.agentSpec ?? (((rule.modelTier ?? '').length > 0 || rule.skills.length > 0 || rule.mcp.length > 0)
      ? { name: '', prompt: '', skills: rule.skills, mcp: rule.mcp, tier: rule.modelTier ?? '' }
      : undefined)
    await this.env.bus.dispatch('automation.fire', {
      actor: system,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: {
        ruleId: rule.id,
        dedupeKey: input.dedupeKey,
        cooldownKey: input.cooldownKey,
        depth: input.depth,
        status: requiresApproval ? 'proposed' : 'approved',
        title: input.title,
        goal: input.goal,
        acceptance: input.acceptance,
        role: rule.role,
        sourceEventId: input.sourceEventId,
        ...(agentSpec === undefined ? {} : { agentSpec }),
      },
      idempotencyKey: `sys:automation:${input.dedupeKey}`,
    }).catch((error: unknown) => {
      this.env.log('warn', 'automation fire failed', { error: String(error), ruleId: rule.id })
    })
  }

  private matches(rule: AutomationRule, event: AnyEvent, entity: EntityView): boolean {
    const filter = rule.filters
    if (filter.kind !== undefined && filter.kind.length > 0 && filter.kind !== entity.kind) return false
    if (filter.tag !== undefined && filter.tag.length > 0 && !entity.tags.includes(filter.tag)) return false
    if (filter.valuePattern !== undefined && filter.valuePattern.length > 0) {
      try {
        if (!new RegExp(filter.valuePattern).test(entity.value)) return false
      } catch {
        return false
      }
    }
    if (filter.minSeverity !== undefined && filter.minSeverity.length > 0) {
      const min = SEVERITY_RANK[filter.minSeverity] ?? 0
      const actual = SEVERITY_RANK[entity.severity ?? ''] ?? 0
      if (actual < min) return false
    }
    if (filter.status !== undefined && filter.status.length > 0 && filter.status !== entity.status) return false
    void event
    return true
  }

  private async postBlocker(rule: AutomationRule, event: AnyEvent, depth: number): Promise<void> {
    try {
      await this.env.bus.dispatch('board.post', {
        actor: { kind: 'system', id: 'system', name: '自动化', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
        projectId: this.env.store.projectId,
        missionId: this.env.store.missionId,
        payload: {
          kind: 'blocker',
          summary: `自动化递归达到上限（规则 ${rule.id}）`,
          detail: `事件 ${event.eventId} 触发深度 ${depth} > maxAutomationDepth ${rule.maxAutomationDepth}；未创建新 Task。`,
          scope: 'project',
          refs: { nodeIds: [], vulnIds: [], commandIds: [], taskIds: [], traceIds: [] },
          shots: [],
        },
        idempotencyKey: `sys:automation:blocker:${event.eventId}:${rule.id}`,
      })
    } catch (error) {
      this.env.log('warn', 'automation blocker post failed', { error: String(error) })
    }
  }

  private settingsTrace(actor: Actor, now: number, op: string, subject: string): {
    type: 'trace.recorded'
    payload: { trace: import('../../shared/entities.js').Trace }
    actor: Actor
  } {
    return {
      type: 'trace.recorded',
      payload: {
        trace: buildCommandTrace({
          traceId: this.env.ids.trace(),
          missionId: this.env.store.missionId,
          actor,
          op,
          payload: { subject },
          data: { ok: true },
          now,
        }),
      },
      actor,
    }
  }
}

interface EntityView {
  kind: string
  id: string
  value: string
  tags: string[]
  severity: Severity | null
  status: string | null
}

function entityOf(event: AnyEvent): EntityView | null {
  if (event.type === 'node.created' || event.type === 'node.updated') {
    const asset = event.payload.asset
    return { kind: asset.kind, id: asset.id, value: asset.value, tags: asset.tags, severity: null, status: null }
  }
  if (event.type === 'vuln.created') {
    const finding = event.payload.finding
    return { kind: finding.type, id: finding.id, value: finding.title, tags: [], severity: finding.severity, status: finding.status }
  }
  if (event.type === 'command.finished') {
    return { kind: 'command', id: event.payload.commandId, value: event.payload.outputPath, tags: [], severity: null, status: event.payload.timedOut ? 'timeout' : 'finished' }
  }
  return null
}

function render(template: string, entity: EntityView): string {
  return template
    .replaceAll('{{value}}', entity.value)
    .replaceAll('{{kind}}', entity.kind)
    .replaceAll('{{id}}', entity.id)
    .replaceAll('{{severity}}', entity.severity ?? '')
    .replaceAll('{{status}}', entity.status ?? '')
    .replaceAll('{{tag}}', entity.tags[0] ?? '')
}
