/** Probe a custom model endpoint: list models and require a real "测试成功" reply. */

import type { ServiceEnv } from './types.js'
import { validation } from '../contracts/errors.js'

interface CredentialsLike {
  resolve?(ref: unknown): Promise<unknown>
}

export interface ModelProbeInput {
  baseURL: string
  protocol: string
  apiKey: string
  keyRef: string
}

export interface ModelListResult {
  models: string[]
  error: string | null
}

export interface ModelTestResult {
  ok: boolean
  reply: string
  error: string | null
  elapsedMs: number
}

const TEST_PROMPT = '请只回复：测试成功。不要解释，不要添加其他文字。'
const TEST_EXPECTED = '测试成功'
const LIST_TIMEOUT_MS = 20_000
const TEST_TIMEOUT_MS = 45_000
const MAX_REPLY_CHARS = 500
const MAX_ERROR_CHARS = 400

function normalizeBase(baseURL: string): string {
  const base = baseURL.trim().replace(/\/+$/, '')
  if (!/^https?:\/\//i.test(base)) throw validation('Base URL 必须以 http(s):// 开头')
  return base
}

function rootOf(baseURL: string): string {
  return baseURL.replace(/\/v1$/i, '')
}

function openAIUrls(baseURL: string, suffix: string): string[] {
  return [`${baseURL}${suffix}`]
}

async function resolveKey(env: ServiceEnv, input: ModelProbeInput): Promise<string> {
  const typed = input.apiKey.trim()
  if (typed.length > 0) return typed
  if (input.keyRef.trim().length === 0) return ''
  const credentials = env.ctx?.get('credentials') as unknown as CredentialsLike | undefined
  if (typeof credentials?.resolve !== 'function') return ''
  try {
    const resolved = await credentials.resolve(input.keyRef.trim())
    if (typeof resolved === 'string') return resolved
    if (typeof resolved === 'object' && resolved !== null) {
      const value = (resolved as { value?: unknown }).value
      if (typeof value === 'string') return value
    }
  } catch {
    return ''
  }
  return ''
}

function authHeaders(protocol: string, apiKey: string): Record<string, string> {
  if (protocol === 'anthropic-messages') {
    return { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01', accept: 'application/json' }
  }
  return { 'content-type': 'application/json', authorization: `Bearer ${apiKey}`, accept: 'application/json' }
}

function errorSummary(text: string): string {
  const trimmed = text.trim()
  if (trimmed.length === 0) return ''
  try {
    const parsed = JSON.parse(trimmed) as { error?: { message?: unknown }; message?: unknown }
    const message = parsed.error?.message ?? parsed.message
    if (typeof message === 'string' && message.trim().length > 0) return message.trim().slice(0, MAX_ERROR_CHARS)
  } catch {
    // Fall through to the raw body.
  }
  return trimmed.slice(0, MAX_ERROR_CHARS)
}

function networkError(error: unknown): string {
  if (error instanceof Error) {
    const cause = (error as Error & { cause?: unknown }).cause
    const detail = cause instanceof Error ? cause.message : (typeof cause === 'string' ? cause : '')
    return `${error.message}${detail.length > 0 ? `：${detail}` : ''}`.slice(0, MAX_ERROR_CHARS)
  }
  return String(error).slice(0, MAX_ERROR_CHARS)
}

function parseModelIds(payload: unknown): string[] {
  const root = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {}
  const rows = Array.isArray(payload)
    ? payload
    : (Array.isArray(root.data) ? root.data : (Array.isArray(root.models) ? root.models : []))
  const ids = new Set<string>()
  for (const row of rows) {
    if (typeof row === 'string') {
      if (row.trim().length > 0) ids.add(row.trim())
      continue
    }
    if (typeof row !== 'object' || row === null) continue
    const entry = row as Record<string, unknown>
    const id = entry.id ?? entry.name ?? entry.model
    if (typeof id === 'string' && id.trim().length > 0) ids.add(id.trim())
  }
  return [...ids].sort((a, b) => a.localeCompare(b))
}

function replyText(protocol: string, payload: unknown): string {
  const root = typeof payload === 'object' && payload !== null ? payload as Record<string, unknown> : {}
  if (protocol === 'anthropic-messages') {
    const content = Array.isArray(root.content) ? root.content : []
    return content.map((part) => {
      if (typeof part === 'string') return part
      if (typeof part === 'object' && part !== null) {
        const entry = part as Record<string, unknown>
        if (entry.type === 'text' && typeof entry.text === 'string') return entry.text
      }
      return ''
    }).join('')
  }
  if (protocol === 'openai-responses') {
    if (typeof root.output_text === 'string') return root.output_text
    const output = Array.isArray(root.output) ? root.output : []
    return output.map((item) => {
      if (typeof item !== 'object' || item === null) return ''
      const content = Array.isArray((item as Record<string, unknown>).content) ? (item as { content: unknown[] }).content : []
      return content.map((part) => {
        if (typeof part === 'object' && part !== null) {
          const entry = part as Record<string, unknown>
          if ((entry.type === 'output_text' || entry.type === 'text') && typeof entry.text === 'string') return entry.text
        }
        return ''
      }).join('')
    }).join('')
  }
  const choices = Array.isArray(root.choices) ? root.choices : []
  const first = choices[0]
  if (typeof first === 'object' && first !== null) {
    const message = (first as Record<string, unknown>).message
    if (typeof message === 'object' && message !== null) {
      const content = (message as Record<string, unknown>).content
      if (typeof content === 'string') return content
      if (Array.isArray(content)) {
        return content.map((part) => {
          if (typeof part === 'string') return part
          if (typeof part === 'object' && part !== null) {
            const entry = part as Record<string, unknown>
            if (typeof entry.text === 'string') return entry.text
          }
          return ''
        }).join('')
      }
    }
  }
  return ''
}

export async function listModels(env: ServiceEnv, input: ModelProbeInput): Promise<ModelListResult> {
  const baseURL = normalizeBase(input.baseURL)
  const apiKey = await resolveKey(env, input)
  if (apiKey.length === 0) throw validation('缺少 API Key：请填写，或先保存模型后再测试')
  const urls: string[] = input.protocol === 'anthropic-messages'
    ? [`${rootOf(baseURL)}/v1/models`]
    : openAIUrls(baseURL, '/models')
  let lastError = ''
  for (const url of urls) {
    let response: Response
    try {
      response = await fetch(url, {
        method: 'GET',
        headers: authHeaders(input.protocol, apiKey),
        redirect: 'manual',
        signal: AbortSignal.timeout(LIST_TIMEOUT_MS),
      })
    } catch (error) {
      return { models: [], error: `无法连接模型列表端点：${networkError(error)}` }
    }
    if (response.status === 404 || response.status === 405) {
      lastError = `模型列表端点 HTTP ${response.status}`
      continue
    }
    if (!response.ok) {
      const body = await response.text().catch(() => '')
      return { models: [], error: `模型列表请求失败（HTTP ${response.status}）${body.length > 0 ? `：${errorSummary(body)}` : ''}` }
    }
    const body = await response.text()
    let models: string[] = []
    try {
      models = parseModelIds(JSON.parse(body) as unknown)
    } catch {
      return { models: [], error: '模型列表返回的不是合法 JSON' }
    }
    return { models, error: models.length === 0 ? '模型列表为空' : null }
  }
  return { models: [], error: lastError.length > 0 ? `${lastError}，请检查 Base URL` : '未找到模型列表端点' }
}

export async function testModel(env: ServiceEnv, input: ModelProbeInput & { model: string }): Promise<ModelTestResult> {
  const started = Date.now()
  const baseURL = normalizeBase(input.baseURL)
  const model = input.model.trim()
  if (model.length === 0) throw validation('缺少模型 id')
  const apiKey = await resolveKey(env, input)
  if (apiKey.length === 0) throw validation('缺少 API Key：请填写，或先保存模型后再测试')
  const protocol = input.protocol
  const urls = protocol === 'anthropic-messages'
    ? [`${baseURL}/v1/messages`]
    : openAIUrls(baseURL, protocol === 'openai-responses' ? '/responses' : '/chat/completions')
  const payload = protocol === 'openai-responses'
    ? { model, input: TEST_PROMPT, max_output_tokens: 64 }
    : { model, messages: [{ role: 'user', content: TEST_PROMPT }], max_tokens: 64 }
  let lastError = ''
  for (const url of urls) {
    let response: Response
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: authHeaders(protocol, apiKey),
        body: JSON.stringify(payload),
        redirect: 'manual',
        signal: AbortSignal.timeout(TEST_TIMEOUT_MS),
      })
    } catch (error) {
      return { ok: false, reply: '', error: `无法连接模型端点：${networkError(error)}`, elapsedMs: Date.now() - started }
    }
    if (response.status === 404 || response.status === 405) {
      lastError = `模型端点 HTTP ${response.status}`
      continue
    }
    if (!response.ok) {
      const body = await response.text().catch(() => '')
      return {
        ok: false, reply: '',
        error: `模型请求失败（HTTP ${response.status}）${body.length > 0 ? `：${errorSummary(body)}` : ''}`,
        elapsedMs: Date.now() - started,
      }
    }
    const body = await response.text()
    let parsed: unknown
    try {
      parsed = JSON.parse(body)
    } catch {
      return { ok: false, reply: '', error: '模型返回的不是合法 JSON', elapsedMs: Date.now() - started }
    }
    const reply = replyText(protocol, parsed).trim().slice(0, MAX_REPLY_CHARS)
    const comparable = reply.replace(/[\s。.!！,，:：；;]/g, '')
    const ok = comparable === TEST_EXPECTED
    return {
      ok,
      reply,
      error: ok
        ? null
        : (reply.length === 0 ? `模型未返回文本，必须回复“${TEST_EXPECTED}”` : `模型未按要求回复“${TEST_EXPECTED}”，实际回复：${reply}`),
      elapsedMs: Date.now() - started,
    }
  }
  return { ok: false, reply: '', error: lastError.length > 0 ? `${lastError}，请检查 Base URL` : '未找到模型端点', elapsedMs: Date.now() - started }
}
