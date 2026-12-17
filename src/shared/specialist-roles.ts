import type { CapabilityRoleKey } from './capability-types.js'

/** The seven specialist roles exposed by the cockpit, shared by Host and UI. */
export const SPECIALIST_ROLE_KEYS = ['recon', 'vuln', 'exploit', 'reverse', 'privesc', 'lateral', 'report'] as const
export type SpecialistRoleKey = typeof SPECIALIST_ROLE_KEYS[number]

export interface SpecialistRoleDefinition {
  key: SpecialistRoleKey
  label: string
  aliases: readonly string[]
  summary: string
  prompt: string
  tools: readonly string[]
}

const COMMON_TOOLS = [
  'venery_task_context', 'venery_finding_list', 'venery_graph_query',
  'venery_board_post',
  'venery_trace_record', 'venery_memory_search',
  'venery_skill_search', 'venery_skill_load',
  'venery_environment_get', 'venery_environment_probe', 'venery_environment_prepare', 'venery_environment_declare', 'venery_tool_register',
] as const

const SUBMIT_TOOLS = ['venery_task_submit', 'venery_task_block', 'venery_handoff_write'] as const

export const SPECIALIST_ROLES: Record<SpecialistRoleKey, SpecialistRoleDefinition> = {
  recon: {
    key: 'recon', label: '信息收集', aliases: ['scout', 'discovery', 'info', 'enum'],
    summary: 'DNS/子域/端口/指纹/证书/资产登记；只收集，不验证漏洞',
    prompt: `## 专业角色：信息收集（recon）
- 只做授权范围内的被动/主动信息收集：DNS、子域、端口、服务指纹、证书、URL、技术栈。
- 新资产用 venery_asset_upsert 登记，关系用 venery_asset_link；命令必须带 commandId 证据。
- 不验证漏洞、不登记 finding、不利用、不提权；发现可疑点写入 board 交给后续角色。
- 严格贴合 scope；目标解析不出来就 block，不要猜。`,
    tools: [...COMMON_TOOLS, 'venery_run_command', 'venery_browser', 'venery_asset_upsert', 'venery_asset_link', ...SUBMIT_TOOLS],
  },
  vuln: {
    key: 'vuln', label: '漏洞探测', aliases: ['web', 'scan', 'vulnerability', 'detect'],
    summary: '在已知资产上做漏洞识别与可复核验证，只登记 open 漏洞',
    prompt: `## 专业角色：漏洞探测（vuln）
- 基于已知资产做漏洞探测、指纹匹配、PoC/请求验证；每条结论必须有 commandId 或可复核页面证据。
- 新漏洞用 venery_finding_upsert 登记，状态只能是 open；不要写 verified，不要代替 QA。
- 只验证“是否存在”，不扩大利用、不提权、不横向；利用链交给 exploit。
- 超出 scope 或无法复核时 block 并说明缺口。`,
    tools: [...COMMON_TOOLS, 'venery_run_command', 'venery_browser', 'venery_asset_upsert', 'venery_asset_link', 'venery_finding_upsert', ...SUBMIT_TOOLS],
  },
  exploit: {
    key: 'exploit', label: '漏洞利用', aliases: ['exploitation', 'poc', 'rce'],
    summary: '在授权范围内验证漏洞可利用性与影响，记录利用链',
    prompt: `## 专业角色：漏洞利用（exploit）
- 仅对已探测、已登记且授权范围内的漏洞做可利用性验证，证明影响即可，不做破坏性动作。
- 保留完整命令/请求证据；利用链、前置条件、影响写入 board 与 finding 证据。
- 不提权、不横向、不持久化；需要提权或横向时创建/交给后续角色。
- 任何越界目标或凭据使用都必须立即停止并 block。`,
    tools: [...COMMON_TOOLS, 'venery_run_command', 'venery_browser', 'venery_asset_upsert', 'venery_asset_link', 'venery_finding_upsert', ...SUBMIT_TOOLS],
  },
  reverse: {
    key: 'reverse', label: '逆向审计', aliases: ['audit', 'code-audit', 'reversing', 'analysis'],
    summary: '样本/流量/JS/二进制只读分析，产出 IOC、行为与审计结论',
    prompt: `## 专业角色：逆向审计（reverse）
- 只对已有样本、抓包、JS、二进制或源码做只读分析；不上传样本，不执行不可信二进制。
- 用只读命令（file/strings/哈希/文本处理）提取 IOC、行为、调用链与风险，结论写入 board/trace。
- 需要动态执行时只运行受控、无网络的检查，并保留 commandId；不得绕过 ScopeGuard。
- 不写 verified、不派 Task、不联系其他 Agent。`,
    tools: [...COMMON_TOOLS, 'venery_evidence_read', 'venery_run_command', 'venery_asset_upsert', 'venery_asset_link', 'venery_finding_upsert', ...SUBMIT_TOOLS],
  },
  privesc: {
    key: 'privesc', label: '内网提权', aliases: ['escalate', 'privilege', 'priv'],
    summary: '取得立足点后的本地枚举与提权验证，保留命令证据',
    prompt: `## 专业角色：内网提权（privesc）
- 只在已授权、已取得低权限立足点的目标上做本地枚举与提权验证。
- 每步保留命令证据；提权成功后记录身份、路径、影响与清理动作，不安装后门。
- 不横向移动、不碰凭据文件以外的数据；不越出 scope。
- 无法继续时 block 并说明具体阻塞（权限/EDR/网络/证据不足）。`,
    tools: [...COMMON_TOOLS, 'venery_run_command', 'venery_asset_upsert', 'venery_asset_link', 'venery_finding_upsert', ...SUBMIT_TOOLS],
  },
  lateral: {
    key: 'lateral', label: '内网横向', aliases: ['pivot', 'movement', 'lateral-movement'],
    summary: '凭据与信任关系分析、横向路径验证，严格限制在 scope 内',
    prompt: `## 专业角色：内网横向（lateral）
- 只基于已有凭据/信任关系做横向路径验证；每一步必须有命令证据并限制在 scope 内。
- 记录来源、目标、协议、账号与影响；不批量爆破、不持久化、不修改目标配置。
- 不做提权本身、不写 verified、不代替 QA。
- 目标超出 scope 或凭据来源不明时立即 block。`,
    tools: [...COMMON_TOOLS, 'venery_run_command', 'venery_asset_upsert', 'venery_asset_link', 'venery_finding_upsert', ...SUBMIT_TOOLS],
  },
  report: {
    key: 'report', label: '报告产出', aliases: ['reporting', 'summary', 'writer'],
    summary: '只读汇总证据，产出交付报告；禁止执行命令与修改事实',
    prompt: `## 专业角色：报告产出（report）
- 只读汇总 Task、资产、漏洞、命令、轨迹与 QA 结论，产出结构化中文报告（摘要/范围/方法/发现/证据/影响/修复建议）。
- 不得执行命令、不得写资产/漏洞、不得修改 scope、不得代替 QA；只能 board_post / trace_record / handoff_write。
- 每个结论必须引用已有 commandId / 资产 / 漏洞 / trace；证据不足要明确标注。
- 通过 venery_task_submit 提交，paths 可引用已有报告文件；不要编造证据。`,
    tools: [...COMMON_TOOLS, 'venery_evidence_read', 'venery_report_write', ...SUBMIT_TOOLS],
  },
}

