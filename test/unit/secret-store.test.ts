import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FakeClock } from '../../src/host/contracts/ids.js'
import { SecretStore } from '../../src/host/storage/secret-store.js'

describe('plaintext local secret store', () => {
  it('persists values to secrets.json, masks listings, and reloads them', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-secrets-'))
    try {
      const store = new SecretStore(dir, new FakeClock())
      await store.load()
      await store.set('FOFA_KEY', 'fofa-secret-value-1234', 'FOFA API Key')
      await store.set('GITHUB_TOKEN', 'ghp_secret_value_5678', 'GitHub token')
      expect(store.env()).toEqual({ FOFA_KEY: 'fofa-secret-value-1234', GITHUB_TOKEN: 'ghp_secret_value_5678' })
      expect(store.get('fofa_key')).toBe('fofa-secret-value-1234')
      expect(store.names()).toEqual(['FOFA_KEY', 'GITHUB_TOKEN'])
      const listed = store.list()
      expect(listed.find((row) => row.name === 'FOFA_KEY')?.masked).toBe('••••1234')
      expect(JSON.stringify(listed)).not.toContain('fofa-secret-value-1234')
      const raw = await readFile(join(dir, 'secrets.json'), 'utf8')
      expect(raw).toContain('fofa-secret-value-1234')

      const reloaded = new SecretStore(dir, new FakeClock())
      await reloaded.load()
      expect(reloaded.get('GITHUB_TOKEN')).toBe('ghp_secret_value_5678')
      await reloaded.remove('GITHUB_TOKEN')
      expect(reloaded.has('GITHUB_TOKEN')).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('rejects invalid or reserved environment names', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-secrets-'))
    try {
      const store = new SecretStore(dir, new FakeClock())
      await store.load()
      await expect(store.set('bad-name', 'x')).rejects.toThrow()
      await expect(store.set('PATH', 'x')).rejects.toThrow()
      await expect(store.set('FOFA_KEY', '')).rejects.toThrow()
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
