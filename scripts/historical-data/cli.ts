import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { appendFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import type { MartyrRecord } from '../../src/types/archive.ts'
import { createCollector, sha256 } from './collectors/fetch.ts'
import { applyDecisions, findDuplicates, type Decision } from './deduplication/index.ts'
import { duplicateReview, evidenceReport, pilotReport, toCsv } from './exporters/index.ts'
import { buildImportPayload, toSql } from './importers/plan.ts'
import type { HistoricalRecord, Mapping, SourceEntry } from './lib/types.ts'
import { mapTable } from './normalizers/map.ts'
import { parseDocument } from './parsers/index.ts'
import { validateRecords, validateRegistry } from './validators/index.ts'
import { addToPublished, blockers, publicRecords, stageRecords, type Presentation } from '../../src/lib/publication.ts'
import type { PilotDataset } from '../../src/types/pilot.ts'
import { emptyReview, parseReview } from '../../src/lib/ownerReview.ts'
import { applyOwnerReview, buildRegistry, counts, markPublished, sourceItems, toDataset, unregisteredMatches, type RegistryDecision } from './registry/index.ts'
import { writeRegistry } from './registry/write.ts'
import { REQUIRED_CHECKS } from '../../src/lib/v2/types.ts'
import { safeOutput, writePrivate } from './lib/privateFiles.ts'
import { extractionReport } from './validators/qa.ts'
import type { Extraction } from './validators/v2.ts'
import { runV2 } from './v2.ts'

const USAGE = `Usage: npm run historical -- <command>
  check-registry                     validate the source registry
  extract <mapping.json>             collect (or read) one document into staging
  build [--limit 100]                validate, de-duplicate, export and report
  import-records <mockData.ts>       take named records from a copy of the app's data file
  registry [--limit 100]             consolidate all datasets into the master registry
  stage [--decisions <file>]         add verified and approved records to the private staged dataset
  publish --confirm "<phrase>"       production gate: write staged records to the public archive file
  v2-template <source-id>            blank source qualification (every answer unknown)
  v2-prepare <mapping.json>          private starting file for a batch, with nothing cleared
  v2-demo | v2-qualify | v2-sample | v2-audit | v2-plan
                                     batch pathway, dry runs only; see docs/VERIFICATION_V2_OWNER_GUIDE.md
  import-plan --importer <uuid>      write import SQL (dry run); add --write for a real import`

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    root: { type: 'string', default: '.' },
    limit: { type: 'string', default: '100' },
    importer: { type: 'string' },
    write: { type: 'boolean', default: false },
    out: { type: 'string' },
    decisions: { type: 'string' },
    confirm: { type: 'string' },
    input: { type: 'string' },
    seed: { type: 'string' },
    decision: { type: 'string' },
    history: { type: 'string' },
  },
})

const root = resolve(values.root)
const data = join(root, 'data/historical')
const staging = join(data, 'staging')
const review = join(data, 'review')
const docs = join(root, 'docs/historical-data')

async function readJson<T>(path: string, fallback?: T): Promise<T> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T
  } catch (error) {
    if (fallback !== undefined && (error as NodeJS.ErrnoException).code === 'ENOENT') return fallback
    throw error
  }
}

async function registry(): Promise<SourceEntry[]> {
  const sources = await readJson<SourceEntry[]>(join(data, 'sources/registry.json'))
  const problems = validateRegistry(sources)
  if (problems.length) throw new Error(`Source registry is invalid:\n${problems.join('\n')}`)
  return sources
}

