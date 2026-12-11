/** Plugin identity and default Mission goal. */

declare const __VENERY_VERSION__: string | undefined

export const PLUGIN_NAME = 'dsh-venery'
export const PLUGIN_VERSION = typeof __VENERY_VERSION__ === 'undefined' ? '0.0.0-dev' : __VENERY_VERSION__
export const DEFAULT_PROJECT_GOAL = {
  text: '取得 QA 通过的高危/严重漏洞证据',
  condition: 'verified-finding:high',
} as const
