// V2.1 hardening, on invented data in throwaway folders. No test here reads an owner file.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { safeOutput, writePrivate } from '../../scripts/historical-data/lib/privateFiles.ts'
import { parseBatchDecision } from '../../src/lib/ownerReview.ts'
import { digest } from '../../src/lib/v2/digest.ts'
import { chainIsIntact, historyBlockers, newEvent } from '../../src/lib/v2/history.ts'
import { batchStatus, candidateCodes, claimsDigest, recordBasis, releasePlan, requiredReview } from '../../src/lib/v2/policy.ts'
import { cohortsFrom, prepareBatch } from '../../src/lib/v2/population.ts'
import { syntheticBatch, syntheticSources, SYNTHETIC_TODAY as today } from '../../src/lib/v2/synthetic.ts'
import type { BatchDecision, Candidate, Manifest } from '../../src/lib/v2/types.ts'
import { parseBatchInput, type BatchInput } from '../../src/lib/v2/validate.ts'
import type { MartyrRecord } from '../../src/types/archive.ts'

const repository = process.cwd()
const base = await syntheticBatch()
const published = JSON.parse(await readFile('src/data/published.json', 'utf8')) as MartyrRecord[]
const batch = (change: Partial<BatchInput> = {}, size = 60): BatchInput => ({ ...structuredClone(base), candidates: structuredClone(base.candidates.slice(0, size)), ...change })
const freeze = (input: BatchInput) => prepareBatch(input, { published }, today)

async function decide(manifest: Manifest, seed = 'owner seed', result: 'pass' | 'critical' = 'pass'): Promise<BatchDecision> {
  const required = await requiredReview(manifest, seed)
  return {
    schema: 'genocyclopedia.v2-decision', version: 1, manifestDigest: await digest(manifest), seeds: [seed], sampleIds: required.random,
    audit: [...new Set([...required.random, ...required.targeted])].map((id, index) => ({ id, result: index ? 'pass' as const : result, at: `${today}T01:00:00Z` })),
    approval: result === 'pass' ? { at: `${today}T02:00:00Z`, expiresAt: '2030-02-15', by: 'synthetic owner', authority: 'owner' } : null,
  }
}
const copyOf = (item: Candidate, id: string): Candidate => ({ ...structuredClone(item), id })

test('a row imported twice never gives two eligible identities', async () => {
  const input = batch({}, 3)
  input.candidates.push(copyOf(input.candidates[0], 'a-second-import'), copyOf(input.candidates[0], 'z-third-import'))
  const { manifest } = await freeze(input)
  assert.deepEqual(manifest.candidates.map((item) => item.id), ['a-second-import', 'syn-0002', 'syn-0003'])
  assert.deepEqual(manifest.exceptions.map((item) => [item.id, item.codes]), [['syn-0001', ['DUPLICATE_CANDIDATE']], ['z-third-import', ['DUPLICATE_CANDIDATE']]])
  const reversed = await freeze({ ...input, candidates: [...input.candidates].reverse() })
  assert.equal(await digest(reversed.manifest), await digest(manifest), 'file order changes nothing')
})