async function extract(mappingPath: string) {
  const mapping = await readJson<Mapping>(mappingPath)
  const source = (await registry()).find((item) => item.id === mapping.sourceId)
  if (!source) throw new Error(`Unknown source "${mapping.sourceId}".`)
  if (Boolean(mapping.url) === Boolean(mapping.file)) throw new Error('Give exactly one of "url" or "file" in the mapping.')

  let path: string
  let accessedOn: string
  if (mapping.url) {
    const document = await createCollector({ cacheDir: join(data, 'raw') })(mapping.url, source)
    path = document.path
    accessedOn = document.fetchedAt.slice(0, 10)
  } else {
    if (source.reuse.status !== 'permitted') throw new Error(`${source.id}: a local dataset needs reuse status "permitted" in the registry.`)
    path = resolve(root, mapping.file!)
    accessedOn = new Date().toISOString().slice(0, 10)
  }
  const bytes = await readFile(path)
  const table = await parseDocument(bytes, mapping, path)
  const meta = { sha256: sha256(bytes), accessedOn, url: mapping.url ?? source.url }
  const records = mapTable(table, mapping, source, meta)
  // The checks run here, on this table. Without a second reading the extraction stays pending.
  const reference = mapping.reference ? await readJson<Extraction>(resolve(root, mapping.reference)) : null
  const report = await extractionReport(table, mapping, source, meta, reference)
  await writePrivate(await safeOutput(root, 'data/historical/v2/extraction'), basename(mappingPath), `${JSON.stringify(report, null, 2)}\n`)
  const passed = Object.values(report.records).filter((item) => REQUIRED_CHECKS.every((name) => item.ran.includes(name)) && !item.failed.length).length
  console.log(`Extraction checks: ${passed} of ${records.length} rows passed; the rest are pending or failed.`)
  await mkdir(staging, { recursive: true })
  await writeFile(join(staging, basename(mappingPath)), JSON.stringify(records, null, 2))
  for (const warning of table.warnings) console.warn(`Warning: ${warning}`)
  console.log(`${records.length} records from ${table.rows.length} rows -> data/historical/staging/${basename(mappingPath)}`)
}

async function load() {
  const sources = await registry()
  const files = (await readdir(staging)).filter((name) => name.endsWith('.json')).sort()
  const staged: HistoricalRecord[] = []
  for (const file of files) staged.push(...await readJson<HistoricalRecord[]>(join(staging, file)))
  const checked = new Set(await readJson<string[]>(join(review, 'extraction-checks.json'), []))
  for (const record of staged) record.review.extractionChecked = checked.has(record.sourceRecordId)
  return { sources, staged, decisions: await readJson<Decision[]>(join(review, 'duplicate-decisions.json'), []) }
}

/** Takes the named (non-sample) records out of a copy of the app's mockData.ts, for consolidation. */
async function importRecords(modulePath: string) {
  const { mockMartyrs } = await import(pathToFileURL(resolve(root, modulePath)).href) as { mockMartyrs: MartyrRecord[] }
  const named = mockMartyrs.filter((record) => !record.id.startsWith('sample-'))
  await mkdir(review, { recursive: true })
  await writeFile(join(review, 'imported-records.json'), JSON.stringify(named, null, 2))
  console.log(`${named.length} named records imported, ${mockMartyrs.length - named.length} demo samples left out.`)
}

/** Title and date of each document the records came from, taken from the mappings. */
async function documentsFor(records: HistoricalRecord[], sources: SourceEntry[]) {
  const folder = join(data, 'sources/mappings')
  const urls = new Set(records.flatMap((record) => record.evidence.map((item) => item.url)))
  const mappings = await Promise.all((await readdir(folder)).filter((name) => name.endsWith('.json')).sort().map((name) => readJson<Mapping>(join(folder, name))))
  return mappings.filter((mapping) => mapping.url && urls.has(mapping.url)).map((mapping) => {
    const source = sources.find((item) => item.id === mapping.sourceId)!
    return { title: mapping.documentTitle ?? source.title, date: mapping.documentDate ?? 'not recorded', publisher: source.publisher, url: mapping.url!, gazetteReference: mapping.gazetteReference ?? null }
  })
}

