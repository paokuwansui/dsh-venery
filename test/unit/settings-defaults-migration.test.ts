import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { FakeClock } from '../../src/host/contracts/ids.js'
import { SettingsStore } from '../../src/host/storage/settings-store.js'
import { DEFAULT_PROMPTS } from '../../src/shared/prompt-defaults.js'

describe('settings default migration', () => {
  it('upgrades old long-task defaults exactly once', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-settings-'))
    try {
      await writeFile(join(dir, 'settings.json'), JSON.stringify({
        schemaVersion: 2, revision: 3, updatedAt: 1,
        agents: { timeoutMs: { commander: 300000, staff: 600000, specialist: 1200000, qa: 300000 }, maxStepsPerSpecialist: 25, maxMinutesPerSpecialist: 30 },
        security: { commandTimeoutMs: 300000, commandMode: 'host' },
      }))
      const store = new SettingsStore(dir, new FakeClock())
      await store.load()
      expect(store.get().agents.timeoutMs).toEqual({ commander: 600000, staff: 1200000, specialist: 3600000, qa: 600000 })
      expect(store.get().agents.maxStepsPerSpecialist).toBe(100)
      expect(store.get().agents.maxMinutesPerSpecialist).toBe(240)
      expect(store.get().security.commandTimeoutMs).toBe(3600000)
      const saved = JSON.parse(await readFile(join(dir, 'settings.json'), 'utf8')) as { defaultsVersion: number }
      expect(saved.defaultsVersion).toBe(11)
      expect(store.get().operator.autoAuthorizeAll).toBe(true)
      expect(store.get().exploration.unlimitedTokens).toBe(true)
      // A user-chosen lower value after migration must not be bumped again on the next load.
      await store.update((current) => { current.agents.maxStepsPerSpecialist = 25 })
      const reloaded = new SettingsStore(dir, new FakeClock())
      await reloaded.load()
      expect(reloaded.get().agents.maxStepsPerSpecialist).toBe(25)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('migrates the old Debian Docker base image default to Kali rolling', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-docker-image-'))
    try {
      await writeFile(join(dir, 'settings.json'), JSON.stringify({
        schemaVersion: 2, defaultsVersion: 7, revision: 1, updatedAt: 1,
        environment: { allowToolInstall: true, allowToolAuthoring: true, allowHostInstall: false, executionBackend: 'auto', dockerImage: 'debian:bookworm-slim', dockerNetwork: 'bridge' },
      }))
      const store = new SettingsStore(dir, new FakeClock())
      await store.load()
      expect(store.get().environment.dockerImage).toBe('kalilinux/kali-rolling')
      // A user-selected custom image must survive the next load.
      await store.update((current) => { current.environment.dockerImage = 'registry.local/custom:1' })
      const reloaded = new SettingsStore(dir, new FakeClock())
      await reloaded.load()
      expect(reloaded.get().environment.dockerImage).toBe('registry.local/custom:1')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('removes legacy mid-task authorization instructions from saved prompts', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-prompts-'))
    try {
      const prompts = JSON.parse(JSON.stringify(DEFAULT_PROMPTS)) as typeof DEFAULT_PROMPTS
      const legacy = JSON.parse(JSON.stringify(prompts)) as {
        version: number
        securityProtocol: string
        coreRoles: { commander: string; staff: string; specialist: string; qa: string }
        specialistRoles: { recon: string; vuln: string; exploit: string; reverse: string; privesc: string; lateral: string; report: string }
        templates: { missionContext: string } & Record<string, string>
      }
      legacy.version = 2
      legacy.securityProtocol = legacy.securityProtocol.replace(
        '所有目标必须位于指挥官下发或明确授权的范围内；不得自行扩大范围。授权由总指挥统一负责，专员不得向人类追问授权；任务一经下发即视为已授权。发现明确越界或缺少授权时，通过 block 交给总指挥处理。',
        '所有目标必须位于当前 Mission scope 内。无法确认 scope 时停止并报告 blocked。',
      )
      legacy.coreRoles.commander = legacy.coreRoles.commander.replace(
        '计划处于 proposed 时，按“授权全部”设置处理：开启时人类已默认授权，直接批准并推进；关闭时先向人类展示摘要并取得批准。',
        '计划处于 proposed 时，先向人类展示计划摘要、风险和目标；只有人类明确说“批准/开始执行”，或已有清晰且持续的授权规则时，才调用 `venery_plan_approve`。',
      )
      legacy.templates.missionContext = legacy.templates.missionContext.replace(
        '授权由总指挥统一处理；专员不得向人类追问授权，发现越界或范围问题交给总指挥。',
        '目标或 scope 不明确时先停止并询问。',
      )
      legacy.specialistRoles.recon = legacy.specialistRoles.recon.replace(
        '目标无法解析、命令被服务端拒绝、连续两次无有效输出；范围疑问交给总指挥。',
        '目标无法解析、scope 不确定、命令被 ScopeGuard 拒绝、连续两次无有效输出。',
      )
      await writeFile(join(dir, 'settings.json'), JSON.stringify({ schemaVersion: 2, defaultsVersion: 3, revision: 1, updatedAt: 1, prompts: legacy }))
      const store = new SettingsStore(dir, new FakeClock())
      await store.load()
      const migrated = store.get().prompts
      expect(migrated.version).toBe(5)
      expect(migrated.securityProtocol).not.toContain('无法确认 scope 时停止')
      expect(migrated.templates.missionContext).not.toContain('先停止并询问')
      expect(migrated.coreRoles.commander).not.toContain('先向人类展示计划摘要')
      expect(migrated.coreRoles.staff).toContain('不要要求专员再次确认授权')
      expect(migrated.specialistRoles.recon).not.toContain('scope 不确定')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('splits a legacy scanlines setting into radar and vertical scanlines', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-appearance-'))
    try {
      await writeFile(join(dir, 'settings.json'), JSON.stringify({
        schemaVersion: 2, defaultsVersion: 9, revision: 1, updatedAt: 1,
        appearance: { accent: '#22d3ee', accent2: '#e879f9', scanlines: false, grid: true, minimap: true, labels: true, density: 'normal', followTheme: false, graphAnimation: 'full' },
      }))
      const store = new SettingsStore(dir, new FakeClock())
      await store.load()
      expect(store.get().appearance.radarScanline).toBe(false)
      expect(store.get().appearance.verticalScanline).toBe(false)
      expect(store.get().appearance.edgeFlowDots).toBe(true)
      // An explicit new-field choice must win over the legacy fallback after migration.
      await store.update((current) => { current.appearance.radarScanline = true })
      const reloaded = new SettingsStore(dir, new FakeClock())
      await reloaded.load()
      expect(reloaded.get().appearance.radarScanline).toBe(true)
      expect(reloaded.get().appearance.verticalScanline).toBe(false)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('migrates rework instructions to require success conditions and allow unobtainable pass', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-rework-prompts-'))
    try {
      const prompts = JSON.parse(JSON.stringify(DEFAULT_PROMPTS)) as typeof DEFAULT_PROMPTS
      const legacy = JSON.parse(JSON.stringify(prompts)) as unknown as { version: number; coreRoles: { specialist: string; qa: string } }
      legacy.version = 4
      legacy.coreRoles.specialist = legacy.coreRoles.specialist.replace(
        '6. 目标不可达/任务实在无法完成时，不要用 block 卡住串行链：用 `venery_task_submit` 设置 outcome=unobtainable，附上已尝试的 commandId 和不可达原因，由 QA 判定是否通过。\n7. 只有真正的技术/环境/权限/工具故障无法继续时调用 `venery_task_block`，写明具体阻塞原因和已尝试方案。',
        '6. 无法继续时调用 `venery_task_block`，写明具体阻塞原因和已尝试的方案。',
      )
      legacy.coreRoles.qa = legacy.coreRoles.qa.replace(
        '4. 驳回（返工）必须指出具体哪块错误/疏漏，并至少给出 1 条成功条件/必须补充的最小证据；给不出成功条件时不得驳回。\n5. 如果专员用证据说明目标不可达/实在无法完成，且你被证据说服，调用 `venery_qa_accept` 并设置 outcome=unobtainable，在 note 写明证据依据；该 Task 仍按通过处理，以解除串行依赖。',
        '4. 如果拒绝，必须写明具体缺口和需要补充的最少证据。',
      )
      await writeFile(join(dir, 'settings.json'), JSON.stringify({ schemaVersion: 2, defaultsVersion: 10, revision: 1, updatedAt: 1, prompts: legacy }))
      const store = new SettingsStore(dir, new FakeClock())
      await store.load()
      expect(store.get().prompts.version).toBe(5)
      expect(store.get().prompts.coreRoles.specialist).toContain('outcome=unobtainable')
      expect(store.get().prompts.coreRoles.qa).toContain('给不出成功条件时不得驳回')
      expect(store.get().prompts.runtime.qaTurn).toContain('outcome=unobtainable')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })

  it('migrates the commander instruction to start environment before planning', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'venery-env-prompts-'))
    try {
      const prompts = JSON.parse(JSON.stringify(DEFAULT_PROMPTS)) as typeof DEFAULT_PROMPTS
      const legacy = JSON.parse(JSON.stringify(prompts)) as unknown as { version: number; coreRoles: { commander: string }; runtime: { commanderTurn: string } }
      legacy.version = 3
      legacy.coreRoles.commander = legacy.coreRoles.commander.replace(
        '- 项目创建后不会自动进行环境检查。先与人类确认目标、范围和方案；确认后调用 `venery_environment_task_start` 把环境检查作为项目第一个任务创建并派发。环境检查 QA 通过后，再调用 `venery_request_plan` 让参谋出计划；不要跳过环境检查直接请求计划。',
        '- 人类给出宽泛目标且当前没有计划时，优先调用 `venery_request_plan` 让参谋规划。',
      )
      legacy.runtime.commanderTurn = legacy.runtime.commanderTurn.replace(
        '- 项目仍处于 bootstrapping 且没有环境任务时，先与人类确认目标与方案，再调用 `venery_environment_task_start`；环境检查通过后再调用 `venery_request_plan`。',
        '- 需要计划时调用 `venery_request_plan`。',
      )
      await writeFile(join(dir, 'settings.json'), JSON.stringify({ schemaVersion: 2, defaultsVersion: 8, revision: 1, updatedAt: 1, prompts: legacy }))
      const store = new SettingsStore(dir, new FakeClock())
      await store.load()
      expect(store.get().prompts.version).toBe(5)
      expect(store.get().prompts.coreRoles.commander).toContain('venery_environment_task_start')
      expect(store.get().prompts.runtime.commanderTurn).toContain('venery_environment_task_start')
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })
})
