/** Deterministic Host test harness: temp data root, virtual clock, fake agent runner. */

import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Actor, Agent, Task } from '../src/shared/entities.js'
import { FakeClock, SeqIdGenerator } from '../src/host/contracts/ids.js'
import { normalizeConfig, type PluginConfig } from '../src/host/contracts/config.js'
import { ProjectRegistry } from '../src/host/storage/project-registry.js'
import { SettingsStore } from '../src/host/storage/settings-store.js'
import { ProjectManager } from '../src/host/project-manager.js'
import { ProjectSession } from '../src/host/project-session.js'
import { FakeAgentRunner } from '../src/host/agent/adapter.js'
import { humanActor, systemActorFor, agentActor } from '../src/host/services/actors.js'
import { asAppError } from '../src/host/contracts/errors.js'

export interface Harness {
  dir: string
  clock: FakeClock
  ids: SeqIdGenerator
  config: PluginConfig
  registry: ProjectRegistry
  settings: SettingsStore
  manager: ProjectManager
  runner: FakeAgentRunner
  session: ProjectSession
  projectId: string
  missionId: string
  human: Actor
  system: Actor
  close: () => Promise<void>
}

export interface HarnessOptions {
  name?: string
  scope?: string[]
  maxConcurrent?: number
  environmentBootstrap?: boolean
}

export async function createHarness(options: HarnessOptions = {}): Promise<Harness> {
  const dir = await mkdtemp(join(tmpdir(), 'venery-test-'))
  const clock = new FakeClock()
  const ids = new SeqIdGenerator()
  const config = normalizeConfig({
    root: dir,
    maxConcurrentSpecialists: options.maxConcurrent ?? 4,
    maxAutomationAgents: 2,
    dispatcherRetryDelaysMs: [0, 0, 0, 0],
    taskLeaseMs: 60_000,
    enableAgents: true,
  })
  const environmentBootstrap = options.environmentBootstrap === true
  const registry = new ProjectRegistry(dir, clock, ids)
  const settings = new SettingsStore(dir, clock)
  const runner = new FakeAgentRunner()
  const log = process.env.VENERY_TEST_LOG === '1'
    ? (level: 'info' | 'warn' | 'error', message: string, detail?: Record<string, unknown>) => console.log(`[${level}] ${message}`, detail ?? '')
    : () => undefined
  const manager = new ProjectManager({ config, clock, ids, registry, settings, runner, log, environmentBootstrap })
  await manager.init()
  await settings.update((current) => { current.exploration.staffReviewEnabled = false })
  const created = await manager.createProject(humanActor('bootstrap'), {
    name: options.name ?? 'example.com',
    scope: options.scope ?? ['example.com'],
  })
  const session = await manager.sessionFor(created.project.id)
  const human = humanActor(created.project.id, created.missionId)
  const system = systemActorFor(created.project.id, created.missionId)
  return {
    dir,
    clock,
    ids,
    config,
    registry,
    settings,
    manager,
    runner,
    session,
    projectId: created.project.id,
    missionId: created.missionId,
    human,
    system,
    async close() {
      await manager.disposeAll().catch(() => undefined)
      await rm(dir, { recursive: true, force: true }).catch(() => undefined)
    },
  }
}

export async function dispatch<R = unknown>(
  h: Harness,
  op: string,
  payload: unknown,
  actor: Actor,
  idempotencyKey?: string,
): Promise<R> {
  const result = await h.session.bus.dispatch<R>(op, {
    actor,
    projectId: h.projectId,
    missionId: h.missionId,
    payload,
    idempotencyKey: idempotencyKey ?? `test:${op}:${h.ids.next('k')}`,
  })
  return result.data
}

export async function expectReject(promise: Promise<unknown>): Promise<string> {
  try {
    await promise
    throw new Error('expected rejection but call succeeded')
  } catch (error) {
    if (error instanceof Error && error.message === 'expected rejection but call succeeded') throw error
    return asAppError(error).code
  }
}

