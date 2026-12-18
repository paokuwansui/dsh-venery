/**
 * Scoped tool registration for one Agent run.
 *
 * Tools only translate arguments and call the role-bound RoleApi; authorization
 * and state guards stay in the command bus.
 */

import type { DshAgentContext, DshToolDefinition, DshTools } from '../contracts/dsh.js'
import type { RoleApi } from './role-api.js'
import type { SpecialistApi, StaffApi, CommanderApi, QaApi } from './api-types.js'
import type { ExecRole } from './roles.js'
import { toolboxFor } from './roles.js'
import { asAppError, isVeneryError } from '../contracts/errors.js'
import { redactSecrets } from '../integration/redact.js'
import { isSafeBlobPath } from '../domain/queries.js'
import { specialistToolsFor } from '../../shared/specialist-roles.js'

export interface ToolDeps {
  role: ExecRole
  taskId: string | null
  specialistRole?: string
  skillRuntime?: import('../skills/skill-router.js').RunSkillRuntime
  api: RoleApi
  allowedTools?: string[]
  toolTimeoutMs?: number
}

interface ToolSpec {
  name: string
  description: string
  parameters: Record<string, unknown>
  run(api: RoleApi, args: Record<string, unknown>, signal?: AbortSignal): Promise<unknown>
}

const CONTENT_SCHEMA = { type: 'object', additionalProperties: true } as const

const str = (description: string): Record<string, unknown> => ({ type: 'string', description })
const optionalStr = (description: string): Record<string, unknown> => ({ type: 'string', description })
const num = (description: string): Record<string, unknown> => ({ type: 'number', description })
const strArray = (description: string): Record<string, unknown> => ({ type: 'array', items: { type: 'string' }, description })

function requireString(args: Record<string, unknown>, key: string): string {
  const value = args[key]
  if (typeof value !== 'string' || value.trim().length === 0) throw new Error(`参数 ${key} 必须是非空字符串`)
  return value
}

function optionalString(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key]
  if (value === undefined || value === null || value === '') return undefined
  if (typeof value !== 'string') throw new Error(`参数 ${key} 必须是字符串`)
  return value
}

function optionalNumber(args: Record<string, unknown>, key: string): number | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error(`参数 ${key} 必须是数字`)
  return value
}

function stringList(args: Record<string, unknown>, key: string): string[] {
  const value = args[key]
  if (value === undefined || value === null) return []
  if (!Array.isArray(value) || value.some((item) => typeof item !== 'string')) throw new Error(`参数 ${key} 必须是字符串数组`)
  return value as string[]
}

function objectArgs(args: Record<string, unknown>, key: string): Record<string, unknown> | undefined {
  const value = args[key]
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'object' || Array.isArray(value)) throw new Error(`参数 ${key} 必须是对象`)
  return value as Record<string, unknown>
}

function specialist(api: RoleApi): SpecialistApi { return api as SpecialistApi }
function staff(api: RoleApi): StaffApi { return api as StaffApi }
function commander(api: RoleApi): CommanderApi { return api as CommanderApi }
function qa(api: RoleApi): QaApi { return api as QaApi }

const SEVERITIES = ['critical', 'high', 'medium', 'low', 'info']
const KINDS = ['root', 'domain', 'ip', 'cidr', 'service', 'url', 'endpoint', 'tech', 'cert', 'asset']
const BOARD_KINDS = ['plan', 'decision', 'finding', 'fact', 'technique', 'blocker', 'handoff', 'question', 'answer', 'meeting', 'note']

