/** Plugin-lifetime MCP registrations; settings are re-applied on startup and config save. */
import type { DshContext } from '../contracts/dsh.js'
import type { SettingsStore } from '../storage/settings-store.js'
import type { SecretStore } from '../storage/secret-store.js'

interface ManagerLike { register?: (name: string, entry: Record<string, unknown>) => () => void; list?: () => unknown[] }
const registrations = new Map<string, () => void>()

export async function applyMcpRegistry(ctx: DshContext | undefined, settings: SettingsStore, secrets?: SecretStore): Promise<{ ok: boolean; errors: string[]; registered: string[] }> {
  const manager = ctx?.get('mcpManager') as ManagerLike | undefined
  if (manager?.register === undefined) return { ok: false, errors: ['当前 DSH 环境没有启用 mcp-manager 服务'], registered: [] }
  for (const dispose of registrations.values()) { try { dispose() } catch { /* already gone */ } }
  registrations.clear()
  const errors: string[] = []
  const expand = (value: string, missing: Set<string>): string => value.replace(/\$\{secret:([A-Z][A-Z0-9_]{0,63})\}/g, (_match, name: string) => {
    const resolved = secrets?.get(name)
    if (resolved === undefined) {
      missing.add(name)
      return ''
    }
    return resolved
  })
  for (const definition of settings.get().capability?.mcp.servers ?? []) {
    if (!definition.enabled) continue
    try {
      const missing = new Set<string>()
      const env = Object.fromEntries(Object.entries(definition.env).map(([key, value]) => [key, expand(value, missing)]))
      const headers = Object.fromEntries(Object.entries(definition.headers).map(([key, value]) => [key, expand(value, missing)]))
      if (missing.size > 0) {
        errors.push(`${definition.name}: 缺少密钥 ${[...missing].sort().join('、')}`)
        continue
      }
      const dispose = manager.register(definition.name, {
        transport: definition.transport,
        ...(definition.transport === 'stdio'
          ? { command: definition.command, args: definition.args, env, cwd: definition.cwd }
          : { url: definition.url, headers }),
        startupTimeoutMs: definition.startupTimeoutMs,
      })
      registrations.set(definition.name, dispose)
    } catch (error) { errors.push(`${definition.name}: ${(error as Error).message}`) }
  }
  return { ok: errors.length === 0, errors, registered: [...registrations.keys()] }
}

export function disposeMcpRegistry(): void {
  for (const dispose of registrations.values()) { try { dispose() } catch { /* already gone */ } }
  registrations.clear()
}
