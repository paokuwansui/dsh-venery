/** Thin API client. UI code must never call fetch('/recon/api') directly. */

import type { ApiResponse, BootstrapData, ErrorCode } from '../shared/protocol.js'
import { ROUTES } from '../shared/protocol.js'
import type { UiSnapshot } from '../shared/entities.js'

export class ApiError extends Error {
  readonly code: ErrorCode

  constructor(code: ErrorCode, message: string) {
    super(message)
    this.name = 'ApiError'
    this.code = code
  }
}

export class ApiClient {
  private csrfToken: string | null = null

  private async post<P>(op: string, projectId: string | null, payload: P, idempotencyKey?: string, expectedSeq?: number): Promise<ApiResponse> {
    if (this.csrfToken === null) throw new ApiError('UNAUTHENTICATED', '尚未获取 CSRF token')
    const body: Record<string, unknown> = { op, payload }
    // Never send null projectId: the Host treats an absent project as "not open yet".
    if (projectId !== null) body.projectId = projectId
    if (idempotencyKey !== undefined) body.idempotencyKey = idempotencyKey
    if (expectedSeq !== undefined) body.expectedSeq = expectedSeq
    let response: Response
    try {
      response = await fetch(ROUTES.api, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'content-type': 'application/json', 'x-csrf-token': this.csrfToken },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(900_000),
      })
    } catch (error) {
      throw new ApiError('INTERNAL', `网络请求失败：${error instanceof Error ? error.message : String(error)}`)
    }
    let parsed: ApiResponse
    try {
      parsed = await response.json() as ApiResponse
    } catch {
      throw new ApiError('INTERNAL', `服务端返回非法响应（HTTP ${response.status}）`)
    }
    if (!parsed.ok || parsed.error !== undefined) {
      throw new ApiError(parsed.error?.code ?? 'INTERNAL', parsed.error?.message ?? `请求失败（HTTP ${response.status}）`)
    }
    return parsed
  }

  async bootstrap(): Promise<BootstrapData> {
    let lastError: ApiError | null = null
    const delays = [250, 500, 1000, 1500, 2500]
    for (let attempt = 0; attempt <= delays.length; attempt++) {
      try {
        const response = await fetch(ROUTES.bootstrap, { credentials: 'same-origin' })
        if (response.ok) {
          const body = await response.json() as ApiResponse<BootstrapData>
          if (!body.ok || body.data === undefined) throw new ApiError(body.error?.code ?? 'INTERNAL', body.error?.message ?? 'bootstrap 失败')
          this.csrfToken = body.data.csrfToken
          return body.data
        }
        if (response.status === 401) {
          lastError = new ApiError('UNAUTHENTICATED', '获取 bootstrap 失败（HTTP 401：DSH 浏览器会话未认证，请用 DSH 启动时带 token 的地址重新打开页面）')
        } else if (response.status === 404) {
          lastError = new ApiError('NOT_FOUND', '获取 bootstrap 失败（HTTP 404：Venery Host 路由尚未就绪）')
        } else {
          throw new ApiError(response.status === 403 ? 'FORBIDDEN' : 'INTERNAL', `获取 bootstrap 失败（HTTP ${response.status}）`)
        }
      } catch (error) {
        if (error instanceof ApiError) throw error
        lastError = new ApiError('INTERNAL', `获取 bootstrap 失败：${error instanceof Error ? error.message : String(error)}`)
      }
      const delay = delays[attempt]
      if (delay === undefined) break
      await new Promise<void>((resolve) => setTimeout(resolve, delay))
    }
    throw lastError ?? new ApiError('INTERNAL', '获取 bootstrap 失败')
  }

  async command<T>(op: string, projectId: string | null, payload: unknown, options: { idempotencyKey?: string; expectedSeq?: number } = {}): Promise<T> {
    const key = options.idempotencyKey ?? newId()
    const body = await this.post(op, projectId, payload, key, options.expectedSeq)
    return body.data as T
  }

  async read<T>(op: string, projectId: string | null, payload: unknown): Promise<T> {
    const body = await this.post(op, projectId, payload)
    return body.data as T
  }

  async selectProject(projectId: string, idempotencyKey?: string): Promise<UiSnapshot> {
    const body = await this.post('project.select', projectId, {}, idempotencyKey ?? newId())
    const data = body.data as { snapshot?: UiSnapshot }
    if (data.snapshot === undefined) throw new ApiError('INTERNAL', 'project.select 未返回快照')
    return data.snapshot
  }

  async snapshot(projectId: string): Promise<UiSnapshot> {
    return this.read<UiSnapshot>('state.snapshot', projectId, {})
  }
}

export function newId(): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi !== undefined && typeof cryptoApi.randomUUID === 'function') return cryptoApi.randomUUID()
  return `id-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`
}
