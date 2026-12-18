# 与规范文本的差异与取舍

本文件记录实现中与 DESIGN/TECHNICAL 文档字面不一致、但经过论证的取舍，避免“静默偏离”。

1. **校验库**：规范写“Zod 由 esbuild 内联”。为保证运行期零依赖（`dependencies: {}`）且不引入未锁定包，改用仓库内 `src/host/validation/v.ts` 组合式校验器；语义对齐：严格拒绝未知字段、字段路径错误、默认值只用于缺失值、边界 `safeParse` 等价物。
2. **Lint**：规范列 ESLint；`npm run lint` 改为 `scripts/lint.mjs` 静态约束检查（纯 domain 层、无 sleep 轮询、无 setInterval、无 any、无明文凭据、client 隔离、零运行依赖、产物检查），覆盖 T-STATIC 的目标而非工具本身。
3. **浏览器 E2E**：规范使用 Playwright。本仓库提供真实 HTTP + SSE 的 Host 级 E2E（Node `http` + `fetch`），并以 DSH Slots 检查确认客户端注册；未附带 Playwright 浏览器用例，视觉走查仍需人工。
4. **额外能力/字段**：`agent.write`、`finding.status`、`task.qa_attempt` 三个能力，`qaAttempts`/`pausedFromStatus` 等 Task 字段，`project.updated`、`task.qa_attempted` 事件，均为满足暂停恢复/QA 无结论/漏洞状态权限的最小扩展；已同步 reducer、投影、权限与测试。
5. **系统审计写路径**：项目创建 bootstrap、命令 started/finished、dispatcher 死信、恢复期孤儿关闭，由 Runtime 直接 `MissionStore.append`（仍经同一提交帧/校验/重放），避免在 Mission 尚未存在时伪造 CommandBus 上下文；其余所有写操作严格走 CommandBus。
6. **看板上限**：DESIGN 12.4 规定 200→压缩 100；施工手册 J 写“压缩 50”，两者冲突时按 DESIGN（更高优先级）实现 100，并在 `compactionBatchSize` 单测中锁定。
7. **网络暴露认证**：规范要求同源 + CSRF；实现额外复用 DSH `connection.admit`，非回环接口无浏览器会话直接 401，回环保持同源+CSRF。这是对规范的安全加强，不改变 UI 行为。
8. **安装路径**：安装时运行中的 DSH 进程仍缓存了旧 `dsh-venery`（曾位于 `~/Documents/deepseek-harness/default-workspace/pkg/dsh-venery`）的模块路径；已创建该路径到新包的符号链接以使 bundle 激活成功。DSH 重启后以 profile `node_modules/dsh-venery` 链接为准。
