/**
 * ScopeGuard: server-side, pre-execution authorization for the command surface.
 *
 * Commands are parsed into a structured argv and executed WITHOUT a shell. Any
 * shell metacharacter, unknown executable, unparseable target, list-file input,
 * or directive hit is denied. CIDR membership uses real IPv4 prefix math.
 */

import type { Constraint } from '../../shared/entities.js'
import { VeneryError } from '../contracts/errors.js'
import { canonicalSpecialistRole } from '../../shared/specialist-roles.js'

/** Executables allowed without further confirmation. Recon/web tooling + inert local reads. */
const EXECUTABLES = new Set([
  'curl', 'wget', 'http', 'httpie', 'nmap', 'masscan', 'naabu', 'rustscan',
  'dig', 'nslookup', 'host', 'whois', 'ping', 'ping6', 'traceroute', 'tracepath', 'mtr',
  'nc', 'ncat', 'netcat', 'socat', 'openssl', 'ssh-keyscan',
  'httpx', 'ffuf', 'gobuster', 'feroxbuster', 'dirsearch', 'nikto', 'whatweb', 'wafw00f',
  'sqlmap', 'nuclei', 'subfinder', 'amass', 'assetfinder', 'httprobe', 'dnsx', 'katana',
  'echo', 'printf', 'ls', 'cat', 'head', 'tail', 'wc', 'sort', 'uniq', 'cut', 'tr',
  'date', 'id', 'whoami', 'pwd', 'uname', 'which', 'file', 'strings', 'jq', 'grep', 'sed', 'awk',
  'hostname', 'groups', 'ps', 'ss', 'netstat', 'ip', 'ifconfig', 'df', 'free', 'uptime',
  'stat', 'readlink', 'realpath', 'getcap', 'getent', 'getfacl', 'xxd', 'hexdump', 'objdump', 'readelf',
])

/** Interpreters, shells, and anything that can re-expand a hidden command line. */
const BLOCKED_EXECUTABLES = new Set([
  'bash', 'sh', 'zsh', 'fish', 'dash', 'ksh', 'csh', 'tcsh',
  'python', 'python3', 'node', 'deno', 'bun', 'perl', 'ruby', 'php', 'lua', 'rscript',
  'source', '.', 'eval', 'exec', 'env', 'xargs', 'find', 'parallel', 'watch', 'timeout', 'nohup',
  'sudo', 'su', 'doas', 'pkexec', 'systemctl', 'service', 'crontab', 'at',
  'rm', 'mv', 'cp', 'dd', 'mkfs', 'mount', 'umount', 'chmod', 'chown', 'chgrp', 'ln',
  'kill', 'pkill', 'killall', 'reboot', 'shutdown', 'poweroff', 'useradd', 'userdel', 'passwd',
  'ssh', 'scp', 'sftp', 'rsync', 'nc.traditional',
])

const META = /[;&|`$<>(){}\\\n\r\t]|&&|\|\|/
const LIST_FILE_FLAGS = /(^|\s)(-iL|--input-file|--inputlist|--target-file|@\/|@\.\.?\/)/
const NETWORK_TOOLS = new Set(['curl', 'wget', 'http', 'nmap', 'masscan', 'naabu', 'rustscan', 'dig', 'nslookup', 'host', 'whois', 'ping', 'ping6', 'traceroute', 'mtr', 'nc', 'ncat', 'netcat', 'socat', 'openssl', 'httpx', 'ffuf', 'gobuster', 'feroxbuster', 'dirsearch', 'nikto', 'whatweb', 'wafw00f', 'sqlmap', 'nuclei', 'subfinder', 'amass', 'assetfinder', 'httprobe', 'dnsx', 'katana'])
const URL_FLAGS = ['--url', '-u', '--target', '--host', '--hosts', '--domain', '--scope', '-H']
const URL_PATTERN = /\bhttps?:\/\/[^\s'"`]+/gi
const IPV4_PATTERN = /\b(?:\d{1,3}\.){3}\d{1,3}(?:\/\d{1,2})?\b/g
const DOMAIN_PATTERN = /\b(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}\b/gi

export interface ExtractedTargets {
  targets: string[]
  networkTool: string | null
  obscured: boolean
}

