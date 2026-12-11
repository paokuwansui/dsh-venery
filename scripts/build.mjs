import { rm, mkdir, writeFile, readFile } from 'node:fs/promises'
import { build } from 'esbuild'
import { execFileSync } from 'node:child_process'

const root = new URL('..', import.meta.url)
process.chdir(root.pathname)
const pkg = JSON.parse(await readFile('package.json', 'utf8'))

// 1. Type check (no emit) so a broken bundle can never be published.
execFileSync(process.execPath, ['./node_modules/typescript/bin/tsc', '--noEmit'], { stdio: 'inherit' })

// 2. Host bundle: single ESM file, node builtins external, zero runtime deps.
await rm('dist', { recursive: true, force: true })
await mkdir('dist', { recursive: true })

await build({
  entryPoints: ['src/host/index.ts'],
  outfile: 'dist/index.js',
  bundle: true,
  define: { __VENERY_VERSION__: JSON.stringify(pkg.version) },
  platform: 'node',
  format: 'esm',
  target: 'node20',
  sourcemap: false,
  legalComments: 'none',
  logLevel: 'warning',
})

// 3. Client bundle: React comes from the DSH module table, never bundled.
const client = await build({
  entryPoints: ['src/client/index.tsx'],
  bundle: true,
  platform: 'browser',
  format: 'iife',
  globalName: '__VENERY_CLIENT_FACTORY__',
  target: ['chrome110', 'edge110'],
  write: false,
  sourcemap: false,
  legalComments: 'none',
  jsxFactory: 'h',
  jsxFragment: 'Fragment',
  logLevel: 'warning',
})

const bundleText = client.outputFiles[0].text
const wrapper = `window.__ModuleLoader__.load({
  id: 'dsh-venery',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    return globalThis.__VENERY_CLIENT_FACTORY__.createClientPlugin(React, ReactDOM)
  }
})
`
await writeFile('dist/client.js', wrapper + bundleText)

// 4. Publication guard: no env leakage, no absolute paths, no secret literals.
const hostText = await readFile('dist/index.js', 'utf8')
const failures = []
if (/\bprocess\.env\b/.test(bundleText)) failures.push('client bundle references process.env')
if (bundleText.includes("require('react')") || bundleText.includes('require("react")')) failures.push('client bundle requires react at top level')
for (const [name, text] of [['index.js', hostText], ['client.js', wrapper + bundleText]]) {
  for (const match of text.matchAll(/(?:\/home|\/Users|\/root)\/[^\s'"`]+/g)) failures.push(`${name} contains absolute path ${match[0]}`)
  if (/\bsk-[A-Za-z0-9]{16,}\b/.test(text)) failures.push(`${name} contains an api-key-shaped literal`)
}
if (failures.length > 0) {
  for (const failure of failures) console.error(`[build] FAIL ${failure}`)
  process.exit(1)
}

// 5. Smoke test: the Host entry must be importable without throwing.
const mod = await import(new URL('../dist/index.js', import.meta.url))
if (typeof mod.apply !== 'function' || mod.name !== 'dsh-venery') {
  console.error('[build] FAIL dist/index.js does not export the dsh-venery plugin')
  process.exit(1)
}

console.log(`[build] ok: dist/index.js ${(hostText.length / 1024).toFixed(1)} KiB, dist/client.js ${((wrapper.length + bundleText.length) / 1024).toFixed(1)} KiB`)
