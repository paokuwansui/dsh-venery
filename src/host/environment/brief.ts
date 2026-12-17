/** Compact environment declaration injected into every agent prompt. */
import type { EnvironmentManifest } from '../../shared/environment.js'

export function renderEnvironmentBrief(manifest: EnvironmentManifest | null): string {
  if (manifest === null) return ''
  const capabilities = manifest.capabilities
    .map((capability) => `${capability.id}=${capability.status}${capability.providers.length > 0 ? `:${capability.providers.join('/')}` : ''}`)
    .join('；')
  const gaps = manifest.gaps.map((gap) => gap.capability).join('、') || '无'
  const tools = manifest.tools.filter((tool) => tool.status === 'available').map((tool) => tool.name).join('、') || '无'
  const skills = manifest.skills.filter((skill) => skill.available).slice(0, 20).map((skill) => skill.name).join('、') || '仅内置核心'
  return `## 全局环境声明（由环境初始化写入）
- 执行后端：${manifest.backend}（${manifest.backendSource}）；控制面：${manifest.controlPlane.os}/${manifest.controlPlane.arch}；网络：${manifest.controlPlane.network.join('、') || '无'}；容器：${manifest.controlPlane.insideContainer ? '是' : '否'}
- 沙箱：${manifest.sandbox === null ? '无' : `${manifest.sandbox.engine} ${manifest.sandbox.image} ${manifest.sandbox.containerName} (${manifest.sandbox.status})`}
- 可用工具：${tools}
- 能力：${capabilities}
- 缺口：${gaps}
- 安装策略：allowToolInstall=${String(manifest.installPolicy.allowToolInstall)}，allowToolAuthoring=${String(manifest.installPolicy.allowToolAuthoring)}，allowHostInstall=${String(manifest.installPolicy.allowHostInstall)}，executionBackend=${manifest.installPolicy.executionBackend}
- 技能：${skills}
- 完整清单：调用 venery_environment_get；环境缺失时调用 venery_environment_probe。`
}
