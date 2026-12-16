/**
 * HTTP gateway: bootstrap, command API, SSE stream, and controlled blob reads.
 *
 * Routes are registered on the DSH webServer (same origin, same port). Nothing
 * starts a second server.
 */

import type { IncomingMessage, ServerResponse } from 'node:http'
import { randomUUID } from 'node:crypto'
import { isIP } from 'node:net'
import type { ApiResponse, BootstrapData, ErrorCode } from '../../shared/protocol.js'
import { HTTP_STATUS, ROUTES, WRITE_OPS } from '../../shared/protocol.js'
import type { ProjectManager } from '../project-manager.js'
import type { ProjectSession } from '../project-session.js'
import type { PluginConfig } from '../contracts/config.js'
import type { Clock, IdGenerator } from '../contracts/ids.js'
import type { DshWebRoute, DshWebServer } from '../contracts/dsh.js'
import { asAppError, VeneryError } from '../contracts/errors.js'
import { capabilitiesOf } from '../contracts/permissions.js'
import { humanActor } from '../services/actors.js'
import { PLUGIN_VERSION } from '../constants.js'
import { SCHEMA_VERSION } from '../../shared/entities.js'

const MAX_BODY_BYTES = 1024 * 1024
const RATE_LIMIT_WINDOW_MS = 10_000
const RATE_LIMIT_MAX = 240

export interface DshConnectionAdmission {
  admit(request: { headers: Record<string, string | string[] | undefined> }): { peer?: unknown; rejection?: 401 | 403 }
}

export interface HttpGatewayOptions {
  manager: ProjectManager
  config: PluginConfig
  clock: Clock
  ids: IdGenerator
  ready: Promise<void>
  connection?: () => DshConnectionAdmission | undefined
  failure?: () => VeneryError | null
  log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
}

interface RateBucket {
  count: number
  windowStart: number
}

interface ApiEnvelope {
  op?: unknown
  projectId?: unknown
  missionId?: unknown
  payload?: unknown
  idempotencyKey?: unknown
  expectedSeq?: unknown
}

export class HttpGateway {
  private readonly options: HttpGatewayOptions
  private readonly csrfToken = randomUUID()
  private readonly buckets = new Map<string, RateBucket>()
  private readonly idempotent = new Map<string, { body: ApiResponse; at: number }>()
  private readonly inFlight = new Map<string, Promise<ApiResponse>>()

  constructor(options: HttpGatewayOptions) {
    this.options = options
  }

