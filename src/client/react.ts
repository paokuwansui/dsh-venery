/**
 * Runtime binding to the React instance supplied by the DSH module loader.
 *
 * Source code never value-imports React: `createClientPlugin(React, ReactDOM)`
 * binds it once, and `h`/`Fragment`/hooks delegate at call time.
 */

import type * as ReactNS from 'react'
import type * as ReactDOMNS from 'react-dom'
import type { ReactElement } from 'react'

export type ReactAPI = typeof ReactNS
export type ReactDOMAPI = typeof ReactDOMNS

let bound: ReactAPI | null = null
let boundDom: ReactDOMAPI | null = null

export function bindReact(react: ReactAPI, reactDom: ReactDOMAPI): void {
  bound = react
  boundDom = reactDom
}

function api(): ReactAPI {
  if (bound === null) throw new Error('React 尚未绑定；createClientPlugin 必须先执行')
  return bound
}

export function baseComponent(): typeof ReactNS.Component {
  return api().Component
}

export function dom(): ReactDOMAPI {
  if (boundDom === null) throw new Error('ReactDOM 尚未绑定；createClientPlugin 必须先执行')
  return boundDom
}

/** Fragment placeholder resolved to the real React Fragment inside `h`. */
export const Fragment = Symbol.for('dsh-venery.fragment')

export function h<P>(type: (props: P) => unknown, props: P, ...children: unknown[]): ReactElement
export function h(type: string | symbol | object, props?: Record<string, unknown> | null, ...children: unknown[]): ReactElement
export function h(type: unknown, props?: Record<string, unknown> | null, ...children: unknown[]): ReactElement {
  const resolved = type === Fragment ? api().Fragment : type
  const create = api().createElement as unknown as (component: unknown, properties: unknown, ...kids: unknown[]) => ReactElement
  return create(resolved, props ?? null, ...children)
}

export function useState<T>(initial: T | (() => T)): [T, (next: T | ((previous: T) => T)) => void] {
  return api().useState(initial) as [T, (next: T | ((previous: T) => T)) => void]
}

export function useEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
  api().useEffect(effect, deps as never)
}

export function useLayoutEffect(effect: () => void | (() => void), deps?: readonly unknown[]): void {
  api().useLayoutEffect(effect, deps as never)
}

export function useMemo<T>(factory: () => T, deps: readonly unknown[]): T {
  return api().useMemo(factory, deps as never)
}

export function useCallback<T extends (...args: never[]) => unknown>(callback: T, deps: readonly unknown[]): T {
  return api().useCallback(callback, deps as never) as T
}

export function useRef<T>(initial: T | null): { current: T | null } {
  return api().useRef(initial) as { current: T | null }
}

export function useSyncExternalStore<T>(subscribe: (listener: () => void) => () => void, getSnapshot: () => T): T {
  return api().useSyncExternalStore(subscribe, getSnapshot)
}

export function useId(): string {
  return api().useId()
}

export function createPortal(children: unknown, container: Element): unknown {
  return dom().createPortal(children as never, container)
}
