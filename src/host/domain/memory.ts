/**
 * Memory selection. Memory is long-term reference, never current truth.
 */

import type { Memory, Task } from '../../shared/entities.js'

export interface MemoryQuery {
  memories: Iterable<Memory>
  projectId: string
  role: string
  query: string
  now: number
  task?: Task
  limit: number
  maxChars: number
}

export function memoryScopeAllows(scope: string, input: { role: string; task?: Task }): boolean {
  const tokens = scope
    .split(',')
    .map((token) => token.trim().toLowerCase())
    .filter((token) => token.length > 0)
  if (tokens.length === 0) return true
  const role = input.role.toLowerCase()
  return tokens.some((token) => {
    if (token === 'global' || token === 'project' || token === 'all') return true
    if (token.startsWith('role:')) {
      const allowed = token.slice('role:'.length)
      return allowed === role || (role === 'specialist' && (allowed === 'web' || allowed === input.task?.role.toLowerCase()))
    }
    if (token.startsWith('task:')) return input.task !== undefined && input.task.id === token.slice('task:'.length)
    if (token === 'specialist' || token === 'commander' || token === 'staff' || token === 'qa') return token === role
    return false
  })
}

export function isMemoryRelevant(memory: Memory, task: Task | undefined, query: string): boolean {
  if (task === undefined) return true
  if (memory.tags.some((tag) => task.assetIds.includes(tag))) return true
  if (task.assetIds.length === 0) return true
  const haystack = `${memory.title}\n${memory.content}\n${memory.tags.join(' ')}`.toLowerCase()
  return task.assetIds.some((assetId) => haystack.includes(assetId.toLowerCase()))
}

export function selectMemories(input: MemoryQuery): Memory[] {
  const query = input.query.trim().toLowerCase()
  const queryTerms = query.length === 0 ? [] : query.split(/\s+/).filter((term) => term.length > 0)
  const candidates = [...input.memories]
    .filter((memory) => memory.projectId === input.projectId)
    .filter((memory) => memory.expiresAt === null || memory.expiresAt > input.now)
    .filter((memory) => memoryScopeAllows(memory.scope, input.task === undefined ? { role: input.role } : { role: input.role, task: input.task }))
    .filter((memory) => isMemoryRelevant(memory, input.task, input.query))
    .filter((memory) => {
      if (queryTerms.length === 0) return true
      const haystack = `${memory.title}\n${memory.content}\n${memory.tags.join(' ')}`.toLowerCase()
      return queryTerms.every((term) => haystack.includes(term))
    })
    .sort((a, b) => b.confidence - a.confidence || b.updatedAt - a.updatedAt || (a.id < b.id ? -1 : 1))
  const selected: Memory[] = []
  let chars = 0
  for (const memory of candidates) {
    const cost = memory.title.length + memory.content.length
    if (selected.length >= input.limit) break
    if (chars + cost > input.maxChars) continue
    selected.push(memory)
    chars += cost
  }
  return selected
}

export function memoryDigest(memories: Memory[]): string {
  if (memories.length === 0) return '（无相关记忆）'
  return memories
    .map((memory) => `- [${memory.scope}/${memory.confidence.toFixed(2)}] ${memory.title}：${memory.content}`)
    .join('\n')
}
