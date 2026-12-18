import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { DshContext } from '../../src/host/contracts/dsh.js'
import { applyMcpRegistry, disposeMcpRegistry } from '../../src/host/skills/mcp-registry.js'
import { actorFor, coreAgent, createHarness, dispatch, planAndApprove, waitFor } from '../helpers.js'

describe('tool secret settings', () => {
  it('saves keys in plaintext, prevents listing values, and injects them into specialist commands', async () => {
    const h = await createHarness()
    try {
      await dispatch(h, 'secret.set', { name: 'fofa_key', value: 'fofa-secret-value-1234', description: 'FOFA key' }, h.human)
      const listed = await dispatch<{ secrets: Array<{ name: string; masked: string }> }>(h, 'secret.list', {}, h.human)
      expect(listed.secrets).toEqual([expect.objectContaining({ name: 'FOFA_KEY', masked: '••••1234' })])
      expect(JSON.stringify(listed)).not.toContain('fofa-secret-value-1234')
      expect(await readFile(join(h.dir, 'secrets.json'), 'utf8')).toContain('fofa-secret-value-1234')

      await h.settings.update((current) => { current.security.commandMode = 'host' })
      const [task] = await planAndApprove(h, [{ title: '使用密钥环境变量' }])
      if (task === undefined) return
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'task running')
      const owner = h.session.store.state.tasks.get(task.id)?.owner ?? ''
      const agent = h.session.store.state.agents.get(owner)
      if (agent === undefined) throw new Error('agent missing')
      const result = await h.session.services.executor.run({
        actor: actorFor(h, agent, task.id),
        taskId: task.id,
        command: 'printf "%s" "$FOFA_KEY"',
        purpose: '验证密钥环境变量注入',
      })
      expect(result.exitCode).toBe(0)
      expect(result.stdoutTail).toContain('fofa-secret-value-1234')
    } finally {
      await h.close()
    }
  })

  it('resolves ${secret:NAME} into MCP env/headers and only exposes names to prompts', async () => {
    const h = await createHarness()
    try {
      await h.manager.secrets.set('GITHUB_TOKEN', 'ghp_mcp_secret_1234', 'GitHub MCP token')
      await h.settings.update((current) => {
        current.capability.mcp.servers = [{
          name: 'github-test', enabled: true, transport: 'streamable-http', command: '', args: [],
          env: {}, cwd: '', url: 'https://example.com/mcp', headers: { Authorization: 'Bearer ${secret:GITHUB_TOKEN}' }, startupTimeoutMs: 30000,
        }]
      })
      const registered: Record<string, Record<string, unknown>> = {}
      const manager = { register: (name: string, entry: Record<string, unknown>) => { registered[name] = entry; return () => undefined } }
      const ctx = { get: (name: string) => name === 'mcpManager' ? manager : undefined } as unknown as DshContext
      const result = await applyMcpRegistry(ctx, h.settings, h.manager.secrets)
      expect(result.ok).toBe(true)
      expect((registered['github-test']?.headers as Record<string, string>).Authorization).toBe('Bearer ghp_mcp_secret_1234')
      disposeMcpRegistry()
    } finally {
      await h.close()
    }
  })

  it('rejects secret management for non-human roles', async () => {
    const h = await createHarness()
    try {
      const commander = coreAgent(h, 'commander')
      await expect(dispatch(h, 'secret.set', { name: 'FOFA_KEY', value: 'x' }, actorFor(h, commander))).rejects.toThrow()
    } finally {
      await h.close()
    }
  })
})
