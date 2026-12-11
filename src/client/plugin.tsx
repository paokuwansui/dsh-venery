/** Client plugin: sidebar panel entry + main cockpit panel + locale + styles. */

import { bindReact, h, useEffect, type ReactAPI, type ReactDOMAPI } from './react.js'
import { GLOBAL_CSS } from './styles.js'
import { NS, en, makeTranslator, zh, type Translator } from './locales.js'
import { UiStore } from './store/ui-store.js'
import { Root } from './components/Root.js'

const PANEL_ID = 'venery'

interface LocaleService {
  register(namespace: string, dictionaries: Record<string, Record<string, string>>): () => void
  bind(namespace: string): (key: string) => string
}

interface SlotsService {
  inject(slot: string, factory: () => () => void): () => void
  register(options: Record<string, unknown>, component: (props: Record<string, unknown>) => unknown): () => void
}

interface ClientContext {
  effect(setup: () => (() => void) | void): () => void
  slots: SlotsService
  locale: LocaleService
}

function VeneryIcon(): ReturnType<typeof h> {
  return h('svg', {
    viewBox: '0 0 24 24',
    width: 18,
    height: 18,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.6,
    'stroke-linecap': 'round',
    'aria-hidden': true,
    style: { display: 'block' },
  },
  h('circle', { cx: 12, cy: 12, r: 8.4, opacity: 0.45 }),
  h('circle', { cx: 12, cy: 12, r: 3.4 }),
  h('path', { d: 'M12 1.8v3.2M12 19v3.2M1.8 12h3.2M19 12h3.2' }),
  h('path', { d: 'M5 17.5c2.4-1 3-3.4 4.8-4 1.8-.6 2.4 1.4 4.4.2 1.6-1 2.2-2.8 3.8-3.6', stroke: '#fbbf24' }))
}

export function createVeneryPlugin(React: ReactAPI, ReactDOM: ReactDOMAPI): {
  inject: string[]
  apply(ctx: unknown): void
} {
  bindReact(React, ReactDOM)
  return {
    inject: ['slots', 'locale'],
    apply(rawCtx: unknown): void {
      const ctx = rawCtx as ClientContext
      let translate: Translator = makeTranslator(zh as unknown as Record<string, string>)
      const store = new UiStore()

      ctx.effect(() => {
        const style = document.createElement('style')
        style.dataset.venery = 'v2'
        style.textContent = GLOBAL_CSS
        document.head.appendChild(style)
        return () => style.remove()
      })

      ctx.effect(() => ctx.locale.register(NS, { zh, en }))

      ctx.effect(() => {
        const bound = ctx.locale.bind(NS)
        translate = (key, vars) => {
          let text = bound(key)
          if (text === key) text = makeTranslator(zh as unknown as Record<string, string>)(key)
          if (vars !== undefined) {
            for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value))
          }
          return text
        }
        return () => undefined
      })

      const RootPanel = (): unknown => h(Root, { store, t: translate })
      const Icon = (): unknown => VeneryIcon()

      ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 20,
        locale: NS,
        label: () => translate('panel.label'),
      }, Icon)))

      ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
        name: 'main',
        key: PANEL_ID,
        locale: NS,
      }, RootPanel)))

      ctx.effect(() => () => store.dispose())
      void useEffect
    },
  }
}