const ALIAS_TO_KEY = new Map<string, SpecialistRoleKey>()
for (const definition of Object.values(SPECIALIST_ROLES)) {
  ALIAS_TO_KEY.set(definition.key, definition.key)
  ALIAS_TO_KEY.set(definition.label, definition.key)
  for (const alias of definition.aliases) ALIAS_TO_KEY.set(alias.toLowerCase(), definition.key)
}

/** Canonical key for a stored/requested role; null when unknown. */
export function canonicalSpecialistRole(role: string): SpecialistRoleKey | null {
  return ALIAS_TO_KEY.get(role.trim().toLowerCase()) ?? null
}

export function specialistRoleLabel(role: string): string {
  const key = canonicalSpecialistRole(role)
  return key === null ? role : SPECIALIST_ROLES[key].label
}

export function specialistRoleDefinition(role: string): SpecialistRoleDefinition | null {
  const key = canonicalSpecialistRole(role)
  return key === null ? null : SPECIALIST_ROLES[key]
}

export function specialistToolsFor(role: string): readonly string[] | null {
  return specialistRoleDefinition(role)?.tools ?? null
}

/**
 * Default skill packs used when the operator has not explicitly assigned
 * skills to a role. Tool-oriented DSH redteam skills come first; attack
 * playbooks are available through venery_skill_search/load.
 */
