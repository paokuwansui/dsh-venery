/** Installed native tooling discovered from PATH for specialist run prompts. */

import { accessSync, constants } from 'node:fs'
import { delimiter, isAbsolute, join } from 'node:path'

export const TOOL_CANDIDATES = [
  'subfinder', 'amass', 'assetfinder', 'ksubdomain', 'dnsx', 'massdns', 'shuffledns', 'puredns', 'dnsrecon',
  'naabu', 'nmap', 'masscan', 'rustscan',
  'pd-httpx', 'httpx', 'whatweb', 'wafw00f', 'katana', 'ffuf', 'feroxbuster', 'gobuster', 'dirsearch', 'nuclei', 'sqlmap',
  'dig', 'host', 'nslookup', 'whois', 'curl', 'jq', 'openssl', 'python3', 'docker', 'git',
  'apt', 'apt-get', 'apk', 'dnf', 'pip3', 'npm',
] as const

export interface Toolbelt {
  available: string[]
  missing: string[]
}

function findExecutable(name: string, pathEnv: string): boolean {
  for (const directory of pathEnv.split(delimiter)) {
    if (directory.length === 0) continue
    const candidate = isAbsolute(directory) ? join(directory, name) : join(process.cwd(), directory, name)
    try {
      accessSync(candidate, constants.X_OK)
      return true
    } catch {
      // Keep searching PATH.
    }
  }
  return false
}

export function detectToolbelt(pathEnv = process.env.PATH ?? ''): Toolbelt {
  const available: string[] = []
  const missing: string[] = []
  for (const tool of TOOL_CANDIDATES) {
    if (findExecutable(tool, pathEnv)) available.push(tool)
    else missing.push(tool)
  }
  return { available, missing }
}

export function renderToolbelt(toolbelt: Toolbelt): string {
  return `## 本机工具探测（本轮事实）
- PATH 可用：${toolbelt.available.length > 0 ? toolbelt.available.join('、') : '（无）'}
- 未在 PATH 找到：${toolbelt.missing.length > 0 ? toolbelt.missing.join('、') : '（无）'}
- 上表只代表 PATH。技能中的绝对路径先用 \`command -v\`/\`test -x\` 验证；缺失时使用上表中的同类原生工具（例如用 amass 或 ksubdomain 代替 subfinder），不要因为路径缺失就改写成 Python 扫描器。`
}
