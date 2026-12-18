/** Runtime environment probe and global declaration. */

import { execFile } from 'node:child_process'
import { existsSync } from 'node:fs'
import { platform, arch, release, networkInterfaces } from 'node:os'
import { promisify } from 'node:util'
import type { Actor, Memory, Task } from '../../shared/entities.js'
import type { DshSkillSummary, DshSkills } from '../contracts/dsh.js'
import { redactSecrets } from '../integration/redact.js'
import { scanSkills } from '../skills/skill-catalog.js'
import { detectToolbelt, TOOL_CANDIDATES } from '../agent/toolbelt.js'
import { CAPABILITY_CATALOG, capabilityGaps, detectCapabilities } from '../environment/capability-catalog.js'
import type {
  EnvironmentCapability, EnvironmentGap, EnvironmentManifest, EnvironmentSkill, EnvironmentSummary, EnvironmentTool,
} from '../../shared/environment.js'
import type { ServiceEnv } from './types.js'
import { obj, oneOf, str, stringArray } from '../validation/v.js'
import { PLUGIN_VERSION } from '../constants.js'
import { conflict, forbidden } from '../contracts/errors.js'
import { isEnvironmentBootstrapTask, requireMission } from '../domain/queries.js'
import { makeTask } from './task-factory.js'
import {
  ENVIRONMENT_TASK_ACCEPTANCE, ENVIRONMENT_TASK_GOAL, ENVIRONMENT_TASK_PROMPT, ENVIRONMENT_TASK_TITLE,
} from '../domain/environment-task.js'

const runFile = promisify(execFile)

async function dockerProbe(): Promise<{ available: boolean; version: string; images: string[] }> {
  try {
    const { stdout } = await runFile('docker', ['version', '--format', '{{.Server.Version}}'], { timeout: 4000 })
    const version = stdout.trim()
    if (version.length === 0) return { available: false, version: '', images: [] }
    let images: string[] = []
    try {
      const listed = await runFile('docker', ['images', '--format', '{{.Repository}}:{{.Tag}}'], { timeout: 4000 })
      images = listed.stdout.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 40)
    } catch {
      images = []
    }
    return { available: true, version, images }
  } catch {
    return { available: false, version: '', images: [] }
  }
}

async function dockerExec(args: string[], timeout = 60_000): Promise<string> {
  const { stdout } = await runFile('docker', args, { timeout, maxBuffer: 4 * 1024 * 1024 })
  return stdout
}

function insideContainer(): boolean {
  return existsSync('/.dockerenv') || existsSync('/run/.containerenv')
}

function envSummary(manifest: EnvironmentManifest): EnvironmentSummary {
  return {
    initialized: manifest.initialized,
    backend: manifest.backend,
    os: `${manifest.controlPlane.os}/${manifest.controlPlane.arch}`,
    toolsAvailable: manifest.tools.filter((tool) => tool.status === 'available').length,
    toolsMissing: manifest.tools.filter((tool) => tool.status === 'missing').length,
    capabilities: manifest.capabilities.map((capability) => ({
      id: capability.id, label: capability.label, status: capability.status, providers: capability.providers,
    })),
    capabilitiesUnavailable: manifest.capabilities.filter((capability) => capability.status === 'unavailable').map((capability) => capability.id),
    installPolicy: manifest.installPolicy,
    sandbox: manifest.sandbox === null ? 'none' : `${manifest.sandbox.engine}:${manifest.sandbox.containerName || manifest.sandbox.image}`,
    updatedAt: manifest.updatedAt,
  }
}

