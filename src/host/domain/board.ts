/**
 * Board compaction: deterministic, LLM-free, and never compresses human speech.
 */

import type { BoardEntry, BoardKind, BoardRefs, EpochMs } from '../../shared/entities.js'

export interface CompactionPlan {
  removedIds: string[]
  removed: BoardEntry[]
  summary: {
    kind: BoardKind
    summary: string
    detail: string
    refs: BoardRefs
  }
}

/** limit -> number of oldest agent entries compacted (design spec 12.4). */
export function compactionBatchSize(limit: number): number {
  if (limit >= 200) return 100
  if (limit >= 100) return 50
  return 25
}

export function isCompactable(entry: BoardEntry): boolean {
  return entry.author.kind !== 'human' && entry.author.kind !== 'system' && !entry.immutable
}

export const EMPTY_REFS: BoardRefs = Object.freeze({
  nodeIds: [],
  vulnIds: [],
  commandIds: [],
  taskIds: [],
  traceIds: [],
})

function unique<T>(values: T[]): T[] {
  return [...new Set(values)]
}

export function summarizeCompacted(candidates: BoardEntry[]): CompactionPlan['summary'] {
  const removedIds = candidates.map((entry) => entry.id)
  const byKind = new Map<BoardKind, number>()
  const byAuthor = new Map<string, number>()
  for (const entry of candidates) {
    byKind.set(entry.kind, (byKind.get(entry.kind) ?? 0) + 1)
    byAuthor.set(entry.author.name, (byAuthor.get(entry.author.name) ?? 0) + 1)
  }
  const kindText = [...byKind.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([kind, count]) => `${kind}×${count}`).join('、')
  const authorText = [...byAuthor.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([author, count]) => `${author}×${count}`).join('、')
  const first = candidates[0]
  const last = candidates[candidates.length - 1]
  const timeText = first === undefined || last === undefined
    ? ''
    : `${new Date(first.createdAt).toISOString()} → ${new Date(last.createdAt).toISOString()}`
  const refs: BoardRefs = {
    nodeIds: unique(candidates.flatMap((entry) => entry.refs.nodeIds)),
    vulnIds: unique(candidates.flatMap((entry) => entry.refs.vulnIds)),
    commandIds: unique(candidates.flatMap((entry) => entry.refs.commandIds)),
    taskIds: unique(candidates.flatMap((entry) => entry.refs.taskIds)),
    traceIds: unique(candidates.flatMap((entry) => entry.refs.traceIds)),
  }
  return {
    kind: 'note',
    summary: `已压缩 ${candidates.length} 条早期协作记录`,
    detail: [
      `被压缩条目：${candidates.length} 条（${removedIds[0]} … ${removedIds[removedIds.length - 1]}）`,
      `类型分布：${kindText}`,
      `作者分布：${authorText}`,
      `时间范围：${timeText}`,
      '摘要由系统确定性生成，未调用模型。',
    ].join('\n'),
    refs,
  }
}

export function planCompaction(board: BoardEntry[], limit: number): CompactionPlan | null {
  if (board.length <= limit) return null
  const batch = compactionBatchSize(limit)
  const candidates = board.filter(isCompactable).slice(0, batch)
  if (candidates.length === 0) return null
  return {
    removedIds: candidates.map((entry) => entry.id),
    removed: candidates,
    summary: summarizeCompacted(candidates),
  }
}

/** Manual compaction: oldest N compactable entries, regardless of limit. */
export function planManualCompaction(board: BoardEntry[], count: number): CompactionPlan | null {
  const candidates = [...board]
    .filter(isCompactable)
    .sort((a, b) => a.createdAt - b.createdAt)
    .slice(0, Math.max(0, Math.floor(count)))
  if (candidates.length === 0) return null
  return {
    removedIds: candidates.map((entry) => entry.id),
    removed: candidates,
    summary: summarizeCompacted(candidates),
  }
}

export interface BoardDigestOptions {
  maxChars: number
  now: EpochMs
}

export function boardDigest(board: BoardEntry[], options: BoardDigestOptions): string {
  const human = board.filter((entry) => entry.author.kind === 'human')
  const others = board.filter((entry) => entry.author.kind !== 'human')
  const parts: string[] = []
  let used = 0
  const push = (text: string): boolean => {
    if (used + text.length > options.maxChars) return false
    parts.push(text)
    used += text.length
    return true
  }
  for (const entry of human.slice(-8)) {
    if (!push(`[人类/${entry.kind}] ${entry.summary}\n${entry.detail}`)) break
  }
  const ordered = [...others].sort((a, b) => b.createdAt - a.createdAt)
  for (const entry of ordered) {
    if (!push(`[${entry.author.name}/${entry.kind}] ${entry.summary}`)) break
  }
  return parts.join('\n---\n')
}

export function boardRelevantToTask(board: BoardEntry[], taskId: string, assetIds: string[], limit: number): BoardEntry[] {
  const scored = board.map((entry) => {
    let score = 0
    if (entry.refs.taskIds.includes(taskId)) score += 5
    for (const assetId of assetIds) {
      if (entry.refs.nodeIds.includes(assetId)) score += 3
    }
    if (entry.author.kind === 'human') score += 2
    return { entry, score }
  })
  return scored
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || b.entry.createdAt - a.entry.createdAt)
    .slice(0, limit)
    .map((item) => item.entry)
}
