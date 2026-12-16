/** WeChat ClawBot (iLink) bridge: QR login, long-poll receive, send, and routing to the active commander. */
import { randomUUID, randomInt } from 'node:crypto'
import { readFile, unlink, writeFile } from 'node:fs/promises'
import { writeFileAtomic } from '../storage/util.js'
import { dirname, join } from 'node:path'
import type { DshContext } from '../contracts/dsh.js'
import type { SettingsStore } from '../storage/settings-store.js'
import { WECHAT_HELP, WECHAT_HELP_VERSION } from './wechat-help.js'

interface CredentialsLike {
  resolve?(ref: unknown): Promise<{ value?: string } | string | undefined>
  set?(ref: unknown, value: string): Promise<void>
  unset?(ref: unknown): Promise<void>
}
interface WeChatMessageItem { type?: number; text_item?: { text?: string } | string; text?: string }
interface WeChatMessage { message_type?: number; from_user_id?: string; context_token?: string; msg_id?: string | number; message_id?: string | number; item_list?: WeChatMessageItem[] }
interface BridgeState { cursor: string; defaultTo: string; contextTokens: Record<string, string>; welcomed: boolean; helpVersion: number; processedMessageIds: string[]; pendingSends: Array<{ userId: string; text: string }> }
export interface WeChatQrStart { qrcode: string; image: string }
export interface WeChatQrStatus { status: string; qrcode?: string; needVerifyCode?: boolean; message?: string; bound?: boolean }

const TOKEN_REF = 'VENERY_WECHAT_BOT_TOKEN'
const BASE_DEFAULT = 'https://ilinkai.weixin.qq.com'

export class WeChatBridge {
  private readonly ctx: DshContext | undefined
  private readonly settings: SettingsStore
  private readonly log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void
  private readonly statePath: string
  private readonly lockPath: string
  private lockHeld = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private state: BridgeState = { cursor: '', defaultTo: '', contextTokens: {}, welcomed: false, helpVersion: 0, processedMessageIds: [], pendingSends: [] }
  private disposed = false
  private loopStarted = false
  private notified = false
  private onMessage: ((text: string, messageId: string, contextToken: string, userId: string) => Promise<{ delivered: boolean; reply?: string }>) | null = null

