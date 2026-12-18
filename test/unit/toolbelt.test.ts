import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { detectToolbelt, renderToolbelt } from '../../src/host/agent/toolbelt.js'

describe('native toolbelt discovery', () => {
  it('discovers executables from PATH and renders available/missing tools', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-tools-'))
    try {
      await writeFile(join(dir, 'nmap'), '#!/bin/sh\n', { mode: 0o755 })
      const belt = detectToolbelt(dir)
      expect(belt.available).toContain('nmap')
      expect(belt.missing).toContain('subfinder')
      const text = renderToolbelt(belt)
      expect(text).toContain('PATH 可用')
      expect(text).toContain('nmap')
      expect(text).toContain('未在 PATH 找到')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
