import { chmod, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { actorFor, coreAgent, createHarness, dispatch, flush, waitFor } from '../helpers.js'
import type { EnvironmentManifest } from '../../src/shared/environment.js'

describe('environment Docker sandbox', () => {
  it('detects the requested Docker backend, prepares a mission sandbox, and records it in the manifest', async () => {
    const h = await createHarness({ environmentBootstrap: true })
    const bin = await mkdtemp(join(tmpdir(), 'venery-fake-docker-'))
    const oldPath = process.env.PATH
    try {
      await h.settings.update((current) => {
        current.environment.executionBackend = 'docker'
        current.environment.dockerImage = 'venery-test:local'
        current.environment.allowToolInstall = true
      })
      await writeFile(join(bin, 'docker'), `#!/bin/sh
case "$1" in
  version) echo "28.5.2" ;;
  images) echo "venery-test:local" ;;
  image) exit 0 ;;
  inspect)
    case "$*" in
      *State.Running*) echo "true" ;;
      *Id*) echo "fakecontainer" ;;
      *) echo "true" ;;
    esac ;;
  start) exit 0 ;;
  run) echo "fakecontainer" ;;
  exec) echo "" ;;
  *) echo "unexpected docker args: $*" >&2; exit 1 ;;
esac
`)
      await chmod(join(bin, 'docker'), 0o755)
      process.env.PATH = `${bin}:${oldPath ?? ''}`
      const commander = coreAgent(h, 'commander')
      await dispatch(h, 'environment.taskStart', {}, actorFor(h, commander))
      await flush()
      const envTask = [...h.session.store.state.tasks.values()].find((task) => task.createdBy === 'environment')
      if (envTask === undefined) throw new Error('environment task missing')
      await waitFor(() => h.session.store.state.tasks.get(envTask.id)?.status === 'running', 'environment task running')
      const task = h.session.store.state.tasks.get(envTask.id)
      const owner = task?.owner === null || task?.owner === undefined ? undefined : h.session.store.state.agents.get(task.owner)
      const runId = owner?.currentRunId ?? null
      if (owner === undefined || runId === null) throw new Error('environment owner missing')
      const manifest = await dispatch<EnvironmentManifest>(h, 'environment.prepare', {}, actorFor(h, owner, envTask.id, runId))
      expect(manifest.backend).toBe('docker')
      expect(manifest.sandbox?.status).toBe('ready')
      expect(manifest.sandbox?.containerId).toBe('fakecontainer')
      expect(manifest.warnings.some((warning) => warning.includes('Docker'))).toBe(false)
      await flush()
    } finally {
      process.env.PATH = oldPath
      await h.close()
    }
  })
})
