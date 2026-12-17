/** Filesystem skill discovery: one level, frontmatter validation, stable priority. */
import { readFile, readdir, realpath, stat } from 'node:fs/promises'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { homedir } from 'node:os'
import { DEFAULT_EXCLUDED_DIRS, type SkillDirectorySetting as DirectorySetting } from '../../shared/capability-types.js'
import type {
  SkillDirectoryScan, SkillDirectorySetting, SkillInvalidEntry, SkillScanResult, SkillSummary,
} from '../../shared/capability-types.js'

const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

interface ParsedSkill {
  name: string
  description: string
  whenToUse: string
  modelInvocable: boolean
  userInvocable: boolean
  metadata: Record<string, string>
  routing: { roles: string[]; actions: string[]; assetKinds: string[]; keywords: string[]; priority: number; preload: boolean }
  body: string
}

function parseScalar(raw: string): string | boolean {
  const value = raw.trim().replace(/^['"]|['"]$/g, '')
  if (/^(true|yes|on|1)$/i.test(value)) return true
  if (/^(false|no|off|0)$/i.test(value)) return false
  return value
}

export function parseSkillFile(text: string): ParsedSkill {
  text = text.replace(/^\uFEFF/, '')
  if (!text.startsWith('---')) throw new Error('缺少 frontmatter')
  const end = text.indexOf('\n---', 3)
  if (end < 0) throw new Error('frontmatter 未闭合')
  const head = text.slice(3, end).replace(/^\r?\n/, '')
  const body = text.slice(end + 4).replace(/^\r?\n/, '')
  const lines = head.split(/\r?\n/)
  const values: Record<string, string | boolean> = {}
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index] ?? ''
    if (line.trim().length === 0 || line.startsWith(' ') || line.startsWith('\t')) continue
    const match = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line)
    if (match === null) continue
    const key = match[1] ?? ''
    let value = match[2] ?? ''
    if (value === '|' || value === '>') {
      const parts: string[] = []
      while (index + 1 < lines.length && /^\s+/.test(lines[index + 1] ?? '')) {
        index++
        parts.push((lines[index] ?? '').replace(/^\s+/, ''))
      }
      value = parts.join(value === '|' ? '\n' : ' ')
    }
    values[key] = parseScalar(value)
  }
  const name = String(values.name ?? '').trim()
  const description = String(values.description ?? '').trim()
  if (!NAME_RE.test(name)) throw new Error('name 必须为 kebab-case')
  if (description.length === 0) throw new Error('缺少 description 字段')
  const list = (value: string | boolean | undefined): string[] => String(value ?? '').replace(/[\[\]]/g, '').split(',').map((item) => item.trim()).filter(Boolean)
  return {
    name, description, body,
    routing: {
      roles: list(values.roles ?? values.role), actions: list(values.actions), assetKinds: list(values.assetKinds), keywords: list(values.keywords),
      priority: Math.max(0, Math.min(100, Number(values.priority) || 50)), preload: values.preload === true,
    },
    whenToUse: String(values.whenToUse ?? '').trim(),
    modelInvocable: values['disable-model-invocation'] !== true,
    userInvocable: values['user-invocable'] !== false,
    metadata: Object.fromEntries(Object.entries(values).filter(([key]) => !['name', 'description', 'whenToUse', 'disable-model-invocation', 'user-invocable'].includes(key)).map(([key, value]) => [key, String(value)])),
  }
}

async function insideRoot(root: string, target: string): Promise<boolean> {
  try {
    const [realRoot, realTarget] = await Promise.all([realpath(root), realpath(target)])
    const rel = relative(realRoot, realTarget)
    return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
  } catch {
    return false
  }
}

export function normalizeDirectoryPath(input: string): string {
  let value = input.trim()
  if (value.startsWith('~/')) value = join(homedir(), value.slice(2))
  return resolve(value).replace(/[/\\]+$/, '') || '/'
}

function isExcluded(name: string, excludes: string[]): boolean {
  return excludes.some((item) => item.toLowerCase() === name.toLowerCase())
}