test('staged and registry identities are compared, and a missing cohort is flagged and blocks', async () => {
  const input = batch({}, 3)
  input.candidates = input.candidates.map((item, index) => ({ ...item, synthetic: false, registryKey: `gazette:${index + 1}` }))
  const person = (id: string, item: Candidate) => ({ id, nameBn: item.claims[0].value!, nameEn: item.claims[1].value! }) as MartyrRecord
  const [first, second, third] = input.candidates
  const registry = {
    records: [person('GNC-1', first), person('GNC-2', second), person('GNC-9', third)],
    // The first identity is this very row; the second is another entry with the same name.
    entries: [{ key: 'gazette:1', identityId: 'GNC-1' }, { key: 'gazette:40', identityId: 'GNC-2' }, { key: 'gazette:3', identityId: 'GNC-9' }, { key: 'app:x', identityId: 'GNC-9' }],
  } as never
  const all = await prepareBatch(input, { published, staged: [], registry }, today)
  assert.deepEqual(all.manifest.exceptions.map((item) => item.id), ['syn-0002', 'syn-0003'])
  assert.deepEqual(all.manifest.population.map((item) => item.status), ['included', 'included', 'included'])
  const staged = await prepareBatch(input, { published, staged: [person('s', first)], registry }, today)
  assert.ok(staged.manifest.exceptions.some((item) => item.id === 'syn-0001'))
  const partial = await prepareBatch(input, { published }, today)
  assert.deepEqual(partial.manifest.population.map((item) => item.status), ['included', 'missing', 'missing'])
  const status = await batchStatus(partial.manifest, partial.manifest, null, today)
  assert.ok(status.blockers.includes('POPULATION_INCOMPLETE'))
  assert.equal(status.state, 'held')
})

test('an invented batch is compared with nobody real, whatever files the caller holds', async () => {
  // The synthetic preview has no published records, so the command line must not use them either.
  assert.deepEqual(await cohortsFrom({ published }, true), await cohortsFrom({ published: [] }, true))
  const { manifest } = await freeze(batch({}, 3))
  assert.deepEqual(manifest.population.map((item) => item.status), ['not_applicable', 'not_applicable', 'not_applicable'])
})

test('malformed input is refused without repeating its content', () => {
  assert.doesNotThrow(() => parseBatchInput(batch()))
  const bad: ((input: Record<string, any>) => void)[] = [
    (i) => { i.extra = 'CANARY' }, (i) => { i.today = '2030-02-31' }, (i) => { i.createdAt = '2030-01-15' }, (i) => { i.createdAt = '2030-01-15T25:00:00Z' },
    (i) => { i.candidates = {} }, (i) => { i.candidates[0].riskClass = 'CANARY' }, (i) => { i.candidates[0].claims[0].field = 'address' },
    (i) => { i.candidates[0].claims[0].evidence[0].locator = ' ' }, (i) => { i.candidates[0].claims[0].evidence[0].documentSha256 = 'abc' },
    (i) => { i.candidates[0].claims[2].value = 'HERO' }, (i) => { i.candidates[0].claims[0].value = null }, (i) => { i.candidates.push(i.candidates[0]) },
    (i) => { i.sources[0].expiresAt = 'soon' }, (i) => { i.sources[0].permission.status = 'yes' }, (i) => { i.sources.push(i.sources[0]) },
    (i) => { i.calibrations[0].rows = -1 }, (i) => { i.calibrations[0].approvedAt = '' }, (i) => { delete i.calibrations[0].documentSha256 },
    (i) => { i.sampling = { version: 'v', targetRate: 0.9, alpha: 0.05 } }, (i) => { delete i.duplicates },
  ]
  for (const change of bad) {
    const input = structuredClone(batch()) as Record<string, any>
    change(input)
    assert.throws(() => parseBatchInput(input), (error: Error) => /^Invalid batch input at batch/.test(error.message) && !error.message.includes('CANARY'), String(change))
  }
})

test('approval files with impossible or out-of-order times are refused', async () => {
  const { manifest } = await freeze(batch({}, 5))
  const decision = await decide(manifest)
  assert.deepEqual(parseBatchDecision(JSON.stringify(decision)), decision)
  for (const bad of [
    { ...decision, approval: { ...decision.approval, at: 'yesterday' } }, { ...decision, approval: { ...decision.approval, expiresAt: '2030-13-01' } },
    { ...decision, approval: { ...decision.approval, at: `${today}T00:00:00Z` } }, { ...decision, audit: [...decision.audit, decision.audit[0]] },
    { ...decision, audit: [{ ...decision.audit[0], at: '2030-02-30T00:00:00Z' }] }, { ...decision, seeds: [' '] },
  ]) assert.throws(() => parseBatchDecision(JSON.stringify(bad)))
})

