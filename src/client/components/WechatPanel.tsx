import { h, useEffect, useRef, useState } from '../react.js'
import type { ReactNode } from 'react'
import type { ConfigView, UiStore } from '../store/ui-store.js'
import type { Translator } from '../locales.js'
import { Button, Field, SectionTitle, TextInput } from './ui.js'

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (value: boolean) => void }): ReactNode {
  return h('label', { className: 'v-check' }, h('input', { type: 'checkbox', checked, onChange: (event: { target: { checked: boolean } }) => onChange(event.target.checked) }), label)
}

export function WechatPanel({ config, store, t }: { config: ConfigView; store: UiStore; t: Translator }): ReactNode {
  const wechat = (config as { wechat?: { enabled?: boolean; baseUrl?: string; botId?: string; ilinkUserId?: string; defaultTo?: string; projectId?: string; lastError?: string; boundAt?: number; bridgeStatus?: string; lastPollAt?: number; lastMessageAt?: number; lastSendAt?: number; helpDeliveredAt?: number } }).wechat ?? {}
  const [qr, setQr] = useState<{ qrcode: string; image: string } | null>(null)
  useEffect(() => {
    const timer = window.setInterval(() => { void store.loadConfig() }, 30_000)
    return () => window.clearInterval(timer)
  }, [store])
  const [status, setStatus] = useState('')
  const [pin, setPin] = useState('')
  const [needPin, setNeedPin] = useState(false)
  const [busy, setBusy] = useState(false)
  const [baseUrl, setBaseUrl] = useState(String(wechat.baseUrl ?? 'https://ilinkai.weixin.qq.com'))
  const [baseUrlDirty, setBaseUrlDirty] = useState(false)
  const pinRef = useRef(pin)
  useEffect(() => { pinRef.current = pin }, [pin])
  useEffect(() => {
    if (!baseUrlDirty) setBaseUrl(String(wechat.baseUrl ?? 'https://ilinkai.weixin.qq.com'))
  }, [wechat.baseUrl, baseUrlDirty])
  useEffect(() => {
    if (qr === null) return
    let cancelled = false
    let timer: number | undefined
    const poll = async (): Promise<void> => {
      if (cancelled) return
      setBusy(true)
      const result = await store.pollWechatLogin(qr.qrcode, pinRef.current ?? "")
      if (cancelled) return
      setBusy(false)
      if (result === null) { timer = window.setTimeout(() => { void poll() }, 3000); return }
      setStatus(result.message ?? result.status)
      if (result.bound === true) { setQr(null); setStatus('已绑定，消息会转发给当前项目总指挥'); return }
      if (result.needVerifyCode === true) setNeedPin(true)
      if (result.status === 'expired' || result.status === 'verify_code_blocked') { setQr(null); return }
      timer = window.setTimeout(() => { void poll() }, 2500)
    }
    timer = window.setTimeout(() => { void poll() }, 1200)
    return () => { cancelled = true; if (timer !== undefined) window.clearTimeout(timer) }
  }, [qr, store])
  const start = (): void => {
    setBusy(true); setStatus(''); setNeedPin(false); setPin('')
    void store.startWechatLogin().then((result) => { if (result !== null) setQr(result); else setStatus('无法获取二维码') }).finally(() => setBusy(false))
  }
  const fields = h('div', { className: 'v-form-grid' },
    h(Field, { label: '桥接状态' }, h('span', { className: 'v-muted' }, wechat.bridgeStatus === 'online' ? '在线' : wechat.bridgeStatus === 'awaiting_first_message' ? '等待首条消息' : wechat.bridgeStatus === 'degraded' ? '连接异常' : wechat.bridgeStatus === 'connecting' ? '连接中' : wechat.bridgeStatus === 'binding' ? '扫码绑定中' : wechat.bridgeStatus === 'disabled' ? '已禁用' : '未绑定')),
    h(Field, { label: '最近轮询' }, h('span', { className: 'v-muted' }, String(wechat.lastPollAt ? new Date(wechat.lastPollAt).toLocaleString() : '—'))),
    h(Field, { label: '最近收消息' }, h('span', { className: 'v-muted' }, String(wechat.lastMessageAt ? new Date(wechat.lastMessageAt).toLocaleString() : '—'))),
    h(Field, { label: '最近发消息' }, h('span', { className: 'v-muted' }, String(wechat.lastSendAt ? new Date(wechat.lastSendAt).toLocaleString() : '—'))),
    h(Field, { label: '绑定状态' }, h('div', { className: 'v-inline' }, h('span', { className: 'v-badge', 'data-tone': wechat.enabled === true ? 'success' : 'neutral' }, wechat.enabled === true ? '已启用' : '未启用'), h('span', { className: 'v-muted' }, wechat.botId ? `Bot ${wechat.botId}` : '未绑定'))),
    h(Field, { label: '默认接收人' }, h('span', { className: 'v-muted' }, wechat.defaultTo || '扫码后自动写入')),
    h(Field, { label: '微信当前项目' }, h('span', { className: 'v-muted' }, wechat.projectId || '未选择；可在微信发送 /project 选择')),
    h(Field, { label: 'ClawBot Base URL' }, h(TextInput, { value: baseUrl, onChange: (value) => { setBaseUrlDirty(true); setBaseUrl(value) }, ariaLabel: 'ClawBot Base URL' })),
    h(Field, { label: '保存 Base URL' }, h(Button, { label: '保存', size: 'sm', onClick: () => { setBaseUrlDirty(false); void store.saveConfig({ wechat: { ...wechat, baseUrl: baseUrl.trim() || 'https://ilinkai.weixin.qq.com' } }) } })))
  const qrBlock = qr === null ? null : h('div', { className: 'v-wechat-qr' },
    needPin ? h('div', { className: 'v-warning-box' }, '手机微信显示了验证数字，请在下面输入后等待确认。') : null,
    needPin ? h(Field, { label: '微信验证数字' }, h(TextInput, { value: pin, onChange: setPin, ariaLabel: '微信验证数字' })) : null,
    h('img', { src: /^data:image\//i.test(qr.image) ? qr.image : `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(qr.image)}`, alt: '微信 ClawBot 绑定二维码', className: 'v-wechat-qr-img' }),
    h('a', { href: qr.image, target: '_blank', rel: 'noreferrer', className: 'v-wechat-link' }, '二维码不显示？打开微信绑定页'),
    h('p', { className: 'v-muted' }, '微信 → 我 → 设置 → 插件 → 扫描二维码 / 按提示确认。'),
    h('p', { className: 'v-muted' }, status || '等待扫码…'))
  return h('div', null,
    h('p', { className: 'v-muted' }, '把微信 ClawBot 对接到总指挥。绑定后，微信里发的消息会进入微信当前项目的总指挥；可直接在微信发送 /help 查看指令，发送 /create 项目名 授权范围 创建项目，或发送 /project 选择已有项目。总指挥回复会回到微信。'),
    fields,
    h(Check, { label: '启用微信 ClawBot 消息桥接', checked: wechat.enabled === true, onChange: (value) => { void store.saveConfig({ wechat: { ...wechat, enabled: value } }) } }),
    wechat.lastError ? h('div', { className: 'v-warning-box' }, String(wechat.lastError)) : null,
    h(SectionTitle, { text: '扫码绑定' }),
    h('div', { className: 'v-inline' },
      h(Button, { label: busy && qr !== null ? '轮询中…' : '获取绑定二维码', variant: 'primary', loading: busy && qr !== null, onClick: start }),
      h(Button, { label: '解除绑定', variant: 'danger', disabled: wechat.enabled !== true && !wechat.botId, onClick: () => { if (!window.confirm('解除微信 ClawBot 绑定？')) return; void store.logoutWechat() } }),
      h(Button, { label: '重新连接', onClick: () => { void store.reconnectWechat() } }),
      h(Button, { label: '发送测试帮助', onClick: () => { void store.testWechatHelp() } })),
    qrBlock,
    h('p', { className: 'v-muted' }, '消息会发送给当前选中的项目。若没有项目处于打开状态，微信会收到“请先打开项目”的提示。'))
}