  constructor(options: { ctx?: DshContext; settings: SettingsStore; log: (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => void }) {
    this.ctx = options.ctx
    this.settings = options.settings
    this.log = options.log
    this.statePath = join(dirname(options.settings.filePath), 'wechat-state.json')
    this.lockPath = join(dirname(options.settings.filePath), 'wechat-bridge.lock')
  }

  setMessageHandler(handler: (text: string, messageId: string, contextToken: string, userId: string) => Promise<{ delivered: boolean; reply?: string }>): void {
    this.onMessage = handler
    this.start()
  }

  private credentials(): CredentialsLike | undefined {
    try { return this.ctx?.get('credentials') as CredentialsLike | undefined } catch { return undefined }
  }

  private async loadState(): Promise<void> {
    try {
      const raw = JSON.parse(await readFile(this.statePath, 'utf8')) as Partial<BridgeState>
      this.state = { cursor: raw.cursor ?? '', defaultTo: raw.defaultTo ?? '', contextTokens: raw.contextTokens ?? {}, welcomed: raw.welcomed === true, helpVersion: raw.helpVersion ?? 0, processedMessageIds: raw.processedMessageIds ?? [], pendingSends: raw.pendingSends ?? [] }
    } catch { /* first run */ }
  }

  private async saveState(): Promise<void> {
    try { await writeFileAtomic(this.statePath, JSON.stringify(this.state)) } catch { /* best effort */ }
  }

  private async token(): Promise<string | undefined> {
    try {
      const resolved = await this.credentials()?.resolve?.(TOKEN_REF)
      if (typeof resolved === 'string') return resolved
      if (resolved !== undefined && resolved !== null && typeof resolved === 'object' && typeof resolved.value === 'string') return resolved.value
    } catch { /* unavailable */ }
    return undefined
  }

  private baseUrl(): string {
    return (this.settings.get().wechat.baseUrl || BASE_DEFAULT).replace(/\/+$/, '')
  }

  private headers(token?: string): Record<string, string> {
    return {
      'Content-Type': 'application/json',
      AuthorizationType: 'ilink_bot_token',
      'X-WECHAT-UIN': Buffer.from(String(randomInt(0, 0xffffffff))).toString('base64'),
      'iLink-App-Id': 'bot',
      'iLink-App-ClientVersion': '196608',
      ...(token === undefined ? {} : { Authorization: `Bearer ${token}` }),
    }
  }

  private baseInfo(): Record<string, string> {
    return { channel_version: '3.0.0/dsh-venery', bot_agent: 'Venery/1.0' }
  }

  private async health(patch: Partial<import('../contracts/config.js').WeChatSettings>): Promise<void> {
    try {
      const current = this.settings.get().wechat
      const changed = Object.entries(patch).filter(([key, value]) => current[key as keyof typeof current] !== value)
      if (changed.length === 0) return
      if (changed.length === 1 && changed[0]?.[0] === 'lastPollAt' && typeof current.lastPollAt === 'number' && Date.now() - current.lastPollAt < 15_000) return
      await this.settings.update((settings) => { settings.wechat = { ...settings.wechat, ...patch } })
    } catch { /* best effort */ }
  }

  async beginQrLogin(): Promise<WeChatQrStart> {
    await this.health({ bridgeStatus: 'binding' })
    const response = await fetch(`${this.baseUrl()}/ilink/bot/get_bot_qrcode?bot_type=3`, {
      method: 'POST', headers: this.headers(), body: JSON.stringify({ local_token_list: [] }), signal: AbortSignal.timeout(20_000),
    })
    const data = await response.json() as { ret?: number; qrcode?: string; qrcode_img_content?: string; errmsg?: string; message?: string }
    if (!response.ok || (data.ret !== undefined && data.ret !== 0) || typeof data.qrcode !== 'string' || typeof data.qrcode_img_content !== 'string') {
      throw new Error(data.errmsg ?? data.message ?? `ClawBot 二维码获取失败 (HTTP ${response.status})`)
    }
    return { qrcode: data.qrcode, image: data.qrcode_img_content }
  }

  async pollQrLogin(qrcode: string, verifyCode = ''): Promise<WeChatQrStatus> {
    const query = new URLSearchParams({ qrcode })
    if (verifyCode.trim().length > 0) query.set('verify_code', verifyCode.trim())
    let response: Response
    try {
      response = await fetch(`${this.baseUrl()}/ilink/bot/get_qrcode_status?${query.toString()}`, {
        method: 'GET', headers: this.headers(), signal: AbortSignal.timeout(5_000),
      })
    } catch {
      return { status: 'wait', qrcode }
    }
    const data = await response.json() as Record<string, unknown>
    const status = String(data.status ?? 'wait')
    if (status === 'confirmed') {
      const botToken = typeof data.bot_token === 'string' ? data.bot_token : ''
      if (botToken.length === 0) throw new Error('ClawBot 登录返回缺少 bot_token')
      const creds = this.credentials()
      if (creds?.set === undefined) throw new Error('DSH credentials 服务不可用，无法保存微信凭据')
      await creds.set(TOKEN_REF, botToken)
      const botId = String(data.ilink_bot_id ?? '')
      const ilinkUserId = String(data.ilink_user_id ?? '')
      const baseurl = typeof data.baseurl === 'string' && data.baseurl.length > 0 ? data.baseurl : this.baseUrl()
      this.notified = false
      this.state = { cursor: '', defaultTo: ilinkUserId, contextTokens: {}, welcomed: false, helpVersion: 0, processedMessageIds: [], pendingSends: [] }
      await this.saveState()
      await this.settings.update((current) => {
        current.wechat = { ...current.wechat, enabled: true, baseUrl: baseurl, botId, ilinkUserId, defaultTo: ilinkUserId, lastError: '', boundAt: Date.now() }
      })
      this.start()
      await this.health({ bridgeStatus: 'awaiting_first_message' })
      this.start()
      return { status, bound: true, qrcode }
    }
    if (status.includes('need_verifycode')) return { status, needVerifyCode: true, qrcode }
    if (status === 'expired' || status === 'verify_code_blocked' || status === 'scaned_but_redirect' || status === 'bound_redirect') {
      return { status, qrcode, ...(status === 'expired' ? { message: '二维码已过期，请重新获取' } : {}) }
    }
    return { status, qrcode }
  }

  async logout(): Promise<void> {
    try { await this.credentials()?.unset?.(TOKEN_REF) } catch { /* best effort */ }
    this.notified = false
    this.state = { cursor: '', defaultTo: '', contextTokens: {}, welcomed: false, helpVersion: 0, processedMessageIds: [], pendingSends: [] }
    await this.saveState()
    await this.settings.update((current) => { current.wechat = { ...current.wechat, enabled: false, botId: '', ilinkUserId: '', defaultTo: '', projectId: '', boundAt: 0, lastError: '' } })
  }

  async reconnect(): Promise<void> {
    await this.health({ enabled: true, lastError: '', bridgeStatus: 'connecting' })
    this.wake()
  }

  async sendTestHelp(): Promise<{ ok: boolean; error?: string }> {
    const ok = await this.sendToDefault(WECHAT_HELP)
    return ok ? { ok: true } : { ok: false, error: this.settings.get().wechat.lastError || '发送失败' }
  }

  awake(): void { this.wake() }

  async sendToDefault(text: string, targetUserId?: string): Promise<boolean> {
    if (this.disposed || text.trim().length === 0) return false
    const settings = this.settings.get().wechat
    if (!settings.enabled) return false
    const to = targetUserId !== undefined && targetUserId.length > 0 ? targetUserId : (this.state.defaultTo || settings.defaultTo)
    if (to.length === 0) return false
    return this.sendToUser(to, text, true)
  }

  private async sendToUser(userId: string, text: string, queueOnFailure: boolean): Promise<boolean> {
    const token = await this.token()
    if (token === undefined) return false
    const context = this.state.contextTokens[userId]
    try {
      const response = await fetch(`${this.baseUrl()}/ilink/bot/sendmessage`, {
        method: 'POST', headers: this.headers(token), signal: AbortSignal.timeout(20_000),
        body: JSON.stringify({ msg: { from_user_id: '', to_user_id: userId, client_id: randomUUID(), message_type: 2, message_state: 2, ...(context === undefined ? {} : { context_token: context }), item_list: [{ type: 1, text_item: { text: text.slice(0, 3500) } }] }, base_info: this.baseInfo() }),
      })
      const data = await response.json() as { ret?: number; errmsg?: string }
      if (!response.ok || (data.ret !== undefined && data.ret !== 0)) throw new Error(data.errmsg ?? `HTTP ${response.status}`)
      await this.health({ lastSendAt: Date.now(), lastError: '', bridgeStatus: 'online' })
      return true
    } catch (error) {
      this.log('warn', 'WeChat send failed', { error: (error as Error).message })
      if (queueOnFailure) {
        const duplicate = this.state.pendingSends.some((item) => item.userId === userId && item.text === text)
        if (!duplicate) {
          this.state.pendingSends = [...this.state.pendingSends, { userId, text }].slice(-20)
          await this.saveState()
        }
      }
      await this.health({ lastError: `发送失败：${(error as Error).message}`, bridgeStatus: 'degraded' })
      return false
    }
  }

  private async flushPending(userId?: string): Promise<void> {
    if (this.state.pendingSends.length === 0) return
    const remaining: Array<{ userId: string; text: string }> = []
    for (const item of this.state.pendingSends) {
      if (userId !== undefined && item.userId !== userId) { remaining.push(item); continue }
      if (this.state.contextTokens[item.userId] === undefined) { remaining.push(item); continue }
      const ok = await this.sendToUser(item.userId, item.text, false)
      if (!ok) remaining.push(item)
    }
    if (remaining.length !== this.state.pendingSends.length) {
      this.state.pendingSends = remaining
      await this.saveState()
    }
  }

  private async lifecycle(kind: 'start' | 'stop', token: string): Promise<void> {
    try {
      const response = await fetch(`${this.baseUrl()}/ilink/bot/msg/notify${kind}`, {
        method: 'POST', headers: this.headers(token), signal: AbortSignal.timeout(15_000), body: JSON.stringify({ base_info: this.baseInfo() }),
      })
      if (!response.ok) this.log('warn', `WeChat notify${kind} failed`, { status: response.status })
    } catch (error) {
      this.log('warn', `WeChat notify${kind} failed`, { error: (error as Error).message })
    }
  }

  async claim(): Promise<void> {
    if (this.disposed) return
    try {
      const owner = (await readFile(this.lockPath, 'utf8').catch(() => '')).trim()
      if (owner === String(process.pid)) { this.lockHeld = true; return }
      await writeFile(this.lockPath, String(process.pid), { mode: 0o600 })
      this.lockHeld = true
      this.notified = false
      await this.loadState()
    } catch { /* best effort */ }
  }

  private async ownerPid(): Promise<number> {
    try {
      const raw = (await readFile(this.lockPath, 'utf8')).trim()
      return Number(raw)
    } catch { return 0 }
  }

  private async ownsLock(): Promise<boolean> {
    return this.lockHeld && await this.ownerPid() === process.pid
  }

  private async acquireLock(): Promise<boolean> {
    if (this.lockHeld) return true
    const take = async (): Promise<boolean> => {
      try {
        await writeFile(this.lockPath, String(process.pid), { flag: 'wx', mode: 0o600 })
        this.lockHeld = true
        return true
      } catch {
        return false
      }
    }
    if (await take()) return true
    try {
      const raw = await readFile(this.lockPath, 'utf8')
      const pid = Number(raw.trim())
      let alive = false
      if (Number.isInteger(pid) && pid > 0 && pid !== process.pid) {
        try { process.kill(pid, 0); alive = true } catch { alive = false }
      }
      if (!alive) {
        await unlink(this.lockPath).catch(() => undefined)
        return take()
      }
    } catch { /* lock race or unreadable; retry later */ }
    return false
  }

  private async releaseLock(): Promise<void> {
    if (!this.lockHeld) return
    this.lockHeld = false
    if (await this.ownerPid() === process.pid) await unlink(this.lockPath).catch(() => undefined)
  }

  start(): void {
    if (this.disposed || this.loopStarted) return
    this.loopStarted = true
    void this.loadState().then(() => this.tick()).catch((error: unknown) => {
      this.loopStarted = false
      this.log('warn', 'WeChat bridge failed', { error: (error as Error).message })
    })
  }

  private schedule(ms: number): void {
    if (this.disposed || this.timer !== null) return
    this.timer = setTimeout(() => { this.timer = null; void this.tick() }, ms)
  }

  private wake(): void {
    if (this.disposed) return
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null }
    void this.tick()
  }

