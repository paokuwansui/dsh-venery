/** Runtime environment and capability manifest shared by host, tools, and UI. */

import type { EpochMs } from './entities.js'

export type ExecutionBackendKind = 'host' | 'dsh-sandbox' | 'docker'

export type EnvironmentToolKind = 'bundled' | 'native' | 'installed' | 'generated' | 'control'

export interface EnvironmentControlPlane {
  os: string
  arch: string
  shell: string
  dshVersion: string
  pluginVersion: string
  commandMode: string
  cwd: string
  /** Non-loopback host interface addresses, formatted as address/prefix. */
  network: string[]
  insideContainer: boolean
}

export interface EnvironmentSandbox {
  engine: string
  image: string
  containerId: string
  containerName: string
  network: string
  toolLayerVersion: string
  status: 'none' | 'ready' | 'starting' | 'failed'
  detail: string
  createdAt: EpochMs
}

export interface EnvironmentTool {
  id: string
  name: string
  kind: EnvironmentToolKind
  capabilityIds: string[]
  path: string
  version: string
  source: string
  status: 'available' | 'missing' | 'installing' | 'failed'
  managed: boolean
  sandbox: boolean
  installedByTaskId: string | null
  notes: string
  lastProbeAt: EpochMs
}

export interface EnvironmentSkill {
  name: string
  source: string
  description: string
  path: string
  available: boolean
  reason: string
  requiresCapabilities: string[]
}

export interface EnvironmentCapability {
  id: string
  label: string
  role: string
  status: 'available' | 'fallback' | 'unavailable'
  providers: string[]
  missing: string[]
  skills: string[]
}

export interface EnvironmentInstallPolicy {
  allowToolInstall: boolean
  allowToolAuthoring: boolean
  allowHostInstall: boolean
  executionBackend: 'auto' | 'host' | 'docker'
}

export interface EnvironmentGap {
  capability: string
  reason: string
  suggestion: string
}

export interface EnvironmentManifest {
  schemaVersion: 1
  version: number
  projectId: string
  missionId: string
  taskId: string | null
  initialized: boolean
  backend: ExecutionBackendKind
  backendSource: string
  controlPlane: EnvironmentControlPlane
  sandbox: EnvironmentSandbox | null
  tools: EnvironmentTool[]
  skills: EnvironmentSkill[]
  capabilities: EnvironmentCapability[]
  installPolicy: EnvironmentInstallPolicy
  gaps: EnvironmentGap[]
  warnings: string[]
  memoryId: string | null
  createdAt: EpochMs
  updatedAt: EpochMs
}

export interface EnvironmentSummary {
  initialized: boolean
  backend: ExecutionBackendKind
  os: string
  toolsAvailable: number
  toolsMissing: number
  capabilities: Array<{ id: string; label: string; status: EnvironmentCapability['status']; providers: string[] }>
  capabilitiesUnavailable: string[]
  installPolicy: EnvironmentInstallPolicy
  sandbox: string
  updatedAt: EpochMs
}
