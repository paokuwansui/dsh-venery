import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer, request, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { HttpGateway } from '../../src/host/http/gateway.js'
import { createHarness, type Harness } from '../helpers.js'
import type { BootstrapData, ApiResponse } from '../../src/shared/protocol.js'
import type { UiSnapshot } from '../../src/shared/entities.js'

let h: Harness
let server: Server
let base = ''
const routes = new Map<string, (req: never, res: never) => void | Promise<void>>()

beforeAll(async () => {
  h = await createHarness()
  const webServer = {
    register: (route: { path: string; handler: (req: never, res: never) => void | Promise<void> }) => {
      routes.set(route.path, route.handler)
      return () => routes.delete(route.path)
    },
  }
  const gateway = new HttpGateway({
    manager: h.manager,
    config: h.config,
    clock: h.clock,
    ids: h.ids,
    ready: Promise.resolve(),
    log: () => undefined,
  })
  gateway.register(webServer as never)
  server = createServer((req, res) => {
    const path = new URL(req.url ?? '/', 'http://local').pathname
    const handler = routes.get(path)
    if (handler === undefined) {
      res.writeHead(404)
      res.end()
      return
    }
    void handler(req as never, res as never)
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address() as AddressInfo
  base = `http://127.0.0.1:${address.port}`
})

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()))
  await h.close()
})

async function bootstrap(): Promise<BootstrapData> {
  const response = await fetch(`${base}/recon/bootstrap`)
  expect(response.status).toBe(200)
  const body = await response.json() as ApiResponse<BootstrapData>
  expect(body.ok).toBe(true)
  if (body.data === undefined) throw new Error('bootstrap missing')
  return body.data
}

async function api<T>(token: string | null, body: Record<string, unknown>): Promise<{ status: number; json: ApiResponse<T> }> {
  const headers: Record<string, string> = { 'content-type': 'application/json' }
  if (token !== null) headers['x-csrf-token'] = token
  const response = await fetch(`${base}/recon/api`, { method: 'POST', headers, body: JSON.stringify(body) })
  return { status: response.status, json: await response.json() as ApiResponse<T> }
}