export const DEFAULT_ROLE_SKILLS: Record<CapabilityRoleKey, readonly string[]> = {
  commander: [],
  staff: [],
  qa: [],
  recon: [
    'venery-core-environment', 'venery-core-recon', 'venery-core-web', 'venery-core-evidence',
    'recon-pipeline', 'passive-recon', 'active-scan', 'web-fingerprint',
    'fofa-recon', 'asset-correlation', 'recon-for-sec', 'subdomain-takeover',
    'recon-and-methodology', 'dir-bruteforce', 'nuclei-scan', 'browser-automation',
    'insecure-source-code-management',
  ],
  vuln: [
    'venery-core-web', 'venery-core-vuln', 'venery-core-evidence',
    'web-fingerprint', 'nuclei-scan', 'dir-bruteforce', 'api-recon-and-docs', 'api-sec',
    'sqli-sql-injection', 'xss-cross-site-scripting', 'ssrf-server-side-request-forgery',
    'file-access-vuln', 'open-redirect', 'cors-cross-origin-misconfiguration',
    'csrf-cross-site-request-forgery', 'jwt-oauth-token-attacks', 'injection-checking', 'hack',
  ],
  exploit: [
    'venery-core-vuln', 'venery-core-evidence',
    'unauth-exploit', 'webshell-toolkit', 'shell-handler', 'nuclei-scan', 'fscan-intranet',
    'credential-attack', 'reverse-shell-techniques', 'recon-pipeline',
  ],
  reverse: [
    'venery-core-evidence',
    'code-obfuscation-deobfuscation', 'deobfuscating-javascript-malware', 'traffic-analysis-pcap',
    'webshell-toolkit', 'browser-automation', 'llm-prompt-injection',
  ],
  privesc: [
    'venery-core-evidence', 'linux-privilege-escalation', 'windows-privilege-escalation', 'linux-security-bypass',
    'windows-av-evasion', 'credential-attack', 'fscan-intranet',
  ],
  lateral: [
    'venery-core-evidence', 'lateral-movement', 'linux-lateral-movement', 'windows-lateral-movement',
    'tunneling-and-pivoting', 'chisel-tunnel', 'frp-tunnel', 'suo5-tunnel',
    'network-protocol-attacks', 'credential-attack',
  ],
  report: ['venery-core-report', 'venery-core-evidence'],
}

export function defaultRoleSkills(role: string): readonly string[] {
  if (role in DEFAULT_ROLE_SKILLS) return DEFAULT_ROLE_SKILLS[role as CapabilityRoleKey] ?? []
  const canonical = canonicalSpecialistRole(role)
  return canonical === null ? [] : DEFAULT_ROLE_SKILLS[canonical]
}

/** Prompt section appended to the specialist's system prompt. */
export function specialistPromptFor(role: string): string {
  return specialistRoleDefinition(role)?.prompt ?? ''
}

/** Commander-facing catalog, used in the role prompt. */
export function specialistCatalogText(): string {
  return SPECIALIST_ROLE_KEYS.map((key) => {
    const definition = SPECIALIST_ROLES[key]
    return `- ${key}（${definition.label}）：${definition.summary}`
  }).join('\n')
}
