/** Built-in capability catalogue: maps mission capabilities to installed providers. */

import type { EnvironmentCapability } from '../../shared/environment.js'

export interface CapabilityDefinition {
  id: string
  label: string
  role: string
  providers: readonly string[]
  skills: readonly string[]
  description: string
}

export const CAPABILITY_CATALOG: readonly CapabilityDefinition[] = [
  {
    id: 'dns_resolve', label: 'DNS 解析', role: 'recon',
    providers: ['dig', 'host', 'nslookup', 'dnsx'], skills: ['venery-core-recon', 'passive-recon'],
    description: '解析域名 A/AAAA/MX/NS/TXT/CAA/证书等记录',
  },
  {
    id: 'subdomain_enum', label: '子域枚举', role: 'recon',
    providers: ['subfinder', 'amass', 'assetfinder', 'ksubdomain', 'dnsx'], skills: ['venery-core-recon', 'recon-pipeline'],
    description: '被动或主动发现目标的子域名',
  },
  {
    id: 'port_scan', label: '端口扫描', role: 'recon',
    providers: ['naabu', 'nmap', 'masscan', 'rustscan'], skills: ['venery-core-recon', 'active-scan'],
    description: '发现开放端口与服务指纹',
  },
  {
    id: 'http_probe', label: 'HTTP 探测', role: 'recon',
    providers: ['pd-httpx', 'httpx', 'curl'], skills: ['venery-core-web', 'web-fingerprint'],
    description: '探测 URL 存活、状态码、标题、TLS 与响应头',
  },
  {
    id: 'content_discovery', label: '目录与端点发现', role: 'vuln',
    providers: ['ffuf', 'feroxbuster', 'gobuster', 'dirsearch'], skills: ['venery-core-web', 'dir-bruteforce'],
    description: '发现隐藏路径、备份文件和接口',
  },
  {
    id: 'vuln_scan', label: '漏洞扫描', role: 'vuln',
    providers: ['nuclei', 'sqlmap'], skills: ['venery-core-vuln', 'nuclei-scan'],
    description: '在已授权资产上做可复核漏洞扫描',
  },
  {
    id: 'tls_inspect', label: 'TLS 检查', role: 'recon',
    providers: ['openssl'], skills: ['venery-core-web'],
    description: '读取证书、协议与 TLS 配置',
  },
  {
    id: 'browser_capture', label: '浏览器抓取', role: 'recon',
    providers: ['venery_browser'], skills: ['venery-core-web', 'browser-automation'],
    description: '渲染 SPA、抓取接口与页面证据',
  },
]

export function detectCapabilities(availableTools: ReadonlySet<string>): EnvironmentCapability[] {
  return CAPABILITY_CATALOG.map((definition) => {
    const found = definition.providers.filter((provider) => availableTools.has(provider))
    const primary = definition.providers[0]
    const status: EnvironmentCapability['status'] = found.length === 0
      ? 'unavailable'
      : primary !== undefined && found.includes(primary) ? 'available' : 'fallback'
    return {
      id: definition.id,
      label: definition.label,
      role: definition.role,
      status,
      providers: found,
      missing: definition.providers.filter((provider) => !availableTools.has(provider)),
      skills: [...definition.skills],
    }
  })
}

export function capabilityGaps(capabilities: readonly EnvironmentCapability[]): Array<{ capability: string; reason: string; suggestion: string }> {
  return capabilities
    .filter((capability) => capability.status === 'unavailable')
    .map((capability) => ({
      capability: capability.id,
      reason: `${capability.label} 没有可用的原生 provider`,
      suggestion: '在允许安装的环境里安装对应工具，或在可用的沙箱里安装后刷新能力清单',
    }))
}