const SPECS: ToolSpec[] = [
  {
    name: 'venery_environment_get',
    description: '读取当前 Mission 的全局环境清单（执行后端、沙箱、工具、技能、能力、安装策略）。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => api.environmentGet(),
  },
  {
    name: 'venery_environment_probe',
    description: '重新探测本机/DSH/Docker/技能/工具，并更新全局环境清单。环境初始化任务应首先调用。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => api.environmentProbe(),
  },
  {
    name: 'venery_environment_prepare',
    description: '在 Docker 后端准备任务沙箱：检查/拉取基础镜像并创建 Mission 容器，工具安装只在沙箱内发生。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => api.environmentPrepare(),
  },
  {
    name: 'venery_tool_register',
    description: '登记可复用的已安装/生成工具（复杂 Python 工具必须登记；一次性小脚本不需要），写入全局环境清单。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        name: str('工具名'), kind: { type: 'string', enum: ['installed', 'generated'], description: 'installed 或 generated' },
        capabilityIds: strArray('满足的能力 ID'), path: str('工具路径'), version: str('版本'), notes: str('来源、测试与用法'),
      },
      required: ['name', 'kind'],
    },
    run: async (api, args) => api.toolRegister({
      name: requireString(args, 'name'),
      kind: requireString(args, 'kind') as 'installed' | 'generated',
      capabilityIds: stringList(args, 'capabilityIds'),
      path: optionalString(args, 'path') ?? '',
      version: optionalString(args, 'version') ?? '',
      notes: optionalString(args, 'notes') ?? '',
    }),
  },
  {
    name: 'venery_environment_declare',
    description: '把当前环境清单写入全局声明和记忆，供其他 Agent 读取。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => api.environmentDeclare(),
  },
  {
    name: 'venery_environment_task_start',
    description: '在人类确认目标/方案后，把环境检查作为项目第一个任务创建并派发（仅总指挥）。环境任务通过后，再调用 venery_request_plan 让参谋出计划。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => commander(api).environmentTaskStart(),
  },
  {
    name: 'venery_task_context',
    description: '读取当前 Task、验收标准、已有证据、相关看板/轨迹/记忆与 scope。执行前先调用。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => api.taskContext(),
  },
  {
    name: 'venery_task_list',
    description: '列出当前 Mission 的任务、状态、角色、负责人与验收摘要（无绑定 Task 的角色使用）。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => api.taskList(),
  },
  {
    name: 'venery_finding_list',
    description: '列出当前 Mission 的 findings（含 assetId 为空的 finding），支持严重度/状态过滤。',
    parameters: { type: 'object', additionalProperties: false, properties: { severity: optionalStr('严重度'), status: optionalStr('状态'), limit: num('数量上限') } },
    run: async (api, args) => api.findingList({ ...(optionalString(args, 'severity') === undefined ? {} : { severity: optionalString(args, 'severity') as string }), ...(optionalString(args, 'status') === undefined ? {} : { status: optionalString(args, 'status') as string }), limit: optionalNumber(args, 'limit') ?? 500 }),
  },
  {
    name: 'venery_graph_query',
    description: '只读查询资产图（按关键词/类型），返回当前视野内的节点、关系与漏洞。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { q: optionalStr('关键词'), kind: optionalStr(KINDS.join('|')), limit: num('返回上限（默认 200）') },
    },
    run: async (api, args) => api.graphQuery({
      q: optionalString(args, 'q') ?? '',
      ...(optionalString(args, 'kind') === undefined ? {} : { kind: optionalString(args, 'kind') as string }),
      limit: optionalNumber(args, 'limit') ?? 200,
    }),
  },
  {
    name: 'venery_run_command',
    description: '在 Task 范围内执行一条命令。目标必须在 scope 内；返回 commandId、退出码与脱敏输出尾部。完整输出落在 blob。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        command: str('要执行的命令'),
        purpose: str('这条命令要证明什么'),
        timeoutMs: num('超时毫秒，默认使用插件配置'),
      },
      required: ['command', 'purpose'],
    },
    run: async (api, args, signal) => {
      const result = await specialist(api).runCommand({
        command: requireString(args, 'command'),
        purpose: requireString(args, 'purpose'),
        ...(optionalNumber(args, 'timeoutMs') === undefined ? {} : { timeoutMs: optionalNumber(args, 'timeoutMs') as number }),
        ...(signal === undefined ? {} : { signal }),
      })
      return {
        commandId: result.commandId,
        exitCode: result.exitCode,
        timedOut: result.timedOut,
        durationMs: result.durationMs,
        outputPath: result.outputPath,
        stdoutTail: wrapUntrusted('command-stdout', result.stdoutTail),
        stderrTail: wrapUntrusted('command-stderr', result.stderrTail),
        hint: '把 commandId 放入 task_submit 的证据；完整输出通过受控 blob 读取。',
      }
    },
  },
  {
    name: 'venery_browser',
    description: '受控页面读取：只抓取授权 scope 内 URL 的文本并保存 artifact；不支持截图。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { action: { type: 'string', enum: ['fetch'], description: '动作：只支持 fetch' }, url: optionalStr('目标 URL'), note: optionalStr('备注') },
      required: ['action'],
    },
    run: async (api, args) => specialist(api).browser({
      action: 'fetch',
      ...(optionalString(args, 'url') === undefined ? {} : { url: optionalString(args, 'url') as string }),
      ...(optionalString(args, 'note') === undefined ? {} : { note: optionalString(args, 'note') as string }),
    }),
  },
  {
    name: 'venery_asset_upsert',
    description: '登记或更新资产节点。必须带 commandId 证据。同一 kind+value 会自动更新而不是重复添加。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        kind: { type: 'string', enum: KINDS, description: '资产类型' },
        value: str('资产值（域名/IP/URL 等）'),
        label: optionalStr('展示名'),
        ip: optionalStr('IP'), port: optionalStr('端口'), proto: optionalStr('协议'),
        tech: strArray('技术栈'), tags: strArray('标签'), note: optionalStr('备注'),
        commandId: str('产生该资产证据的命令 ID'),
      },
      required: ['kind', 'value', 'commandId'],
    },
    run: async (api, args) => specialist(api).assetUpsert({
      kind: requireString(args, 'kind') as import('../../shared/entities.js').Asset['kind'],
      value: requireString(args, 'value'),
      ...(optionalString(args, 'label') === undefined ? {} : { label: optionalString(args, 'label') as string }),
      ...(optionalString(args, 'ip') === undefined ? {} : { ip: optionalString(args, 'ip') as string }),
      ...(optionalString(args, 'port') === undefined ? {} : { port: optionalString(args, 'port') as string }),
      ...(optionalString(args, 'proto') === undefined ? {} : { proto: optionalString(args, 'proto') as string }),
      tech: stringList(args, 'tech'),
      tags: stringList(args, 'tags'),
      ...(optionalString(args, 'note') === undefined ? {} : { note: optionalString(args, 'note') as string }),
      commandId: requireString(args, 'commandId'),
    }),
  },
  {
    name: 'venery_asset_link',
    description: '登记资产关系（from --type--> to）。必须带 commandId。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { from: str('起点资产 ID'), to: str('终点资产 ID'), type: str('关系类型'), label: optionalStr('展示名'), note: optionalStr('备注'), commandId: str('命令 ID') },
      required: ['from', 'to', 'type', 'commandId'],
    },
    run: async (api, args) => specialist(api).assetLink({
      from: requireString(args, 'from'),
      to: requireString(args, 'to'),
      type: requireString(args, 'type'),
      ...(optionalString(args, 'label') === undefined ? {} : { label: optionalString(args, 'label') as string }),
      ...(optionalString(args, 'note') === undefined ? {} : { note: optionalString(args, 'note') as string }),
      commandId: requireString(args, 'commandId'),
    }),
  },
  {
    name: 'venery_finding_upsert',
    description: '登记漏洞，初始状态只能是 open。必须提供至少一个 commandId 证据；QA 通过后系统才升级为 verified。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        assetId: optionalStr('关联资产 ID'), title: str('标题'), severity: { type: 'string', enum: SEVERITIES, description: '严重级别' },
        type: str('漏洞类型'), endpoint: optionalStr('端点'), param: optionalStr('参数'), payload: optionalStr('载荷'),
        cve: optionalStr('CVE'), description: optionalStr('描述'), commandIds: strArray('命令 ID 列表（至少一个）'),
      },
      required: ['title', 'severity', 'type', 'commandIds'],
    },
    run: async (api, args) => specialist(api).findingUpsert({
      ...(optionalString(args, 'assetId') === undefined ? {} : { assetId: optionalString(args, 'assetId') as string }),
      title: requireString(args, 'title'),
      severity: requireString(args, 'severity') as import('../../shared/entities.js').Severity,
      type: requireString(args, 'type'),
      ...(optionalString(args, 'endpoint') === undefined ? {} : { endpoint: optionalString(args, 'endpoint') as string }),
      ...(optionalString(args, 'param') === undefined ? {} : { param: optionalString(args, 'param') as string }),
      ...(optionalString(args, 'payload') === undefined ? {} : { payload: optionalString(args, 'payload') as string }),
      ...(optionalString(args, 'cve') === undefined ? {} : { cve: optionalString(args, 'cve') as string }),
      ...(optionalString(args, 'description') === undefined ? {} : { description: optionalString(args, 'description') as string }),
      commandIds: stringList(args, 'commandIds'),
    }),
  },
  {
    name: 'venery_report_write',
    description: '报告角色写 Markdown 报告到 artifacts（只读角色唯一写入能力；不得包含明文凭据）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { title: str('报告标题'), markdown: str('Markdown 正文'), filename: optionalStr('文件名，如 report.md') },
      required: ['title', 'markdown'],
    },
    run: async (api, args) => specialist(api).reportWrite({
      title: requireString(args, 'title'),
      markdown: requireString(args, 'markdown'),
      ...(optionalString(args, 'filename') === undefined ? {} : { filename: optionalString(args, 'filename') as string }),
    }),
  },
  {
    name: 'venery_task_submit',
    description: '提交 Task 证据进入 QA。至少一种证据：commandId/nodeId/vulnId/path。目标不可达/实在无法完成时，用 outcome=unobtainable 并附上尝试证据和原因，由 QA 判断是否通过；不要用 block 卡住串行链。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        summary: str('结论摘要'), commandIds: strArray('命令 ID'), sourceTaskIds: strArray('引用的上游 Task ID（报告 Task 使用）'), nodeIds: strArray('资产 ID'),
        vulnIds: strArray('漏洞 ID'), paths: strArray('blob 相对路径（commands/…、browser/…、artifacts/…）'),
        outcome: { type: 'string', enum: ['completed', 'unobtainable'], description: 'completed=正常完成；unobtainable=有证据证明目标不可达/实在无法执行，交 QA 判定是否通过' },
      },
      required: ['summary'],
    },
    run: async (api, args) => {
      const paths = stringList(args, 'paths')
      for (const path of paths) if (!isSafeBlobPath(path)) throw new Error(`证据路径非法：${path}`)
      return specialist(api).taskSubmit({
        summary: requireString(args, 'summary'),
        commandIds: stringList(args, 'commandIds'),
        sourceTaskIds: stringList(args, 'sourceTaskIds'),
        nodeIds: stringList(args, 'nodeIds'),
        vulnIds: stringList(args, 'vulnIds'),
        paths,
        ...((optionalString(args, 'outcome') === 'unobtainable') ? { outcome: 'unobtainable' as const } : {}),
      })
    },
  },
  {
    name: 'venery_task_block',
    description: '阻塞当前 Task 用于真正的技术/环境/权限故障；不要以等待授权为理由。若目标不可达、任务实在无法完成，应改用 venery_task_submit 的 outcome=unobtainable 并附尝试证据交 QA 判定，避免卡住串行依赖。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { reason: str('阻塞原因') }, required: ['reason'],
    },
    run: async (api, args) => specialist(api).taskBlock({ reason: requireString(args, 'reason') }),
  },
  {
    name: 'venery_handoff_write',
    description: '写结构化交接（落在看板 handoff 条目）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { summary: str('摘要'), detail: str('正文') }, required: ['summary', 'detail'],
    },
    run: async (api, args) => specialist(api).handoffWrite({ summary: requireString(args, 'summary'), detail: requireString(args, 'detail') }),
  },
  {
    name: 'venery_board_post',
    description: '写看板条目（协作记忆，不是任务状态）。必须同时提供 summary 与 detail。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        kind: { type: 'string', enum: BOARD_KINDS, description: '条目类型' },
        summary: str('摘要'), detail: str('正文'),
        refs: objectArgsSchema('引用'),
      },
      required: ['kind', 'summary', 'detail'],
    },
    run: async (api, args) => api.boardPost({
      kind: requireString(args, 'kind') as import('../../shared/entities.js').BoardEntry['kind'],
      summary: requireString(args, 'summary'),
      detail: requireString(args, 'detail'),
      ...(objectArgs(args, 'refs') === undefined ? {} : { refs: normalizeRefs(objectArgs(args, 'refs') as Record<string, unknown>) }),
    }),
  },
  {
    name: 'venery_trace_record',
    description: '写一条自定义轨迹（审计用，不可修改）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        kind: { type: 'string', enum: ['decision', 'execution', 'discovery', 'qa', 'exception', 'system'], description: '类别' },
        title: str('标题'), detail: optionalStr('详情'),
        refs: objectArgsSchema('引用'), commandId: optionalStr('命令 ID'),
      },
      required: ['kind', 'title'],
    },
    run: async (api, args) => api.traceRecord({
      kind: requireString(args, 'kind') as import('../../shared/entities.js').Trace['kind'],
      title: requireString(args, 'title'),
      detail: optionalString(args, 'detail') ?? '',
      ...(objectArgs(args, 'refs') === undefined ? {} : { refs: stringRecord(objectArgs(args, 'refs') as Record<string, unknown>) }),
      ...(optionalString(args, 'commandId') === undefined ? {} : { commandId: optionalString(args, 'commandId') as string }),
    }),
  },
  {
    name: 'venery_memory_search',
    description: '检索相关的长期记忆（只读，最多 8 条）。记忆不是当前事实。',
    parameters: { type: 'object', additionalProperties: false, properties: { q: optionalStr('关键词'), limit: num('返回上限') } },
    run: async (api, args) => api.memorySearch({ q: optionalString(args, 'q') ?? '', limit: optionalNumber(args, 'limit') ?? 8 }),
  },
  {
    name: 'venery_memory_add',
    description: '写入长期记忆（仅总指挥/参谋）。必须给出 source 来源。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        title: str('标题'), content: str('正文'), tags: strArray('标签'), scope: optionalStr('作用域，如 project / role:web'),
        source: str('来源'), confidence: num('置信度 0..1'),
      },
      required: ['title', 'content', 'source'],
    },
    run: async (api, args) => {
      const memoryApi = api as CommanderApi & StaffApi
      return memoryApi.memoryAdd({
        title: requireString(args, 'title'),
        content: requireString(args, 'content'),
        tags: stringList(args, 'tags'),
        ...(optionalString(args, 'scope') === undefined ? {} : { scope: optionalString(args, 'scope') as string }),
        source: requireString(args, 'source'),
        confidence: optionalNumber(args, 'confidence') ?? 0.6,
      })
    },
  },
  {
    name: 'venery_exploration_next',
    description: '取 utility 最高的探索前沿并创建/推进 Task。无前沿时返回 done。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => (api as CommanderApi & StaffApi).explorationNext(),
  },
  {
    name: 'venery_exploration_mark',
    description: '标记探索边 known/dead/blocked/candidate，并附证据与说明。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        edgeId: str('探索边 ID'),
        status: { type: 'string', enum: ['known', 'dead', 'blocked', 'candidate'], description: '目标状态' },
        commandIds: strArray('证据命令 ID'), note: optionalStr('说明'),
      },
      required: ['edgeId', 'status'],
    },
    run: async (api, args) => (api as CommanderApi & StaffApi).explorationMark({
      edgeId: requireString(args, 'edgeId'),
      status: requireString(args, 'status') as 'known' | 'dead' | 'blocked' | 'candidate',
      commandIds: stringList(args, 'commandIds'),
      note: optionalString(args, 'note') ?? '',
    }),
  },
  {
    name: 'venery_candidate_propose',
    description: '为某个已知目标提交针对性候选动作（仅参谋）。无合理动作时提交空数组，系统会标记该目标已评审。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        nodeId: str('探索节点 ID'),
        rationale: optionalStr('整体判断理由'),
        actions: {
          type: 'array',
          description: '目标特有候选动作；最多 5 个；没有合理动作时传空数组',
          items: {
            type: 'object',
            additionalProperties: false,
            properties: {
              action: str('动作代码，小写字母/数字/下划线'),
              label: str('动作标题'),
              role: str('执行角色：recon/vuln/exploit/reverse/privesc/lateral/report'),
              goal: str('本次动作要取得的目标'),
              acceptance: str('可复核验收标准'),
              rationale: optionalStr('为什么这个动作适合该目标'),
              requiredEvidence: strArray('必需证据'),
              risk: num('风险 0..5'),
              cost: num('成本 1..5'),
              infoGain: num('信息增益 1..5'),
              confidence: num('置信度 0..1'),
            },
            required: ['action', 'label', 'role', 'goal', 'acceptance', 'risk', 'cost', 'infoGain', 'confidence'],
          },
        },
      },
      required: ['nodeId', 'actions'],
    },
    run: async (api, args) => {
      const actions = arrayObjects(args, 'actions').map((item) => {
        const risk = optionalNumber(item, 'risk')
        const cost = optionalNumber(item, 'cost')
        const infoGain = optionalNumber(item, 'infoGain')
        const confidence = optionalNumber(item, 'confidence')
        if (risk === undefined || cost === undefined || infoGain === undefined || confidence === undefined) {
          throw new Error('候选动作必须提供 risk/cost/infoGain/confidence')
        }
        return {
          action: requireString(item, 'action'),
          label: requireString(item, 'label'),
          role: requireString(item, 'role'),
          goal: requireString(item, 'goal'),
          acceptance: requireString(item, 'acceptance'),
          rationale: optionalString(item, 'rationale') ?? '',
          requiredEvidence: stringList(item, 'requiredEvidence'),
          risk,
          cost,
          infoGain,
          confidence,
        }
      })
      return staff(api).candidatePropose({
        nodeId: requireString(args, 'nodeId'),
        rationale: optionalString(args, 'rationale') ?? '',
        actions,
      })
    },
  },
  {
    name: 'venery_meeting_report',
    description: '向当前恢复会议提交本阶段汇报（专员报告卡壳点；参谋提交解决方案）。只用于全员大会。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        meetingId: str('会议 ID'),
        stage: { type: 'string', enum: ['report', 'solution'], description: 'report=专员报告，solution=参谋方案' },
        text: str('汇报/方案正文'),
        taskId: optionalStr('关联 Task ID，可省略'),
      },
      required: ['meetingId', 'stage', 'text'],
    },
    run: async (api, args) => api.meetingReport({
      meetingId: requireString(args, 'meetingId'),
      stage: requireString(args, 'stage') === 'solution' ? 'solution' : 'report',
      text: requireString(args, 'text'),
      ...(optionalString(args, 'taskId') === undefined ? {} : { taskId: optionalString(args, 'taskId') as string }),
    }),
  },
  {
    name: 'venery_recovery_answer',
    description: '回复系统的“是否已结束”检查（仅总指挥）。目标未达成或仍有未验收 Task 时不能回答 finished。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        decision: { type: 'string', enum: ['finished', 'not_finished', 'waiting_human'] },
        summary: str('检查结论和卡壳点/下一步'),
        allHandsRequested: { type: 'boolean', description: '是否召开全员大会' },
        stuckPoints: strArray('卡壳点'),
      },
      required: ['decision', 'summary'],
    },
    run: async (api, args) => commander(api).recoveryAnswer({
      decision: requireString(args, 'decision') as 'finished' | 'not_finished' | 'waiting_human',
      summary: requireString(args, 'summary'),
      allHandsRequested: args['allHandsRequested'] === true,
      stuckPoints: stringList(args, 'stuckPoints'),
    }),
  },
  {
    name: 'venery_plan_get',
    description: '读取当前 Mission 的待批准计划、阶段、Task、依赖、假设与风险。仅用于展示和审查。',
    parameters: { type: 'object', additionalProperties: false, properties: { planId: optionalStr('计划 ID，可省略') } },
    run: async (api, args) => (api as CommanderApi & StaffApi).planGet({
      ...(optionalString(args, 'planId') === undefined ? {} : { planId: optionalString(args, 'planId') as string }),
    }),
  },
  {
    name: 'venery_plan_supersede',
    description: '废止当前计划并取消其未完成 Task；之后可重新规划。',
    parameters: { type: 'object', additionalProperties: false, properties: { planId: optionalStr('计划 ID，可省略'), reason: str('废止原因') }, required: ['reason'] },
    run: async (api, args) => (api as CommanderApi).planSupersede({ ...(optionalString(args, 'planId') === undefined ? {} : { planId: optionalString(args, 'planId') as string }), reason: requireString(args, 'reason') }),
  },
  {
    name: 'venery_plan_write',
    description: '提交计划与 Task DAG（仅参谋）。任务依赖用标题表达，系统解析为 ID 并检测环。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        summary: str('计划摘要'),
        phases: { type: 'array', items: { type: 'object', properties: { title: str('阶段名'), intent: str('意图') }, required: ['title'] }, description: '阶段' },
        tasks: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: str('标题'), goal: str('目标'), acceptance: str('验收'), role: str('执行角色'),
              dependsOnTitles: strArray('依赖标题'), assetIds: strArray('资产 ID'), priority: num('优先级 0..100'),
            },
            required: ['title', 'goal', 'acceptance', 'role'],
          },
          description: 'Task 草案',
        },
        assumptions: strArray('假设'), risks: strArray('风险'),
      },
      required: ['summary', 'tasks'],
    },
    run: async (api, args) => {
      const tasks = arrayObjects(args, 'tasks')
      return staff(api).planWrite({
        summary: requireString(args, 'summary'),
        phases: arrayObjects(args, 'phases').map((phase) => ({
          title: requireString(phase, 'title'),
          intent: optionalString(phase, 'intent') ?? '',
        })),
        tasks: tasks.map((task) => ({
          title: requireString(task, 'title'),
          goal: requireString(task, 'goal'),
          acceptance: requireString(task, 'acceptance'),
          role: requireString(task, 'role'),
          dependsOnTitles: stringList(task, 'dependsOnTitles'),
          assetIds: stringList(task, 'assetIds'),
          priority: optionalNumber(task, 'priority') ?? 50,
        })),
        assumptions: stringList(args, 'assumptions'),
        risks: stringList(args, 'risks'),
      })
    },
  },
  {
    name: 'venery_plan_approve',
    description: '批准参谋提交的计划并让 Mission 进入 running（仅总指挥）。人类说“批准计划”时调用。',
    parameters: { type: 'object', additionalProperties: false, properties: { planId: optionalStr('计划 ID，可省略') } },
    run: async (api, args) => commander(api).planApprove({
      ...(optionalString(args, 'planId') === undefined ? {} : { planId: optionalString(args, 'planId') as string }),
    }),
  },
  {
    name: 'venery_task_create',
    description: '创建 Task（人类/参谋为 proposed，总指挥为 approved）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: {
        title: str('标题'), goal: str('目标'), acceptance: str('验收'), role: str('执行角色'),
        dependsOn: strArray('依赖 Task ID'), assetIds: strArray('资产 ID'), priority: num('优先级'),
        agentName: optionalStr('专员代号'),
      },
      required: ['title', 'goal', 'acceptance', 'role'],
    },
    run: async (api, args) => (api as CommanderApi & StaffApi).taskCreate({
      title: requireString(args, 'title'),
      goal: requireString(args, 'goal'),
      acceptance: requireString(args, 'acceptance'),
      role: requireString(args, 'role'),
      dependsOn: stringList(args, 'dependsOn'),
      assetIds: stringList(args, 'assetIds'),
      priority: optionalNumber(args, 'priority') ?? 50,
      ...(optionalString(args, 'agentName') === undefined ? {} : {
        agent: { name: optionalString(args, 'agentName') as string, prompt: '', skills: [requireString(args, 'role')], mcp: [], tier: '' as const },
      }),
    }),
  },
  {
    name: 'venery_task_approve',
    description: '批准 proposed 状态的 Task（仅总指挥）。',
    parameters: { type: 'object', additionalProperties: false, properties: { taskId: str('Task ID') }, required: ['taskId'] },
    run: async (api, args) => commander(api).taskApprove({ taskId: requireString(args, 'taskId') }),
  },
  {
    name: 'venery_task_ready',
    description: '把 approved 且依赖满足的 Task 放入 ready（仅总指挥）。',
    parameters: { type: 'object', additionalProperties: false, properties: { taskId: str('Task ID') }, required: ['taskId'] },
    run: async (api, args) => commander(api).taskReady({ taskId: requireString(args, 'taskId') }),
  },
  {
    name: 'venery_task_assign',
    description: '把 ready/approved Task 派给空闲专员（仅总指挥；approved 会先进入 ready）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { taskId: str('Task ID'), agentId: optionalStr('指定 Agent ID') }, required: ['taskId'],
    },
    run: async (api, args) => commander(api).taskAssign({
      taskId: requireString(args, 'taskId'),
      ...(optionalString(args, 'agentId') === undefined ? {} : { agentId: optionalString(args, 'agentId') as string }),
    }),
  },
  {
    name: 'venery_task_reopen',
    description: '重开 blocked/failed Task（仅总指挥）。只用于暂时性失败（模型/工具/超时/依赖解除）或已恢复的前置条件；因证据不足/QA 否定而失败的 Task 必须提供新证据计划后才能重开。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { taskId: str('Task ID'), reason: str('重开原因') }, required: ['taskId', 'reason'],
    },
    run: async (api, args) => commander(api).taskReopen({ taskId: requireString(args, 'taskId'), reason: requireString(args, 'reason') }),
  },
  {
    name: 'venery_meeting_request',
    description: '召开会议（仅总指挥/人类）。会议自动生成三角色 brief，必须关闭。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { reason: str('触发原因'), agenda: optionalStr('议程') }, required: ['reason'],
    },
    run: async (api, args) => commander(api).meetingRequest({
      reason: requireString(args, 'reason'),
      ...(optionalString(args, 'agenda') === undefined ? {} : { agenda: optionalString(args, 'agenda') as string }),
    }),
  },
  {
    name: 'venery_meeting_close',
    description: '关闭当前会议并给出明确 decision；最终必须形成可执行结论或 blocker。',
    parameters: { type: 'object', additionalProperties: false, properties: { meetingId: optionalStr('会议 ID'), decision: str('决议'), action: { type: 'string', enum: ['none', 'reopen', 'cancel', 'fail'], description: '任务动作' }, taskId: optionalStr('Task ID') }, required: ['decision'] },
    run: async (api, args) => commander(api).meetingClose({ ...(optionalString(args, 'meetingId') === undefined ? {} : { meetingId: optionalString(args, 'meetingId') as string }), decision: requireString(args, 'decision'), action: (optionalString(args, 'action') === 'reopen' || optionalString(args, 'action') === 'cancel' || optionalString(args, 'action') === 'fail') ? optionalString(args, 'action') as 'reopen' | 'cancel' | 'fail' : 'none', ...(optionalString(args, 'taskId') === undefined ? {} : { taskId: optionalString(args, 'taskId') as string }) }),
  },
  {
    name: 'venery_mission_close',
    description: '收尾 Mission（仅总指挥；人类可强制）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { report: str('收尾报告'), force: { type: 'boolean', description: '强制收尾（通常只有人类可用）' } },
      required: ['report'],
    },
    run: async (api, args) => commander(api).missionClose({
      report: requireString(args, 'report'),
      force: args.force === true,
    }),
  },
  {
    name: 'venery_agent_stop',
    description: '停止非核心 Agent（仅总指挥）。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { agentId: str('Agent ID'), reason: str('原因') }, required: ['agentId', 'reason'],
    },
    run: async (api, args) => commander(api).agentStop({ agentId: requireString(args, 'agentId'), reason: requireString(args, 'reason') }),
  },
  {
    name: 'venery_request_plan',
    description: '请求参谋为本 Mission 产出一份计划（异步；完成后 Task 处于 proposed，等待批准）。',
    parameters: { type: 'object', additionalProperties: false, properties: { goal: str('本次规划目标') }, required: ['goal'] },
    run: async (api, args) => commander(api).requestPlan({ goal: requireString(args, 'goal') }),
  },
  {
    name: 'venery_request_staff_review',
    description: '请求参谋检查并优化当前任务流程（异步；只读分析，可补充 proposed 任务/候选动作，不直接派发、不执行扫描）。用于定期巡检或流程优化。',
    parameters: { type: 'object', additionalProperties: false, properties: { instruction: optionalStr('附加检查重点') } },
    run: async (api, args) => commander(api).requestStaffReview({
      ...(optionalString(args, 'instruction') === undefined ? {} : { instruction: optionalString(args, 'instruction') as string }),
    }),
  },
  {
    name: 'venery_evidence_read',
    description: '只读读取当前 Task 的证据、命令、资产、漏洞、轨迹与验收标准（QA/逆向/报告可用）。',
    parameters: { type: 'object', additionalProperties: false, properties: {} },
    run: async (api) => qa(api).evidenceRead(),
  },
  {
    name: 'venery_qa_accept',
    description: 'QA 通过验收（必须有有效证据）。若专员已用证据证明目标不可达/实在无法完成，可设置 outcome=unobtainable 并在 note 说明依据；任务仍会按通过处理以解除串行依赖。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { taskId: optionalStr('Task ID（默认当前 Task）'), note: optionalStr('结论说明'), outcome: { type: 'string', enum: ['completed', 'unobtainable'], description: 'completed=正常通过；unobtainable=证据证明目标不可达/无法执行，按通过处理并解除串行依赖' } },
    },
    run: async (api, args) => qa(api).qaAccept({
      ...(optionalString(args, 'taskId') === undefined ? {} : { taskId: optionalString(args, 'taskId') as string }),
      note: optionalString(args, 'note') ?? '',
      ...((optionalString(args, 'outcome') === 'unobtainable') ? { outcome: 'unobtainable' as const } : {}),
    }),
  },
  {
    name: 'venery_qa_reject',
    description: 'QA 驳回并生成返工 Task（最多两层）。必须指出具体错误/疏漏（reason），并给出至少 1 条成功条件（requiredEvidence）；给不出成功条件时，不要返工，改用 qa_accept 的 outcome=unobtainable 通过。',
    parameters: {
      type: 'object', additionalProperties: false,
      properties: { taskId: optionalStr('Task ID（默认当前 Task）'), reason: str('缺口原因'), requiredEvidence: strArray('成功条件/本次必须补充的最小证据（返工至少 1 条）'), suggestedRole: optionalStr('建议由哪个角色补证据'), recoverableBySameRole: { type: 'boolean', description: '当前角色能否自行补足' } },
      required: ['reason'],
    },
    run: async (api, args) => qa(api).qaReject({
      ...(optionalString(args, 'taskId') === undefined ? {} : { taskId: optionalString(args, 'taskId') as string }),
      reason: requireString(args, 'reason'),
      requiredEvidence: stringList(args, 'requiredEvidence'),
      ...(optionalString(args, 'suggestedRole') === undefined ? {} : { suggestedRole: optionalString(args, 'suggestedRole') as string }),
      ...(typeof args.recoverableBySameRole === 'boolean' ? { recoverableBySameRole: args.recoverableBySameRole } : {}),
    }),
  },
]