function renderDeclaration(manifest: EnvironmentManifest): string {
  const tools = manifest.tools.filter((tool) => tool.status === 'available').map((tool) => tool.name)
  const capabilities = manifest.capabilities.map((capability) =>
    `${capability.id}=${capability.status}${capability.providers.length > 0 ? `(${capability.providers.join('/')})` : ''}`).join('; ')
  const skills = manifest.skills.filter((skill) => skill.available).map((skill) => skill.name)
  return [
    `执行后端：${manifest.backend}；控制面：${manifest.controlPlane.os}/${manifest.controlPlane.arch}；网络：${manifest.controlPlane.network.join('、') || '无'}；容器：${manifest.controlPlane.insideContainer ? '是' : '否'}`,
    `沙箱：${manifest.sandbox === null ? '无' : `${manifest.sandbox.engine} ${manifest.sandbox.image} ${manifest.sandbox.containerName}`}`,
    `可用工具：${tools.join('、') || '无'}`,
    `能力：${capabilities}`,
    `技能：${skills.join('、') || '仅内置核心'}`,
    `安装策略：allowToolInstall=${String(manifest.installPolicy.allowToolInstall)} allowToolAuthoring=${String(manifest.installPolicy.allowToolAuthoring)} allowHostInstall=${String(manifest.installPolicy.allowHostInstall)} backend=${manifest.installPolicy.executionBackend}`,
    `缺口：${manifest.gaps.map((gap) => gap.capability).join('、') || '无'}`,
  ].join('\n')
}

export class EnvironmentService {
  private readonly env: ServiceEnv
  constructor(env: ServiceEnv) { this.env = env }