test('the label comes from what supports the name and the inclusion, not the first citation', async () => {
  const [official] = syntheticSources()
  const institution = { ...official, sourceId: 'SYN-INST', documentSha256: 'c'.repeat(64), evidenceBasis: 'institutional_documented' as const, originGroups: ['c'] }
  const context = { sources: [official, institution], today, duplicates: new Set<string>() }
  const item = copyOf(base.candidates[0], 'x')
  const other = { sourceId: 'SYN-INST', documentSha256: institution.documentSha256, locator: 'row 9' }
  item.claims[3].evidence = [other]
  assert.equal(recordBasis(item, context), 'official_documented', 'an optional field does not change the label')
  item.claims[2].evidence = [other]
  assert.equal(recordBasis(item, context), 'institutional_documented')
  assert.ok(candidateCodes(item, context).includes('UNSUPPORTED_CLAIM'), 'name and inclusion come from unconnected rows')
  item.claims[0].evidence.push(other)
  item.claims[1].evidence.push(other)
  assert.deepEqual(candidateCodes(item, context), [])
  assert.equal(recordBasis(item, context), 'institutional_documented')
  const invented = copyOf(base.candidates[0], 'y')
  invented.claims[0].value = 'নাম যা সূত্রে নেই'
  assert.ok(candidateCodes(invented, context).includes('UNSUPPORTED_CLAIM'), 'a value the source text does not contain')
})

test('extraction stays held without both checks, or when claims change after them', async () => {
  const input = batch({}, 3)
  delete input.candidates[0].checks
  input.candidates[1].checks!.ran = ['structure']
  input.candidates[2].claims[3].value = 'কৃত্রিম'
  const { manifest } = await freeze(input)
  assert.equal(manifest.candidates.length, 0)
  assert.ok(manifest.exceptions.every((item) => item.codes.includes('EXTRACTION_MISMATCH')))
  input.candidates[2].checks!.claimsDigest = await claimsDigest(input.candidates[2].claims)
  assert.equal((await freeze(input)).manifest.candidates.length, 1)
})

test('expired and revoked qualifications hold every row that relies on them', async () => {
  for (const [change, code] of [[{ expiresAt: '2030-01-14' }, 'SOURCE_UNQUALIFIED'], [{ revokedAt: '2030-01-14' }, 'SOURCE_REVOKED']] as const) {
    const sources = syntheticSources().map((source) => ({ ...source, ...change }))
    const { manifest } = await freeze(batch({ sources }, 10))
    assert.equal(manifest.candidates.length, 0)
    assert.ok(manifest.exceptions.every((item) => item.codes.includes(code)))
  }
})

