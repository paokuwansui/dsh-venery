/** Cross-process mission lock. Prevents two Host processes writing one log. */

import { open, readFile, stat, unlink } from 'node:fs/promises'
import { hostname } from 'node:os'
import { dirname } from 'node:path'
import { ensureDir } from './util.js'
import { conflict } from '../contracts/errors.js'

interface LockBody {
  pid: number
  hostname: string
  acquiredAt: number
  token: string
}

function isProcessAlive(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'EPERM'
  }
}

export class MissionLock {
  private readonly path: string
  private readonly token: string
  private held = false

  constructor(path: string, token: string) {
    this.path = path
    this.token = token
  }

  async acquire(): Promise<void> {
    await ensureDir(dirname(this.path))
    const body: LockBody = { pid: process.pid, hostname: hostname(), acquiredAt: Date.now(), token: this.token }
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const handle = await open(this.path, 'wx')
        try {
          await handle.writeFile(JSON.stringify(body), 'utf8')
          await handle.sync()
        } finally {
          await handle.close()
        }
        this.held = true
        return
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
        const existing = await this.readExisting()
        if (existing === null) {
          const info = await stat(this.path).catch(() => undefined)
          if (info !== undefined && Date.now() - info.mtimeMs < 30_000) throw conflict('Mission 锁文件损坏，拒绝抢占')
          await unlink(this.path).catch(() => undefined)
          continue
        }
        if (existing.hostname === hostname()) {
          if (isProcessAlive(existing.pid)) throw conflict('该 Mission 已被另一个进程锁定', { pid: existing.pid })
        } else if (Date.now() - existing.acquiredAt < 10 * 60_000) {
          throw conflict('Mission 被其他主机锁定', { host: existing.hostname, pid: existing.pid })
        }
        await unlink(this.path).catch(() => undefined)
      }
    }
    throw conflict('无法获取 Mission 锁')
  }

  private async readExisting(): Promise<LockBody | null> {
    try {
      const raw = await readFile(this.path, 'utf8')
      const parsed: unknown = JSON.parse(raw)
      if (typeof parsed !== 'object' || parsed === null) return null
      const body = parsed as Partial<LockBody>
      if (typeof body.pid !== 'number' || !Number.isInteger(body.pid) || body.pid <= 0) return null
      if (typeof body.hostname !== 'string' || body.hostname.length === 0) return null
      if (typeof body.acquiredAt !== 'number' || !Number.isFinite(body.acquiredAt)) return null
      if (typeof body.token !== 'string' || body.token.length === 0) return null
      return body as LockBody
    } catch {
      return null
    }
  }

  /** Verify this instance still owns the on-disk lock token. */
  async assertHeld(): Promise<void> {
    if (!this.held) throw conflict('Mission 锁未持有')
    const existing = await this.readExisting()
    if (existing === null || existing.token !== this.token) throw conflict('Mission 锁已丢失或被替换')
  }

  async release(): Promise<void> {
    if (!this.held) return
    this.held = false
    const existing = await this.readExisting()
    if (existing !== null && existing.token !== this.token) return
    await unlink(this.path).catch(() => undefined)
  }
}