  private ticking = false

  private async tick(): Promise<void> {
    if (this.disposed || this.ticking) return
    this.ticking = true
    try { await this.tickInner() } finally { this.ticking = false }
  }

  private async tickInner(): Promise<void> {
    if (this.disposed) return
    const settings = this.settings.get().wechat
    if (!settings.enabled) { await this.releaseLock(); this.schedule(3000); return }
    if (this.lockHeld && !await this.ownsLock()) { this.lockHeld = false; await this.loadState(); this.schedule(2000); return }
    if (!this.lockHeld) {
      if (!await this.acquireLock()) { this.schedule(5000); return }
      await this.loadState()
    }
    const token = await this.token()
    if (token === undefined) { this.schedule(5000); return }
    if (!this.notified) {
      this.notified = true
      await this.lifecycle('start', token)
    }
    try {
      const response = await fetch(`${this.baseUrl()}/ilink/bot/getupdates`, {
        method: 'POST', headers: this.headers(token), signal: AbortSignal.timeout(45_000),
        body: JSON.stringify({ get_updates_buf: this.state.cursor, base_info: this.baseInfo() }),
      })
      const rawText = await response.text()
      const safeText = rawText.replace(/("(?:message_id|msg_id|seq)":)(\d{16,})/g, '$1"$2"')
      const data = JSON.parse(safeText) as { ret?: number; msgs?: WeChatMessage[]; get_updates_buf?: string; errmsg?: string }
      if (data.ret === -14) {
        await this.settings.update((current) => { current.wechat = { ...current.wechat, lastError: '微信凭据已过期，请重新扫码' } })
        this.schedule(5000)
        return
      }
      if (data.ret !== undefined && data.ret !== 0) throw new Error(data.errmsg ?? `ret ${data.ret}`)
      const receivedAt = Date.now()
      const hasMessages = (data.msgs ?? []).length > 0
      await this.health({ lastPollAt: receivedAt, ...(hasMessages ? { lastMessageAt: receivedAt } : {}), lastError: '', bridgeStatus: (this.state.contextTokens[this.state.defaultTo] ?? '') === '' ? 'awaiting_first_message' : 'online' })
      await this.flushPending()
      const nextCursor = typeof data.get_updates_buf === 'string' ? data.get_updates_buf : ''
      for (const message of data.msgs ?? []) {
        if (Number(message.message_type) === 2 || typeof message.from_user_id !== 'string') continue
        const text = (message.item_list ?? []).map((item) => typeof item.text_item === 'string' ? item.text_item : item.text_item?.text ?? item.text ?? '').join('\n').trim()
        if (text.length === 0) continue
        const userId = message.from_user_id
        const id = String(message.msg_id ?? message.message_id ?? randomUUID())
        if (this.state.processedMessageIds.includes(id)) continue
        this.state.defaultTo = userId
        if (typeof message.context_token === 'string' && message.context_token.length > 0) {
          this.state.contextTokens[userId] = message.context_token
          await this.saveState()
          await this.flushPending(userId)
        }
        if (!this.state.welcomed || this.state.helpVersion < WECHAT_HELP_VERSION) {
          const ok = await this.sendToDefault(WECHAT_HELP)
          if (ok) {
            this.state.welcomed = true
            this.state.helpVersion = WECHAT_HELP_VERSION
            await this.saveState()
          }
        }
        const outcome = this.onMessage === null ? { delivered: false } : await this.onMessage(text, id, message.context_token ?? '', userId)
        if (outcome.reply !== undefined && outcome.reply.length > 0) {
          await this.sendToDefault(outcome.reply, userId)
        } else if (!outcome.delivered) {
          await this.sendToDefault('无法路由这条消息；发送 /project 查看项目列表，发送 /help 查看指令。')
        }
      }
      this.state.processedMessageIds = [...this.state.processedMessageIds, ...(data.msgs ?? []).map((message) => String(message.msg_id ?? message.message_id ?? '')).filter((id) => id.length > 0)].slice(-200)
      if (nextCursor.length > 0) this.state.cursor = nextCursor
      await this.saveState()
      this.schedule(300)
    } catch (error) {
      this.log('warn', 'WeChat poll failed', { error: (error as Error).message })
      await this.health({ lastError: `轮询失败：${(error as Error).message}`, bridgeStatus: 'degraded' })
      this.schedule(3000)
    }
  }

  dispose(): void {
    this.disposed = true
    if (this.timer !== null) { clearTimeout(this.timer); this.timer = null }
    void this.token().then((token) => { if (token !== undefined) void this.lifecycle('stop', token) })
    void this.releaseLock()
  }
}