  async probe(taskId: string | null = null): Promise<EnvironmentManifest> {
    const settings = this.env.settings.get()
    const previous = this.env.store.state.environment
    const toolbelt = detectToolbelt()
    let available = new Set(toolbelt.available)
    const docker = await dockerProbe()
    const setting = settings.environment.executionBackend
    const hostCapabilities = detectCapabilities(available)
    const hostUsable = hostCapabilities.some((capability) => capability.status !== 'unavailable')
    let backend: EnvironmentManifest['backend']
    let backendSource: string
    if (setting === 'docker') {
      backend = docker.available ? 'docker' : 'host'
      backendSource = docker.available ? 'setting:docker' : 'setting:docker-unavailable'
    } else if (setting === 'host') {
      backend = 'host'
      backendSource = 'setting:host'
    } else if (insideContainer() && docker.available) {
      backend = 'docker'
      backendSource = 'auto:container-docker'
    } else if (!hostUsable && docker.available) {
      backend = 'docker'
      backendSource = 'auto:no-host-tools'
    } else {
      backend = 'host'
      backendSource = 'auto:host'
    }

    const warnings: string[] = []
    const sandboxReady = backend === 'docker' && previous?.sandbox?.status === 'ready' && previous.sandbox.containerId.length > 0
    if (sandboxReady) {
      try {
        const shell = `for t in ${TOOL_CANDIDATES.join(' ')}; do command -v "$t" >/dev/null 2>&1 && echo "$t"; done`
        const output = await dockerExec(['exec', previous?.sandbox?.containerId ?? '', 'sh', '-lc', shell])
        available = new Set(output.split('\n').map((line) => line.trim()).filter(Boolean))
      } catch {
        warnings.push('无法在 Docker 沙箱内探测工具；保留 host 工具清单，请检查沙箱')
      }
    }
    available.add('venery_browser')
    const capabilities = detectCapabilities(available)
    const gaps = capabilityGaps(capabilities)
    if (setting === 'docker' && !docker.available) warnings.push('请求 Docker 后端，但 Docker daemon 不可用，已回退到 host')
    if (backend === 'docker') {
      const requestedImage = settings.environment.dockerImage.trim() || 'kalilinux/kali-rolling'
      const imagePresent = docker.images.some((item) => item === requestedImage || item === `${requestedImage}:latest`)
      if (!imagePresent) warnings.push(`Docker 基础镜像不存在：${requestedImage}；允许安装时将尝试 pull，空环境可改为本地可用的镜像`)
    }
    if (backend === 'docker' && previous?.sandbox === undefined) warnings.push('Docker 后端尚未创建任务沙箱，请运行 venery_environment_prepare')
    if (!docker.available) warnings.push('Docker 不可用；纯沙箱环境无法自动创建任务沙箱')

    // Skills: directly scanned directories plus DSH's own catalog. The plugin adds bundled core and dsh-purge to directories at startup.
    const skillMap = new Map<string, EnvironmentSkill>()
    try {
      const scan = await scanSkills(settings.capability.skills.directories, {
        maxFileBytes: settings.capability.skills.maxFileBytes,
        maxSkills: settings.capability.skills.maxSkills,
      })
      for (const skill of scan.skills) {
        skillMap.set(skill.name, {
          name: skill.name, source: skill.source || 'venery-directory', description: skill.description,
          path: skill.path, available: true, reason: '', requiresCapabilities: [],
        })
      }
    } catch {
      warnings.push('技能目录扫描失败；仍可使用内置核心技能')
    }
    const dshSkills = this.env.ctx?.get('skills') as DshSkills | undefined
    if (dshSkills !== undefined) {
      try {
        const rows: readonly DshSkillSummary[] = await dshSkills.list()
        for (const skill of rows) {
          if (skillMap.has(skill.name)) continue
          skillMap.set(skill.name, {
            name: skill.name, source: skill.provider ?? 'dsh', description: skill.description,
            path: skill.path ?? '', available: skill.invocation.modelInvocable, reason: skill.invocation.modelInvocable ? '' : 'model-invocable=false', requiresCapabilities: [],
          })
        }
      } catch {
        warnings.push('DSH 技能服务不可用；使用本地核心技能')
      }
    }
    const skills = [...skillMap.values()].sort((a, b) => a.name.localeCompare(b.name))

    const capabilityIdsByTool = new Map<string, string[]>()
    for (const definition of CAPABILITY_CATALOG) {
      for (const provider of definition.providers) {
        const list = capabilityIdsByTool.get(provider)
        if (list === undefined) capabilityIdsByTool.set(provider, [definition.id])
        else list.push(definition.id)
      }
    }
    const tools: EnvironmentTool[] = []
    for (const name of [...available].sort()) {
      tools.push({
        id: `tool:${name}`, name, kind: name === 'venery_browser' ? 'bundled' : 'native',
        capabilityIds: capabilityIdsByTool.get(name) ?? [], path: name, version: '',
        source: name === 'venery_browser' ? 'venery' : 'PATH', status: 'available',
        managed: false, sandbox: backend === 'docker', installedByTaskId: null, notes: '',
        lastProbeAt: this.env.clock.now(),
      })
    }
    for (const name of toolbelt.missing) {
      if (name === 'venery_browser') continue
      tools.push({
        id: `tool:${name}`, name, kind: 'native', capabilityIds: capabilityIdsByTool.get(name) ?? [],
        path: '', version: '', source: 'PATH', status: 'missing', managed: false,
        sandbox: backend === 'docker', installedByTaskId: null, notes: '',
        lastProbeAt: this.env.clock.now(),
      })
    }

    const now = this.env.clock.now()
    const manifest: EnvironmentManifest = {
      schemaVersion: 1,
      version: (previous?.version ?? 0) + 1,
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      taskId,
      initialized: true,
      backend,
      backendSource,
      controlPlane: {
        os: `${platform()} ${release()}`,
        arch: arch(),
        shell: process.env.SHELL ?? 'unknown',
        dshVersion: process.env.DSH_VERSION ?? 'unknown',
        pluginVersion: PLUGIN_VERSION,
        commandMode: settings.security.commandMode,
        cwd: process.cwd(),
        network: Object.entries(networkInterfaces()).flatMap(([name, addresses]) =>
          (addresses ?? []).filter((address) => !address.internal && address.family === 'IPv4').map((address) => `${name}:${address.address}${address.cidr === null ? '' : `/${address.cidr.split('/')[1] ?? ''}`}`)).slice(0, 20),
        insideContainer: insideContainer(),
      },
      sandbox: previous?.sandbox ?? (backend === 'docker' ? {
        engine: 'docker', image: settings.environment.dockerImage, containerId: '', containerName: '',
        network: settings.environment.dockerNetwork, toolLayerVersion: '', status: 'none', detail: '尚未创建', createdAt: now,
      } : null),
      tools,
      skills,
      capabilities,
      installPolicy: {
        allowToolInstall: settings.environment.allowToolInstall,
        allowToolAuthoring: settings.environment.allowToolAuthoring,
        allowHostInstall: settings.environment.allowHostInstall,
        executionBackend: settings.environment.executionBackend,
      },
      gaps,
      warnings,
      memoryId: previous?.memoryId ?? null,
      createdAt: previous?.createdAt ?? now,
      updatedAt: now,
    }
    return manifest
  }