export interface CommandPlan {
  argv: string[]
  targets: string[]
  networkTool: string | null
}

function stripPort(value: string): string {
  return value.replace(/^https?:\/\//i, '').split('/')[0]?.replace(/:\d+$/, '') ?? ''
}

/** Quote-aware argv splitter. Escapes and unmatched quotes are rejected earlier by META/quote checks. */
export function splitArgv(command: string): string[] {
  const argv: string[] = []
  let current = ''
  let quote: '"' | "'" | null = null
  for (const char of command) {
    if (quote !== null) {
      if (char === quote) quote = null
      else current += char
      continue
    }
    if (char === '"' || char === "'") {
      quote = char
      continue
    }
    if (char === ' ') {
      if (current.length > 0) {
        argv.push(current)
        current = ''
      }
      continue
    }
    current += char
  }
  if (quote !== null) throw new VeneryError('VALIDATION', '命令引号未闭合')
  if (current.length > 0) argv.push(current)
  return argv
}

function parseIpv4(value: string): number[] | null {
  const parts = value.split('.')
  if (parts.length !== 4) return null
  const octets: number[] = []
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null
    const octet = Number(part)
    if (octet > 255) return null
    octets.push(octet)
  }
  return octets
}

function ipToNumber(octets: number[]): number {
  return ((octets[0] ?? 0) * 0x1000000) + ((octets[1] ?? 0) * 0x10000) + ((octets[2] ?? 0) * 0x100) + (octets[3] ?? 0)
}

/** Returns true when `value` is inside the IPv4 CIDR; false for malformed or IPv6 values. */
export function cidrContains(cidr: string, value: string): boolean {
  const [networkText, prefixText] = cidr.split('/')
  if (networkText === undefined || prefixText === undefined) return false
  const prefix = Number(prefixText)
  if (!Number.isInteger(prefix) || prefix < 1 || prefix > 32) return false
  const network = parseIpv4(networkText)
  const address = parseIpv4(value)
  if (network === null || address === null) return false
  const mask = prefix === 32 ? 0xffffffff : (0xffffffff << (32 - prefix)) >>> 0
  return (ipToNumber(network) & mask) === (ipToNumber(address) & mask)
}

