// Command line for the batch pathway. Dry runs only: it never writes the public archive, never uses
// the network, and prints counts and reason codes, never names or source text.
import { mkdir, mkdtemp, readFile, realpath, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve, sep } from 'node:path'
import { parseBatchDecision } from '../../src/lib/ownerReview.ts'
import { digest } from '../../src/lib/v2/digest.ts'
import type { BatchInput } from '../../src/lib/v2/load.ts'
import { batchStatus, blankQualification, buildManifest, identitiesOf, qualificationProblems, releasePlan, requiredReview } from '../../src/lib/v2/policy.ts'
import { syntheticCalibrations, syntheticCandidates, syntheticSources, SYNTHETIC_TODAY } from '../../src/lib/v2/synthetic.ts'
import type { BatchDecision, ReasonCode } from '../../src/lib/v2/types.ts'
import type { MartyrRecord } from '../../src/types/archive.ts'

interface Options { root: string; input?: string; seed?: string; decision?: string; out?: string }

const inside = (parent: string, child: string) => { const path = relative(parent, child); return path === '' || (!path.startsWith(`..${sep}`) && path !== '..' && resolve(parent, path) === child) }

/** Output goes to a fresh temporary folder, or to the Git-ignored private folder. Links cannot escape. */
export async function safeOutput(root: string, wanted?: string): Promise<string> {
  if (!wanted) return mkdtemp(join(await realpath(tmpdir()), 'geno-v2-'))
  const target = resolve(root, wanted)
  let existing = target
  while (!await realpath(existing).catch(() => null)) existing = dirname(existing)
  const real = join(await realpath(existing), relative(existing, target))
  const allowed = [await realpath(tmpdir()), join(await realpath(root), 'data/historical/v2')]
  if (!allowed.some((folder) => inside(folder, real))) throw new Error('Output must be under the temporary directory or data/historical/v2.')
  await mkdir(real, { recursive: true })
  return real
}

const demoInput = (): BatchInput => ({
  cohort: 'synthetic-demo', today: SYNTHETIC_TODAY, createdAt: `${SYNTHETIC_TODAY}T00:00:00Z`, candidates: syntheticCandidates(),
  sources: syntheticSources(), calibrations: syntheticCalibrations(), duplicates: [],
})

const tally = (items: ReasonCode[][]) => {
  const counts: Partial<Record<ReasonCode, number>> = {}
  for (const code of items.flat()) counts[code] = (counts[code] ?? 0) + 1
  return counts
}

export async function runV2(command: string, argument: string | undefined, options: Options) {
  const root = resolve(options.root)
  const read = async (path: string) => readFile(resolve(root, path), 'utf8')
  const out = await safeOutput(root, options.out)
  const write = (name: string, value: unknown) => writeFile(join(out, name), `${JSON.stringify(value, null, 2)}\n`, { flag: 'w' })

  if (command === 'v2-template') {
    if (!argument || !/^[A-Za-z0-9-]+$/.test(argument)) throw new Error('Give a source identifier.')
    await write('qualification.json', blankQualification(argument))
    console.log(`Blank qualification written to ${out}. It blocks everything until you complete it.`)
    return
  }

  /** A parser's own error message can quote the file, so it is replaced. */
  const json = async (path: string) => { const text = await read(path); try { return JSON.parse(text) as unknown } catch { throw new Error('A given file is not valid JSON.') } }
  if (command !== 'v2-demo' && !options.input) throw new Error('--input <batch.json> is required.')
  const input = command === 'v2-demo' ? demoInput() : await json(options.input!) as BatchInput
  const today = command === 'v2-demo' || input.candidates.every((item) => item.synthetic) ? input.today : new Date().toISOString().slice(0, 10)
  const cohorts: [string, string][] = [['published', 'src/data/published.json'], ['staged', 'data/historical/approved/staged-records.json'], ['registry', 'data/historical/review/master-dataset.json']]
  const known = []
  const compared: Record<string, number | 'unavailable'> = {}
  // Invented candidates are only compared with what is public; private files are not opened for them.
  const invented = input.candidates.every((item) => item.synthetic)
  for (const [cohort, path] of invented ? cohorts.slice(0, 1) : cohorts) {
    const found = await read(path).then(() => json(path), () => null) as { records?: MartyrRecord[] } | MartyrRecord[] | null
    const records = Array.isArray(found) ? found : found?.records
    compared[cohort] = records ? records.length : 'unavailable'
    if (records) known.push(...identitiesOf(records, cohort))
  }
  const context = { sources: input.sources, today, duplicates: new Set(input.duplicates), decisions: input.decisions, known }

  if (command === 'v2-qualify') {
    const results = input.sources.map((source) => qualificationProblems(source, today))
    console.log(JSON.stringify({ sources: results.length, qualified: results.filter((codes) => !codes.length).length, blockedByCode: tally(results) }))
    return
  }

  const manifest = await buildManifest({ cohort: input.cohort, candidates: input.candidates, context, calibrations: input.calibrations, createdAt: input.createdAt })
  const manifestDigest = await digest(manifest)
  await write('manifest.json', manifest)
  const summary: Record<string, unknown> = {
    dryRun: true, synthetic: manifest.synthetic, manifestDigest, candidates: input.candidates.length, eligible: manifest.candidates.length,
    exceptions: manifest.exceptions.length, exceptionsByCode: tally(manifest.exceptions.map((item) => item.codes)),
    randomSample: manifest.sampling.strata.reduce((total, item) => total + item.size, 0), comparedWith: compared, out,
  }

  if (command === 'v2-sample') {
    if (!options.seed) throw new Error('--seed is required. Choose it after the manifest is frozen.')
    await write('sample.json', await requiredReview(manifest, options.seed))
  }
  if (command === 'v2-audit' || command === 'v2-plan') {
    await json(options.decision ?? options.input!)
    const decision: BatchDecision | null = options.decision ? parseBatchDecision(await read(options.decision)) : null
    Object.assign(summary, await batchStatus(manifest, manifest, decision, today))
    if (command === 'v2-plan' && manifest.synthetic && decision?.approval) {
      // A rehearsal on invented data only, written to the temporary folder.
      const authorization = { schema: 'genocyclopedia.v2-release' as const, version: 1 as const, manifestDigest, decisionDigest: await digest(decision), authorizedAt: `${today}T00:00:00Z`, by: 'synthetic owner', authority: 'owner' as const }
      const records = await releasePlan({ manifest, candidates: input.candidates, context, calibrations: input.calibrations, decision, authorization, published: JSON.parse(await read('src/data/published.json')) as MartyrRecord[] })
      await write('synthetic-release.json', records)
      summary.rehearsedRecords = records.length
    } else if (command === 'v2-plan') summary.release = 'disabled: nothing genuine can be released by this tool'
  }
  console.log(JSON.stringify(summary))
}