  async prepareDocker(actor: Actor, taskId: string | null = null): Promise<EnvironmentManifest> {
    const settings = this.env.settings.get()
    if (settings.environment.executionBackend === 'host') throw conflict('当前配置为 host 执行后端，不需要 Docker 沙箱')
    const probe = await dockerProbe()
    if (!probe.available) throw conflict('Docker daemon 不可用，无法创建任务沙箱')
    const image = settings.environment.dockerImage.trim() || 'kalilinux/kali-rolling'
    let imageExists = false
    try {
      await dockerExec(['image', 'inspect', image], 20_000)
      imageExists = true
    } catch {
      imageExists = false
    }
    if (!imageExists) {
      if (!settings.environment.allowToolInstall) throw conflict(`Docker 基础镜像不存在且 allowToolInstall=false：${image}`)
      await runFile('docker', ['pull', image], { timeout: 600_000, maxBuffer: 8 * 1024 * 1024 })
    }
    const name = `venery-${this.env.store.projectId.replace(/[^a-zA-Z0-9_.-]/g, '-').slice(0, 28)}-${this.env.store.missionId.replace(/[^a-zA-Z0-9_.-]/g, '-').slice(0, 20)}`
    const exists = await dockerExec(['inspect', '-f', '{{.State.Running}}', name], 20_000).then(() => true).catch(() => false)
    if (exists) {
      const running = await dockerExec(['inspect', '-f', '{{.State.Running}}', name], 20_000).catch(() => 'false')
      if (running.trim() !== 'true') await dockerExec(['start', name], 60_000)
    } else {
      await dockerExec([
        'run', '-d', '--name', name, '--network', settings.environment.dockerNetwork || 'bridge',
        '-v', `${this.env.store.paths.work}:/work`, '-w', '/work', image, 'sleep', 'infinity',
      ], 120_000)
    }
    const containerId = (await dockerExec(['inspect', '-f', '{{.Id}}', name], 20_000)).trim()
    const manifest = await this.probe(taskId)
    manifest.backend = 'docker'
    manifest.backendSource = 'setting:docker'
    manifest.sandbox = {
      engine: 'docker', image, containerId, containerName: name,
      network: settings.environment.dockerNetwork || 'bridge', toolLayerVersion: image,
      status: 'ready', detail: `container ${name}`, createdAt: this.env.clock.now(),
    }
    manifest.warnings = manifest.warnings.filter((warning) => !warning.includes('尚未创建任务沙箱'))
    manifest.version = (this.env.store.state.environment?.version ?? manifest.version) + 1
    manifest.updatedAt = this.env.clock.now()
    return manifest
  }

  async declare(actor: Actor, taskId: string | null = null): Promise<{ manifest: EnvironmentManifest; memory: Memory }> {
    const manifest = await this.probe(taskId)
    const now = this.env.clock.now()
    const memory: Memory = {
      id: this.env.ids.memory(),
      title: '全局环境声明',
      content: redactSecrets(renderDeclaration(manifest)),
      tags: ['environment', 'tools', 'skills', 'sandbox'],
      scope: 'project',
      source: 'venery:environment',
      confidence: 0.95,
      projectId: this.env.store.projectId,
      createdAt: now,
      updatedAt: now,
      expiresAt: null,
      author: actor.name,
    }
    manifest.memoryId = memory.id
    return { manifest, memory }
  }

