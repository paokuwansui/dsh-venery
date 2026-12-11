/** Skill and MCP capability management settings. */

export type CapabilityRoleKey =
  | 'commander' | 'staff' | 'qa'
  | 'recon' | 'vuln' | 'exploit' | 'reverse' | 'privesc' | 'lateral' | 'report'

export const CAPABILITY_ROLE_KEYS: CapabilityRoleKey[] = [
  'commander', 'staff', 'qa', 'recon', 'vuln', 'exploit', 'reverse', 'privesc', 'lateral', 'report',
]

export const DEFAULT_EXCLUDED_DIRS = ['.git', 'node_modules', 'dist', 'build', '.cache', '.next', 'target', 'coverage', 'vendor', '.venv', '__pycache__']

export interface SkillDirectorySetting {
  path: string
  enabled: boolean
  recursive: boolean
  maxDepth: number
  followSymlinks: boolean
  excludeDirs: string[]
}

export interface ProgressiveSkillSettings {
  enabled: boolean
  catalogSize: number
  maxLoadedSkillsPerRun: number
  maxLoadedBytesPerRun: number
  maxSkillBytes: number
  autoIncludeUnassigned: boolean
  includeCatalogInPrompt: boolean
  showLoadedSkillsInTrace: boolean
}

export interface SkillRoutingMeta {
  roles: string[]
  actions: string[]
  assetKinds: string[]
  keywords: string[]
  priority: number
  preload: boolean
}

export interface SkillSettings {
  directories: SkillDirectorySetting[]
  assignments: Record<CapabilityRoleKey, string[]>
  progressive: ProgressiveSkillSettings
  maxFileBytes: number
  maxSkills: number
  lastScanAt: number | null
}

export interface McpServerDefinition {
  name: string
  enabled: boolean
  transport: 'stdio' | 'streamable-http'
  command: string
  args: string[]
  env: Record<string, string>
  cwd: string
  url: string
  headers: Record<string, string>
  startupTimeoutMs: number
}

export interface McpSettings {
  assignments: Record<CapabilityRoleKey, string[]>
  servers: McpServerDefinition[]
}

export interface CapabilityAiSettings {
  tier: string
  maxSkillsPerRole: number
  maxMcpPerRole: number
  mode: 'merge' | 'replace'
}

export interface CapabilitySettings {
  skills: SkillSettings
  mcp: McpSettings
  ai: CapabilityAiSettings
}

export function emptyCapabilityRoleMap(): Record<CapabilityRoleKey, string[]> {
  return Object.fromEntries(CAPABILITY_ROLE_KEYS.map((key) => [key, []])) as unknown as Record<CapabilityRoleKey, string[]>
}

export function defaultCapabilitySettings(): CapabilitySettings {
  return {
    skills: {
      directories: [],
      assignments: emptyCapabilityRoleMap(),
      maxFileBytes: 262144,
      maxSkills: 128,
      progressive: { enabled: true, catalogSize: 8, maxLoadedSkillsPerRun: 4, maxLoadedBytesPerRun: 131072, maxSkillBytes: 65536, autoIncludeUnassigned: false, includeCatalogInPrompt: true, showLoadedSkillsInTrace: true },
      lastScanAt: null,
    },
    mcp: { assignments: emptyCapabilityRoleMap(), servers: [] },
    ai: { tier: '', maxSkillsPerRole: 8, maxMcpPerRole: 4, mode: 'merge' },
  }
}

export interface SkillSummary {
  name: string
  description: string
  whenToUse: string
  modelInvocable: boolean
  userInvocable: boolean
  source: string
  path: string
  root: string
  bytes: number
  updatedAt: number
  status: 'ready'
  routing: SkillRoutingMeta
}

export interface SkillInvalidEntry {
  name: string
  path: string
  reason: string
  relativePath: string
}

export interface SkillDirectoryScan {
  path: string
  normalizedPath: string
  enabled: boolean
  recursive: boolean
  maxDepth: number
  status: 'ok' | 'missing' | 'not-directory' | 'permission-denied' | 'scan-failed' | 'no-skills'
  skillCount: number
  directoriesVisited: number
  filesInspected: number
  error: string | null
  warnings: string[]
  truncated: boolean
}

export interface SkillScanResult {
  scannedAt: number
  complete: boolean
  directories: SkillDirectoryScan[]
  skills: SkillSummary[]
  invalid: SkillInvalidEntry[]
  warnings: string[]
  truncated: boolean
  diagnostics: { totalDirectoriesVisited: number; totalFilesInspected: number; elapsedMs: number; cacheHit: boolean }
}

export interface SkillScanRequest {
  refresh?: boolean
  directories?: SkillDirectorySetting[]
  maxFileBytes?: number
  maxSkills?: number
}
