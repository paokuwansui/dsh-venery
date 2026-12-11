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
}

export default { name, inject, apply }
