/** Plaintext local tool/API secrets, written to the plugin root and injected into commands as env vars. */

import { chmod } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Clock } from '../contracts/ids.js'
import { VeneryError } from '../contracts/errors.js'
import { ensureDir, readTextIfExists, writeFileAtomic } from './util.js'

export const SECRET_NAME_PATTERN = /^[A-Z][A-Z0-9_]{0,63}$/
export const SECRET_VALUE_MAX = 200_000
export const SECRET_DESCRIPTION_MAX = 300
const RESERVED_NAMES = new Set([
  'PATH', 'HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'TMPDIR', 'TEMP', 'USER', 'LOGNAME', 'SHELL',
  'DSH_HOME', 'VENERY_SAFE_ENV', 'VENERY_TASK_ID', 'VENERY_MISSION_ID', 'NODE_OPTIONS', 'LD_PRELOAD',
])

interface SecretRecord {
  value: string
  description: string
  updatedAt: number
}

interface SecretFile {
  version: 1
  items: Record<string, SecretRecord>
}

export interface SecretSummary {
  name: string
  description: string
  masked: string
  updatedAt: number
}

function mask(value: string): string {
  const tail = value.length > 4 ? value.slice(-4) : ''
  return tail.length > 0 ? `••••${tail}` : '••••'
}

function validateName(name: string): string {
  const normalized = name.trim().toUpperCase()
  if (!SECRET_NAME_PATTERN.test(normalized)) {
    throw new VeneryError('VALIDATION', '密钥名必须是大写字母开头，只能包含大写字母、数字和下划线（例如 FOFA_KEY、GITHUB_TOKEN）')
  }
  if (RESERVED_NAMES.has(normalized)) {
    throw new VeneryError('VALIDATION', `密钥名 ${normalized} 是系统保留环境变量，不能覆盖`)
  }
  return normalized
}

export class SecretStore {
  private readonly path: string
  private readonly clock: Clock
  private items = new Map<string, SecretRecord>()
  private loaded = false

  constructor(root: string, clock: Clock) {
    this.path = join(root, 'secrets.json')
    this.clock = clock
  }

  get filePath(): string {
    return this.path
  }

  async load(): Promise<void> {
    if (this.loaded) return
    await ensureDir(dirname(this.path))
    const raw = await readTextIfExists(this.path)
    if (raw === null || raw.trim().length === 0) {
      this.loaded = true
      return
    }
    let parsed: SecretFile
    try {
      parsed = JSON.parse(raw) as SecretFile
    } catch {
      throw new VeneryError('SCHEMA_INCOMPATIBLE', 'secrets.json 损坏，拒绝静默重置本机密钥')
    }
    if (parsed.version !== 1 || typeof parsed.items !== 'object' || parsed.items === null || Array.isArray(parsed.items)) {
      throw new VeneryError('SCHEMA_INCOMPATIBLE', 'secrets.json 版本或结构不兼容')
    }
    const items = new Map<string, SecretRecord>()
    for (const [rawName, record] of Object.entries(parsed.items)) {
      const name = validateName(rawName)
      if (typeof record?.value !== 'string' || record.value.length === 0) continue
      items.set(name, {
        value: record.value,
        description: typeof record.description === 'string' ? record.description.slice(0, SECRET_DESCRIPTION_MAX) : '',
        updatedAt: typeof record.updatedAt === 'number' ? record.updatedAt : 0,
      })
    }
    this.items = items
    this.loaded = true
  }

  list(): SecretSummary[] {
    return [...this.items.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([name, record]) => ({
      name,
      description: record.description,
      masked: mask(record.value),
      updatedAt: record.updatedAt,
    }))
  }

  names(): string[] {
    return [...this.items.keys()].sort((a, b) => a.localeCompare(b))
  }

  has(name: string): boolean {
    return this.items.has(name.trim().toUpperCase())
  }

  get(name: string): string | undefined {
    return this.items.get(name.trim().toUpperCase())?.value
  }

  env(): Record<string, string> {
    return Object.fromEntries([...this.items.entries()].map(([name, record]) => [name, record.value]))
  }

  async set(name: string, value: string, description = ''): Promise<void> {
    const normalized = validateName(name)
    if (value.length === 0) throw new VeneryError('VALIDATION', `密钥 ${normalized} 的值不能为空`)
    if (value.length > SECRET_VALUE_MAX) throw new VeneryError('VALIDATION', `密钥 ${normalized} 的值过长`)
    this.items.set(normalized, {
      value,
      description: description.trim().slice(0, SECRET_DESCRIPTION_MAX),
      updatedAt: this.clock.now(),
    })
    await this.persist()
  }

  async remove(name: string): Promise<boolean> {
    const normalized = name.trim().toUpperCase()
    if (!this.items.has(normalized)) return false
    this.items.delete(normalized)
    await this.persist()
    return true
  }

  private async persist(): Promise<void> {
    const payload: SecretFile = {
      version: 1,
      items: Object.fromEntries([...this.items.entries()].sort(([a], [b]) => a.localeCompare(b))),
    }
    await ensureDir(dirname(this.path))
    await writeFileAtomic(this.path, JSON.stringify(payload, null, 2))
    try {
      await chmod(this.path, 0o600)
    } catch {
      // Best-effort on platforms without POSIX modes.
    }
  }
}