  async registerTool(input: {
    name: string
    kind: 'installed' | 'generated'
    capabilityIds: string[]
    path: string
    version: string
    notes: string
    sandbox: boolean
  }, actor: Actor, taskId: string | null = null): Promise<EnvironmentManifest> {
    const policy = this.env.settings.get().environment
    if (input.kind === 'installed' && !policy.allowToolInstall) throw conflict('allowToolInstall=false：不能登记新安装的工具')
    if (input.kind === 'generated' && !policy.allowToolAuthoring) throw conflict('allowToolAuthoring=false：不能登记生成的工具')
    const manifest = await this.probe(taskId)
    const now = this.env.clock.now()
    const existingIndex = manifest.tools.findIndex((tool) => tool.name === input.name)
    const entry: EnvironmentTool = {
      id: `tool:${input.name}`,
      name: input.name,
      kind: input.kind,
      capabilityIds: input.capabilityIds,
      path: input.path,
      version: input.version,
      source: input.kind === 'generated' ? 'generated' : 'installed',
      status: 'available',
      managed: true,
      sandbox: input.sandbox,
      installedByTaskId: taskId,
      notes: input.notes,
      lastProbeAt: now,
    }
    if (existingIndex >= 0) manifest.tools[existingIndex] = entry
    else manifest.tools.push(entry)
    // Recompute capabilities: a registered provider can satisfy a capability even
    // when it lives in a mission-local tool directory instead of PATH.
    const available = new Set(manifest.tools.filter((tool) => tool.status === 'available').map((tool) => tool.name))
    manifest.capabilities = detectCapabilities(available)
    manifest.gaps = capabilityGaps(manifest.capabilities)
    manifest.version += 1
    manifest.updatedAt = now
    manifest.memoryId = this.env.store.state.environment?.memoryId ?? null
    return manifest
  }

  summary(): EnvironmentSummary | null {
    const manifest = this.env.store.state.environment
    return manifest === null ? null : envSummary(manifest)
  }