/** A target is in scope when it equals/subdomains a scope entry, or is a CIDR member. */
export function scopeAllowsValue(value: string, scope: string[]): boolean {
  const raw = value.trim().toLowerCase().replace(/^https?:\/\//i, '')
  const cidrMatch = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(raw)
  const target = raw.split('/')[0]?.replace(/:\d+$/, '') ?? ''
  if (target.length === 0) return false
  return scope.some((entryRaw) => {
    const entry = entryRaw.trim().toLowerCase().replace(/^https?:\/\//i, '')
    if (entry.length === 0) return false
    if (!entry.includes('/')) return target === entry || target.endsWith(`.${entry}`)
    if (cidrMatch !== null) {
      const targetPrefix = Number(cidrMatch[2])
      const entryPrefix = Number(entry.split('/')[1])
      if (!Number.isInteger(targetPrefix) || targetPrefix < entryPrefix) return false
      return cidrContains(entry, cidrMatch[1] ?? '')
    }
    return cidrContains(entry, target)
  })
}

export function extractTargets(argv: string[]): ExtractedTargets {
  const targets = new Set<string>()
  for (const token of argv) {
    for (const match of token.match(URL_PATTERN) ?? []) {
      try {
        targets.add(new URL(match).hostname)
      } catch {
        const host = stripPort(match)
        if (host.length > 0) targets.add(host)
      }
    }
  }
  for (let index = 0; index < argv.length; index++) {
    const token = argv[index]
    if (token === undefined) continue
    if (URL_FLAGS.includes(token)) {
      const value = argv[index + 1]
      if (value !== undefined && !value.startsWith('-')) targets.add(stripPort(value))
      continue
    }
    if (/^--(url|target|host)=/.test(token)) targets.add(stripPort(token.split('=')[1] ?? ''))
    for (const match of token.match(IPV4_PATTERN) ?? []) targets.add(match)
    for (const match of token.match(DOMAIN_PATTERN) ?? []) targets.add(match)
    if (token.includes('@') && token.includes('.')) {
      const host = token.split('@')[1]
      if (host !== undefined && host.length > 0) targets.add(stripPort(host))
    }
  }
  const executable = (argv[0] ?? '').split('/').pop() ?? ''
  const networkTool = NETWORK_TOOLS.has(executable) ? executable : null
  return { targets: [...targets].filter((target) => target.length > 0), networkTool, obscured: false }
}

export interface ScopeDecision {
  ok: boolean
  reason?: string
  targets: string[]
  plan?: CommandPlan
}

const ROLE_EXECUTABLES: Record<string, ReadonlySet<string>> = {
  recon: new Set(['docker', 'find']),
  vuln: new Set(['docker', 'find']),
  exploit: new Set(['docker', 'find']),
  reverse: new Set(['objdump', 'readelf', 'xxd', 'hexdump', 'binwalk', 'r2', 'radare2']),
  privesc: new Set(['sudo', 'docker', 'find', 'crontab', 'systemctl', 'dpkg', 'rpm', 'apt', 'capsh', 'lsb_release']),
  lateral: new Set(['docker', 'smbclient', 'nxc', 'netexec', 'crackmapexec', 'rpcclient', 'enum4linux', 'ssh']),
  report: new Set(),
}

/** Role-specific argument limits; anything not listed stays denied. */
function roleArgViolation(executable: string, argv: string[]): string | null {
  const args = argv.slice(1)
  switch (executable) {
    case 'sudo': {
      const allowed = args.length === 0 || (args.length === 1 && ['-l', '-ll', '-n', '--list'].includes(args[0] ?? ''))
        || (args.length === 2 && args[0] === '-n' && ['-l', '-ll', '--list'].includes(args[1] ?? ''))
      return allowed ? null : 'sudo 只允许列权限（sudo -l / sudo -n -l），不允许执行命令'
    }
    case 'docker': {
      const sub = args.find((arg) => !arg.startsWith('-'))
      const readOnly = ['ps', 'images', 'version', 'info', 'inspect', 'logs', 'stats', 'top', 'network']
      if (sub === undefined) return null
      if (sub === 'network') {
        const action = args[args.indexOf('network') + 1]
        return action === undefined || action === 'ls' || action === 'inspect' ? null : 'docker network 只允许 ls/inspect'
      }
      return readOnly.includes(sub) ? null : `docker ${sub} 属于变更/执行操作，需人工确认`
    }
    case 'find':
      return args.some((arg) => ['-exec', '-execdir', '-delete', '-ok', '-okdir', '-fprint', '-fprintf', '-fls'].includes(arg))
        ? 'find 的 -exec/-delete 等写操作被禁止'
        : null
    case 'crontab':
      return args.length === 1 && args[0] === '-l' ? null : 'crontab 只允许 -l'
    case 'systemctl':
      return args.some((arg) => ['start', 'stop', 'restart', 'enable', 'disable', 'mask', 'unmask', 'set-property', 'edit', 'daemon-reload'].includes(arg))
        ? 'systemctl 只允许只读查询'
        : null
    case 'dpkg':
      return args.every((arg) => arg.startsWith('-')) ? null : 'dpkg 只允许查询参数'
    case 'rpm':
      return args.some((arg) => ['-q', '-qa', '-qi', '-ql', '-qf', '-V'].includes(arg)) ? null : 'rpm 只允许查询'
    case 'apt':
      return args.some((arg) => ['list', 'show', 'policy', 'search'].includes(arg)) ? null : 'apt 只允许 list/show/policy/search'
    case 'capsh':
      return args.includes('--print') ? null : 'capsh 只允许 --print'
    case 'ssh':
      return args.some((arg) => arg.startsWith('-o') || arg.startsWith('-L') || arg.startsWith('-R') || arg.startsWith('-D'))
        ? 'ssh 的转发/配置参数被禁止'
        : null
    default:
      return null
  }
}

const DOCKER_ALLOWED_SUBCOMMANDS = new Set([
  'ps', 'images', 'run', 'create', 'start', 'stop', 'restart', 'rm', 'rmi', 'pull', 'push', 'exec', 'logs',
  'inspect', 'cp', 'build', 'tag', 'login', 'logout', 'save', 'load', 'history', 'diff', 'top', 'stats',
  'port', 'wait', 'attach', 'kill', 'pause', 'unpause', 'rename', 'update', 'commit', 'export', 'import',
  'container', 'image', 'volume', 'info', 'version', 'search', 'events', 'network',
])
const DOCKER_DENIED_FLAGS = [
  '--privileged', '--volume', '--mount', '--volumes-from', '--device', '--cap-add', '--security-opt',
  '--runtime', '--group-add', '--userns', '--pid', '--ipc', '--network', '--uts', '--cgroupns',
  '--sysctl', '--volume-driver', '--mount', '--context', '--host', '-H',
]
function sandboxDockerDecision(argv: string[], executable: string): ScopeDecision {
  if (executable !== 'docker') {
    return { ok: false, reason: '沙箱模式只允许 docker 命令；其他宿主命令不可用', targets: [] }
  }
  for (let index = 1; index < argv.length; index++) {
    const arg = argv[index] ?? ''
    if (arg === '-v' || arg.startsWith('-v=') || arg.startsWith('-v/') || arg.startsWith('--volume')) {
      return { ok: false, reason: '沙箱禁止挂载宿主目录（-v/--volume），否则可提权到宿主', targets: [] }
    }
    if (arg.includes('docker.sock')) {
      return { ok: false, reason: '沙箱禁止访问宿主 Docker socket', targets: [] }
    }
    for (const flag of DOCKER_DENIED_FLAGS) {
      if (arg === flag || arg.startsWith(`${flag}=`)) {
        return { ok: false, reason: `沙箱禁止 Docker 参数 ${flag}，它可能造成宿主挂载或容器逃逸`, targets: [] }
      }
    }
  }
  const sub = argv.slice(1).find((arg) => arg.length > 0 && !arg.startsWith('-'))
  if (sub !== undefined && !DOCKER_ALLOWED_SUBCOMMANDS.has(sub)) {
    return { ok: false, reason: `沙箱不允许 docker ${sub}：可能触发宿主插件或容器逃逸`, targets: [] }
  }
  if (sub === 'network') {
    const action = argv[argv.indexOf('network') + 1]
    if (action !== undefined && action !== 'ls' && action !== 'inspect') {
      return { ok: false, reason: '沙箱只允许 docker network ls/inspect，禁止把容器接入 host 网络', targets: [] }
    }
  }
  return { ok: true, targets: [], plan: { argv, targets: [], networkTool: null } }
}

export interface CommandPolicy {
  extraExecutables?: readonly string[]
  allowDockerFull?: boolean
  allowSudoListing?: boolean
  sandbox?: boolean
}

export function planCommand(command: string, scope: string[], constraints: Constraint[], role?: string, policy?: CommandPolicy): ScopeDecision {
  const text = command.trim()
  if (text.length === 0) return { ok: false, reason: '命令为空', targets: [] }
  for (const constraint of constraints) {
    if (constraint.type !== 'deny' || !constraint.enforced) continue
    const rule = constraint.text.trim()
    if (rule.length === 0) continue
    const matched = rule.startsWith('/')
      ? (() => {
          const lastSlash = rule.lastIndexOf('/')
          try {
            return new RegExp(rule.slice(1, lastSlash), rule.slice(lastSlash + 1)).test(text)
          } catch {
            return false
          }
        })()
      : text.toLowerCase().includes(rule.toLowerCase())
    if (matched) return { ok: false, reason: `违反人类纪律：${constraint.text}`, targets: [] }
  }
  if (policy?.sandbox === true) {
    let sandboxArgv: string[]
    try {
      sandboxArgv = splitArgv(text)
    } catch (error) {
      return { ok: false, reason: (error as Error).message, targets: [] }
    }
    const sandboxExecutable = (sandboxArgv[0] ?? '').split('/').pop() ?? ''
    return sandboxDockerDecision(sandboxArgv, sandboxExecutable)
  }
  if (META.test(text)) return { ok: false, reason: '命令包含 shell 元字符/转义/管道/重定向，无法静态证明安全', targets: [] }
  if (LIST_FILE_FLAGS.test(text)) return { ok: false, reason: '目标来自文件/列表参数的命令需要人工确认', targets: [] }
  let argv: string[]
  try {
    argv = splitArgv(text)
  } catch (error) {
    return { ok: false, reason: (error as Error).message, targets: [] }
  }
  const executable = (argv[0] ?? '').split('/').pop() ?? ''
  if (executable.length === 0) return { ok: false, reason: '无法解析可执行文件', targets: [] }
  const roleKey = role === undefined ? null : canonicalSpecialistRole(role)
  const roleAllowed = (roleKey !== null && ROLE_EXECUTABLES[roleKey]?.has(executable) === true)
    || (policy?.extraExecutables ?? []).includes(executable)
  if (executable === 'docker' && policy?.allowDockerFull === false && roleAllowed) {
    return { ok: false, reason: 'Docker 命令已在设置中关闭', targets: [] }
  }
  if (executable === 'sudo' && policy?.allowSudoListing === false && roleAllowed) {
    return { ok: false, reason: 'sudo 命令已在设置中关闭', targets: [] }
  }
  if (BLOCKED_EXECUTABLES.has(executable) && !roleAllowed) {
    return { ok: false, reason: `禁止通过解释器/破坏性命令 ${executable} 执行；请改用受控工具或人工确认`, targets: [] }
  }
  if (!EXECUTABLES.has(executable) && !roleAllowed) {
    return { ok: false, reason: `命令 ${executable} 不在狩猎白名单内；如需执行请提交人工审批`, targets: [] }
  }
  if (roleAllowed) {
    const violation = roleArgViolation(executable, argv)
    if (violation !== null) return { ok: false, reason: violation, targets: [] }
  }
  const extracted = extractTargets(argv)
  const network = NETWORK_TOOLS.has(executable)
  if (extracted.targets.length === 0) {
    if (network) return { ok: false, reason: `网络工具 ${executable} 的目标无法静态解析，需人工确认`, targets: [] }
    return { ok: true, targets: [], plan: { argv, targets: [], networkTool: null } }
  }
  for (const target of extracted.targets) {
    if (!scopeAllowsValue(target, scope)) {
      return { ok: false, reason: `目标 ${target} 不在授权 scope（${scope.join(', ')}）内`, targets: extracted.targets }
    }
  }
  const plan: CommandPlan = { argv, targets: extracted.targets, networkTool: network ? executable : null }
  return { ok: true, targets: extracted.targets, plan }
}

export function checkCommandScope(command: string, scope: string[], constraints: Constraint[], role?: string, policy?: CommandPolicy): ScopeDecision {
  return planCommand(command, scope, constraints, role, policy)
}

export class ScopeGuard {
  authorize(command: string, scope: string[], constraints: Constraint[], role?: string, policy?: CommandPolicy): CommandPlan {
    const decision = planCommand(command, scope, constraints, role, policy)
    if (!decision.ok || decision.plan === undefined) {
      const reason = decision.reason ?? '命令被 scope 拒绝'
      if (reason.startsWith('违反人类纪律')) throw new VeneryError('DIRECTIVE_VIOLATION', reason)
      throw new VeneryError('SCOPE_VIOLATION', reason, { targets: decision.targets })
    }
    return decision.plan
  }

  assertCommand(command: string, scope: string[], constraints: Constraint[], role?: string): void {
    this.authorize(command, scope, constraints, role)
  }
}


/** URL/bookmark scope check, independent from shell argv parsing. */
export function checkUrlScope(rawUrl: string, scope: string[]): { ok: boolean; reason?: string } {
  let parsed: URL
  try { parsed = new URL(rawUrl) } catch { return { ok: false, reason: 'URL 格式无效' } }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return { ok: false, reason: '只允许 http/https URL' }
  if (parsed.username.length > 0 || parsed.password.length > 0) return { ok: false, reason: 'URL 不得包含凭据' }
  if (!scopeAllowsValue(parsed.hostname, scope)) return { ok: false, reason: `目标 ${parsed.hostname} 不在授权 scope（${scope.join(', ')}）内` }
  return { ok: true }
}
