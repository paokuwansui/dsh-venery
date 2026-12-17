/** DSH Host plugin entry for the Venery red-team exploration cockpit. */

import type { DshContext } from './contracts/dsh.js'
import { normalizeConfig, type PluginConfig } from './contracts/config.js'
import { createVeneryPlugin } from './plugin.js'

export const name = 'dsh-venery'

/** No service must exist before activation; the webServer is injected lazily. */
export const inject: string[] = []

export function apply(ctx: DshContext, rawConfig: unknown): void {
  const config: PluginConfig = normalizeConfig(rawConfig)
  const app = createVeneryPlugin(ctx, config)
  ctx.effect(() => () => {
    void app.dispose()
  })
  // The client half is built outside the DSH HMR watcher. Ask the client-modules
  // host to republish its artifact revision when this plugin activates, so an
  // already-open page receives the new bundle instead of a stale cached graph.
  ctx.inject(['clientModules'], (host) => {
    const clientModules = host.get('clientModules') as { rebuilt?: (id: string) => string | undefined } | undefined
    if (clientModules?.rebuilt === undefined) return
    const republish = (): void => {
      try {
        clientModules.rebuilt?.('dsh-venery')
      } catch {
        // A missing/partial client bundle must not break host activation.
      }
    }
    republish()
    const timer = setTimeout(republish, 500)
    return () => clearTimeout(timer)
  })
}

export default { name, inject, apply }
