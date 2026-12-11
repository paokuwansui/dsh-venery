/** Filesystem primitives: canonical JSON, checksums, and durable atomic writes. */

import { createHash } from 'node:crypto'
import { open, readFile, rename, mkdir, unlink, access } from 'node:fs/promises'
import { dirname } from 'node:path'

/** Deterministic JSON: object keys sorted recursively, array order preserved. */
export function stableStringify(value: unknown): string {
  return JSON.stringify(canonicalize(value))
}

function canonicalize(value: unknown): unknown {
  if (value === null || typeof value !== 'object') return value
  if (Array.isArray(value)) return value.map((item) => canonicalize(item))
  const source = value as Record<string, unknown>
  const output: Record<string, unknown> = {}
  for (const key of Object.keys(source).sort()) {
    const item = source[key]
    if (item === undefined) continue
    output[key] = canonicalize(item)
  }
  return output
}

export function sha256Hex(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex')
}

export async function ensureDir(path: string): Promise<void> {
  await mkdir(path, { recursive: true })
}

export async function pathExists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch {
    return false
  }
}

/** Write `data` to `path` through a same-directory temporary file plus fsync. */
export async function writeFileAtomic(path: string, data: string): Promise<void> {
  await ensureDir(dirname(path))
  const temp = `${path}.tmp-${process.pid}-${Date.now()}`
  const handle = await open(temp, 'w')
  try {
    await handle.writeFile(data, 'utf8')
    await handle.sync()
  } finally {
    await handle.close()
  }
  await rename(temp, path)
  await fsyncDirectory(dirname(path))
}

export async function fsyncDirectory(path: string): Promise<void> {
  try {
    const handle = await open(path, 'r')
    try {
      await handle.sync()
    } finally {
      await handle.close()
    }
  } catch {
    // Directory fsync is unavailable on some platforms; the file fsync above is the durable write.
  }
}

export async function appendLineDurable(path: string, line: string): Promise<void> {
  const handle = await open(path, 'a')
  try {
    await handle.writeFile(line, 'utf8')
    await handle.sync()
  } finally {
    await handle.close()
  }
}

export async function readTextIfExists(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}

export async function removeIfExists(path: string): Promise<void> {
  try {
    await unlink(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}