export async function flush(rounds = 12): Promise<void> {
  for (let index = 0; index < rounds; index++) {
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}

export async function waitFor(predicate: () => boolean, label = 'condition', timeoutMs = 3000): Promise<void> {
  const started = Date.now()
  while (!predicate()) {
    if (Date.now() - started > timeoutMs) throw new Error(`timed out waiting for ${label}`)
    await new Promise<void>((resolve) => setImmediate(resolve))
  }
}

export function coreAgent(h: Harness, role: string): Agent {
  const agent = [...h.session.store.state.agents.values()].find((candidate) => candidate.role === role && candidate.core)
  if (agent === undefined) throw new Error(`missing core agent ${role}`)
  return agent
}

export function actorFor(h: Harness, agent: Agent, taskId: string | null = null, runId?: string): Actor {
  return agentActor(agent, h.projectId, h.missionId, taskId, runId)
}

export function findTask(h: Harness, titleIncludes: string): Task {
  const task = [...h.session.store.state.tasks.values()].find((candidate) => candidate.title.includes(titleIncludes))
  if (task === undefined) throw new Error(`missing task containing ${titleIncludes}`)
  return task
}

export async function planAndApprove(h: Harness, tasks: Array<{ title: string; goal?: string; acceptance?: string; role?: string; dependsOnTitles?: string[] }>): Promise<Task[]> {
  const staff = coreAgent(h, 'staff')
  const commander = coreAgent(h, 'commander')
  await dispatch(h, 'plan.write', {
    summary: '测试计划',
    phases: [{ title: '执行', intent: '验证闭环' }],
    tasks: tasks.map((task) => ({
      title: task.title,
      goal: task.goal ?? `${task.title} 目标`,
      acceptance: task.acceptance ?? '给出 commandId 证据',
      role: task.role ?? 'web',
      dependsOnTitles: task.dependsOnTitles ?? [],
    })),
  }, actorFor(h, staff), `plan-${h.ids.next('k')}`)
  await dispatch(h, 'plan.approve', {}, actorFor(h, commander), `approve-${h.ids.next('k')}`)
  await flush()
  return [...h.session.store.state.tasks.values()]
}

/** Give the currently assigned specialist run a command fact so evidence is valid. */
export async function seedCommand(h: Harness, taskId: string, command = 'echo seed'): Promise<string> {
  const task = h.session.store.state.tasks.get(taskId)
  if (task === undefined) throw new Error('task missing')
  const actor = task.owner === null ? h.system : actorFor(h, h.session.store.state.agents.get(task.owner) as Agent, taskId)
  const commandId = `cmd_seed_${h.ids.next('n')}`
  await h.session.store.append([{
    type: 'command.started',
    payload: { commandId, taskId, agentId: actor.id, command, purpose: 'seed evidence', startedAt: h.clock.now() },
    actor,
  }])
  await h.session.store.append([{
    type: 'command.finished',
    payload: {
      commandId, exitCode: 0, signal: null, timedOut: false, durationMs: 1,
      outputPath: `commands/${commandId}.log`, outputSha256: 'seed', stdoutBytes: 5, stderrBytes: 0,
    },
    actor,
  }])
  return commandId
}

/** Drive the pending specialist run to completion. */
export async function finishSpecialistRun(h: Harness, taskId: string, text = 'done'): Promise<void> {
  await waitFor(() => h.runner.pendingRunIds().length > 0, 'specialist run')
  const task = h.session.store.state.tasks.get(taskId)
  if (task === undefined) throw new Error('task missing')
  const agent = task.owner === null ? undefined : h.session.store.state.agents.get(task.owner)
  if (agent === undefined) throw new Error('owner agent missing')
  const runId = agent.currentRunId
  if (runId === null) throw new Error('no active run')
  h.runner.complete(runId, text)
  await flush()
}

export async function finishQaRun(h: Harness): Promise<string> {
  await waitFor(() => h.runner.pendingRunIds().length > 0, 'qa run')
  const runId = h.runner.pendingRunIds()[0]
  if (runId === undefined) throw new Error('no qa run')
  h.runner.complete(runId, 'qa done')
  await flush()
  return runId
}
