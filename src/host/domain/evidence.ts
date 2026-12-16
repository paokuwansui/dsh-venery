import type { CommandRecord, Finding, Task } from '../../shared/entities.js'
import type { VeneryState } from './state.js'

export interface ReferencedEvidence {
  command: CommandRecord
  originTaskId: string
  originTaskTitle: string
  via: 'sourceTask' | 'finding'
}

/** Resolve upstream commands for report/reference Tasks without pretending they are own commands. */
export function resolveReferencedEvidence(state: VeneryState, task: Task): { commands: ReferencedEvidence[]; sourceTasks: Task[] } {
  const commands = new Map<string, ReferencedEvidence>()
  const sourceTasks = new Map<string, Task>()
  const seen = new Set<string>()
  const addFindingCommands = (findingIds: string[], via: 'finding', ownerTask: Task): void => {
    for (const findingId of findingIds) {
      const finding = state.findings.get(findingId)
      if (finding === undefined) continue
      for (const commandId of finding.commandIds) {
        const command = state.commands.get(commandId)
        if (command === undefined || commands.has(commandId)) continue
        const origin = command.taskId === undefined ? undefined : state.tasks.get(command.taskId)
        commands.set(commandId, {
          command,
          originTaskId: origin?.id ?? ownerTask.id,
          originTaskTitle: origin?.title ?? ownerTask.title,
          via,
        })
      }
    }
  }
  const visit = (current: Task, depth: number): void => {
    if (seen.has(current.id) || depth > 4) return
    seen.add(current.id)
    for (const commandId of current.evidence.commandIds) {
      const command = state.commands.get(commandId)
      if (command === undefined || commands.has(commandId)) continue
      commands.set(commandId, {
        command,
        originTaskId: current.id,
        originTaskTitle: current.title,
        via: 'sourceTask',
      })
    }
    addFindingCommands(current.evidence.vulnIds, 'finding', current)
    for (const sourceId of current.evidence.sourceTaskIds ?? []) {
      const source = state.tasks.get(sourceId)
      if (source === undefined) continue
      sourceTasks.set(source.id, source)
      visit(source, depth + 1)
    }
  }
  // The current task's findings may reference commands from upstream tasks.
  addFindingCommands(task.evidence.vulnIds, 'finding', task)
  for (const sourceId of task.evidence.sourceTaskIds ?? []) {
    const source = state.tasks.get(sourceId)
    if (source === undefined) continue
    sourceTasks.set(source.id, source)
    visit(source, 1)
  }
  // Also resolve dependsOn for report Tasks before sourceTaskIds are explicitly set.
  if (task.role === 'report' && (task.evidence.sourceTaskIds ?? []).length === 0) {
    for (const sourceId of task.dependsOn) {
      const source = state.tasks.get(sourceId)
      if (source === undefined) continue
      sourceTasks.set(source.id, source)
      visit(source, 1)
    }
  }
  return { commands: [...commands.values()], sourceTasks: [...sourceTasks.values()] }
}

export function findingForTask(state: VeneryState, task: Task): Finding[] {
  return task.evidence.vulnIds.map((id) => state.findings.get(id)).filter((finding): finding is Finding => finding !== undefined)
}