async function build() {
  const limit = Number(values.limit)
  if (!Number.isInteger(limit) || limit < 1) throw new Error('--limit must be a positive whole number.')
  const { sources, staged } = await load()
  const records = staged.slice(0, limit)
  const issues = validateRecords(records, sources)
  const invalid = new Set(issues.filter((issue) => issue.level === 'error').map((issue) => issue.sourceRecordId))
  const valid = records.filter((record) => !invalid.has(record.sourceRecordId))
  const pairs = findDuplicates(valid)
  const generatedAt = new Date().toISOString()
  const notes = await readFile(join(docs, 'PILOT_NOTES.md'), 'utf8').catch(() => undefined)
  const report = { records: valid, pairs, issues, sources, target: limit, generatedAt, notes }

  await mkdir(review, { recursive: true })
  await mkdir(docs, { recursive: true })
  await writeFile(join(review, 'victims_pilot.json'), JSON.stringify(valid, null, 2))
  await writeFile(join(review, 'victims_pilot.csv'), toCsv(valid))
  await writeFile(join(review, 'DUPLICATE_REVIEW.md'), duplicateReview(report))
  await writeFile(join(docs, 'PILOT_COLLECTION_REPORT.md'), pilotReport(report))
  await writeFile(join(docs, 'EVIDENCE_VALIDATION_REPORT.md'), evidenceReport(report))
  console.log(`${staged.length} staged, ${records.length} in pilot, ${valid.length} valid, ${pairs.length} candidate duplicate pairs.`)
}

const PUBLISH_PHRASE = 'PUBLISH STAGED RECORDS TO PRODUCTION'
const publishedFile = () => join(root, 'src/data/published.json')
/** Git-ignored: the repository is public, so committing staged records would expose them. */
const stagedFile = () => join(root, 'data/historical/approved/staged-records.json')

/** What production holds: main's copy when there is one, whatever branch is checked out. */
async function productionRecords(): Promise<MartyrRecord[]> {
  try {
    return JSON.parse(execFileSync('git', ['show', 'origin/main:src/data/published.json'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }))
  } catch {
    return readJson<MartyrRecord[]>(publishedFile(), [])
  }
}

/** Adds the newly verified and approved individuals to the private staged dataset. */
async function stage() {
  const names = (await readdir(review)).filter((name) => name === 'first-five.json' || /^batch-.*\.json$/.test(name)).sort()
  const presentations = (await Promise.all(names.map((name) => readJson<Presentation[]>(join(review, name), [])))).flat()
  const dataset = await readJson<PilotDataset>(join(review, 'master-dataset.json'))
  const decisions = values.decisions ? resolve(root, values.decisions) : join(review, 'owner-review.json')
  const owner = parseReview(await readFile(decisions, 'utf8'))
  const published = await productionRecords()
  const before = await readJson<MartyrRecord[]>(stagedFile(), [])
  const result = stageRecords(published, before, publicRecords(dataset, owner, presentations))
  await mkdir(dirname(stagedFile()), { recursive: true })
  await writeFile(stagedFile(), `${JSON.stringify(result.staged, null, 2)}\n`)
  const done = new Set([...published, ...result.staged].map((record) => record.id))
  const pending = presentations.filter((item) => !done.has(item.identityId))
  for (const item of pending) console.log(`Held back ${item.identityId}: ${blockers(dataset, owner, item.identityId, item).join('; ') || 'possible duplicate'}`)
  for (const item of result.duplicates) console.log(`Possible duplicate ${item.id} of ${item.matches}: not staged`)
  console.log(`Published ${published.length}; newly staged ${result.added.length}; staged in total ${result.staged.length}; proposed and pending ${pending.length}; duplicates held ${result.duplicates.length}.`)
}

/** The production gate: writes published plus staged records, only with the owner's exact instruction. */
async function publish() {
  if (values.confirm !== PUBLISH_PHRASE) throw new Error(`Publishing needs the owner's instruction: --confirm "${PUBLISH_PHRASE}"`)
  const published = await productionRecords()
  const records = addToPublished(published, await readJson<MartyrRecord[]>(stagedFile(), []))
  const out = resolve(root, values.out ?? 'src/data/published.json')
  await writeFile(out, `${JSON.stringify(records, null, 2)}\n`)
  console.log(`${published.length} already published (unchanged), ${records.length - published.length} added. Written to ${out}.`)
}