export async function scanSkills(
  directories: SkillDirectorySetting[],
  limits: { maxFileBytes: number; maxSkills: number; maxDirectories?: number },
  now = Date.now(),
): Promise<SkillScanResult> {
  const started = Date.now()
  const MAX_DIRECTORIES = Math.max(50, Math.min(20000, limits.maxDirectories ?? 2000))
  let totalDirectoriesVisited = 0
  const result: SkillScanResult = {
    scannedAt: now, complete: true, directories: [], skills: [], invalid: [], warnings: [], truncated: false,
    diagnostics: { totalDirectoriesVisited: 0, totalFilesInspected: 0, elapsedMs: 0, cacheHit: false },
  }
  const seenNames = new Set<string>()
  const seenRoots = new Set<string>()
  for (const directory of directories.slice(0, 20)) {
    const normalizedPath = normalizeDirectoryPath(directory.path)
    const row: SkillDirectoryScan = {
      path: directory.path, normalizedPath, enabled: directory.enabled, recursive: directory.recursive !== false,
      maxDepth: Math.max(1, Math.min(32, directory.maxDepth ?? 8)), status: 'ok', skillCount: 0,
      directoriesVisited: 0, filesInspected: 0, error: null, warnings: [], truncated: false,
    }
    result.directories.push(row)
    if (!directory.enabled) continue
    if (row.path.trim().length === 0 || !isAbsolute(normalizedPath) || row.path.includes('\0')) {
      row.status = 'missing'; row.error = '必须是绝对路径'; result.complete = false; continue
    }
    if (seenRoots.has(normalizedPath)) { row.warnings.push('重复目录，已跳过'); continue }
    seenRoots.add(normalizedPath)
    let rootReal: string
    try {
      const info = await stat(normalizedPath)
      if (!info.isDirectory()) { row.status = 'not-directory'; row.error = '路径不是目录'; result.complete = false; continue }
      rootReal = await realpath(normalizedPath)
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      row.status = code === 'EACCES' ? 'permission-denied' : 'missing'
      row.error = (error as Error).message
      result.complete = false
      continue
    }
    const excludes = directory.excludeDirs.length > 0 ? directory.excludeDirs : DEFAULT_EXCLUDED_DIRS
    const visited = new Set<string>()
    const queue: Array<{ path: string; depth: number }> = [{ path: rootReal, depth: 0 }]
    while (queue.length > 0) {
      if (totalDirectoriesVisited >= MAX_DIRECTORIES) { result.truncated = true; row.truncated = true; result.complete = false; row.warnings.push(`达到最大目录数 ${MAX_DIRECTORIES}，已停止扫描`); break }
      if (seenNames.size >= limits.maxSkills) {
        result.truncated = true; row.truncated = true; result.complete = false
        result.warnings.push(`达到最大技能数 ${limits.maxSkills}`)
        break
      }
      const current = queue.shift()
      if (current === undefined) break
      if (!row.recursive && current.depth > 0) continue
      if (current.depth > row.maxDepth) {
        row.warnings.push(`达到最大递归深度 ${row.maxDepth}：${current.path}`)
        continue
      }
      let realCurrent: string
      try { realCurrent = await realpath(current.path) } catch { continue }
      if (visited.has(realCurrent)) continue
      if (!(await insideRoot(rootReal, realCurrent))) {
        row.warnings.push(`符号链接越出目录：${current.path}`)
        continue
      }
      visited.add(realCurrent)
      row.directoriesVisited++
      totalDirectoriesVisited++
      let entries
      try { entries = await readdir(current.path, { withFileTypes: true }) } catch (error) {
        const message = (error as Error).message
        if (current.depth === 0) { row.status = (error as NodeJS.ErrnoException).code === 'EACCES' ? 'permission-denied' : 'scan-failed'; row.error = message; result.complete = false }
        else row.warnings.push(`无法读取子目录 ${current.path}：${message}`)
        continue
      }
      entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0)
      const packageEntry = entries.find((entry) => entry.isFile() && entry.name.toLowerCase() === 'skill.md')
      if (packageEntry !== undefined) {
        row.filesInspected++
        await readSkillFile(join(current.path, packageEntry.name), rootReal, row, result, limits, seenNames)
        continue
      }
      for (const entry of entries) {
        const full = join(current.path, entry.name)
        let file = entry.isFile()
        if (entry.isSymbolicLink()) {
          if (!directory.followSymlinks) continue
          try { file = (await stat(full)).isFile() } catch { continue }
          if (!(await insideRoot(rootReal, await realpath(full)))) { row.warnings.push(`符号链接越出目录：${full}`); continue }
        }
        if (!file || !entry.name.toLowerCase().endsWith('.md')) continue
        row.filesInspected++
        await readSkillFile(full, rootReal, row, result, limits, seenNames)
      }
      if (!row.recursive) continue
      for (const entry of entries) {
        if (entry.name.startsWith('.') && entry.name !== '.') { if (isExcluded(entry.name, excludes)) continue }
        if (isExcluded(entry.name, excludes)) continue
        if (entry.isDirectory()) { queue.push({ path: join(current.path, entry.name), depth: current.depth + 1 }); continue }
        if (entry.isSymbolicLink() && directory.followSymlinks) {
          try { if ((await stat(join(current.path, entry.name))).isDirectory()) queue.push({ path: join(current.path, entry.name), depth: current.depth + 1 }) } catch { /* ignored */ }
        }
      }
    }
    if (row.skillCount === 0 && row.status === 'ok') row.status = 'no-skills'
    result.diagnostics.totalDirectoriesVisited += row.directoriesVisited
    result.diagnostics.totalFilesInspected += row.filesInspected
  }
  result.diagnostics.elapsedMs = Date.now() - started
  return result
}

async function readSkillFile(
  filePath: string,
  rootReal: string,
  row: SkillDirectoryScan,
  result: SkillScanResult,
  limits: { maxFileBytes: number; maxSkills: number },
  seenNames: Set<string>,
): Promise<void> {
  if (seenNames.size >= limits.maxSkills) {
    result.truncated = true
    row.truncated = true
    result.complete = false
    return
  }
  const relativePath = relative(rootReal, filePath) || filePath
  try {
    const real = await realpath(filePath)
    if (!(await insideRoot(rootReal, real))) { result.invalid.push({ name: relativePath, path: filePath, relativePath, reason: '符号链接越出技能目录' }); return }
    const info = await stat(real)
    if (info.size > limits.maxFileBytes) { result.invalid.push({ name: relativePath, path: real, relativePath, reason: `文件超过 ${limits.maxFileBytes} 字节` }); return }
    const text = await readFile(real, 'utf8')
    const parsed = parseSkillFile(text)
    if (seenNames.has(parsed.name)) return
    seenNames.add(parsed.name)
    result.skills.push({
      name: parsed.name, description: parsed.description, whenToUse: parsed.whenToUse,
      modelInvocable: parsed.modelInvocable, userInvocable: parsed.userInvocable,
      source: 'venery-directory', path: real, root: rootReal,
      bytes: info.size, updatedAt: Math.round(info.mtimeMs), status: 'ready',
      routing: parsed.routing,
    })
    row.skillCount++
  } catch (error) {
    result.invalid.push({ name: relativePath, path: filePath, relativePath, reason: (error as Error).message })
  }
}
