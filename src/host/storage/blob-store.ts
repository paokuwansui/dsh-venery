/** Command output and artifact blobs. Only relative, whitelisted paths are exposed. */

import { appendFile, lstat, open, readFile, realpath } from 'node:fs/promises'
import { join, resolve, sep } from 'node:path'
import { createHash } from 'node:crypto'
import type { MissionPaths } from './mission-store.js'
import { ensureDir } from './util.js'
import { isSafeBlobPath } from '../domain/queries.js'
import { VeneryError } from '../contracts/errors.js'

export interface BlobWriteResult {
  path: string
  sha256: string
  bytes: number
}

export type BlobDir = 'commands' | 'browser' | 'artifacts' | 'runs'

export class BlobStore {
  private readonly paths: MissionPaths

  constructor(paths: MissionPaths) {
    this.paths = paths
  }

  private dirOf(subdir: BlobDir): string {
    if (subdir === 'commands') return this.paths.commands
    if (subdir === 'browser') return this.paths.browser
    if (subdir === 'runs') return this.paths.runs
    return this.paths.artifacts
  }

  async write(subdir: BlobDir, name: string, data: string | Uint8Array): Promise<BlobWriteResult> {
    if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new VeneryError('VALIDATION', '非法 blob 文件名')
    await ensureDir(this.dirOf(subdir))
    const relative = `${subdir}/${name}`
    const absolute = join(this.dirOf(subdir), name)
    const buffer = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data)
    const handle = await open(absolute, 'w')
    try {
      await handle.writeFile(buffer)
      await handle.sync()
    } finally {
      await handle.close()
    }
    return {
      path: relative,
      sha256: createHash('sha256').update(buffer).digest('hex'),
      bytes: buffer.byteLength,
    }
  }

  async append(subdir: BlobDir, name: string, data: string): Promise<{ path: string; bytes: number }> {
    if (!/^[A-Za-z0-9._-]+$/.test(name)) throw new VeneryError('VALIDATION', '非法 blob 文件名')
    await ensureDir(this.dirOf(subdir))
    const absolute = join(this.dirOf(subdir), name)
    await appendFile(absolute, data, 'utf8')
    return { path: `${subdir}/${name}`, bytes: Buffer.byteLength(data, 'utf8') }
  }

  async stat(relative: string): Promise<{ bytes: number; exists: boolean }> {
    const absolute = this.resolveSafe(relative)
    try {
      const info = await lstat(absolute)
      if (info.isSymbolicLink()) return { bytes: 0, exists: false }
      return { bytes: info.size, exists: true }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { bytes: 0, exists: false }
      throw error
    }
  }

  /**
   * Resolve a caller-supplied relative blob path inside the mission blob root.
   * Rejects traversal, absolute paths, unknown directories, and symlink escape.
   */
  resolveSafe(relative: string): string {
    if (!isSafeBlobPath(relative)) throw new VeneryError('FORBIDDEN', '非法 blob 路径')
    const blobsRoot = resolve(this.paths.blobs)
    const absolute = resolve(blobsRoot, relative)
    if (!absolute.startsWith(`${blobsRoot}${sep}`) && absolute !== blobsRoot) {
      throw new VeneryError('FORBIDDEN', 'blob 路径越界')
    }
    return absolute
  }

  async read(relative: string): Promise<Buffer> {
    const absolute = this.resolveSafe(relative)
    try {
      const info = await lstat(absolute)
      if (info.isSymbolicLink()) throw new VeneryError('FORBIDDEN', '拒绝读取符号链接 blob')
      const [real, rootReal] = await Promise.all([realpath(absolute), realpath(this.paths.blobs)])
      if (!real.startsWith(`${rootReal}${sep}`)) throw new VeneryError('FORBIDDEN', 'blob 真实路径越界')
      return await readFile(real)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        throw new VeneryError('NOT_FOUND', 'blob 不存在')
      }
      throw error
    }
  }
}
