/**
 * CommandExecutor: the only place real processes are spawned.
 *
 * Scope is checked before spawn; stdout/stderr stream to a blob; the command
 * frame is recorded before and after execution; the process group is killed on
 * timeout or cancellation.
 */

import { spawn } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { open, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { Actor, CommandId, TaskId } from '../../shared/entities.js'
import type { ServiceEnv } from '../services/types.js'
import { requireMission, requireTask } from '../domain/queries.js'
import { redactSecrets } from './redact.js'
import { conflict, validation, VeneryError } from '../contracts/errors.js'
import { ScopeGuard } from './scope-guard.js'
import { ensureDir } from '../storage/util.js'

const MAX_TAIL_CHARS = 8000
const MAX_STREAM_BYTES = 100 * 1024 * 1024

export interface RunCommandInput {
  actor: Actor
  taskId: TaskId
  command: string
  purpose: string
  timeoutMs?: number
  signal?: AbortSignal
}

export interface RunCommandResult {
  commandId: CommandId
  exitCode: number | null
  signal: string | null
  timedOut: boolean
  durationMs: number
  outputPath: string
  outputSha256: string
  stdoutBytes: number
  stderrBytes: number
  stdoutTail: string
  stderrTail: string
}

class TailBuffer {
  private text = ''
  private bytes = 0

  push(chunk: string): void {
    this.text += chunk
    this.bytes += Buffer.byteLength(chunk, 'utf8')
    if (this.text.length > MAX_TAIL_CHARS * 2) this.text = this.text.slice(-MAX_TAIL_CHARS)
  }

  value(): string {
    return this.text.slice(-MAX_TAIL_CHARS)
  }

  size(): number {
    return this.bytes
  }
}

export class CommandExecutor {
  private readonly env: ServiceEnv
  private readonly guard = new ScopeGuard()
  private readonly children = new Map<import('node:child_process').ChildProcess, { agentId: string; taskId: string }>()

  constructor(env: ServiceEnv) {
    this.env = env
  }

  async run(input: RunCommandInput): Promise<RunCommandResult> {
    const state = this.env.store.state
    const mission = requireMission(state)
    const task = requireTask(state, input.taskId)
    if (task.status !== 'running') throw conflict('只有 running 的 Task 可以执行命令', { status: task.status })
    if (task.owner !== input.actor.id) throw conflict('只有 Task 的 owner 可以执行命令')
    if (input.actor.kind !== 'specialist') throw validation('只有专员可以执行命令')
    if (input.command.trim().length === 0) throw validation('命令不能为空')
    if (input.command.includes('\0')) throw validation('命令不能包含 NUL 字符')
    const security = this.env.settings.get().security
    const runtimeEnvironment = state.environment
    const useDocker = runtimeEnvironment?.backend === 'docker'
      && runtimeEnvironment.sandbox?.status === 'ready'
      && runtimeEnvironment.sandbox.containerId.length > 0
      && task.createdBy !== 'environment'
    if (runtimeEnvironment?.backend === 'docker' && task.createdBy !== 'environment' && !useDocker) {
      throw conflict('Docker 后端尚未准备任务沙箱：请先完成环境初始化并创建沙箱')
    }
    const secretEnv = this.env.secrets.env()
    const sandboxMode = security.commandMode === 'sandbox' && !useDocker
    const hostPackageInstall = /(^|[;&|]\s*|\s)(sudo\s+)?(apt(-get)?|yum|dnf|pacman|zypper|apk|brew|snap)\s+(install|add|upgrade|-S)\b/i.test(input.command)
    const dockerScoped = /^\s*(?:sudo\s+)?docker\s+(?:exec|run|compose\s+exec)\b/i.test(input.command)
    const envSettings = this.env.settings.get().environment
    if (hostPackageInstall && !envSettings.allowToolInstall) {
      throw conflict('allowToolInstall=false：只允许使用已有工具，不能自动安装；能力缺失请 block')
    }
    if (hostPackageInstall && !useDocker && !dockerScoped) {
      if (runtimeEnvironment?.backend === 'docker') throw conflict('Docker-only：宿主系统级安装被禁止，请在任务沙箱内安装工具')
      if (!envSettings.allowHostInstall) throw conflict('宿主系统级安装默认关闭（allowHostInstall=false）；请下载二进制到工作目录或启用宿主安装')
    }
    const plan = sandboxMode
      ? this.guard.authorize(input.command, mission.scope, mission.constraints, task.role, { sandbox: true })
      : null

    const commandsForTask = [...state.commands.values()].filter((command) => command.taskId === task.id)
    if (commandsForTask.length >= task.budget.maxCommands) {
      throw conflict('Task 命令预算已耗尽', { used: commandsForTask.length, budget: task.budget.maxCommands })
    }

    const commandId = this.env.ids.command()
    const workdir = join(this.env.store.paths.work, task.id)
    await ensureDir(workdir)
    const outputName = `${commandId}.log`
    const outputAbsolute = join(this.env.store.paths.commands, outputName)
    await ensureDir(this.env.store.paths.commands)
    const now = this.env.clock.now()
    await this.env.store.append([{
      type: 'command.started',
      payload: {
        commandId,
        taskId: task.id,
        agentId: input.actor.id,
        command: redactSecrets(input.command),
        purpose: input.purpose,
        startedAt: now,
      },
      actor: input.actor,
    }])

    const configuredTimeout = this.env.settings.get().security.commandTimeoutMs
    const requestedTimeout = input.timeoutMs ?? configuredTimeout
    const timeoutMs = requestedTimeout <= 0 ? 0 : Math.max(1_000, Math.min(requestedTimeout, 86_400_000))
    const startedAt = this.env.clock.now()
    const stdoutTail = new TailBuffer()
    const stderrTail = new TailBuffer()
    let stdoutBytes = 0
    let stderrBytes = 0
    let timedOut = false
    let cancelled = false
    let spawnError: Error | null = null

    const isWin = process.platform === 'win32'
    // Default is unrestricted: run through the user's shell so anything the OS user can run works.
    const executable = useDocker
      ? 'docker'
      : plan === null ? (isWin ? 'cmd.exe' : (existsSync('/bin/bash') ? '/bin/bash' : '/bin/sh')) : plan.argv[0]
    const args = useDocker
      ? ['exec', '-i', '-e', 'DSH_HOME=/work/.dsh', ...Object.keys(secretEnv).flatMap((key) => ['-e', key]), '-w', `/work/${task.id}`, runtimeEnvironment?.sandbox?.containerId ?? '', 'bash', '-lc', input.command]
      : plan === null
        ? (isWin ? ['/d', '/s', '/c', input.command] : ['-lc', input.command])
        : plan.argv.slice(1)
    if (executable === undefined) throw new VeneryError('VALIDATION', '命令解析失败')
    let child: ReturnType<typeof spawn>
    try {
      child = spawn(executable, args, {
        cwd: workdir,
        detached: !isWin,
        stdio: ['ignore', 'pipe', 'pipe'],
        env: buildSafeEnv({
          ...secretEnv,
          VENERY_TASK_ID: task.id,
          VENERY_MISSION_ID: mission.id,
          DSH_HOME: process.env.DSH_HOME ?? dirname(dirname(this.env.config.root)),
        }),
        windowsHide: true,
      })
    } catch (error) {
      await this.env.store.append([{
        type: 'command.finished',
        payload: {
          commandId, exitCode: null, signal: 'spawn_error', timedOut: false,
          durationMs: this.env.clock.now() - startedAt, outputPath: `commands/${outputName}`,
          outputSha256: '', stdoutBytes: 0, stderrBytes: 0,
        },
        actor: input.actor,
      }])
      throw new VeneryError('INTERNAL', `命令启动失败：${(error as Error).message}`, { commandId })
    }

    this.children.set(child, { agentId: input.actor.id, taskId: task.id })
    child.once('close', () => { this.children.delete(child) })
    const fileStream = createWriteStream(outputAbsolute, { flags: 'w' })
    let outputError: Error | null = null
    fileStream.on('error', (error) => {
      outputError = error
      killTree(child, isWin)
    })
    const hash = createHash('sha256')
    const write = (chunk: Buffer): void => {
      hash.update(chunk)
      if (!fileStream.write(chunk)) {
        // Backpressure: the kernel buffers; output cap keeps memory bounded.
      }
    }
    child.stdout?.on('data', (chunk: Buffer) => {
      stdoutBytes += chunk.byteLength
      if (stdoutBytes <= MAX_STREAM_BYTES) {
        write(chunk)
        stdoutTail.push(chunk.toString('utf8'))
      }
    })
    child.stderr?.on('data', (chunk: Buffer) => {
      stderrBytes += chunk.byteLength
      if (stderrBytes <= MAX_STREAM_BYTES) {
        write(chunk)
        stderrTail.push(chunk.toString('utf8'))
      }
    })
    child.on('error', (error) => {
      spawnError = error
    })

    const timer = timeoutMs > 0 ? this.env.clock.setTimeout(timeoutMs, () => {
      timedOut = true
      killTree(child, isWin)
    }) : null
    const onAbort = (): void => {
      cancelled = true
      killTree(child, isWin)
    }
    input.signal?.addEventListener('abort', onAbort, { once: true })

    const exit = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve) => {
      child.on('close', (code, signal) => resolve({ code, signal }))
    })
    if (timer !== null) this.env.clock.clearTimeout(timer)
    input.signal?.removeEventListener('abort', onAbort)

    await new Promise<void>((resolve) => fileStream.end(() => resolve()))
    try {
      const handle = await open(outputAbsolute, 'r+')
      await handle.sync()
      await handle.close()
    } catch {
      // fsync of the blob is best-effort on unsupported filesystems.
    }
    const durationMs = this.env.clock.now() - startedAt
    const sha = hash.digest('hex')
    const finishedSignal = cancelled ? 'canceled' : outputError !== null ? 'io_error' : exit.signal ?? (spawnError !== null ? 'spawn_error' : null)

    const traceId = this.env.ids.trace()
    await this.env.store.append([
      {
        type: 'command.finished',
        payload: {
          commandId,
          exitCode: exit.code,
          signal: finishedSignal,
          timedOut,
          durationMs,
          outputPath: `commands/${outputName}`,
          outputSha256: sha,
          stdoutBytes,
          stderrBytes,
        },
        actor: input.actor,
      },
      {
        type: 'trace.recorded',
        payload: {
          trace: {
            id: traceId,
            missionId: mission.id,
            kind: 'execution',
            actor: { kind: input.actor.kind, name: input.actor.name, agentId: input.actor.id },
            title: `执行命令：${input.purpose.length > 0 ? input.purpose : redactSecrets(input.command).slice(0, 60)}`,
            detail: redactSecrets(`$ ${input.command}\nexit=${exit.code ?? 'null'} signal=${finishedSignal ?? 'none'} duration=${durationMs}ms`),
            refs: { commandIds: [commandId], taskIds: [task.id] },
            commandId,
            taskId: task.id,
            ts: this.env.clock.now(),
          },
        },
        actor: input.actor,
      },
    ])

    void this.env.bus.dispatch('exploration.account', {
      actor: { kind: 'system', id: 'system', name: 'runtime', projectId: this.env.store.projectId, missionId: this.env.store.missionId },
      projectId: this.env.store.projectId,
      missionId: this.env.store.missionId,
      payload: { commands: 1 },
      idempotencyKey: `sys:budget:commands:${commandId}`,
    }).catch(() => undefined)
    if (spawnError !== null) {
      throw new VeneryError('INTERNAL', `命令启动失败：${(spawnError as Error).message}`, { commandId })
    }
    if (timedOut) throw new VeneryError('TIMEOUT', `命令超时（${timeoutMs}ms），已终止进程组`, { commandId })
    if (cancelled) throw new VeneryError('TIMEOUT', '命令已取消', { commandId })

    return {
      commandId,
      exitCode: exit.code,
      signal: finishedSignal,
      timedOut,
      durationMs,
      outputPath: `commands/${outputName}`,
      outputSha256: sha,
      stdoutBytes,
      stderrBytes,
      stdoutTail: redactSecrets(stdoutTail.value()),
      stderrTail: redactSecrets(stderrTail.value()),
    }
  }

  /** Kill every running command group (pause, stop, delete, dispose). */
  killAll(reason: string): number {
    let killed = 0
    for (const child of [...this.children.keys()]) {
      try {
        if (child.pid !== undefined) {
          if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
          else process.kill(-child.pid, 'SIGKILL')
        } else {
          child.kill('SIGKILL')
        }
        killed++
      } catch {
        // Already gone.
      }
    }
    this.env.log('info', 'command killAll', { reason, killed })
    return killed
  }

  killByAgent(agentId: string, reason: string): number {
    return this.killMatching((meta) => meta.agentId === agentId, reason)
  }

  killByTask(taskId: string, reason: string): number {
    return this.killMatching((meta) => meta.taskId === taskId, reason)
  }

  private killMatching(match: (meta: { agentId: string; taskId: string }) => boolean, reason: string): number {
    let killed = 0
    for (const [child, meta] of [...this.children.entries()]) {
      if (!match(meta)) continue
      try {
        if (child.pid !== undefined) {
          if (process.platform === 'win32') spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
          else process.kill(-child.pid, 'SIGKILL')
        } else child.kill('SIGKILL')
        killed++
      } catch { /* already gone */ }
    }
    this.env.log('info', 'command targeted kill', { reason, killed })
    return killed
  }

  async readOutput(commandId: string): Promise<{ path: string; text: string; redacted: string }> {
    const command = this.env.store.state.commands.get(commandId)
    if (command === undefined) throw validation('命令不存在')
    if (command.outputPath.length === 0) throw validation('命令尚未产生输出')
    const absolute = this.env.blobs.resolveSafe(command.outputPath)
    const maxBytes = 262_144
    let buffer: Buffer
    try {
      const id = await open(absolute, 'r')
      const info = await id.stat()
      const length = Math.min(info.size, maxBytes)
      buffer = Buffer.alloc(length)
      if (length > 0) await id.read(buffer, 0, length, Math.max(0, info.size - length))
      await id.close()
    } catch {
      buffer = await readFile(absolute)
      if (buffer.byteLength > maxBytes) buffer = buffer.subarray(buffer.byteLength - maxBytes)
    }
    const text = buffer.toString('utf8')
    return { path: command.outputPath, text, redacted: redactSecrets(text) }
  }
}

function killTree(child: ReturnType<typeof spawn>, isWin: boolean): void {
  if (child.pid === undefined) return
  try {
    if (isWin) {
      spawn('taskkill', ['/pid', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
    } else {
      process.kill(-child.pid, 'SIGKILL')
    }
  } catch {
    try {
      child.kill('SIGKILL')
    } catch {
      // Process already gone.
    }
  }
}


const SAFE_ENV_KEYS = ['PATH', 'HOME', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TZ', 'TMPDIR', 'TEMP', 'USER', 'LOGNAME', 'SHELL'] as const

/** Child processes never inherit the Host's secret-bearing environment. */
function buildSafeEnv(extra: Record<string, string>): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...extra, VENERY_SAFE_ENV: '1' }
  for (const key of SAFE_ENV_KEYS) {
    const value = process.env[key]
    if (value !== undefined) env[key] = value
  }
  return env
}
