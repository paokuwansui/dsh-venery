import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiClient } from '../../src/client/api-client.js'

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('bootstrap retry', () => {
  it('retries 401 while the DSH session/route is still becoming ready', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(async () => (
      fetchMock.mock.calls.length < 3
        ? jsonResponse(401, { ok: false, error: { code: 'UNAUTHENTICATED' } })
        : jsonResponse(200, { ok: true, data: { csrfToken: 'test-csrf' } })
    ))
    vi.stubGlobal('fetch', fetchMock)
    const api = new ApiClient()
    const pending = api.bootstrap()
    await vi.advanceTimersByTimeAsync(250)
    await vi.advanceTimersByTimeAsync(500)
    await expect(pending).resolves.toMatchObject({ csrfToken: 'test-csrf' })
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('does not retry an explicit forbidden response', async () => {
    const fetchMock = vi.fn(async () => jsonResponse(403, { ok: false, error: { code: 'FORBIDDEN' } }))
    vi.stubGlobal('fetch', fetchMock)
    const api = new ApiClient()
    await expect(api.bootstrap()).rejects.toThrow('HTTP 403')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