test('a failed audit cannot be escaped by reseeding or renaming the batch', async () => {
  const input = batch()
  const { manifest, context } = await freeze(input)
  const failed = await decide(manifest, 'first', 'critical')
  const history = [await newEvent([], manifest, 'drawn', 'first', [], `${today}T00:00:00Z`)]
  assert.deepEqual(await historyBlockers(manifest, [history], 'second'), ['SAMPLE_REDRAWN'])
  history.push(await newEvent(history, manifest, 'failed', 'first', [failed.audit[0].id], `${today}T01:00:00Z`))
  assert.ok(await chainIsIntact(history))

  const relabelled: Partial<BatchInput>[] = [
    {}, { cohort: 'new name' }, { createdAt: '2030-01-16T00:00:00Z' }, { sampling: { version: 'looser', targetRate: 0.1, alpha: 0.2 } },
    { candidates: input.candidates.map((item) => ({ ...item, cohort: 'other', id: `new-${item.id}`, edgeCase: false })) },
    { candidates: input.candidates.filter((item) => item.id !== failed.audit[0].id) },
    { calibrations: input.calibrations.map((item) => ({ ...item, rows: 500 })) },
  ]
  for (const change of relabelled) {
    const next = (await freeze({ ...input, ...change })).manifest
    const status = await batchStatus(next, next, await decide(next, 'fresh seed'), today, [history])
    assert.deepEqual(status, { state: 'sample_failed', blockers: ['FAILED_AUDIT_ON_RECORD'] }, JSON.stringify(Object.keys(change)))
  }
  await assert.rejects(releasePlan({ manifest, candidates: input.candidates, context, calibrations: input.calibrations, decision: await decide(manifest), authorization: null, published, history: [history] }), /FAILED_AUDIT_ON_RECORD/)

  // Real reprocessing, a new extraction version with the row read correctly, is the way forward.
  const version = 'synthetic-reprocessed'
  const candidates = await Promise.all(input.candidates.map(async (item) => {
    const claims = item.id === failed.audit[0].id ? item.claims.map((claim) => claim.field === 'district' ? { ...claim, value: 'কৃত্রিম', original: 'কৃত্রিম' } : claim) : item.claims
    return { ...item, claims, parserVersion: version, checks: { ...item.checks!, claimsDigest: await claimsDigest(claims) } }
  }))
  const fixed = (await freeze({ ...input, candidates, sources: input.sources.map((source) => ({ ...source, extractionVersion: version })), calibrations: input.calibrations.map((item) => ({ ...item, parserVersion: version })) })).manifest
  assert.equal((await batchStatus(fixed, fixed, null, today, [history])).state, 'sample_pending')

  for (const altered of [history.slice(1), [history[0], { ...history[1], failedRows: [] }]]) {
    assert.deepEqual(await historyBlockers(manifest, [altered]), ['HISTORY_INVALID'])
  }
})

