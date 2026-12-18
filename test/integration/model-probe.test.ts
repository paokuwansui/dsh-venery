import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import { describe, expect, it } from 'vitest'
import { createHarness, dispatch, expectReject } from '../helpers.js'

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = []
  for await (const chunk of request) chunks.push(Buffer.from(chunk))
  const text = Buffer.concat(chunks).toString('utf8')
  return text.length === 0 ? {} : JSON.parse(text) as Record<string, unknown>
}

async function startModelServer(): Promise<{ baseURL: string; close: () => Promise<void> }> {
  const server = createServer(async (request: IncomingMessage, response: ServerResponse) => {
    const path = request.url ?? ''
    const json = (status: number, body: unknown): void => {
      response.writeHead(status, { 'content-type': 'application/json' })
      response.end(JSON.stringify(body))
    }
    try {
      if (request.method === 'GET' && path === '/v1/models') {
        const anthropicAuth = request.headers['x-api-key'] !== undefined
        if (anthropicAuth ? request.headers['x-api-key'] !== 'test-key' : request.headers.authorization !== 'Bearer test-key') {
          json(401, { error: { message: 'bad key' } })
          return
        }
        json(200, { data: [{ id: 'test-model' }, { id: 'bad-model' }, { id: 'chatty-model' }] })
        return
      }
      if (request.method === 'POST' && path === '/v1/chat/completions') {
        if (request.headers.authorization !== 'Bearer test-key') { json(401, { error: { message: 'bad key' } }); return }
        const body = await readJson(request)
        const model = String(body.model ?? '')
        const content = model === 'bad-model' ? '测试失败' : model === 'chatty-model' ? '好的，测试成功' : '测试成功'
        json(200, { choices: [{ message: { content } }] })
        return
      }
      if (request.method === 'POST' && path === '/v1/responses') {
        if (request.headers.authorization !== 'Bearer test-key') { json(401, { error: { message: 'bad key' } }); return }
        json(200, { output_text: '测试成功' })
        return
      }
      if (request.method === 'POST' && path === '/v1/messages') {
        if (request.headers['x-api-key'] !== 'test-key' || request.headers['anthropic-version'] !== '2023-06-01') {
          json(401, { error: { message: 'bad key' } })
          return
        }
        json(200, { content: [{ type: 'text', text: '测试成功' }] })
        return
      }
      json(404, { error: { message: 'not found' } })
    } catch (error) {
      json(500, { error: { message: error instanceof Error ? error.message : String(error) } })
    }
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('model server address missing')
  return {
    baseURL: `http://127.0.0.1:${address.port}`,
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  }
}

describe('custom model discovery and test', () => {
  it('lists models and passes only when the model replies exactly 测试成功', async () => {
    const h = await createHarness()
    const server = await startModelServer()
    try {
      const discovered = await dispatch<{ models: string[]; error: string | null }>(h, 'model.discover', {
        baseURL: `${server.baseURL}/v1`, protocol: 'openai-completions', apiKey: 'test-key', keyRef: '',
      }, h.human)
      expect(discovered.error).toBeNull()
      expect(discovered.models).toEqual(['bad-model', 'chatty-model', 'test-model'])

      const passed = await dispatch<{ ok: boolean; reply: string; error: string | null }>(h, 'model.test', {
        baseURL: `${server.baseURL}/v1`, protocol: 'openai-completions', apiKey: 'test-key', keyRef: '', model: 'test-model',
      }, h.human)
      expect(passed.ok).toBe(true)
      expect(passed.reply).toBe('测试成功')
      expect(passed.error).toBeNull()

      const failed = await dispatch<{ ok: boolean; reply: string; error: string | null }>(h, 'model.test', {
        baseURL: `${server.baseURL}/v1`, protocol: 'openai-completions', apiKey: 'test-key', keyRef: '', model: 'bad-model',
      }, h.human)
      expect(failed.ok).toBe(false)
      expect(failed.error).toContain('测试成功')

      const chatty = await dispatch<{ ok: boolean; reply: string; error: string | null }>(h, 'model.test', {
        baseURL: `${server.baseURL}/v1`, protocol: 'openai-completions', apiKey: 'test-key', keyRef: '', model: 'chatty-model',
      }, h.human)
      expect(chatty.ok).toBe(false)
      expect(chatty.reply).toBe('好的，测试成功')
    } finally {
      await server.close()
      await h.close()
    }
  })

  it('supports the OpenAI Responses and Anthropic Messages protocols', async () => {
    const h = await createHarness()
    const server = await startModelServer()
    try {
      const responses = await dispatch<{ ok: boolean; reply: string }>(h, 'model.test', {
        baseURL: `${server.baseURL}/v1`, protocol: 'openai-responses', apiKey: 'test-key', keyRef: '', model: 'test-model',
      }, h.human)
      expect(responses.ok).toBe(true)
      expect(responses.reply).toBe('测试成功')

      const anthropic = await dispatch<{ ok: boolean; reply: string }>(h, 'model.test', {
        baseURL: server.baseURL, protocol: 'anthropic-messages', apiKey: 'test-key', keyRef: '', model: 'test-model',
      }, h.human)
      expect(anthropic.ok).toBe(true)
      expect(anthropic.reply).toBe('测试成功')
    } finally {
      await server.close()
      await h.close()
    }
  })

  it('rejects model probes without an API key', async () => {
    const h = await createHarness()
    try {
      const code = await expectReject(dispatch(h, 'model.discover', {
        baseURL: 'http://127.0.0.1:9', protocol: 'openai-completions', apiKey: '', keyRef: '',
      }, h.human))
      expect(code).toBe('VALIDATION')
    } finally {
      await h.close()
    }
  })
})
