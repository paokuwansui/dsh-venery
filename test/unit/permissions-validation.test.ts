import { describe, expect, it } from 'vitest'
import { authorize, can, CAPABILITY_TABLE } from '../../src/host/contracts/permissions.js'
import { obj, str, int, bool, oneOf, parseOrThrow, ValidationError, arr } from '../../src/host/validation/v.js'
import { humanActor, systemActorFor, agentActor } from '../../src/host/services/actors.js'

describe('capability matrix', () => {
  const actor = (kind: 'human' | 'commander' | 'staff' | 'specialist' | 'qa' | 'system') => humanActor('p1', 'm1') && { kind, id: kind, name: kind, projectId: 'p1', missionId: 'm1' }

  it('matches the normative role split', () => {
    expect(can('human', 'project.create')).toBe(true)
    expect(can('human', 'task.assign')).toBe(false)
    expect(can('commander', 'task.assign')).toBe(true)
    expect(can('commander', 'asset.write')).toBe(false)
    expect(can('staff', 'plan.write')).toBe(true)
    expect(can('staff', 'task.approve')).toBe(false)
    expect(can('specialist', 'task.submit')).toBe(true)
    expect(can('specialist', 'task.create')).toBe(false)
    expect(can('specialist', 'finding.write')).toBe(true)
    expect(can('qa', 'task.qaAccept')).toBe(true)
    expect(can('qa', 'task.submit')).toBe(false)
    expect(can('qa', 'asset.write')).toBe(false)
    expect(can('system', 'task.assign')).toBe(true)
    expect(can('system', 'config.write')).toBe(false)
  })

  it('throws FORBIDDEN for every missing capability', () => {
    expect(() => authorize(actor('specialist'), 'task.create')).toThrowError(/无权限/)
    expect(() => authorize(actor('qa'), 'asset.write')).toThrowError(/无权限/)
    expect(() => authorize(actor('commander'), 'finding.write')).toThrowError(/无权限/)
  })

  it('never grants configuration to non-human roles', () => {
    for (const kind of ['commander', 'staff', 'specialist', 'qa', 'system'] as const) {
      expect(CAPABILITY_TABLE[kind].has('config.write')).toBe(false)
      expect(CAPABILITY_TABLE[kind].has('config.read')).toBe(false)
    }
  })
})

describe('runtime validator', () => {
  const schema = obj({
    name: str({ min: 1, max: 5 }),
    count: int({ min: 1, max: 10 }).default(3),
    enabled: bool().default(false),
    tier: oneOf(['a', 'b'] as const).default('a'),
    tags: arr(str({ min: 1 }), { max: 2 }).default([]),
    note: str({ max: 10 }).optional(),
  })

  it('applies defaults and trims strings', () => {
    const parsed = parseOrThrow(schema, { name: '  ab  ' })
    expect(parsed).toEqual({ name: 'ab', count: 3, enabled: false, tier: 'a', tags: [], note: undefined })
  })

  it('rejects unknown keys, wrong types, and out-of-range values with a path', () => {
    expect(() => parseOrThrow(schema, { name: 'ab', extra: 1 })).toThrowError(/extra/)
    expect(() => parseOrThrow(schema, { name: 42 })).toThrowError(/name/)
    expect(() => parseOrThrow(schema, { name: 'ab', count: 99 })).toThrowError(/count/)
    expect(() => parseOrThrow(schema, { name: 'ab', tier: 'z' })).toThrowError(/tier/)
    expect(() => parseOrThrow(schema, { name: '' })).toThrowError(/name/)
    expect(() => parseOrThrow(schema, { name: 'ab', tags: ['a', 'b', 'c'] })).toThrowError(/tags/)
  })

  it('exposes a ValidationError with a field path', () => {
    try {
      parseOrThrow(schema, { name: 'ab', count: 0 })
      throw new Error('should fail')
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError)
      expect((error as ValidationError).path).toBe('count')
    }
  })

  it('builds actors with server-side identity only', () => {
    expect(humanActor('p1').kind).toBe('human')
    expect(systemActorFor('p1', 'm1').kind).toBe('system')
    const agent = {
      id: 'a1', role: 'specialist', name: 'spec', status: 'idle' as const, modelTier: '', skills: [], mcp: [],
      prompt: '', currentTaskId: null, lastTaskId: null, core: false, currentRunId: null, createdAt: 1, updatedAt: 1,
    }
    const bound = agentActor(agent, 'p1', 'm1', 't1', 'run_1')
    expect(bound).toMatchObject({ kind: 'specialist', id: 'a1', taskId: 't1', runId: 'run_1' })
  })
})
