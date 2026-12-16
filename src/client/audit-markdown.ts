import { h } from './react.js'
import type { ReactNode } from 'react'

function inline(text: string, key: string): ReactNode[] {
  const nodes: ReactNode[] = []
  const regex = /(`[^`]+`|\*\*[^*]+\*\*)/g
  let last = 0
  let match: RegExpExecArray | null
  let index = 0
  while ((match = regex.exec(text)) !== null) {
    if (match.index > last) nodes.push(text.slice(last, match.index))
    const token = match[0]
    if (token.startsWith('`')) nodes.push(h('code', { key: `${key}:c${index}` }, token.slice(1, -1)))
    else nodes.push(h('strong', { key: `${key}:b${index}` }, token.slice(2, -2)))
    last = match.index + token.length
    index += 1
  }
  if (last < text.length) nodes.push(text.slice(last))
  return nodes
}

export function renderAuditMarkdown(input: string): ReactNode {
  const lines = input.replace(/\r\n/g, '\n').split('\n')
  const nodes: ReactNode[] = []
  let code: string[] | null = null
  let list: string[] | null = null
  const flushList = (): void => {
    if (list === null) return
    nodes.push(h('ul', { key: `ul${nodes.length}` }, list.map((item, index) => h('li', { key: index }, inline(item, `li${nodes.length}:${index}`)))))
    list = null
  }
  for (const line of lines) {
    if (line.startsWith('```')) {
      if (code === null) { flushList(); code = [] } else { nodes.push(h('pre', { key: `pre${nodes.length}`, className: 'v-audit-md-code' }, h('code', null, (code ?? []).join('\n')))); code = null }
      continue
    }
    if (code !== null) { code.push(line); continue }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line)
    if (heading !== null) {
      flushList()
      const level = heading[1]?.length ?? 1
      nodes.push(h(`h${level}` as 'h1' | 'h2' | 'h3', { key: `h${nodes.length}`, className: `v-audit-md-h${level}` }, inline(heading[2] ?? '', `h${nodes.length}`)))
      continue
    }
    const bullet = /^\s*[-*]\s+(.*)$/.exec(line)
    if (bullet !== null) { if (list === null) list = []; list.push(bullet[1] ?? ''); continue }
    const ordered = /^\s*\d+\.\s+(.*)$/.exec(line)
    if (ordered !== null) { flushList(); nodes.push(h('ol', { key: `ol${nodes.length}` }, h('li', null, inline(ordered[1] ?? '', `oli${nodes.length}`)))); continue }
    flushList()
    if (line.trim().length === 0) { nodes.push(h('div', { key: `br${nodes.length}`, className: 'v-audit-md-gap' })); continue }
    nodes.push(h('p', { key: `p${nodes.length}`, className: 'v-audit-md-p' }, inline(line, `p${nodes.length}`)))
  }
  flushList()
  if (code !== null) nodes.push(h('pre', { key: `pre${nodes.length}`, className: 'v-audit-md-code' }, h('code', null, (code ?? []).join('\n'))))
  return nodes
}
