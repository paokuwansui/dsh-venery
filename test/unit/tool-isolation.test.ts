import { describe, expect, it } from 'vitest'
import { restrictToVeneryTools } from '../../src/host/agent/adapter.js'
import type { DshTools } from '../../src/host/contracts/dsh.js'

function fakeTools(globals: string[]): { tools: DshTools; denied: string[]; guard: (name: string) => unknown } {
  const denied: string[] = []
  let guard: (execution: { name: string }) => unknown = () => undefined
  const tools = {
    register: () => () => undefined,
    restrict: (filter: { deny?: readonly string[] }) => { denied.push(...(filter.deny ?? [])); return () => undefined },
    getAll: () => globals.map((name) => ({ name })),
    guard: (next: (execution: { name: string }) => unknown) => { guard = next; return () => undefined },
  } as unknown as DshTools
  return { tools, denied, guard: (name: string) => guard({ name }) }
}

describe('agent tool isolation', () => {
  it('denies every known global tool by its real name', () => {
    const { tools, denied } = fakeTools(['bash', 'write', 'read', 'web_fetch', 'venery_run_command'])
    restrictToVeneryTools(tools)
    expect(denied.sort()).toEqual(['bash', 'read', 'web_fetch', 'write'])
  })

  it('refuses any non-venery tool at execution time', () => {
    const { tools, guard } = fakeTools(['bash'])
    restrictToVeneryTools(tools)
    expect(guard('bash')).toContain('不在狩猎白名单')
    expect(guard('venery_run_command')).toBeUndefined()
  })

  it('surfaces a restrict failure instead of swallowing it', () => {
    const tools = {
      register: () => () => undefined,
      restrict: () => { throw new Error('unknown global tool') },
      getAll: () => [{ name: 'bash' }],
      guard: () => () => undefined,
    } as unknown as DshTools
    expect(() => restrictToVeneryTools(tools)).toThrowError(/unknown global tool/)
  })
})
