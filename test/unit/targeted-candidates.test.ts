import { describe, expect, it } from 'vitest'
import type { ExplorationNode } from '../../src/shared/entities.js'
import { createInitialExploration, generateCandidates, isActionApplicable, isApexDomain } from '../../src/host/domain/exploration.js'

function explorationWith(nodes: ExplorationNode[]) {
  return {
    ...createInitialExploration({ scope: ['test'], now: 1, budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 1000 } }),
    nodes: [createInitialExploration({ scope: ['test'], now: 1, budget: { maxSteps: 10, maxMinutes: 10, maxCommands: 10, maxTokens: 1000 } }).nodes[0]!, ...nodes],
  }
}

function actions(nodes: ExplorationNode[]) {
  return generateCandidates({ exploration: explorationWith(nodes), scope: ['test'], now: 2, limit: 200 })
}

describe('targeted candidate actions', () => {
  it('does not force JS or traffic actions onto a runtime technology target', () => {
    const docker: ExplorationNode = {
      id: 'n_docker', kind: 'tech', value: 'Docker 28.5.2+dfsg4 / containerd.service active', label: 'Docker 引擎',
      status: 'known', assetKind: 'tech', tags: ['docker', 'installed'], tech: [], createdAt: 1,
    }
    const edges = actions([docker])
    const names = edges.map((edge) => edge.action)
    expect(names).toContain('runtime_config_audit')
    expect(names).toContain('cve_lookup')
    expect(names).not.toContain('js_audit')
    expect(names).not.toContain('sample_audit')
    expect(isActionApplicable(docker, 'js_audit')).toBe(false)
    const audit = edges.find((edge) => edge.action === 'runtime_config_audit')
    expect(audit?.risk).toBe(2)
    expect(audit?.infoGain).toBe(4)
    expect(audit?.confidence).toBe(0.82)
  })

  it('keeps JS audit for a real JavaScript target', () => {
    const js: ExplorationNode = {
      id: 'n_js', kind: 'tech', value: 'React 18.3 / JavaScript frontend', label: '前端运行时',
      status: 'known', assetKind: 'tech', tags: ['javascript'], tech: [], createdAt: 1,
    }
    const names = actions([js]).map((edge) => edge.action)
    expect(names).toContain('js_audit')
    expect(names).not.toContain('runtime_config_audit')
  })

  it('keeps traffic audit only for pcap/traffic evidence', () => {
    const traffic: ExplorationNode = {
      id: 'n_pcap', kind: 'tech', value: 'captured pcap traffic', label: '流量样本',
      status: 'known', assetKind: 'tech', tags: ['traffic'], tech: [], createdAt: 1,
    }
    expect(actions([traffic]).map((edge) => edge.action)).toContain('sample_audit')
    const generic: ExplorationNode = {
      id: 'n_generic', kind: 'tech', value: 'Apache 2.4.68', label: '软件版本',
      status: 'known', assetKind: 'tech', tags: ['installed'], tech: [], createdAt: 1,
    }
    expect(actions([generic]).map((edge) => edge.action)).not.toContain('sample_audit')
  })

  it('routes a local socket to socket audit, not HTTP checks', () => {
    const socket: ExplorationNode = {
      id: 'n_sock', kind: 'endpoint', value: '/run/docker.sock', label: 'Docker 本地套接字',
      status: 'known', assetKind: 'endpoint', tags: ['docker', 'local-socket'], tech: [], createdAt: 1,
    }
    const edges = actions([socket])
    expect(edges.map((edge) => edge.action)).toEqual(['socket_permission_audit'])
    expect(edges[0]?.risk).toBe(3)
  })

  it('targets finding actions by severity and evidence count', () => {
    const high: ExplorationNode = {
      id: 'n_find_high', kind: 'finding', value: 'RCE', label: 'HIGH · RCE', status: 'known',
      findingId: 'f1', findingType: 'rce', findingSeverity: 'high', findingCommandCount: 2, createdAt: 1,
    }
    const medium: ExplorationNode = {
      id: 'n_find_medium', kind: 'finding', value: 'Info leak', label: 'MEDIUM · info leak', status: 'known',
      findingId: 'f2', findingType: 'info', findingSeverity: 'medium', findingCommandCount: 0, createdAt: 1,
    }
    const highNames = actions([high]).map((edge) => edge.action)
    expect(highNames).toContain('exploit_verify')
    expect(highNames).toContain('impact_validate')
    expect(highNames).toContain('reproduce')
    const mediumNames = actions([medium]).map((edge) => edge.action)
    expect(mediumNames).not.toContain('exploit_verify')
    expect(mediumNames).toContain('reproduce')
    const highExploit = actions([high]).find((edge) => edge.action === 'exploit_verify')
    const mediumRepro = actions([medium]).find((edge) => edge.action === 'reproduce')
    expect(highExploit?.risk).toBe(4)
    expect(mediumRepro?.confidence).toBe(0.5)
  })

  it('only proposes subdomain enumeration for registrable apex domains', () => {
    const apex: ExplorationNode = {
      id: 'n_apex', kind: 'domain', value: 'example.com', label: 'example.com',
      status: 'known', createdAt: 1,
    }
    const sub: ExplorationNode = {
      id: 'n_sub', kind: 'domain', value: 'www.example.com', label: 'www.example.com',
      status: 'known', createdAt: 1,
    }
    expect(isApexDomain('example.com')).toBe(true)
    expect(isApexDomain('example.co.uk')).toBe(true)
    expect(isApexDomain('www.example.com')).toBe(false)
    expect(isApexDomain('cnvd.org.cn')).toBe(true)
    expect(isApexDomain('www.cnvd.org.cn')).toBe(false)
    expect(isActionApplicable(apex, 'subdomain_enum')).toBe(true)
    expect(isActionApplicable(sub, 'subdomain_enum')).toBe(false)
    const generated = generateCandidates({
      exploration: explorationWith([apex, sub]), scope: ['example.com'], now: 2, limit: 200, authorizeAll: true,
    })
    expect(generated.some((edge) => edge.from === apex.id && edge.action === 'subdomain_enum')).toBe(true)
    expect(generated.some((edge) => edge.from === sub.id && edge.action === 'subdomain_enum')).toBe(false)
    expect(generated.some((edge) => edge.from === sub.id && edge.action === 'resolve_dns')).toBe(true)
  })
})
