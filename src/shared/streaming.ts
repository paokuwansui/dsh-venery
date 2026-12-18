/** Transient commander chat stream (never durable state). */

export interface AssistantStreamEvent {
  type: 'start' | 'text' | 'reasoning' | 'end'
  runId: string
  agentId: string
  role: string
  attemptId?: string
  revision?: number
  baseContent?: string
  baseReasoning?: string
  delta?: string
  outcome?: 'committed' | 'abandoned'
}

export interface StreamingAssistantMessage {
  runId: string
  content: string
  reasoning: string
  baseContent: string
  baseReasoning: string
  status: 'streaming' | 'done'
}

/** Reduce one live frame. Non-commander frames are ignored. */
export function applyAssistantStream(
  current: StreamingAssistantMessage | null,
  event: AssistantStreamEvent,
): StreamingAssistantMessage | null {
  if (event.role !== 'commander') return current
  if (event.type === 'start') {
    const baseContent = event.baseContent ?? ''
    const baseReasoning = event.baseReasoning ?? ''
    return {
      runId: event.runId,
      content: baseContent,
      reasoning: baseReasoning,
      baseContent,
      baseReasoning,
      status: 'streaming',
    }
  }
  if (event.type === 'end' && (current === null || current.runId !== event.runId)) return current
  const active = current !== null && current.runId === event.runId
    ? current
    : {
        runId: event.runId,
        content: '',
        reasoning: '',
        baseContent: '',
        baseReasoning: '',
        status: 'streaming' as const,
      }
  if (event.type === 'text') {
    return { ...active, content: active.content + (event.delta ?? ''), status: 'streaming' }
  }
  if (event.type === 'reasoning') {
    return { ...active, reasoning: active.reasoning + (event.delta ?? ''), status: 'streaming' }
  }
  if (event.type === 'end') {
    if (event.outcome === 'abandoned') {
      return { ...active, content: active.baseContent, reasoning: active.baseReasoning, status: 'done' }
    }
    return { ...active, status: 'done' }
  }
  return current
}