const SPEC_BY_NAME = new Map(SPECS.map((spec) => [spec.name, spec]))
const DYNAMIC_TOOL_NAMES = new Set(['venery_skill_search', 'venery_skill_load'])

export function toolNamesFor(role: ExecRole, specialistRole?: string): string[] {
  const selectable = (name: string): boolean => SPEC_BY_NAME.has(name) || DYNAMIC_TOOL_NAMES.has(name)
  if (role === 'specialist') {
    if (specialistRole === undefined || specialistRole.length === 0) return []
    const allowed = specialistToolsFor(specialistRole)
    if (allowed === null) return []
    return allowed.filter(selectable)
  }
  return toolboxFor(role).filter(selectable)
}

export function registerRunTools(agentCtx: DshAgentContext, deps: ToolDeps): () => void {
  const tools = agentCtx.get('tools') as DshTools | undefined
  if (tools === undefined) return () => undefined
  const disposers: Array<() => void> = []
  for (const name of (deps.allowedTools ?? toolNamesFor(deps.role, deps.specialistRole))) {
    if (name === 'venery_skill_search' || name === 'venery_skill_load') {
      const runtime = deps.skillRuntime
      if (runtime === undefined) continue
      const isLoad = name === 'venery_skill_load'
      disposers.push(tools.register({
        name,
        description: isLoad ? '加载技能正文（角色技能包或 DSH 原生技能，例如 recon-pipeline、active-scan）' : '搜索 Venery 与 DSH 技能目录，优先查找与当前角色/工具相关的技能',
        parameters: isLoad ? { type: 'object', properties: { name: { type: 'string' } }, required: ['name'], additionalProperties: false } : { type: 'object', properties: { query: { type: 'string' }, limit: { type: 'number' } }, additionalProperties: false },
        output: { schema: CONTENT_SCHEMA, render: (_args, value) => [{ type: 'text', text: redactSecrets(typeof value === 'string' ? value : JSON.stringify(value, null, 2)) }] },
        timeoutMs: 60_000,
        execute: async (args: unknown) => {
          const record = typeof args === 'object' && args !== null ? args as Record<string, unknown> : {}
          if (isLoad) {
            const result = await runtime.load(String(record.name ?? ''))
            return result ?? { ok: false, reason: '技能不在本次允许池、已加载或超过上限' }
          }
          return { ok: true, entries: await runtime.search(String(record.query ?? ''), Number(record.limit) || 8) }
        },
      }))
      continue
    }
    const spec = SPEC_BY_NAME.get(name)
    if (spec === undefined) continue
    const definition: DshToolDefinition = {
      name: spec.name,
      description: spec.description,
      parameters: spec.parameters,
      output: {
        schema: CONTENT_SCHEMA,
        render: (_args, value) => [{ type: 'text', text: redactSecrets(typeof value === 'string' ? value : JSON.stringify(value, null, 2)) }],
      },
      timeoutMs: deps.toolTimeoutMs ?? 86_400_000,
      execute: async (args, exec) => {
        if (typeof args !== 'object' || args === null || Array.isArray(args)) {
          throw new Error('工具参数必须是对象')
        }
        try {
          return normalizeToolOutput(await spec.run(deps.api, args as Record<string, unknown>, exec?.signal))
        } catch (error) {
          const appError = asAppError(error)
          if (isVeneryError(error)) {
            const detail = error.details === undefined ? '' : ` ${JSON.stringify(error.details)}`
            throw new Error(`[${appError.code}] ${appError.message}${detail}`)
          }
          throw error
        }
      },
    }
    try {
      disposers.push(tools.register(definition))
    } catch (error) {
      throw new Error(`注册工具 ${spec.name} 失败：${(error as Error).message}`)
    }
  }
  return () => {
    for (const dispose of disposers.splice(0)) dispose()
  }
}

