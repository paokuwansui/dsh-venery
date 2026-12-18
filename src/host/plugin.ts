/** Plugin assembly: registry, settings, project manager, HTTP gateway. */

import type { DshContext, DshWebServer } from './contracts/dsh.js'
import type { PluginConfig } from './contracts/config.js'
import { SystemClock, CryptoIdGenerator } from './contracts/ids.js'
import { ProjectRegistry } from './storage/project-registry.js'
import { SettingsStore } from './storage/settings-store.js'
import { ProjectManager } from './project-manager.js'
import { HttpGateway } from './http/gateway.js'
import { PLUGIN_NAME } from './constants.js'
import { asAppError, VeneryError } from './contracts/errors.js'
import { registerVenerySkillProvider } from './skills/skill-provider.js'
import { discoverBundledSkillDirectories, discoverRedteamSkillDirectories } from './skills/skill-directories.js'
import { applyMcpRegistry, disposeMcpRegistry } from './skills/mcp-registry.js'
import { WeChatBridge } from './wechat/wechat-bridge.js'

export interface VeneryPlugin {
  dispose(): Promise<void>
  manager: ProjectManager
  gateway: HttpGateway
}

export function createVeneryPlugin(ctx: DshContext, config: PluginConfig): VeneryPlugin {
  const clock = new SystemClock()
  const ids = new CryptoIdGenerator()
  const registry = new ProjectRegistry(config.root, clock, ids)
  const settings = new SettingsStore(config.root, clock)
  const log = (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>): void => {
    const logger = ctx.logger
    const line = `[${PLUGIN_NAME}] ${message}`
    if (level === 'error') logger.error(line, detail ?? {})
    else if (level === 'warn') logger.warn(line, detail ?? {})
    else logger.info(line, detail ?? {})
  }
  const wechat = new WeChatBridge({ ...(ctx === undefined ? {} : { ctx }), settings, log })
  const manager = new ProjectManager({ ctx, config, clock, ids, registry, settings, log, wechat })
  wechat.setMessageHandler((text, messageId, _contextToken, userId) => manager.handleWeChatMessage(text, messageId, userId))
  let initFailure: Error | null = null
  // Attach the rejection handler immediately; an unhandled rejection can terminate the Host.
  const ready = manager.init().catch((error: unknown) => {
    initFailure = error instanceof Error ? error : new Error(String(error))
    log('error', 'venery initialization failed', { error: asAppError(error).message })
  })
  void ready.then(async () => {
    if (initFailure === null) {
      const discovered = [...discoverBundledSkillDirectories(), ...discoverRedteamSkillDirectories(config.root)]
      if (discovered.length > 0) {
        try {
          await settings.update((current) => {
            const directories = current.capability.skills.directories
            for (const directory of discovered) {
              if (!directories.some((row) => row.path === directory.path)) directories.push(directory)
            }
          })
        } catch (error) {
          log('warn', 'redteam skill directory discovery failed', { error: asAppError(error).message })
        }
      }
    }
    const result = await applyMcpRegistry(ctx, settings, manager.secrets)
    if (!result.ok) log('warn', 'MCP startup registration incomplete', { errors: result.errors })
  })
  const gateway = new HttpGateway({
    manager,
    config,
    clock,
    ids,
    ready,
    log,
    failure: () => (initFailure === null ? null : new VeneryError('INTERNAL', `插件初始化失败：${initFailure.message}`)),
  })
  const disposers: Array<() => void> = []
  try {
    const skills = ctx.get('skills') as { registerProvider?: (create: (control: { signal: AbortSignal; invalidate: () => void }) => unknown) => () => void } | undefined
    if (skills?.registerProvider !== undefined) {
      disposers.push(registerVenerySkillProvider(skills as never, settings))
      log('info', 'venery-directory skill provider registered')
    } else {
      log('warn', 'DSH skills service unavailable; skills are injected directly at run time')
    }
  } catch (error) {
    log('warn', 'DSH skills service unavailable', { error: asAppError(error).message })
  }
  const offRoutes = ctx.inject(['webServer', 'connection'], (host) => {
    try {
      const webServer = host.get('webServer') as DshWebServer | undefined
      if (webServer === undefined) return
      disposers.push(gateway.register(webServer))
    } catch (error) {
      log('error', 'venery route registration failed', { error: asAppError(error).message })
    }
  })
  return {
    manager,
    gateway,
    async dispose(): Promise<void> {
      try {
        offRoutes()
      } catch {
        // Already unwound by the host.
      }
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          // Route already removed.
        }
      }
      disposeMcpRegistry()
      wechat.dispose()
      await manager.disposeAll()
      await ready.catch(() => undefined)
    },
  }
}