  register(): void {
    this.env.bus.register({
      op: 'environment.taskStart', capability: 'environment.write', write: true, schema: obj({}),
      execute: async (ctx) => {
        if (ctx.actor.kind !== 'commander') throw forbidden('只有总指挥可以在人类确认后启动环境初始化任务')
        const state = this.env.store.state
        const mission = requireMission(state)
        if (mission.status !== 'bootstrapping') throw conflict('当前 Mission 已不在环境初始化阶段')
        const existing = [...state.tasks.values()]
          .find((task) => isEnvironmentBootstrapTask(state, task) && task.status !== 'canceled' && task.status !== 'failed')
        if (existing !== undefined) throw conflict('环境初始化任务已存在', { taskId: existing.id })
        const task: Task = makeTask({
          id: this.env.ids.task(),
          missionId: mission.id,
          planId: null,
          title: ENVIRONMENT_TASK_TITLE,
          goal: ENVIRONMENT_TASK_GOAL,
          acceptance: ENVIRONMENT_TASK_ACCEPTANCE,
          role: 'recon',
          dependsOn: [],
          assetIds: [],
          status: 'approved',
          explorationEdgeId: null,
          agent: { name: '环境专员', prompt: ENVIRONMENT_TASK_PROMPT, skills: ['venery-core-environment'], mcp: [], tier: '', systemRole: 'environment' },
          priority: 100,
          budget: {
            maxSteps: this.env.settings.get().agents.maxStepsPerSpecialist,
            maxMinutes: this.env.settings.get().agents.maxMinutesPerSpecialist,
            maxCommands: this.env.settings.get().agents.maxCommandsPerSpecialist,
            maxTokens: this.env.settings.get().agents.maxTokensPerSpecialist,
          },
          createdBy: 'environment',
          reworkOf: null,
          reworkDepth: 0,
          automationDepth: 0,
          ruleId: null,
          now: ctx.now,
        })
        return {
          data: { taskId: task.id, title: task.title, status: 'ready' as const },
          events: [
            { type: 'task.created', payload: { task }, actor: ctx.actor },
            { type: 'task.ready', payload: { taskId: task.id }, actor: ctx.actor },
          ],
        }
      },
    })
    this.env.bus.register({
      op: 'environment.probe', capability: 'environment.write', write: true, schema: obj({}),
      execute: async (ctx) => {
        const taskId = this.env.store.state.tasks.size > 0
          ? [...this.env.store.state.tasks.values()].find((task) => task.createdBy === 'environment' && ['running', 'review'].includes(task.status))?.id ?? null
          : null
        const manifest = await this.probe(taskId)
        return { data: manifest, events: [{ type: 'environment.updated', payload: { environment: manifest }, actor: ctx.actor }] }
      },
    })
    this.env.bus.register({
      op: 'environment.get', capability: 'environment.read', write: false, schema: obj({}),
      execute: async () => ({ data: this.env.store.state.environment, events: [] }),
    })
    this.env.bus.register({
      op: 'environment.prepare', capability: 'environment.write', write: true, schema: obj({}),
      execute: async (ctx) => {
        const task = [...this.env.store.state.tasks.values()].find((candidate) => candidate.createdBy === 'environment' && ['running', 'review'].includes(candidate.status))
        const manifest = await this.prepareDocker(ctx.actor, task?.id ?? null)
        return { data: manifest, events: [{ type: 'environment.updated', payload: { environment: manifest }, actor: ctx.actor }] }
      },
    })
    this.env.bus.register({
      op: 'environment.registerTool', capability: 'environment.write', write: true,
      schema: obj({
        name: str({ min: 1, max: 80 }),
        kind: oneOf(['installed', 'generated'] as const),
        capabilityIds: stringArray({ max: 20 }).default([]),
        path: str({ max: 500 }).default(''),
        version: str({ max: 80 }).default(''),
        notes: str({ max: 1000 }).default(''),
      }),
      execute: async (ctx) => {
        const task = [...this.env.store.state.tasks.values()].find((candidate) => candidate.createdBy === 'environment' && ['running', 'review'].includes(candidate.status))
        const manifest = await this.registerTool({
          name: ctx.payload.name,
          kind: ctx.payload.kind,
          capabilityIds: ctx.payload.capabilityIds,
          path: ctx.payload.path,
          version: ctx.payload.version,
          notes: ctx.payload.notes,
          sandbox: this.env.store.state.environment?.backend === 'docker',
        }, ctx.actor, task?.id ?? null)
        return { data: manifest, events: [{ type: 'environment.updated', payload: { environment: manifest }, actor: ctx.actor }] }
      },
    })
    this.env.bus.register({
      op: 'environment.declare', capability: 'environment.write', write: true, schema: obj({}),
      execute: async (ctx) => {
        const task = [...this.env.store.state.tasks.values()].find((candidate) => candidate.createdBy === 'environment' && ['running', 'review'].includes(candidate.status))
        const { manifest, memory } = await this.declare(ctx.actor, task?.id ?? null)
        return {
          data: { manifest, memoryId: memory.id },
          events: [
            { type: 'environment.updated', payload: { environment: manifest }, actor: ctx.actor },
            { type: 'memory.added', payload: { memory }, actor: { ...ctx.actor, kind: 'system', name: 'environment' } },
          ],
          after: async () => {
            await this.env.bus.dispatch('board.post', {
              actor: {
                kind: 'system', id: 'environment', name: '环境声明',
                projectId: this.env.store.projectId, missionId: this.env.store.missionId,
              },
              projectId: this.env.store.projectId,
              missionId: this.env.store.missionId,
              payload: {
                kind: 'fact',
                summary: `全局环境声明：${manifest.backend}，能力 ${manifest.capabilities.filter((item) => item.status !== 'unavailable').length}/${manifest.capabilities.length}，缺口 ${manifest.gaps.length}`,
                detail: renderDeclaration(manifest),
                scope: 'project',
                refs: { nodeIds: [], vulnIds: [], commandIds: [], taskIds: task === undefined ? [] : [task.id], traceIds: [] },
                shots: [],
              },
              idempotencyKey: `env-board:${manifest.version}`,
            })
          },
        }
      },
    })
  }
}