const cli = (root: string, ...args: string[]) => execFileSync(process.execPath, ['--experimental-strip-types', join(repository, 'scripts/historical-data/cli.ts'), ...args, '--root', root], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

/** A throwaway project root holding only what the command line reads. */
async function fixtureRoot() {
  const root = await mkdtemp(join(tmpdir(), 'geno-v21-'))
  await mkdir(join(root, 'src/data'), { recursive: true })
  await mkdir(join(root, 'data/historical/sources'), { recursive: true })
  await cp('src/data/published.json', join(root, 'src/data/published.json'))
  return root
}

test('the command line freezes the same manifest as the shared code and keeps failed audits', async () => {
  const root = await fixtureRoot()
  const input = batch({}, 180)
  const { manifest } = await freeze(input)
  await writeFile(join(root, 'input.json'), JSON.stringify(input))
  await writeFile(join(root, 'failed.json'), JSON.stringify(await decide(manifest, 'first', 'critical')))
  await writeFile(join(root, 'again.json'), JSON.stringify(await decide(manifest, 'second')))
  const out = await mkdtemp(join(tmpdir(), 'geno-v21-out-'))
  const run = (...args: string[]) => JSON.parse(cli(root, ...args, '--input', 'input.json', '--out', out))
  assert.equal(run('v2-audit').manifestDigest, await digest(manifest))
  // The batch was renamed between the review and the command: the failure is still recorded.
  await writeFile(join(root, 'renamed.json'), JSON.stringify({ ...input, cohort: 'renamed' }))
  assert.equal(JSON.parse(cli(root, 'v2-audit', '--input', 'renamed.json', '--decision', 'failed.json', '--out', out)).state, 'sample_failed')
  assert.equal(run('v2-audit', '--decision', 'failed.json').state, 'sample_failed')
  assert.deepEqual(run('v2-audit', '--decision', 'again.json').blockers, ['FAILED_AUDIT_ON_RECORD'])
  assert.throws(() => run('v2-sample', '--seed', 'third'), (error: { stderr: string }) => /FAILED_AUDIT_ON_RECORD/.test(error.stderr))
  assert.equal((await readFile(join(out, 'audit-history.jsonl'), 'utf8')).trim().split('\n').length, 1, 'recorded once')
  await rm(root, { recursive: true })
  await rm(out, { recursive: true })
})

test('links cannot carry output out of the private folder, at a folder or at the file', async () => {
  const root = await fixtureRoot()
  const outside = await mkdtemp(join(tmpdir(), 'geno-v21-victim-'))
  const victim = join(outside, 'victim.txt')
  await writeFile(victim, 'untouched')
  const folder = await safeOutput(root, 'data/historical/v2/run')
  await symlink(victim, join(folder, 'manifest.json'))
  await assert.rejects(writePrivate(folder, 'manifest.json', 'x'), /symbolic link/)
  await symlink(join(outside, 'not-there'), join(folder, 'dangling'))
  await assert.rejects(safeOutput(root, 'data/historical/v2/run/dangling'), /must be under|EEXIST|ENOENT/)
  await symlink(join(repository, 'src'), join(folder, 'away'))
  await assert.rejects(safeOutput(root, 'data/historical/v2/run/away/x'), /must be under/)
  await assert.rejects(writePrivate(folder, '../escape', 'x'), /without folders/)
  await symlink(victim, join(folder, 'audit-history.jsonl'))
  await writeFile(join(root, 'input.json'), JSON.stringify(batch({}, 5)))
  assert.throws(() => cli(root, 'v2-sample', '--input', 'input.json', '--seed', 's', '--out', folder))
  assert.equal(await readFile(victim, 'utf8'), 'untouched')
  await rm(root, { recursive: true })
  await rm(outside, { recursive: true })
})

test('extraction runs the checks, and only an agreeing second reading passes a row', async () => {
  const root = await fixtureRoot()
  const source = {
    id: 'SYN-CSV', publisher: 'Invented', title: 'Invented list', url: null, publicationDate: null, accessDate: null, accessStatus: 'not_online', geographicCoverage: 'x',
    victimCategories: ['MARTYRED_INTELLECTUAL'], format: 'csv', reportedRecordCount: null, reportedCountBasis: null, actualRecordCount: null, reliability: 'x',
    reuse: { status: 'permitted', conditions: 'invented' }, extractionFeasibility: 'x', evidenceType: 'GOVERNMENT', allowedHosts: [],
  }
  const rows = [['1', 'কৃত্রিম কক', 'ক'], ['2', 'কৃত্রিম খখ', 'খ']]
  const mapping = { sourceId: 'SYN-CSV', format: 'csv', file: 'list.csv', columns: { sourceEntryNumber: 0, nameBn: 1 }, categories: ['MARTYRED_INTELLECTUAL'], categoryBasis: 'invented heading',
    checks: { columns: 3, serialColumn: 0, coreColumns: [1], nameColumn: 1, firstSerial: 1, lastSerial: 2 } }
  await writeFile(join(root, 'data/historical/sources/registry.json'), JSON.stringify([source]))
  await writeFile(join(root, 'list.csv'), ['serial,name,note', ...rows.map((row) => row.join(','))].join('\n'))
  const extract = async (change: object) => {
    await writeFile(join(root, 'list.json'), JSON.stringify({ ...mapping, ...change }))
    cli(root, 'extract', join(root, 'list.json'))
    cli(root, 'v2-prepare', 'list.json', '--out', await mkdtemp(join(tmpdir(), 'geno-v21-batch-')))
    const out = await mkdtemp(join(tmpdir(), 'geno-v21-batch-'))
    cli(root, 'v2-prepare', 'list.json', '--out', out)
    return { out, batch: parseBatchInput(JSON.parse(await readFile(join(out, 'batch.json'), 'utf8'))) }
  }
  const states = (input: BatchInput) => input.candidates.map((item) => item.extractionQA)
  assert.deepEqual(states((await extract({})).batch), ['pending', 'pending'], 'no second reading')
  await writeFile(join(root, 'reading.json'), JSON.stringify({ method: 'csv', rows }))
  assert.deepEqual(states((await extract({ reference: 'reading.json' })).batch), ['failed', 'failed'], 'same method is not independent')
  await writeFile(join(root, 'reading.json'), JSON.stringify({ method: 'typed by a person', rows: [rows[0], ['2', 'কৃত্রিম গগ', 'খ']] }))
  assert.deepEqual(states((await extract({ reference: 'reading.json' })).batch), ['passed', 'failed'])
  await writeFile(join(root, 'reading.json'), JSON.stringify({ method: 'typed by a person', rows }))
  const agreed = await extract({ reference: 'reading.json' })
  assert.deepEqual(states(agreed.batch), ['passed', 'passed'])
  assert.deepEqual(states((await extract({ reference: 'reading.json', checks: undefined })).batch), ['pending', 'pending'], 'no expected table shape')
  // Nothing is granted or approved by preparing.
  assert.ok(agreed.batch.sources.every((item) => item.permission.status === 'unknown' && !item.reviewedBy && !item.privacyCleared))
  assert.ok(agreed.batch.candidates.every((item) => item.riskClass === 'unknown'))
  assert.deepEqual(agreed.batch.calibrations, [])
  assert.throws(() => cli(root, 'v2-prepare', 'list.json', '--out', agreed.out), (error: { stderr: string }) => /is kept/.test(error.stderr))
  await rm(root, { recursive: true })
})

test('documented records render, labelled, on the home, archive, search and detail pages', async () => {
  const root = await mkdtemp(join(tmpdir(), 'geno-render-'))
  await symlink(join(repository, 'node_modules'), join(root, 'node_modules'))
  try {
    for (const folder of ['src', 'scripts']) await cp(folder, join(root, folder), { recursive: true })
    const { context } = await freeze(batch({}, 1))
    const { projectPublic } = await import('../../src/lib/v2/policy.ts')
    const record = await projectPublic(base.candidates[0], context, 'unsampled_batch_member')
    await writeFile(join(root, 'src/data/published.json'), JSON.stringify([...published, record]))
    const { createServer } = await import('vite')
    const server = await createServer({ root, configFile: false, mode: 'production', logLevel: 'silent', server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
    try {
      const { createElement: h } = await import('react')
      const { renderToString } = await import('react-dom/server')
      const { MemoryRouter, Route, Routes } = await import('react-router-dom')
      const page = async (module: string, address: string, path = address.split('?')[0]) => {
        const Page = (await server.ssrLoadModule(`/src/pages/${module}.tsx`)).default
        return renderToString(h(MemoryRouter, { initialEntries: [address] }, h(Routes, null, h(Route, { path, element: h(Page) })))).replace(/<!-- -->/g, '')
      }
      const home = await page('HomePage', '/')
      assert.match(home, /Documented/)
      const archive = await page('EventHubPage', '/events')
      assert.match(archive, /Documented/)
      const found = await page('EventHubPage', `/events?search=${encodeURIComponent(record.nameEn)}`, '/events')
      assert.ok(found.includes(record.nameBn) && found.includes('Officially documented'))
      assert.ok(!found.includes(published[0].nameBn), 'search filtered')
      const detail = await page('MartyrDetailPage', `/records/${record.id}`, '/records/:id')
      assert.ok(detail.includes('Officially documented') && detail.includes('was not individually compared with the source by a person'))
      const legacy = await page('MartyrDetailPage', `/records/${published[0].id}`, '/records/:id')
      assert.ok(!legacy.includes('Officially documented'))
    } finally {
      await server.close()
    }
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test('every published record is unchanged, byte for byte', async () => {
  const bytes = await readFile('src/data/published.json')
  assert.equal(createHash('sha256').update(bytes).digest('hex'), 'fec0daff4baafc9c15c90d3dc75894ceffceb9c00c5026b1fd0e90e5844c4a30')
})