  register(webServer: DshWebServer): () => void {
    const disposers: Array<() => void> = []
    disposers.push(webServer.register(this.route(ROUTES.bootstrap, (req, res) => this.handleBootstrap(req, res))))
    disposers.push(webServer.register(this.route(ROUTES.api, (req, res) => this.handleApi(req, res))))
    disposers.push(webServer.register(this.route(ROUTES.stream, (req, res) => this.handleStream(req, res))))
    disposers.push(webServer.register(this.route(ROUTES.asset, (req, res) => this.handleAsset(req, res))))
    return () => {
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          // Route already removed.
        }
      }
    }
  }

  private route(path: string, handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>): DshWebRoute {
    return { kind: 'exact', path, handler }
  }

  /* ------------------------------------------------------------------ bootstrap */

  private async gated(): Promise<void> {
    await this.options.ready
    const failure = this.options.failure?.()
    if (failure !== null && failure !== undefined) throw failure
  }

  private async handleBootstrap(req: IncomingMessage, res: ServerResponse): Promise<void> {
    await this.gated()
    if (!this.trustedHost(req) || !this.trustedFetchSite(req)) {
      return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'Host/来源不受信任' } })
    }
    if (!this.trustedHost(req) || !this.trustedFetchSite(req)) {
      return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'Host/来源不受信任' } })
    }
    const denial = this.admissionDenial(req)
    if (denial !== null) return this.json(res, denial, { ok: false, error: { code: denial === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN', message: '需要 DSH 浏览器会话' } })
    if (req.method !== 'GET') return this.json(res, 405, { ok: false, error: { code: 'VALIDATION', message: '仅支持 GET' } })
    if (!this.sameOrigin(req)) return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: '只允许同源请求' } })
    const projects = this.options.manager.list()
    const data: BootstrapData = {
      csrfToken: this.csrfToken,
      pluginVersion: PLUGIN_VERSION,
      schemaVersion: SCHEMA_VERSION,
      serverTime: this.options.clock.now(),
      actor: { kind: 'human', name: '本机用户', projectId: projects[0]?.id ?? null },
      capabilities: capabilitiesOf('human'),
      limits: {
        maxConcurrentSpecialists: this.options.config.maxConcurrentSpecialists,
        commandTimeoutMs: this.options.config.commandTimeoutMs,
        taskLeaseMs: this.options.config.taskLeaseMs,
        frontierLimit: this.options.config.frontierLimit,
        boardLimit: this.options.config.boardLimit,
      },
      projects,
    }
    this.json(res, 200, { ok: true, data, requestId: this.options.ids.next('req') })
  }

  /* ------------------------------------------------------------------------ api */

  private async handleApi(req: IncomingMessage, res: ServerResponse): Promise<void> {
    const requestId = this.options.ids.next('req')
    try {
      await this.gated()
      const denial = this.admissionDenial(req)
      if (denial !== null) {
        return this.json(res, denial, { ok: false, error: { code: denial === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN', message: '需要 DSH 浏览器会话' }, requestId })
      }
      if (req.method !== 'POST') {
        return this.json(res, 405, { ok: false, error: { code: 'VALIDATION', message: '仅支持 POST' }, requestId })
      }
      if (!this.sameOrigin(req)) {
        return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: '只允许同源请求' }, requestId })
      }
      if (!this.csrfValid(req)) {
        return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'CSRF 校验失败' }, requestId })
      }
      if (this.rateLimited(req)) {
        return this.json(res, 429, { ok: false, error: { code: 'RATE_LIMITED', message: '请求过于频繁' }, requestId })
      }
      const contentType = String(req.headers['content-type'] ?? '')
      const media = contentType.toLowerCase().split(';')[0]?.trim() ?? ''
      if (media !== 'application/json') {
        return this.json(res, 400, { ok: false, error: { code: 'VALIDATION', message: '只接受 application/json' }, requestId })
      }
      const body = await this.readBody(req)
      const envelope = this.parseEnvelope(body)
      const response = await this.dispatchEnvelope(envelope, requestId)
      return this.json(res, response.ok ? 200 : HTTP_STATUS[response.error?.code ?? 'INTERNAL'], response)
    } catch (error) {
      const appError = asAppError(error)
      this.options.log('warn', 'api failed', { requestId, code: appError.code, message: appError.message })
      return this.json(res, HTTP_STATUS[appError.code], { ok: false, error: appError, requestId })
    }
  }

  private parseEnvelope(body: string): ApiEnvelope & { op: string; payload: unknown } {
    let parsed: unknown
    try {
      parsed = JSON.parse(body)
    } catch {
      throw new VeneryError('VALIDATION', '请求体不是合法 JSON')
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      throw new VeneryError('VALIDATION', '请求体必须是对象')
    }
    const envelope = parsed as ApiEnvelope
    // UI clients may send `projectId: null` before a project exists; treat null as absent.
    if (envelope.projectId === null) delete envelope.projectId
    if (envelope.missionId === null) delete envelope.missionId
    if (envelope.idempotencyKey === null) delete envelope.idempotencyKey
    if (envelope.expectedSeq === null) delete envelope.expectedSeq
    if (Object.hasOwn(envelope, 'actor')) throw new VeneryError('VALIDATION', '请求体不允许携带 actor')
    if (typeof envelope.op !== 'string' || envelope.op.length === 0) throw new VeneryError('VALIDATION', 'op 必须是非空字符串')
    if (envelope.projectId !== undefined && typeof envelope.projectId !== 'string') throw new VeneryError('VALIDATION', 'projectId 非法')
    if (envelope.missionId !== undefined && typeof envelope.missionId !== 'string') throw new VeneryError('VALIDATION', 'missionId 非法')
    if (envelope.idempotencyKey !== undefined && typeof envelope.idempotencyKey !== 'string') {
      throw new VeneryError('VALIDATION', 'idempotencyKey 非法')
    }
    if (envelope.expectedSeq !== undefined && typeof envelope.expectedSeq !== 'number') {
      throw new VeneryError('VALIDATION', 'expectedSeq 非法')
    }
    if (WRITE_OPS.has(envelope.op) && (typeof envelope.idempotencyKey !== 'string' || envelope.idempotencyKey.length === 0)) {
      throw new VeneryError('VALIDATION', '写操作必须提供 idempotencyKey')
    }
    return { ...envelope, op: envelope.op, payload: envelope.payload ?? {} }
  }

  private async idempotentRun(key: string, work: () => Promise<ApiResponse>): Promise<ApiResponse> {
    const cached = this.idempotent.get(key)
    if (cached !== undefined && Date.now() - cached.at < 10 * 60_000) return cached.body
    const running = this.inFlight.get(key)
    if (running !== undefined) return running
    const promise = work().then((body) => {
      this.idempotent.set(key, { body, at: Date.now() })
      return body
    }).finally(() => {
      this.inFlight.delete(key)
    })
    this.inFlight.set(key, promise)
    return promise
  }

  private assertSelected(projectId: string): void {
    const selected = this.options.manager.selectedProjectId()
    this.options.manager.claimWeChatBridge()
    if (selected === null) {
      this.options.manager.selectProject(projectId)
      return
    }
    if (selected !== projectId) {
      throw new VeneryError('FORBIDDEN', '请求项目与当前会话已选项目不一致')
    }
  }

  private async dispatchEnvelope(envelope: ApiEnvelope & { op: string; payload: unknown }, requestId: string): Promise<ApiResponse> {
    const op = envelope.op
    const projectId = typeof envelope.projectId === 'string' ? envelope.projectId : undefined
    if (op === 'project.list') {
      return { ok: true, data: { projects: this.options.manager.list() }, requestId }
    }
    if (op === 'project.create') {
      const actor = humanActor('bootstrap')
      const payload = envelope.payload as { name?: unknown; scope?: unknown }
      if (typeof payload !== 'object' || payload === null) throw new VeneryError('VALIDATION', 'project.create 需要 payload')
      for (const key of Object.keys(payload)) {
        if (key !== 'name' && key !== 'scope') throw new VeneryError('VALIDATION', `project.create 不接受字段 ${key}`)
      }
      const name = typeof payload.name === 'string' ? payload.name : ''
      const scope = Array.isArray(payload.scope) ? payload.scope.filter((entry): entry is string => typeof entry === 'string') : []
      const key = typeof envelope.idempotencyKey === 'string' ? envelope.idempotencyKey : undefined
      if (key === undefined) throw new VeneryError('VALIDATION', 'project.create 必须提供 idempotencyKey')
      return this.idempotentRun(`create:${key}`, async () => {
        const created = await this.options.manager.createProject(actor, { name, scope })
        return { ok: true, data: created, eventSeq: created.eventSeq, requestId }
      })
    }
    if (op === 'project.select') {
      if (projectId === undefined) throw new VeneryError('VALIDATION', 'project.select 需要 projectId')
      this.options.manager.selectProject(projectId)
      const session = await this.options.manager.sessionFor(projectId)
      return { ok: true, data: { projectId, missionId: session.missionId, snapshot: session.snapshot() }, requestId }
    }
    if (op === 'state.snapshot') {
      if (projectId === undefined) throw new VeneryError('VALIDATION', 'state.snapshot 需要 projectId')
      this.assertSelected(projectId)
      const session = await this.options.manager.sessionFor(projectId)
      return { ok: true, data: session.snapshot(), eventSeq: session.store.seq, requestId }
    }
    if (op === 'project.delete') {
      if (projectId === undefined) throw new VeneryError('VALIDATION', 'project.delete 需要 projectId')
      const payload = envelope.payload as { confirmText?: unknown }
      const record = this.options.manager.requireProject(projectId)
      if (typeof payload !== 'object' || payload === null || String(payload.confirmText ?? '').trim().toLowerCase() !== record.name.trim().toLowerCase()) {
        throw new VeneryError('VALIDATION', '删除确认文本必须与项目名完全一致')
      }
      this.assertSelected(projectId)
      const actor = humanActor(projectId)
      const key = typeof envelope.idempotencyKey === 'string' ? envelope.idempotencyKey : undefined
      if (key === undefined) throw new VeneryError('VALIDATION', 'project.delete 必须提供 idempotencyKey')
      return this.idempotentRun(`delete:${projectId}:${key}`, async () => {
        const deleted = await this.options.manager.deleteProject(actor, projectId)
        return { ok: true, data: deleted, requestId }
      })
    }
    if (projectId === undefined) throw new VeneryError('VALIDATION', `${op} 需要 projectId`)
    this.assertSelected(projectId)
    const session = await this.options.manager.sessionFor(projectId)
    if (typeof envelope.missionId === 'string' && envelope.missionId !== session.missionId) {
      throw new VeneryError('FORBIDDEN', '请求 Mission 与当前 Mission 不一致')
    }
    const actor = humanActor(projectId, session.missionId)
    const result = await session.bus.dispatch(op, {
      actor,
      projectId,
      missionId: session.missionId,
      payload: envelope.payload,
      ...(typeof envelope.idempotencyKey === 'string' ? { idempotencyKey: envelope.idempotencyKey } : {}),
      ...(typeof envelope.expectedSeq === 'number' ? { expectedSeq: envelope.expectedSeq } : {}),
    })
    return { ok: true, data: result.data, eventSeq: result.eventSeq, requestId }
  }

  /* ---------------------------------------------------------------------- stream */

  private async handleStream(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      await this.gated()
    } catch (error) {
      return this.json(res, HTTP_STATUS[asAppError(error).code], { ok: false, error: asAppError(error) })
    }
    if (!this.trustedHost(req) || !this.trustedFetchSite(req)) {
      return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'Host/来源不受信任' } })
    }
    const denial = this.admissionDenial(req)
    if (denial !== null) return this.json(res, denial, { ok: false, error: { code: denial === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN', message: '需要 DSH 浏览器会话' } })
    if (req.method !== 'GET') return this.json(res, 405, { ok: false, error: { code: 'VALIDATION', message: '仅支持 GET' } })
    if (!this.sameOrigin(req)) return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: '只允许同源请求' } })
    const url = new URL(req.url ?? ROUTES.stream, 'http://local')
    const projectId = url.searchParams.get('projectId') ?? ''
    if (projectId.length === 0) return this.json(res, 400, { ok: false, error: { code: 'VALIDATION', message: '缺少 projectId' } })
    let session: ProjectSession
    try {
      this.assertSelected(projectId)
      session = await this.options.manager.sessionFor(projectId)
    } catch (error) {
      return this.json(res, HTTP_STATUS[asAppError(error).code], { ok: false, error: asAppError(error) })
    }
    const header = req.headers['last-event-id']
    const lastFromHeader = typeof header === 'string' ? Number.parseInt(header, 10) : Number.NaN
    const lastFromQuery = Number.parseInt(url.searchParams.get('lastEventId') ?? '', 10)
    const lastSeq = Number.isFinite(lastFromQuery) ? lastFromQuery : Number.isFinite(lastFromHeader) ? lastFromHeader : 0
    const available = session.availableFrom()
    const reset = lastSeq > session.store.seq || (lastSeq > 0 && lastSeq < session.store.seq) || (lastSeq < available && (lastSeq > 0 || session.store.seq > 0))
    const backlog = reset ? [] : session.replayAfter(lastSeq)
    session.hub.subscribe({ req, res, lastSeq, backlog, reset })
  }

  /* ----------------------------------------------------------------------- asset */

  private async handleAsset(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      await this.gated()
    } catch (error) {
      return this.json(res, HTTP_STATUS[asAppError(error).code], { ok: false, error: asAppError(error) })
    }
    if (!this.trustedHost(req) || !this.trustedFetchSite(req)) {
      return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: 'Host/来源不受信任' } })
    }
    const denial = this.admissionDenial(req)
    if (denial !== null) return this.json(res, denial, { ok: false, error: { code: denial === 401 ? 'UNAUTHENTICATED' : 'FORBIDDEN', message: '需要 DSH 浏览器会话' } })
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return this.json(res, 405, { ok: false, error: { code: 'VALIDATION', message: '仅支持 GET' } })
    }
    if (!this.sameOrigin(req)) return this.json(res, 403, { ok: false, error: { code: 'FORBIDDEN', message: '只允许同源请求' } })
    const url = new URL(req.url ?? ROUTES.asset, 'http://local')
    const projectId = url.searchParams.get('projectId') ?? ''
    const path = url.searchParams.get('path') ?? ''
    if (projectId.length === 0 || path.length === 0) {
      return this.json(res, 400, { ok: false, error: { code: 'VALIDATION', message: '缺少 projectId 或 path' } })
    }
    try {
      this.assertSelected(projectId)
      const session = await this.options.manager.sessionFor(projectId)
      const data = await session.blobs.read(path)
      res.writeHead(200, {
        'content-type': 'text/plain; charset=utf-8',
        'content-disposition': `attachment; filename="${path.split('/').pop() ?? 'artifact'}"`,
        'cache-control': 'no-store',
        'content-length': String(data.byteLength),
      })
      res.end(req.method === 'HEAD' ? undefined : data)
    } catch (error) {
      const appError = asAppError(error)
      return this.json(res, HTTP_STATUS[appError.code], { ok: false, error: appError })
    }
  }

  /* --------------------------------------------------------------------- helpers */

  /**
   * Reuse DSH's browser-session admission for network-exposed interfaces.
   * Loopback stays on same-origin + CSRF; anything else fails closed.
   */
  private admissionDenial(req: IncomingMessage): 401 | 403 | null {
    const remote = req.socket.remoteAddress ?? ''
    const loopback = remote === '127.0.0.1' || remote === '::1' || remote.startsWith('::ffff:127.') || remote === ''
    if (loopback) return null
    const connection = this.options.connection?.()
    if (connection === undefined) return 401
    try {
      const admission = connection.admit({ headers: req.headers })
      if (admission.rejection !== undefined) return admission.rejection
      return admission.peer === undefined ? 401 : null
    } catch {
      return 401
    }
  }

  /** DNS-rebinding defense: Host must be localhost or an IP literal, never a domain. */
  private trustedHost(req: IncomingMessage): boolean {
    const raw = req.headers.host
    if (raw === undefined || raw.length === 0) return false
    let hostname = ''
    try {
      hostname = new URL(`http://${raw}`).hostname.toLowerCase()
    } catch {
      return false
    }
    if (hostname.endsWith('.')) hostname = hostname.slice(0, -1)
    if (hostname === 'localhost') return true
    const bare = hostname.startsWith('[') && hostname.endsWith(']') ? hostname.slice(1, -1) : hostname
    return isIP(bare) !== 0
  }

  private trustedFetchSite(req: IncomingMessage): boolean {
    const site = req.headers['sec-fetch-site']
    if (site === undefined) return true
    return site === 'same-origin' || site === 'none'
  }

  private sameOrigin(req: IncomingMessage): boolean {
    const origin = req.headers.origin
    if (origin === undefined || origin === '') return true
    if (origin === 'null') return false
    const host = req.headers.host
    if (host === undefined) return false
    try {
      return new URL(origin).host === host
    } catch {
      return false
    }
  }

  private csrfValid(req: IncomingMessage): boolean {
    const token = req.headers['x-csrf-token']
    return typeof token === 'string' && token === this.csrfToken
  }

  private rateLimited(req: IncomingMessage): boolean {
    const key = req.socket.remoteAddress ?? 'unknown'
    const now = this.options.clock.now()
    const bucket = this.buckets.get(key)
    if (bucket === undefined || now - bucket.windowStart > RATE_LIMIT_WINDOW_MS) {
      this.buckets.set(key, { count: 1, windowStart: now })
      return false
    }
    bucket.count++
    if (this.buckets.size > 2000) this.buckets.clear()
    return bucket.count > RATE_LIMIT_MAX
  }

  private async readBody(req: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = []
    let size = 0
    for await (const chunk of req) {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array)
      size += buffer.byteLength
      if (size > MAX_BODY_BYTES) throw new VeneryError('VALIDATION', '请求体超过 1 MiB 上限')
      chunks.push(buffer)
    }
    return Buffer.concat(chunks).toString('utf8')
  }

  private json(res: ServerResponse, status: number, body: ApiResponse | { ok: boolean; error: { code: ErrorCode; message: string }; requestId?: string }): void {
    const payload = JSON.stringify(body)
    res.writeHead(status, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'content-length': String(Buffer.byteLength(payload, 'utf8')),
      'x-content-type-options': 'nosniff',
    })
    res.end(payload)
  }

  /** Exposed for tests: the CSRF token minted for this process. */
  token(): string {
    return this.csrfToken
  }
}
