// Command line for the batch pathway. Dry runs only: it never writes the public archive, never uses
// the network, and prints counts and reason codes, never names or source text.
import { readdir, readFile } from 'node:fs/promises'
import { basename, join, resolve } from 'node:path'
import { parseBatchDecision } from '../../src/lib/ownerReview.ts'
import { digest } from '../../src/lib/v2/digest.ts'
import { alreadyRecorded, chainIsIntact, historyBlockers, newEvent } from '../../src/lib/v2/history.ts'
import { batchStatus, blankQualification, qualificationProblems, releasePlan, requiredReview } from '../../src/lib/v2/policy.ts'
import { prepareBatch, type Datasets } from '../../src/lib/v2/population.ts'
import { syntheticBatch } from '../../src/lib/v2/synthetic.ts'
import type { BatchDecision, HistoryEvent, ReasonCode } from '../../src/lib/v2/types.ts'
import { parseBatchInput, type BatchInput } from '../../src/lib/v2/validate.ts'
import type { MartyrRecord } from '../../src/types/archive.ts'
import { appendPrivate, safeOutput, writePrivate } from './lib/privateFiles.ts'
import type { HistoricalRecord, Mapping } from './lib/types.ts'
import { toCandidates } from './normalizers/claims.ts'
import type { ExtractionReport } from './validators/qa.ts'

export { safeOutput }

interface Options { root: string; input?: string; seed?: string; decision?: string; out?: string; history?: string }

const HISTORY = 'audit-history.jsonl'
const tally = (items: ReasonCode[][]) => {
  const counts: Partial<Record<ReasonCode, number>> = {}
  for (const code of items.flat()) counts[code] = (counts[code] ?? 0) + 1
  return counts
}

export async function runV2(command: string, argument: string | undefined, options: Options) {
  const root = resolve(options.root)
  const text = (path: string) => readFile(resolve(root, path), 'utf8')
  /** A parser's own error message can quote the file, so it is replaced. */
  const json = async <T>(path: string) => { const found = await text(path); try { return JSON.parse(found) as T } catch { throw new Error('A given file is not valid JSON.') } }
  const optional = <T>(path: string) => text(path).then(() => json<T>(path), (error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return undefined; throw error })

  if (command === 'v2-prepare') return prepare(root, argument, options, json, optional)
  const out = await safeOutput(root, options.out)
  const write = (name: string, value: unknown) => writePrivate(out, name, `${JSON.stringify(value, null, 2)}\n`)

  if (command === 'v2-template') {
    if (!argument || !/^[A-Za-z0-9-]+$/.test(argument)) throw new Error('Give a source identifier.')
    await write('qualification.json', blankQualification(argument))
    console.log(`Blank qualification written to ${out}. It blocks everything until you complete it.`)
    return
  }

  if (command !== 'v2-demo' && !options.input) throw new Error('--input <batch.json> is required.')
  const parsed = command === 'v2-demo' ? await syntheticBatch() : parseBatchInput(await json(options.input!))
  const synthetic = parsed.candidates.every((item) => item.synthetic)
  // A genuine batch is judged on today's date, whatever the file says.
  const input: BatchInput = synthetic ? parsed : { ...parsed, today: new Date().toISOString().slice(0, 10) }
  const datasets: Datasets = {
    published: await json<MartyrRecord[]>('src/data/published.json'),
    ...!synthetic && { staged: await optional('data/historical/approved/staged-records.json'), registry: await optional('data/historical/review/master-dataset.json') },
  }

  if (command === 'v2-qualify') {
    const results = input.sources.map((source) => qualificationProblems(source, input.today))
    console.log(JSON.stringify({ sources: results.length, qualified: results.filter((codes) => !codes.length).length, blockedByCode: tally(results) }))
    return
  }

  const { manifest, context } = await prepareBatch(input, datasets, input.today)
  const manifestDigest = await digest(manifest)
  await write('manifest.json', manifest)

  // Genuine history lives in one fixed private file; an invented batch keeps its own with its output.
  const folder = options.history ? await safeOutput(root, options.history) : synthetic ? out : await safeOutput(root, 'data/historical/v2')
  if (!synthetic && options.history) throw new Error('The history of a genuine batch cannot be moved.')
  const history = await readHistory(join(folder, HISTORY))
  if (!await chainIsIntact(history)) throw new Error('HISTORY_INVALID: the audit history has been altered or damaged.')
  const record = async (event: HistoryEvent) => {
    if (alreadyRecorded(history, event)) return
    await appendPrivate(folder, HISTORY, JSON.stringify(event))
    history.push(event)
  }

  const summary: Record<string, unknown> = {
    dryRun: true, synthetic, manifestDigest, candidates: input.candidates.length, eligible: manifest.candidates.length,
    exceptions: manifest.exceptions.length, exceptionsByCode: tally(manifest.exceptions.map((item) => item.codes)),
    randomSample: manifest.sampling.strata.reduce((total, item) => total + item.size, 0),
    comparedWith: Object.fromEntries(manifest.population.map((item) => [item.cohort, item.status === 'included' ? item.count : item.status])), out,
  }

  if (command === 'v2-sample') {
    if (!options.seed?.trim()) throw new Error('--seed is required. Choose it after the manifest is frozen.')
    const blockers = await historyBlockers(manifest, [history], options.seed.trim())
    if (blockers.length) throw new Error(`No sample: ${blockers.join(', ')}`)
    await record(await newEvent(history, manifest, 'drawn', options.seed.trim(), [], new Date().toISOString()))
    await write('sample.json', await requiredReview(manifest, options.seed.trim()))
  }
  if (command === 'v2-audit' || command === 'v2-plan') {
    let decision: BatchDecision | null = null
    if (options.decision) { await json(options.decision); decision = parseBatchDecision(await text(options.decision)) }
    const failures = decision?.audit.filter((item) => item.result !== 'pass') ?? []
    // A failure is kept even if the batch has changed since it was found, as long as the row is still in it.
    if (decision && failures.length) {
      if (decision.manifestDigest === manifestDigest || failures.some((item) => manifest.candidates.some((entry) => entry.id === item.id))) {
        await record(await newEvent(history, manifest, 'failed', decision.seeds[0] ?? '', failures.map((item) => item.id), new Date().toISOString()))
      } else summary.warning = 'The decision file holds failures for rows that are not in this batch. They were NOT recorded.'
    }
    Object.assign(summary, await batchStatus(manifest, manifest, decision, input.today, [history]))
    if (command === 'v2-plan' && synthetic && decision?.approval && summary.state === 'approved_pending_release') {
      // A rehearsal on invented data only, written to the temporary folder.
      const authorization = { schema: 'genocyclopedia.v2-release' as const, version: 1 as const, manifestDigest, decisionDigest: await digest(decision), authorizedAt: `${input.today}T00:00:00Z`, by: 'synthetic owner', authority: 'owner' as const }
      const records = await releasePlan({ manifest, candidates: input.candidates, context, calibrations: input.calibrations, decision, authorization, published: datasets.published, history: [history] })
      await write('synthetic-release.json', records)
      summary.rehearsedRecords = records.length
    } else if (command === 'v2-plan') summary.release = 'disabled: nothing genuine can be released by this tool'
  }
  console.log(JSON.stringify(summary))
}

