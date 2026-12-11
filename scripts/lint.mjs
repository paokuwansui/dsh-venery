/**
 * Static architecture and safety checks (the project's `lint`).
 *
 * Enforces the invariants that type checking cannot: pure domain layer,
 * no sleep-based scheduling, no runtime dependency, no plaintext secrets in
 * host fact-writing modules, no Node APIs in the browser half.
 */
import { readFile, readdir, stat } from 'node:fs/promises'
import { join, relative, extname } from 'node:path'

const ROOT = new URL('..', import.meta.url).pathname
const violations = []

async function walk(dir, out = []) {
  let entries
  try { entries = await readdir(dir, { withFileTypes: true }) } catch { return out }
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) await walk(full, out)
    else if (['.ts', '.tsx', '.mjs', '.js'].includes(extname(entry.name))) out.push(full)
  }
  return out
}

const files = await walk(join(ROOT, 'src'))
const tests = await walk(join(ROOT, 'test'))

function check(path, text) {
  const rel = relative(ROOT, path)
  const report = (rule, detail) => violations.push(`${rel}: [${rule}] ${detail}`)
  const inDomain = rel.startsWith('src/host/domain/')
  const inShared = rel.startsWith('src/shared/')
  const inClient = rel.startsWith('src/client/')
  const inHost = rel.startsWith('src/host/')

  if ((inDomain || inShared) && /from\s+['"]node:/.test(text)) report('pure-domain', 'must not import node: modules')
  if ((inDomain || inShared) && /from\s+['"]\.\.\/(storage|services|runtime|agent|http|bus)\//.test(text)) {
    report('dependency-direction', 'domain/shared may not import outer layers')
  }
  if (inDomain && /\bDate\.now\s*\(/.test(text)) report('deterministic-reducer', 'Date.now() is forbidden in domain')
  if (inDomain && /\bMath\.random\s*\(/.test(text)) report('deterministic-reducer', 'Math.random() is forbidden in domain')
  if (inDomain && /\brandomUUID\s*\(/.test(text)) report('deterministic-reducer', 'randomUUID() is forbidden in domain')
  if (inClient && /from\s+['"]node:/.test(text)) report('client-isolation', 'client must not import node: modules')
  if (inClient && /from\s+['"]\.\.\/host\//.test(text)) report('client-isolation', 'client must not import the host')
  if (inClient && /\beval\s*\(|\bnew Function\s*\(/.test(text)) report('client-isolation', 'eval/new Function forbidden')
  if (inHost && /\bsetInterval\s*\(/.test(text)) report('event-driven', 'setInterval polling is forbidden on the host')
  if (inHost) {
    const sleepPoll = /while\s*\([^)]*\)\s*\{[\s\S]{0,400}?\b(sleep|delay)\s*\(/.exec(text)
    if (sleepPoll) report('event-driven', 'sleep inside a while loop looks like completion polling')
    if (/\bawait\s+sleep\s*\(\s*\d{3,}/.test(text)) report('event-driven', 'fixed-duration sleep is not a scheduling primitive')
    if (/\b(password|apiKey|api_key|secretKey)\s*:\s*['"`][^'"`]+['"`]/.test(text)) report('secret-hygiene', 'plaintext credential literal')
    if (/\bBearer\s+[A-Za-z0-9._-]{20,}/.test(text)) report('secret-hygiene', 'literal bearer token')
  }
  if (/:\s*any\b|<any>|as\s+any\b/.test(text) && !rel.endsWith('.d.ts')) report('no-any', 'explicit any is forbidden')
  if (/\.\.\/\.\.\/(node_modules|dsh-venery)/.test(text)) report('portability', 'path leaks the checkout layout')
}

for (const file of [...files, ...tests]) check(file, await readFile(file, 'utf8'))

// Manifest rules.
const pkg = JSON.parse(await readFile(join(ROOT, 'package.json'), 'utf8'))
if (!pkg.dsh?.bundle?.patch) violations.push('package.json: [manifest] dsh.bundle.patch missing')
if (!pkg.dsh?.client?.inject?.length) violations.push('package.json: [manifest] dsh.client.inject missing')
if (Object.keys(pkg.dependencies ?? {}).length > 0) violations.push('package.json: [zero-runtime-deps] dependencies must stay empty')
for (const required of ['cordis.patch.yml', 'icon.svg', 'locale/zh.json', 'locale/en.json']) {
  try { await stat(join(ROOT, required)) } catch { violations.push(`${required}: [distribution] required artifact missing`) }
}

if (violations.length > 0) {
  for (const violation of violations) console.error(`lint: ${violation}`)
  console.error(`\nlint failed with ${violations.length} violation(s)`)
  process.exit(1)
}
console.log(`lint: ok (${files.length + tests.length} files checked, 0 violations)`)
