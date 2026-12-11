# 狩猎 · Venery

> 运行在 [DeepSeek Harness](https://github.com/deepseek-ai) Web 环境中的红队探索驾驶舱插件。  
> 把「授权范围 → 探索前沿 → 可验收 Task → 证据 → QA → 交付漏洞」做成一条可回放、可审计、可暂停恢复的链路。

> [!WARNING]
> 本项目仅用于**获得明确授权的安全测试、教学与防御研究**。  
> 严禁用于未授权目标、真实生产环境破坏、隐私侵犯或任何违法用途。  
> 使用者必须自行确认目标授权、当地法律与组织政策。作者与贡献者不对滥用承担责任。

---

## 这是什么

狩猎不是「聊天框 + 后台脚本」，而是一个以事实为核心的作战面板：

| 问题 | 事实源 |
|---|---|
| 已知什么 | 资产图：域名、IP、服务、URL、证书、关系 |
| 下一步去哪 | 探索图：动作目录、utility、frontier、死路回退 |
| 谁做、怎么算完成 | Task：状态机、依赖 DAG、租约、返工 |
| 为什么这样做 | 看板：计划、决策、发现、交接、会议 |
| 是否真的发生 | 轨迹：每条命令、工具调用与 Agent 事件 |
| 是否可信 | QA：只读证据复核，无证据不通过 |
| 是否允许 | 人类：scope、纪律、暂停/继续、截止、收尾、删除 |

核心原则：**单一事实源、单一写入口、单一执行面、证据不可伪造、越界服务端拒绝**。

---

## 主要能力

### 事件溯源 Mission

- 每个 Mission 一份 append-only `events.jsonl`；
- 事件帧 SHA-256 校验、fsync、快照与确定性 replay；
- 尾部截断恢复，单帧大于 128 KB 也能继续写入；
- 任务、资产、漏洞、看板、轨迹、会议全部由事件重建；
- 项目删除使用 tombstone + cleanup，刷新不会复活。

### Task 与 QA

- Task 状态机：proposed / approved / ready / running / review / passed / failed / blocked / canceled；
- 依赖 DAG：前置未通过不会进入 ready；
- 并发上限、租约、超时、暂停/恢复；
- QA 只读复核，只能 accept/reject；
- 驳回生成返工，最多两层，超过升级会议；
- 取消 Task 会真正中止对应 Agent run 与命令；
- Mission 收尾会中止全部运行中的 Agent/命令。

### 资产图与探索图

- 力导向资产图：拖拽固定、双击释放、缩放、平移、边点击、子树折叠、归档/恢复；
- 资产类型、关系箭头、根路径与下一跳高亮；
- 探索图卡片：动作、utility、风险、信息增益、frontier；
- 12 类默认动作、死路/阻断回退、bestPath；
- 图例、导航小地图、画布工具条；
- 布局、图例位置、折叠状态按项目持久化。

### 轨迹

- git 风格泳道：Agent 并行、事件流转、跨泳道引用；
- 时间线筛选、角色泳道折叠；
- 每条命令自动写入 trace，不可修改；
- 支持按项目/角色/事件类型过滤。

### 证据与命令

- 专员只能通过受控工具执行命令；
- 命令输出落 artifact，命令详情可查看脱敏后的输出；
- QA 证据读取包含命令、退出码、输出预览、资产、漏洞、轨迹；
- 输出、看板、轨迹、记忆等自由文本统一脱敏；
- 命令取消/任务取消/Mission 收尾会终止对应进程。

### 多 Agent

- 总指挥：人类唯一对话接口；
- 参谋：规划、探索图、Task DAG；
- 专员：recon / vuln / exploit / reverse / privesc / lateral / report；
- QA：只读验收；
- 每个角色独立工具箱、上下文预算、模型档位；
- 工具按真实名称 deny + 执行期 guard，未分配 MCP 工具不可见。

### 模型与提示词

- 模型注册表：名称、Base URL、协议、模型 id、思考深度；
- API Key 只写入 DSH credentials，不写插件设置；
- 模型档位：fast / deep / vision / dsh 与自定义档位；
- 角色路由：总指挥 / 参谋 / 专员 / QA；
- 提示词中心：安全协议、通用准则、核心角色、7 个专员角色、本轮规则、上下文模板、AI 编排、最终预览；
- 空字段不注入，运行时不回退隐藏提示词；
- Prompt 预览与运行时使用同一套 settings。

### 技能与 MCP

- 技能目录：支持根目录/任意层 `SKILL.md` 与 `<name>.md`，递归扫描；
- 解析 frontmatter：name、description、whenToUse、roles、actions、assetKinds、keywords、priority、preload；
- 技能扫描诊断：访问目录数、检查文件数、无效条目、截断原因；
- 渐进式加载：只注入 Top N 技能目录，Agent 按需调用 `venery_skill_search` / `venery_skill_load`；
- 技能正文有单文件与总字节上限；
- MCP 服务：读取 DSH mcpManager 状态、探测、重启；
- 支持添加 stdio / Streamable HTTP MCP 服务；
- 按 Agent 挂载 MCP，未分配服务工具一律 deny；
- AI 自动配置：默认跟随 DSH，可选 fast/deep/vision/dsh；只生成建议，不自动保存。

### 设置中心

- 三栏结构：领域 → 页面 → 内容；
- 支持 1440 / 1180 / 1024 / 900 / 390 宽度；
- 切页保留未保存草稿；
- 关闭/遮罩/Esc 时有未保存确认；
- 保存按钮统一右对齐；
- 设置窗口贴右、上下满屏，内容独立滚动；
- 深浅色与 DSH 主题跟随、密度、强调色；
- 所有按钮有可见/可用/加载/禁用原因。

---

## 工作原理

```text
人类
  │  scope / 纪律 / 目标
  ▼
总指挥 ──→ 参谋（计划 / 探索图 / Task DAG）
  │
  ▼
Task 调度器（并发、租约、暂停、截止）
  │
  ▼
专员 Agent（受控工具）
  ├─ 执行命令（sandbox / host）
  ├─ 资产图 / 漏洞 / 看板 / 记忆 / 轨迹
  └─ 提交证据
  ▼
QA（只读复核）
  ├─ accept → 可交付
  └─ reject → 返工（两层上限）→ 会议
  ▼
人类（收尾 / 报告 / 暂停 / 停止 / 删除）
```

所有写操作经过 CommandBus：

- capability 校验；
- 项目绑定；
- 状态守卫；
- 幂等键；
- 事件持久化成功后才产生副作用。

---

## 环境要求

- Linux / macOS / Windows（DSH 支持的环境）；
- Node.js ≥ 20；
- npm 或 pnpm；
- 已安装并运行 DeepSeek Harness Web；
- 浏览器：Chrome / Edge 110+（推荐）。

运行期零外部依赖（`dependencies: {}`），构建与测试依赖为 devDependencies。

---

## 安装

### 1. 获取代码

```bash
git clone <你的仓库地址> dsh-venery
cd dsh-venery
```

### 2. 安装依赖并构建

```bash
npm install
npm run build
```

构建产物：

```text
dist/index.js    Host 插件
dist/client.js   Web 客户端
```

### 3. 安装到 DSH

在 DSH 的插件管理中：

- 打开 **Plugins / 插件**；
- 选择 **Add plugin / 添加插件**；
- 选择本项目目录；
- 或在可用的 DSH 版本中使用 `plugin_manager` 的 `install_bundle` 指向本项目目录。

### 4. 重启并打开

Host 模块不会因浏览器刷新而热替换。安装或升级后：

1. 重启 DSH Web 进程；
2. 刷新页面；
3. 侧栏出现「狩猎」图标；
4. 点击进入驾驶舱。

---

## 快速开始

1. **新建项目**
   - 填写项目名与授权 scope；
   - scope 示例：`example.com, 192.0.2.0/24`；
   - 不要用裸 TLD（如 `com`）作为 scope。

2. **向总指挥提出目标**
   - 底部「对话」只连接总指挥；
   - 例如：「对 example.com 做授权范围内的漏洞验证，优先高危」。

3. **批准计划**
   - 总指挥请求参谋产出计划；
   - 计划包含 Task、依赖、验收标准；
   - 人类批准后进入调度。

4. **专员执行**
   - 调度器按并发上限派发；
   - 专员只能使用当前 Task 对应的工具；
   - 命令输出写入 artifact，资产/漏洞/看板/轨迹更新。

5. **QA 复核**
   - QA 读取证据；
   - accept → 任务通过；
   - reject → 返工，超过上限升级会议。

6. **人类收尾**
   - 查看资产图、探索图、漏洞、看板、轨迹；
   - 导出图/报告；
   - 暂停/继续/设置截止/停止成员/收尾 Mission。

---

## 命令执行模式

设置中心 → 身份与授权 → 命令与安全：

### 沙箱模式（默认）

- 只允许 `docker`；
- 允许下载镜像、创建/运行容器、容器内 root 执行；
- 禁止宿主目录挂载、特权容器、宿主 network/PID/IPC/USERNS/UTS/CGROUP 等；
- 禁止 `docker.sock`、`docker compose/swarm/plugin/buildx` 等逃逸路径。

适合希望把执行限制在容器内的场景。

### 跟随主机用户

- 使用 DSH 进程所在系统用户的 shell 权限；
- 可执行该用户能执行的任意命令；
- **风险最高**，仅在你完全信任当前环境与目标时使用。

> 这是个人本地 DSH 插件的灵活性设计。请自行承担命令执行风险。

---

## 模型配置

设置中心 → 模型与 Agent：

1. **模型注册表**
   - 名称；
   - Base URL；
   - 协议（OpenAI Completions / Responses / Anthropic Messages）；
   - 模型 id；
   - 思考深度；
   - API Key（写入 DSH credentials）；
2. **模型档位**
   - fast / deep / vision / dsh；
   - 绑定注册表模型或直接 provider/model；
   - 路由预览；
3. **角色路由**
   - 总指挥 / 参谋 / 专员 / QA；
   - 每个角色最终解析到的 provider/model；
4. **Agent 默认配置**
   - 代号、档位、追加提示词；
5. **提示词中心**
   - 31 个可编辑提示词字段；
   - 支持空字段关闭；
   - 最终预览；
6. **技能与 MCP**
   - 技能目录、递归扫描；
   - MCP 服务状态、探测、重启、添加；
   - Agent 挂载矩阵；
   - AI 自动配置。

> 如果 fast 档未配置 provider/model，AI 自动配置会提示补全，或选择「跟随 DSH 默认」。

---

## 数据与隐私

- 数据默认目录：`$DSH_HOME/recon/v2`；
- 每个项目/任务/事件/命令输出保存在本机；
- 插件没有遥测、没有远程上报、没有自动上传；
- API Key 存放在 DSH credentials，不写入插件设置；
- MCP 的 env/headers 由使用者自行填写，保存在本机 settings；请不要把真实密钥提交到 Git；
- 导出的报告、截图、命令输出可能包含目标敏感信息，分享前请自行脱敏。

---

## 目录结构

```text
dsh-venery/
├─ src/
│  ├─ host/                 Host 插件：事件、任务、Agent、HTTP、存储
│  ├─ client/               Web 客户端：React 组件、Canvas、设置中心
│  └─ shared/               共享类型、协议、提示词种子
├─ test/                    单元/集成/重放/并发/安全/性能/E2E
├─ scripts/                 构建、静态检查
├─ locale/                  插件卡片文案
├─ docs/                    插件详情与预览图
├─ dist/                    构建产物
├─ cordis.patch.yml         DSH 插件声明
├─ package.json
└─ tsconfig.json
```

---

## 开发

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
npm run verify
```

常用脚本：

| 命令 | 作用 |
|---|---|
| `npm run typecheck` | TypeScript 严格类型检查 |
| `npm run lint` | 仓库静态约束检查 |
| `npm run build` | 构建 Host + Client |
| `npm test` | 全部 Vitest |
| `npm run test:unit` | 单元测试 |
| `npm run test:integration` | 集成测试 |
| `npm run test:replay` | 事件重放测试 |
| `npm run test:security` | 安全测试 |
| `npm run test:e2e` | HTTP/SSE E2E |
| `npm run verify` | 完整发布前验证 |

发布前请确保：

- `package.json` 版本与构建产物一致；
- `npm run verify` 全绿；
- 真实浏览器走查主界面、设置、右侧抽屉、项目切换；
- 没有提交 `settings.json`、`events.jsonl`、artifact、截图或密钥。

---

## 已知限制

- 浏览器工具只实现受控 `fetch`，截图未启用；
- MCP 传输支持 `stdio` 与 `streamable-http`；旧版独立 SSE（`/sse` + `/message`）需要额外代理；
- 运行时不会热替换 Host 模块，升级后需重启 DSH；
- 没有内置 Playwright 浏览器 E2E，视觉走查需人工；
- Canvas 大规模节点（2000+）性能依赖机器，未做完整压测；
- 沙箱模式依赖 Docker 可用；Docker 不可用时只能使用 host 模式；
- 命令执行风险由使用者承担，插件不提供网络隔离承诺。

---

## 安全建议

1. 只在你拥有或明确授权的目标上使用；
2. scope 尽量精确，不要使用裸 TLD 或过宽 CIDR；
3. 优先使用沙箱模式；
4. 不要把 DSH 暴露在公网；如必须暴露，使用 DSH 的会话准入和反向代理；
5. 不要在 settings、看板、轨迹、报告中写入明文密钥；
6. 定期检查 `settings.json` 与命令输出；
7. 分享截图/报告前脱敏目标、IP、域名、凭据与个人信息。

---

## 免责声明

本项目按「现状」提供，不附带任何明示或暗示担保。

使用者必须：

- 获得目标所有者的明确书面授权；
- 遵守当地法律法规与组织安全政策；
- 对执行命令、扫描、利用、数据访问与报告内容承担全部责任；
- 不将本项目用于未授权访问、破坏、隐私侵犯、勒索或其他违法活动。

作者与贡献者不对任何直接或间接损失、数据泄露、法律责任或第三方索赔负责。

如果你不同意上述条款，请勿使用本项目。

---

## 贡献

欢迎提交 Issue / Pull Request：

- 不要提交真实目标、真实凭据、客户数据、个人路径；
- 不要提交 `settings.json`、`events.jsonl`、artifact、截图；
- 新增功能请附带测试；
- UI 变更请附截图或文字走查说明；
- 安全相关改动请优先说明威胁模型与边界。

---

## 许可

MIT License。详见 [LICENSE](LICENSE)。

---

## 致谢

- DeepSeek Harness 提供的插件、Agent、工具与 Web 运行时；
- 所有在授权范围内进行防御性安全研究的研究者。