function wrapUntrusted(source: string, text: string): string {
  if (text.trim().length === 0) return text
  return `<<<UNTRUSTED_DATA source="${source}" trust="none">>>\n${text}\n<<<END_UNTRUSTED_DATA>>>`
}

function normalizeRefs(input: Record<string, unknown>): Partial<import('../../shared/entities.js').BoardRefs> {
  const refs: Partial<import('../../shared/entities.js').BoardRefs> = {}
  for (const key of ['nodeIds', 'vulnIds', 'commandIds', 'taskIds', 'traceIds'] as const) {
    const value = input[key]
    if (Array.isArray(value)) refs[key] = value.filter((item): item is string => typeof item === 'string')
  }
  return refs
}

function stringRecord(input: Record<string, unknown>): Record<string, string[]> {
  const output: Record<string, string[]> = {}
  for (const [key, value] of Object.entries(input)) {
    if (Array.isArray(value)) output[key] = value.filter((item): item is string => typeof item === 'string')
  }
  return output
}

/** Canonical DSH tool values must be JSON objects; wrap list results as `{ items }`. */
export function normalizeToolOutput(value: unknown): unknown {
  if (Array.isArray(value)) return { items: value, count: value.length }
  if (value === null || typeof value !== 'object') return { value }
  return value
}

function arrayObjects(args: Record<string, unknown>, key: string): Array<Record<string, unknown>> {
  const value = args[key]
  if (value === undefined || value === null) return []
  if (!Array.isArray(value)) throw new Error(`参数 ${key} 必须是数组`)
  return value.map((item, index) => {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) throw new Error(`参数 ${key}[${index}] 必须是对象`)
    return item as Record<string, unknown>
  })
}

function objectArgsSchema(description: string): Record<string, unknown> {
  return { type: 'object', additionalProperties: true, description }
}

void objectArgs
void str
void num
void optionalStr
void strArray
