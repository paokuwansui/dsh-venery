/**
 * Startup recovery: close interrupted execution, orphaned runs, stale meetings,
 * and expired deadlines. Facts are appended; nothing is silently rewritten.
 */

import type { ServiceEnv } from '../services/types.js'
import { tasksOfMission } from '../domain/queries.js'
import { asAppError } from '../contracts/errors.js'
import { MEETING_TIMEOUT_MS, RECOVERY_MEETING_TIMEOUT_MS } from '../domain/reducer.js'

export async function recoverSession(env: ServiceEnv): Promise<void> {
  const state = env.store.state
  const now = env.clock.now()
  const system = {
    kind: 'system' as const,
    id: 'system',
    name: 'recovery',
    projectId: env.store.projectId,
    missionId: env.store.missionId,
  }

  const orphanedRuns = [...state.runs.values()].filter((run) => run.status === 'running')
  if (orphanedRuns.length > 0) {
    await env.store.append(orphanedRuns.map((run) => ({
      type: 'agent.run.failed' as const,
      payload: { runId: run.runId, error: 'orphaned_run' },
      actor: system,
    })))
  }

  const interruptedCommands = [...state.commands.values()].filter((command) => command.status === 'running')
  if (interruptedCommands.length > 0) {
    await env.store.append(interruptedCommands.map((command) => ({
      type: 'command.finished' as const,
      payload: {
        commandId: command.id,
        exitCode: null,
        signal: 'interrupted',
        timedOut: false,
        durationMs: Math.max(0, now - command.startedAt),
        outputPath: command.outputPath,
        outputSha256: command.outputSha256,
        stdoutBytes: command.stdoutBytes,
        stderrBytes: command.stderrBytes,
      },
      actor: system,
    })))
  }

  const orphanAgents = [...state.agents.values()].filter((agent) => agent.status === 'running')
  if (orphanAgents.length > 0) {
    await env.store.append(orphanAgents.map((agent) => ({
      type: 'agent.upserted' as const,
      payload: {
        agent: {
          ...agent,
          status: 'idle' as const,
          currentTaskId: null,
          currentRunId: null,
          lastTaskId: agent.currentTaskId ?? agent.lastTaskId,
          updatedAt: now,
        },
      },
      actor: system,
    })))
  }

  for (const task of tasksOfMission(state)) {
    if (task.status !== 'running') continue
    try {
      await env.bus.dispatch('task.block', {
        actor: system,
        projectId: env.store.projectId,
        missionId: env.store.missionId,
        payload: { taskId: task.id, reason: 'orphaned_run' },
        idempotencyKey: `sys:recovery:orphan:${task.id}`,
      })
    } catch (error) {
      env.log('warn', 'recovery block failed', { taskId: task.id, error: asAppError(error).message })
    }
  }

  const staleMeetings = [...env.store.state.meetings.values()].filter((meeting) =>
    meeting.status === 'open' && now - meeting.createdAt >= (meeting.kind === 'recovery' ? RECOVERY_MEETING_TIMEOUT_MS : MEETING_TIMEOUT_MS))
  for (const meeting of staleMeetings) {
    try {
      await env.bus.dispatch('meeting.close', {
        actor: system,
        projectId: env.store.projectId,
        missionId: env.store.missionId,
        payload: { meetingId: meeting.id, decision: '启动恢复：会议超过 2 分钟未关闭，自动关闭（未形成新方案）' },
        idempotencyKey: `sys:recovery:meeting:${meeting.id}`,
      })
    } catch (error) {
      env.log('warn', 'recovery meeting close failed', { meetingId: meeting.id, error: asAppError(error).message })
    }
  }

  const current = env.store.state
  if (current.mission !== null && current.mission.status !== 'done'
    && current.runtime.deadline !== null && current.runtime.deadline <= now
    && current.runtime.status !== 'paused') {
    try {
      await env.bus.dispatch('runtime.pause', {
        actor: system,
        projectId: env.store.projectId,
        missionId: env.store.missionId,
        payload: { reason: 'mission_deadline' },
        idempotencyKey: 'sys:recovery:deadline-pause',
      })
    } catch (error) {
      env.log('warn', 'recovery deadline pause failed', { error: asAppError(error).message })
    }
  }
}