describe('HTTP API end to end', () => {
  it('serves bootstrap with CSRF, projects, and limits', async () => {
    const data = await bootstrap()
    expect(data.csrfToken.length).toBeGreaterThan(8)
    expect(data.projects.length).toBeGreaterThanOrEqual(1)
    expect(data.limits.maxConcurrentSpecialists).toBeGreaterThan(0)
  })

  it('rejects DNS-rebinding style Host headers', async () => {
    const status = await new Promise<number>((resolve, reject) => {
      const req = request(`${base}/recon/bootstrap`, { headers: { Host: 'evil.example:3080' } }, (res) => {
        res.resume()
        resolve(res.statusCode ?? 0)
      })
      req.on('error', reject)
      req.end()
    })
    expect(status).toBe(403)
  })

  it('rejects missing CSRF, unknown ops, and projectId-less ops', async () => {
    const token = (await bootstrap()).csrfToken
    expect((await api(null, { op: 'board.post', projectId: h.projectId, payload: {}, idempotencyKey: 'x' })).status).toBe(403)
    expect((await api(token, { op: 'nope.op', projectId: h.projectId, payload: {}, idempotencyKey: 'x' })).status).toBe(400)
    expect((await api(token, { op: 'state.snapshot', payload: {} })).status).toBe(400)
  })

  it('accepts projectId: null for pre-project operations (UI regression)', async () => {
    const token = (await bootstrap()).csrfToken
    const created = await api<{ project: { id: string; name: string } }>(token, {
      op: 'project.create', projectId: null, payload: { name: 'null-id.example.com', scope: ['null-id.example.com'] }, idempotencyKey: 'create-null-id',
    })
    expect(created.status).toBe(200)
    expect(created.json.ok).toBe(true)
    const project = created.json.data?.project
    expect(project).toBeDefined()
    if (project === undefined) return
    const list = await api<{ projects: Array<{ id: string }> }>(token, { op: 'project.list', projectId: null, payload: {} })
    expect(list.status).toBe(200)
    await api(token, {
      op: 'project.delete', projectId: project.id,
      payload: { projectId: project.id, confirmText: project.name }, idempotencyKey: 'delete-null-id',
    })
  })

  it('creates a project, returns a snapshot, and rejects traversal on blob reads', async () => {
    const token = (await bootstrap()).csrfToken
    const created = await api<{ project: { id: string }; missionId: string }>(token, {
      op: 'project.create', payload: { name: 'e2e.example.com', scope: ['e2e.example.com'] }, idempotencyKey: 'create-1',
    })
    expect(created.status).toBe(200)
    expect(created.json.ok).toBe(true)
    const projectId = created.json.data?.project.id
    expect(projectId).toBeTruthy()
    if (projectId === undefined) return
    const snapshot = await api<UiSnapshot>(token, { op: 'state.snapshot', projectId, payload: {} })
    expect(snapshot.status).toBe(200)
    expect(snapshot.json.data?.project?.name).toBe('e2e.example.com')
    expect(snapshot.json.data?.seq).toBeGreaterThan(0)
    const traversal = await fetch(`${base}/recon/asset?projectId=${projectId}&path=${encodeURIComponent('../etc/passwd')}`)
    expect(traversal.status).toBe(403)
    const missing = await fetch(`${base}/recon/asset?projectId=${projectId}&path=commands/missing.log`)
    expect(missing.status).toBe(404)
    const deleted = await api(token, {
      op: 'project.delete', projectId, payload: { projectId, confirmText: 'wrong' }, idempotencyKey: 'delete-bad',
    })
    expect(deleted.status).toBe(400)
    const extra = await api(token, {
      op: 'project.create', payload: { name: 'strict.example.com', scope: ['strict.example.com'], extra: true }, idempotencyKey: 'strict-extra',
    })
    expect(extra.status).toBe(400)
  })

  it('refuses cross-project access from one browser session', async () => {
    const token = (await bootstrap()).csrfToken
    const first = await api<{ project: { id: string } }>(token, {
      op: 'project.create', payload: { name: 'bind-a.example.com', scope: ['bind-a.example.com'] }, idempotencyKey: 'bind-a',
    })
    const second = await api<{ project: { id: string } }>(token, {
      op: 'project.create', payload: { name: 'bind-b.example.com', scope: ['bind-b.example.com'] }, idempotencyKey: 'bind-b',
    })
    const a = first.json.data?.project.id
    const b = second.json.data?.project.id
    expect(a).toBeTruthy()
    expect(b).toBeTruthy()
    if (a === undefined || b === undefined) return
    // The second create selected B; reading A must be refused.
    expect((await api(token, { op: 'state.snapshot', projectId: a, payload: {} })).status).toBe(403)
    // Explicitly selecting A then reading it works; reading B is now refused.
    expect((await api(token, { op: 'project.select', projectId: a, payload: {} })).status).toBe(200)
    expect((await api(token, { op: 'state.snapshot', projectId: a, payload: {} })).status).toBe(200)
    expect((await api(token, { op: 'state.snapshot', projectId: b, payload: {} })).status).toBe(403)
  })

  it('streams SSE projections to a connected client', async () => {
    const token = (await bootstrap()).csrfToken
    const projectId = h.projectId
    await api(token, { op: 'project.select', projectId, payload: {} })
    const controller = new AbortController()
    const response = await fetch(`${base}/recon/stream?projectId=${projectId}&lastEventId=0`, { signal: controller.signal })
    expect(response.status).toBe(200)
    expect(String(response.headers.get('content-type'))).toContain('text/event-stream')
    const reader = response.body?.getReader()
    expect(reader).toBeDefined()
    if (reader === undefined) return
    const posted = await api(token, {
      op: 'board.post', projectId, payload: { kind: 'fact', summary: 'SSE 测试', detail: '实时投影' }, idempotencyKey: 'sse-post',
    })
    expect(posted.status).toBe(200)
    const decoder = new TextDecoder()
    let collected = ''
    const deadline = Date.now() + 3000
    while (Date.now() < deadline && !collected.includes('board.posted')) {
      const chunk = await Promise.race([
        reader.read(),
        new Promise<{ value?: Uint8Array; done: boolean }>((resolve) => setTimeout(() => resolve({ done: true }), 500)),
      ])
      if (chunk.value !== undefined) collected += decoder.decode(chunk.value)
      if (chunk.done === true) break
    }
    controller.abort()
    expect(collected).toContain('event: projection')
    expect(collected).toContain('board.posted')
    expect(collected).toMatch(/id: \d+/)
  })

  it('reads and updates global config without projectId', async () => {
    const token = (await bootstrap()).csrfToken
    const got = await api<{ revision: number; operator: { autoAuthorizeAll: boolean } }>(token, { op: 'config.get', payload: {} })
    expect(got.status).toBe(200)
    expect(got.json.ok).toBe(true)
    const revision = got.json.data?.revision
    expect(typeof revision).toBe('number')
    const updated = await api<{ revision: number }>(token, {
      op: 'config.set',
      payload: { operator: { autoAuthorizeAll: true }, expectedRevision: revision },
      idempotencyKey: 'config-global-test',
    })
    expect(updated.status).toBe(200)
    expect(updated.json.ok).toBe(true)
    expect(updated.json.data?.revision).toBeGreaterThan(revision ?? -1)
  })

  it('streams transient commander assistant frames over SSE', async () => {
    const token = (await bootstrap()).csrfToken
    const projectId = h.projectId
    await api(token, { op: 'project.select', projectId, payload: {} })
    const controller = new AbortController()
    const response = await fetch(`${base}/recon/stream?projectId=${projectId}&lastEventId=0`, { signal: controller.signal })
    const reader = response.body?.getReader()
    expect(reader).toBeDefined()
    if (reader === undefined) return
    h.session.hub.publishTransient('assistant-stream', {
      type: 'text', runId: 'run_live', agentId: 'agent_live', role: 'commander', delta: '实时片段',
    })
    const decoder = new TextDecoder()
    let collected = ''
    const deadline = Date.now() + 3000
    while (Date.now() < deadline && !collected.includes('assistant-stream')) {
      const chunk = await Promise.race([
        reader.read(),
        new Promise<{ value?: Uint8Array; done: boolean }>((resolve) => setTimeout(() => resolve({ done: true }), 500)),
      ])
      if (chunk.value !== undefined) collected += decoder.decode(chunk.value)
      if (chunk.done === true) break
    }
    controller.abort()
    expect(collected).toContain('event: assistant-stream')
    expect(collected).toContain('实时片段')
    expect(collected).not.toMatch(/id: \d+\nevent: assistant-stream/)
  })

  it('requires the exact project name for deletion and cleans up', async () => {
    const token = (await bootstrap()).csrfToken
    const created = await api<{ project: { id: string; name: string } }>(token, {
      op: 'project.create', payload: { name: 'delete.example.com', scope: ['delete.example.com'] }, idempotencyKey: 'create-2',
    })
    const project = created.json.data?.project
    expect(project).toBeDefined()
    if (project === undefined) return
    const ok = await api(token, {
      op: 'project.delete', projectId: project.id, payload: { projectId: project.id, confirmText: project.name }, idempotencyKey: 'delete-ok',
    })
    expect(ok.status).toBe(200)
    const after = await api<{ projects: unknown[] }>(token, { op: 'project.list', payload: {} })
    expect(after.json.data?.projects.length).toBeGreaterThanOrEqual(1)
  })
})
