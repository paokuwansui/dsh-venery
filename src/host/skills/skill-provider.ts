/** DSH skill provider backed by the plugin's configured directories. */
import type { SettingsStore } from '../storage/settings-store.js'
import { scanSkills } from './skill-catalog.js'

interface Control { readonly signal: AbortSignal; readonly invalidate: () => void }
interface Lookup { readonly cwd?: string; readonly signal?: AbortSignal }
interface Candidate {
  readonly name: string
  readonly description: string
  readonly whenToUse?: string
  readonly invocation: { readonly modelInvocable: boolean; readonly userInvocable: boolean }
  readonly source: string
  readonly provider: string
  readonly rank: number
  readonly locator: unknown
  readonly metadata?: Readonly<Record<string, unknown>>
  readonly path?: string
}
interface Definition extends Candidate {
  readonly content: string
  readonly resourceBase: { readonly kind: 'directory'; readonly path: string }
}

export class VenerySkillProvider {
  readonly name = 'venery-directory'
  private readonly control: Control
  private readonly settings: SettingsStore

  constructor(control: Control, settings: SettingsStore) {
    this.control = control
    this.settings = settings
  }

  async list(): Promise<{ candidates: Candidate[]; complete: boolean }> {
    const skills = this.settings.get().capability?.skills
    if (skills === undefined || skills.directories.length === 0) return { candidates: [], complete: true }
    const scan = await scanSkills(skills.directories, { maxFileBytes: skills.maxFileBytes, maxSkills: skills.maxSkills })
    return {
      complete: scan.complete,
      candidates: scan.skills.map((skill) => ({
        name: skill.name,
        description: skill.description,
        whenToUse: skill.whenToUse,
        invocation: { modelInvocable: skill.modelInvocable, userInvocable: skill.userInvocable },
        source: 'custom',
        provider: this.name,
        rank: 350,
        locator: { absolutePath: skill.path, rootPath: skill.root },
        path: skill.path,
      })),
    }
  }

  async get(candidate: Candidate): Promise<Definition | undefined> {
    const locator = candidate.locator as { absolutePath?: string } | undefined
    if (locator?.absolutePath === undefined) return undefined
    const { readFile } = await import('node:fs/promises')
    const content = await readFile(locator.absolutePath, 'utf8')
    return { ...candidate, content, resourceBase: { kind: 'directory', path: locator.absolutePath.replace(/[/\\][^/\\]+$/, '') } }
  }
}

export function registerVenerySkillProvider(skills: { registerProvider(create: (control: Control) => VenerySkillProvider): () => void }, settings: SettingsStore): () => void {
  return skills.registerProvider((control) => new VenerySkillProvider(control, settings))
}
