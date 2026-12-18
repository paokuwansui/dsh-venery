import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('global css tokens', () => {
  it('every var(--v-*) is defined or supplied inline by the root', () => {
    const source = readFileSync(new URL('../../src/client/styles.ts', import.meta.url), 'utf8')
    const css = source.split('`')[1] ?? ''
    const defined = new Set([...css.matchAll(/(--v-[a-z0-9-]+)\s*:/g)].map((match) => match[1] ?? ''))
    const used = new Set([...css.matchAll(/var\((--v-[a-z0-9-]+)/g)].map((match) => match[1] ?? ''))
    const dynamic = new Set(['--v-dock', '--v-left', '--v-right'])
    const missing = [...used].filter((name) => !defined.has(name) && !dynamic.has(name))
    expect(missing).toEqual([])
  })
})
