/** Discover the DSH redteam toolkit skill pack installed beside the profile. */

import { existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DEFAULT_EXCLUDED_DIRS, type SkillDirectorySetting } from '../../shared/capability-types.js'

function profileRedteamDir(profileDir: string): string | null {
  const dir = join(profileDir, 'node_modules', 'dsh-purge', 'skills', 'redteam')
  return existsSync(dir) ? dir : null
}

/**
 * The DSH Web profile ships `dsh-purge`, whose redteam skills describe the
 * installed Kali/ProjectDiscovery tooling. Those skills are scoped to the DSH
 * main agent preset, so Venery specialists cannot see them through the DSH
 * skill service. Add the on-disk pack to Venery's own directory scan.
 */
export function discoverRedteamSkillDirectories(root: string): SkillDirectorySetting[] {
  const dshHome = process.env.DSH_HOME ?? dirname(dirname(root))
  const profilesDir = join(dshHome, 'profiles')
  if (!existsSync(profilesDir)) return []
  const dirs: string[] = []
  try {
    for (const entry of readdirSync(profilesDir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue
      const dir = profileRedteamDir(join(profilesDir, entry.name))
      if (dir !== null && !dirs.includes(dir)) dirs.push(dir)
    }
  } catch {
    return []
  }
  return dirs.map((path) => ({
    path,
    enabled: true,
    recursive: true,
    maxDepth: 8,
    followSymlinks: false,
    excludeDirs: [...DEFAULT_EXCLUDED_DIRS],
  }))
}

/** Skills shipped with the plugin itself; always available regardless of profile contents. */
export function discoverBundledSkillDirectories(): SkillDirectorySetting[] {
  const packageDir = dirname(dirname(fileURLToPath(import.meta.url)))
  const dir = join(packageDir, 'skills', 'core')
  if (!existsSync(dir)) return []
  return [{
    path: dir,
    enabled: true,
    recursive: true,
    maxDepth: 8,
    followSymlinks: false,
    excludeDirs: [...DEFAULT_EXCLUDED_DIRS],
  }]
}
