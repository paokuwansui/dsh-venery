/**
 * Structural types for the DSH/Cordis surfaces this plugin uses.
 *
 * The bundle has zero runtime dependencies and does not import DSH packages,
 * so the handful of service contracts it depends on are declared here and are
 * satisfied by the live Host at runtime.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'

export type Disposer = () => void

export interface DshLogger {
  info(message: string, ...rest: unknown[]): void
  warn(message: string, ...rest: unknown[]): void
  error(message: unknown, ...rest: unknown[]): void
}

export interface DshContext {
  get(name: string): unknown
  on(name: string, handler: (...args: never[]) => unknown, options?: Record<string, unknown>): Disposer
  effect(setup: () => Disposer | void): Disposer
  inject(names: string[], callback: (child: DshContext) => Disposer | void): Disposer
  logger: DshLogger
}

export interface DshWebRoute {
  kind: 'exact' | 'prefix'
  path: string
  handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>
  /** DSH WebServer route auth policy. The Venery gateway performs its own authenticated admission. */
  auth?: 'anonymous' | 'required' | 'deny'
}

export interface DshWebServer {
  register(route: DshWebRoute): Disposer
  getOrigin?(): string
}

export interface DshToolOutput {
  schema: Record<string, unknown>
  render(args: unknown, value: unknown): Array<Record<string, unknown>>
}

export interface DshToolDefinition {
  name: string
  description: string
  parameters: Record<string, unknown>
  output: DshToolOutput
  timeoutMs?: number
  execute(args: unknown, exec: { signal?: AbortSignal }): Promise<unknown>
}

export interface DshToolRegistrationOptions {
  when?: (context: unknown) => boolean | Promise<boolean>
}

export interface DshToolGuardDenial {
  reason: string
}

export interface DshToolExecution {
  readonly name: string
  readonly callId?: string
  readonly signal?: AbortSignal
}

export interface DshTools {
  register(definition: DshToolDefinition, options?: DshToolRegistrationOptions): Disposer
  restrict(filter: { allow?: readonly string[]; deny?: readonly string[] }): Disposer
  /** Current DSH tool directory. */
  getAll(scope?: unknown): ReadonlyArray<{ name: string }>
  guard(guard: (execution: Readonly<DshToolExecution>) => string | DshToolGuardDenial | undefined): Disposer
}

export interface DshUserMessage {
  id: string
  role: 'user'
  content: Array<{ type: 'text'; text: string }>
  source: { kind: 'user' }
}

export interface DshAgent {
  readonly id: string
  readonly status: 'idle' | 'running'
  followup(message: DshUserMessage): void
  cancel(cause: { kind: 'user' }): void
}

export interface DshAgentHandle {
  readonly agent: DshAgent
  dispose(): Promise<void>
}

export interface DshAgentContext {
  get(name: string): unknown
  effect(setup: () => Disposer | void): Disposer
}

export interface DshCreateAgentOptions {
  sessionId: string
  meta?: { cwd?: string }
  agentOptions?: { provider?: string; model?: string; maxTokens?: number; reasoningEffort?: string }
  setup?: (agentCtx: DshAgentContext, agent: DshAgent) => void | Promise<void>
  signal?: AbortSignal
}

export interface DshAgents {
  create(options: DshCreateAgentOptions): Promise<DshAgentHandle>
}

export interface DshSessionLike {
  readonly id: string
}

export interface DshSessionEvent {
  readonly type: string
  readonly [key: string]: unknown
}

export interface DshAgentStatusPayload {
  readonly agent: { readonly id: string }
  readonly status: 'idle' | 'running'
}

export interface DshAgentErrorPayload {
  readonly agent?: { readonly id?: string }
  readonly error?: unknown
  readonly sessionId?: string
}

/** DSH skill catalog summary (native redteam skills and Venery skills share this surface). */
export interface DshSkillSummary {
  readonly name: string
  readonly description: string
  readonly whenToUse?: string
  readonly invocation: { readonly modelInvocable: boolean; readonly userInvocable: boolean }
  readonly source?: string
  readonly provider?: string
  readonly path?: string
}

export interface DshSkillDefinition extends DshSkillSummary {
  readonly content: string
}

export interface DshSkills {
  list(options?: { cwd?: string; signal?: AbortSignal }): Promise<readonly DshSkillSummary[]>
  get(name: string, options?: { cwd?: string; signal?: AbortSignal }): Promise<DshSkillDefinition | undefined>
}

export interface DshCredentials {
  resolve?(ref: unknown): Promise<unknown>
  describe?(ref: unknown): Promise<unknown>
}

/** Narrow helper for reading an optional DSH service without lying about its type. */
export function serviceOf<T>(ctx: DshContext, name: string): T | undefined {
  const value = ctx.get(name)
  return value === undefined || value === null ? undefined : (value as T)
}