async function registryBuild() {
  const { sources, staged } = await load()
  const limit = Number(values.limit)
  const gazette = staged.slice(0, limit)
  const app = await readJson<MartyrRecord[]>(join(review, 'imported-records.json'), [])
  const recorded = await readJson<RegistryDecision[]>(join(review, 'registry-decisions.json'), [])
  const generatedAt = new Date().toISOString()
  const ownerFile = await readFile(join(review, 'owner-review.json'), 'utf8').catch((error: NodeJS.ErrnoException) => { if (error.code === 'ENOENT') return null; throw error })
  const owner = applyOwnerReview(ownerFile ? parseReview(ownerFile) : emptyReview(), sourceItems(gazette, app), recorded)
  const built = buildRegistry({ gazette, app, decisions: owner.decisions, checked: owner.checked, generatedAt })
  markPublished(built, await readJson<MartyrRecord[]>(publishedFile(), []))
  const dataset = { ...toDataset(built, await documentsFor(gazette, sources), generatedAt), unregistered: unregisteredMatches(app, staged.slice(limit)) }
  await writeRegistry({ built, dataset, review, docs })
  const total = counts(built)
  console.log(`${total.sourceEntries} source entries -> ${total.identities} individuals; ${total.unresolvedCandidates} pairs unresolved. Files are in data/historical/review/.`)
}

async function importPlan() {
  if (!values.importer) throw new Error('--importer <profile uuid> is required.')
  const { sources, decisions } = await load()
  const records = await readJson<HistoricalRecord[]>(join(review, 'victims_pilot.json'))
  const issues = validateRecords(records, sources)
  const { records: merged, held } = applyDecisions(records, findDuplicates(records), decisions)
  const batchId = randomUUID()
  const plan = buildImportPayload(merged, issues, held, batchId, 'pilot')
  const dryRun = !values.write
  const file = join(review, `import-${dryRun ? 'dry-run' : 'WRITE'}.sql`)
  const planned = plan.payload.records.length
  if (planned) await writeFile(file, toSql(plan.payload, values.importer, dryRun))
  await mkdir(docs, { recursive: true })
  await writeFile(join(docs, 'IMPORT_DRY_RUN_REPORT.md'), `# Import dry-run report

Generated ${new Date().toISOString()}. Offline validation only: no database was contacted.

| Measure | Count |
| --- | --- |
| Pilot records | ${records.length} |
| Would be imported as PENDING | ${planned} |
| Rejected by validation | ${plan.rejected} |
| Held for duplicate review | ${plan.held} |

Batch ID: \`${batchId}\`. ${planned ? 'Run the generated SQL in a staging project first.' : 'No SQL was generated because there is nothing to import.'}
`)
  console.log(`${planned} to import, ${plan.rejected} rejected, ${plan.held} held.`)
}

try {
  const [command, argument] = positionals
  if (command === 'check-registry') console.log(`${(await registry()).length} sources: registry is valid.`)
  else if (command === 'extract' && argument) await extract(argument)
  else if (command === 'build') await build()
  else if (command === 'import-records' && argument) await importRecords(argument)
  else if (command === 'registry') await registryBuild()
  else if (command === 'stage') await stage()
  else if (command === 'publish') await publish()
  else if (command?.startsWith('v2-')) await runV2(command, argument, { root, input: values.input, seed: values.seed, decision: values.decision, out: values.out, history: values.history })
  else if (command === 'import-plan') await importPlan()
  else { console.error(USAGE); process.exitCode = 1 }
} catch (error) {
  console.error(error instanceof Error ? error.message : error)
  // The batch commands only report on screen, so running them never writes into the collection folders.
  if (!positionals[0]?.startsWith('v2-')) {
    await mkdir(staging, { recursive: true })
    await appendFile(join(staging, 'errors.log'), `${new Date().toISOString()} ${positionals.join(' ')}: ${error instanceof Error ? error.message : String(error)}\n`)
  }
  process.exitCode = 1
}