async function readHistory(path: string): Promise<HistoryEvent[]> {
  const found = await readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return ''; throw error })
  try {
    return found.split('\n').filter(Boolean).map((line) => JSON.parse(line) as HistoryEvent)
  } catch {
    throw new Error('HISTORY_INVALID: the audit history has been altered or damaged.')
  }
}

/** A private starting file for calibration: every answer unknown, nothing permitted or approved. */
async function prepare(root: string, argument: string | undefined, options: Options, json: <T>(path: string) => Promise<T>, optional: <T>(path: string) => Promise<T | undefined>) {
  if (!argument) throw new Error('Give the mapping file, for example data/historical/sources/mappings/<name>.json.')
  const mapping = await json<Mapping>(argument)
  const name = basename(argument)
  const records = await json<HistoricalRecord[]>(join('data/historical/staging', name))
  const report = await optional<ExtractionReport>(join('data/historical/v2/extraction', name)) ?? null
  const candidates = await toCandidates(records, { cohort: basename(name, '.json'), report, synthetic: false, gazette: Boolean(mapping.gazetteReference) })
  const sources = [...new Map(records.flatMap((record) => record.evidence).map((item) => [`${item.sourceId}|${item.documentSha256}`, {
    ...blankQualification(item.sourceId), documentSha256: item.documentSha256, extractionVersion: report?.parserVersion ?? '',
  }])).values()]
  const now = new Date()
  const batch: BatchInput = { cohort: basename(name, '.json'), today: now.toISOString().slice(0, 10), createdAt: now.toISOString(), candidates, sources, calibrations: [], duplicates: [] }
  parseBatchInput(batch)
  const folder = await safeOutput(root, options.out ?? 'data/historical/v2')
  // An existing file may hold the owner's work.
  await writePrivate(folder, 'batch.json', `${JSON.stringify(batch, null, 2)}\n`, { keep: true })
  const files = await readdir(folder)
  console.log(JSON.stringify({ candidates: candidates.length, extractionPassed: candidates.filter((item) => item.extractionQA === 'passed').length, sources: sources.length, permitted: 0, written: files.includes('batch.json') }))
}
