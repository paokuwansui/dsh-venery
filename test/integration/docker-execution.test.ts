import { chmod, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { actorFor, createHarness, planAndApprove, waitFor } from '../helpers.js'
import type { EnvironmentManifest } from '../../src/shared/environment.js'

describe('Docker execution backend', () => {
  it('routes target task commands through docker exec into the mission sandbox', async () => {
    const h = await createHarness()
    const bin = await mkdtemp(join(tmpdir(), 'venery-fake-docker-'))
    const oldPath = process.env.PATH
    try {
      await writeFile(join(bin, 'docker'), `#!/bin/sh
if [ "$1" = "exec" ]; then
  prev=""
  for arg in "$@"; do
    if [ "$prev" = "-lc" ]; then echo "DOCKER_EXEC:$arg"; exit 0; fi
    prev="$arg"
  done
fi
echo "unexpected docker args: $*" >&2
exit 1
`)
      await chmod(join(bin, 'docker'), 0o755)
      process.env.PATH = `${bin}:${oldPath ?? ''}`
      const tasks = await planAndApprove(h, [{ title: 'docker target', role: 'recon' }])
      const task = tasks.find((candidate) => candidate.title === 'docker target')
      if (task === undefined) throw new Error('task missing')
      await waitFor(() => h.session.store.state.tasks.get(task.id)?.status === 'running', 'target task running')
      const current = h.session.store.state.tasks.get(task.id)
      if (current?.owner === null || current?.owner === undefined) throw new Error('owner missing')
      const owner = h.session.store.state.agents.get(current.owner)
      if (owner === undefined) throw new Error('owner agent missing')
      const manifest: EnvironmentManifest = {
        schemaVersion: 1, version: 1, projectId: h.projectId, missionId: h.missionId, taskId: null, initialized: true,
        backend: 'docker', backendSource: 'test',
        controlPlane: { os: 'linux', arch: 'x64', shell: '/bin/bash', dshVersion: 'test', pluginVersion: 'test', commandMode: 'host', cwd: h.dir, network: [], insideContainer: true },
        sandbox: {
          engine: 'docker', image: 'venery-test:local', containerId: 'fake-container', containerName: 'fake-name',
          network: 'bridge', toolLayerVersion: 'test', status: 'ready', detail: 'test', createdAt: h.clock.now(),
        },
        tools: [], skills: [], capabilities: [],
        installPolicy: { allowToolInstall: true, allowToolAuthoring: true, allowHostInstall: false, executionBackend: 'docker' },
        gaps: [], warnings: [], memoryId: null, createdAt: h.clock.now(), updatedAt: h.clock.now(),
      }
      await h.session.store.append([{ type: 'environment.updated', payload: { environment: manifest }, actor: h.system }])
      const result = await h.session.services.executor.run({
        taskId: task.id,
        actor: actorFor(h, owner, task.id),
        command: 'echo docker-ok',
        purpose: 'verify docker routing',
        timeoutMs: 5000,
      })
      expect(result.exitCode).toBe(0)
      expect(result.stdoutTail).toContain('DOCKER_EXEC:echo docker-ok')
    } finally {
      process.env.PATH = oldPath
      await h.close()
    }
  })
})
