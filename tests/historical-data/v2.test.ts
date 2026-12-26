// The batch pathway, on invented data only. No test here reads an owner file.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import { holdDuplicates, type Identity } from '../../scripts/historical-data/deduplication/index.ts'
import { toCandidates } from '../../scripts/historical-data/normalizers/claims.ts'
import type { HistoricalRecord } from '../../scripts/historical-data/lib/types.ts'
import { safeOutput } from '../../scripts/historical-data/v2.ts'
import { compareIndependent, validateRows, type RowExpectation } from '../../scripts/historical-data/validators/v2.ts'
import { parseBatchDecision } from '../../src/lib/ownerReview.ts'
import { canonical, digest } from '../../src/lib/v2/digest.ts'
import { prepareBatch } from '../../src/lib/v2/population.ts'
import { affectedByRevocation, batchStatus, buildManifest, candidateCodes, clean, correctionPlan, independent, projectPublic, qualificationProblems, releasePlan, requiredReview } from '../../src/lib/v2/policy.ts'
import { defectCount, drawSample, missProbability, sampleSize } from '../../src/lib/v2/sampling.ts'
import { syntheticCalibrations, syntheticCandidates, syntheticSources, SYNTHETIC_TODAY as today } from '../../src/lib/v2/synthetic.ts'
import type { BatchDecision, Candidate, SourceQualification } from '../../src/lib/v2/types.ts'
import type { MartyrRecord } from '../../src/types/archive.ts'

const context = (sources = syntheticSources()) => ({ sources, today, duplicates: new Set<string>() })
const clone = <T>(value: T): T => structuredClone(value)
const fixtures = await syntheticCandidates()
const cands = (count = 180): Candidate[] => structuredClone(fixtures.slice(0, count))
const good = () => cands(1)[0]
const published = () => readFile('src/data/published.json', 'utf8')

async function cohort(size = 60) {
  const candidates = cands(size)
  const input = { cohort: 'synthetic-demo', candidates, context: context(), calibrations: syntheticCalibrations(), createdAt: `${today}T00:00:00Z` }
  return { input, manifest: await buildManifest(input) }
}
async function decide(manifest: Awaited<ReturnType<typeof cohort>>['manifest'], change: Partial<BatchDecision> = {}): Promise<BatchDecision> {
  const required = await requiredReview(manifest, 'owner seed')
  return {
    schema: 'genocyclopedia.v2-decision', version: 1, manifestDigest: await digest(manifest), seeds: ['owner seed'], sampleIds: required.random,
    audit: [...new Set([...required.random, ...required.targeted])].map((id) => ({ id, result: 'pass' as const, at: `${today}T01:00:00Z` })),
    approval: { at: `${today}T02:00:00Z`, expiresAt: '2030-02-15', by: 'synthetic owner', authority: 'owner' }, ...change,
  }
}
const state = async (manifest: Awaited<ReturnType<typeof cohort>>['manifest'], decision: BatchDecision | null, current = manifest) => batchStatus(manifest, current, decision, today)

test('each unknown or missing part of a source qualification blocks on its own', () => {
  const [source] = syntheticSources()
  assert.deepEqual(qualificationProblems(source, today), [])
  assert.deepEqual(qualificationProblems(undefined, today), ['SOURCE_UNQUALIFIED'])
  const changes: [Partial<SourceQualification>, string][] = [
    [{ permission: { ...source.permission, status: 'unknown' } }, 'RIGHTS_UNKNOWN'], [{ permission: { ...source.permission, status: 'unverified' } }, 'RIGHTS_UNKNOWN'],
    [{ permission: { ...source.permission, evidenceRef: '' } }, 'RIGHTS_UNKNOWN'], [{ authenticity: 'unknown' }, 'SOURCE_UNQUALIFIED'],
    [{ scopeStatement: '' }, 'SOURCE_UNQUALIFIED'], [{ expiresAt: '2029-12-31' }, 'SOURCE_UNQUALIFIED'], [{ reviewedBy: '' }, 'SOURCE_UNQUALIFIED'],
    [{ documentSha256: 'abc' }, 'SOURCE_UNQUALIFIED'], [{ url: 'javascript:alert(1)' }, 'SOURCE_UNQUALIFIED'], [{ evidenceBasis: 'reported' }, 'SOURCE_UNQUALIFIED'],
    [{ evidenceBasis: 'disputed' }, 'SOURCE_UNQUALIFIED'], [{ evidenceBasis: 'unknown' }, 'SOURCE_UNQUALIFIED'], [{ privacyCleared: false }, 'PRIVACY_RISK'],
    [{ privacyRisk: 'unknown' }, 'PRIVACY_RISK'], [{ revokedAt: '2030-01-10' }, 'SOURCE_REVOKED'],
  ]
  for (const [change, code] of changes) assert.ok(qualificationProblems({ ...source, ...change }, today).includes(code as never), JSON.stringify(change))
})

test('each candidate blocker denies independently', () => {
  assert.deepEqual(candidateCodes(good(), context()), [])
  const changes: [(item: Candidate) => void, string][] = [
    [(c) => { c.extractionQA = 'pending' }, 'EXTRACTION_MISMATCH'], [(c) => { c.riskClass = 'unknown' }, 'PRIVACY_RISK'], [(c) => { c.flags = ['ROW_ALIGNMENT'] }, 'ROW_ALIGNMENT'],
    [(c) => { c.flags = ['made up' as never] }, 'EXTRACTION_MISMATCH'], [(c) => { c.claims = c.claims.filter((x) => x.field !== 'category') }, 'CORE_CLAIM_MISSING'],
    [(c) => { c.claims = c.claims.filter((x) => !x.field.startsWith('name')) }, 'CORE_CLAIM_MISSING'], [(c) => { c.claims[0].evidence = [] }, 'UNSUPPORTED_CLAIM'],
    [(c) => { c.claims[0].evidence[0].locator = '' }, 'UNSUPPORTED_CLAIM'], [(c) => { c.claims[0].evidence[0].documentSha256 = 'f'.repeat(64) }, 'SOURCE_UNQUALIFIED'],
    [(c) => { c.parserVersion = 'newer' }, 'SOURCE_UNQUALIFIED'], [(c) => { c.claims[2].value = 'FREEDOM_FIGHTER' }, 'OUT_OF_SCOPE'],
    [(c) => { c.claims.push({ ...c.claims[0] }) }, 'FIELD_CONFLICT'],
    [(c) => { c.claims.push({ ...c.claims[0], field: 'deathDate', value: '1971', precision: 'partial' }) }, 'UNSUPPORTED_CLAIM'],
  ]
  for (const [change, code] of changes) { const item = good(); change(item); assert.ok(candidateCodes(item, context()).includes(code as never), code) }
  assert.ok(candidateCodes(good(), { ...context(), duplicates: new Set(['syn-0001']) }).includes('DUPLICATE_CANDIDATE'))
})

test('corroboration needs sources with different origins', () => {
  const [a] = syntheticSources()
  const b = { ...a, sourceId: 'B', documentSha256: 'c'.repeat(64), originGroups: ['other'] }
  assert.ok(independent(a, b))
  assert.ok(!independent(a, { ...b, originGroups: ['syn-a', 'other'] }))
  assert.ok(!independent(a, a))
  const sources = [{ ...a, evidenceBasis: 'independently_corroborated' as const }]
  assert.ok(candidateCodes(good(), context(sources)).includes('UNSUPPORTED_CLAIM'), 'one source cannot corroborate itself')
})

test('sample sizes use the finite population exactly', () => {
  assert.equal(sampleSize(0, 0.02, 0.05), 0)
  assert.equal(sampleSize(1, 0.02, 0.05), 1)
  assert.equal(defectCount(30, 0.01), 1)
  assert.equal(sampleSize(30, 0.01, 0.05), 29)
  assert.equal(sampleSize(1_000_000, 0.02, 0.05), 149)
  assert.equal(sampleSize(1_000_000, 0.01, 0.05), 299)
  for (const [N, rate] of [[50, 0.02], [191, 0.02], [1000, 0.01], [5000, 0.02]] as const) {
    const n = sampleSize(N, rate, 0.05)
    const D = Math.max(1, defectCount(N, rate))
    assert.ok(missProbability(N, D, n) <= 0.05 && missProbability(N, D, n - 1) > 0.05, `${N}`)
  }
  assert.throws(() => sampleSize(-1, 0.02, 0.05))
  assert.throws(() => sampleSize(10, 0, 0.05))
})

test('a seed reproduces one sample without replacement', async () => {
  const ids = Array.from({ length: 100 }, (_, i) => `row-${i}`)
  const first = await drawSample(ids, 40, 'seed', 'roster')
  assert.deepEqual(await drawSample([...ids].reverse(), 40, 'seed', 'roster'), first)
  assert.equal(new Set(first).size, 40)
  assert.notDeepEqual(await drawSample(ids, 40, 'other', 'roster'), first)
  await assert.rejects(drawSample(ids, 1, ' ', 'roster'))
  await assert.rejects(drawSample(['a', 'a'], 1, 'seed', 'roster'))
})

test('automation and a passed sample never release anything without the owner', async () => {
  const before = await published()
  const { input, manifest } = await cohort()
  assert.equal((await state(manifest, null)).state, 'sample_pending')
  assert.equal((await state(manifest, await decide(manifest, { approval: null }))).state, 'eligible_for_batch_approval')
  const decision = await decide(manifest)
  assert.equal((await state(manifest, decision)).state, 'approved_pending_release')
  const plan = { history: [], manifest, candidates: input.candidates, context: input.context, calibrations: input.calibrations, decision, published: [] as MartyrRecord[] }
  await assert.rejects(releasePlan({ ...plan, authorization: null }), /RELEASE_NOT_AUTHORIZED/)
  const authorization = { schema: 'genocyclopedia.v2-release' as const, version: 1 as const, manifestDigest: await digest(manifest), decisionDigest: await digest(decision), authorizedAt: `${today}T03:00:00Z`, by: 'synthetic owner', authority: 'owner' as const }
  await assert.rejects(releasePlan({ ...plan, authorization: { ...authorization, decisionDigest: '0'.repeat(64) } }), /RELEASE_NOT_AUTHORIZED/)
  const records = await releasePlan({ ...plan, authorization })
  assert.equal(records.length, manifest.candidates.length)
  assert.ok(records.every((record) => record.verificationStatus === 'DOCUMENTED' && !/Verified/.test(record.verificationNote ?? '')))
  assert.equal(records.filter((record) => record.reviewMethod === 'human_batch_sample').length, decision.audit.length)
  assert.ok(records.some((record) => record.reviewMethod === 'unsampled_batch_member'))
  await assert.rejects(releasePlan({ ...plan, authorization, published: [records[0]] }), /DUPLICATE_CANDIDATE/)
  assert.equal(await published(), before, 'published.json changed')
})

test('a genuine cohort cannot be released while release is disabled', async () => {
  const { input } = await cohort()
  const population = (['published', 'staged', 'registry'] as const).map((cohort) => ({ cohort, status: 'included' as const, count: 0, digest: '' }))
  const genuine = { ...input, population, candidates: input.candidates.map((item) => ({ ...item, synthetic: false })) }
  const manifest = await buildManifest(genuine)
  const decision = await decide(manifest)
  const authorization = { schema: 'genocyclopedia.v2-release' as const, version: 1 as const, manifestDigest: await digest(manifest), decisionDigest: await digest(decision), authorizedAt: today, by: 'x', authority: 'owner' as const }
  await assert.rejects(releasePlan({ history: [], manifest, candidates: genuine.candidates, context: genuine.context, calibrations: genuine.calibrations, decision, authorization, published: [] }), /disabled/)
  await assert.rejects(buildManifest({ ...input, candidates: [input.candidates[0], { ...input.candidates[1], synthetic: false }] }), /cannot share/)
})

test('failed, redrawn, substituted, incomplete, expired or stale batches hold', async () => {
  const { input, manifest } = await cohort()
  const decision = await decide(manifest)
  for (const result of ['minor', 'critical'] as const) {
    const failed = clone(decision); failed.audit[0].result = result
    assert.deepEqual(await state(manifest, failed), { state: 'sample_failed', blockers: ['AUDIT_FAILED'] })
  }
  assert.deepEqual((await state(manifest, { ...decision, seeds: ['owner seed', 'second try'] })).blockers, ['SAMPLE_REDRAWN'])
  const other = manifest.candidates.map((item) => item.id).find((id) => !decision.sampleIds.includes(id))!
  assert.deepEqual((await state(manifest, { ...decision, sampleIds: [other, ...decision.sampleIds.slice(1)] })).blockers, ['SAMPLE_SUBSTITUTED'])
  assert.equal((await state(manifest, { ...decision, audit: decision.audit.slice(1) })).state, 'sample_pending')
  assert.equal((await state(manifest, { ...decision, approval: { ...decision.approval!, expiresAt: '2030-01-01' } })).state, 'eligible_for_batch_approval')
  assert.deepEqual((await state(manifest, { ...decision, manifestDigest: '0'.repeat(64) })).blockers, ['DECISION_FOR_ANOTHER_MANIFEST'])

  const altered = clone(input.candidates); altered[0].claims[0].value += ' x'
  const sources = input.context.sources.map((source) => ({ ...source, limitations: ['changed'] }))
  for (const changed of [{ ...input, candidates: altered }, { ...input, context: context(sources) }, { ...input, sampling: { version: 'other', targetRate: 0.01, alpha: 0.05 } }]) {
    assert.ok((await state(manifest, decision, await buildManifest(changed))).blockers.includes('MANIFEST_STALE'))
  }
  const uncalibrated = await buildManifest({ ...input, calibrations: [{ ...input.calibrations[0], criticalErrors: 1 }] })
  assert.deepEqual((await state(uncalibrated, await decide(uncalibrated))).blockers, ['CALIBRATION_MISSING'])
  const short = clone(manifest); short.sampling.strata[0].size -= 1
  assert.ok((await state(short, decision)).blockers.includes('SAMPLE_INSUFFICIENT'))
})

test('the decision file is checked strictly and an AI review authorizes nothing', async () => {
  const { manifest } = await cohort(10)
  const decision = await decide(manifest)
  assert.deepEqual(parseBatchDecision(JSON.stringify(decision)), decision)
  for (const bad of [{ ...decision, version: 2 }, { ...decision, aiReviews: [] }, { ...decision, audit: [{ id: 'a', result: 'pass' }] },
    { ...decision, approval: { ...decision.approval, authority: 'ai' } }, { ...decision, manifestDigest: 'x' }, { checks: {}, pairs: {}, approvals: {} }]) {
    assert.throws(() => parseBatchDecision(JSON.stringify(bad)))
  }
  assert.throws(() => canonical({ a: Number.NaN }))
  assert.equal(canonical({ b: 1, a: [2] }), canonical({ a: [2], b: 1 }))
})

test('the public projection carries only allowed fields', async () => {
  const item = good()
  const canary = 'CANARY-PRIVATE'
  Object.assign(item, { privateNotes: canary, reviewer: canary, rawCells: [canary], living: canary, address: canary })
  item.claims[0].original += canary
  item.aliases = [canary]
  const sources = syntheticSources()
  Object.assign(sources[0], { reviewedBy: canary, limitations: [canary], permission: { status: 'permitted', basis: canary, evidenceRef: canary } })
  const record = await projectPublic(item, context(sources), 'unsampled_batch_member')
  assert.ok(!JSON.stringify(record).includes(canary))
  assert.deepEqual(record.auditLogs, [])
  assert.equal(record.village, undefined)
  assert.equal(clean('a\u202e<b>\u0007 ক\u200dখ'), 'a b ক\u200dখ')
  await assert.rejects(projectPublic({ ...item, extractionQA: 'failed' }, context(sources), 'unsampled_batch_member'))
  assert.deepEqual(affectedByRevocation([record], sources[0]), [record.id])
  const published = [record]
  assert.equal(correctionPlan(published, record.id, 'suspended', 'SOURCE_REVOKED').simulated, true)
  assert.deepEqual(published, [record])
  assert.throws(() => correctionPlan(published, 'missing', 'withdrawn', 'SOURCE_REVOKED'))
})

test('duplicates are held across cohorts and never merged', () => {
  const person = (id: string, name: string, extra: Partial<Identity> = {}): Identity => ({ id, cohort: 'new', names: [name], ...extra })
  const held = (proposed: Identity[], others: Identity[] = [], decisions: Parameters<typeof holdDuplicates>[2] = []) => [...holdDuplicates(proposed, others, decisions).held].sort()
  assert.deepEqual(held([person('a', 'কৃত্রিম রহিম')], [person('p', 'কৃত্রিম রহিম', { cohort: 'published' })]), ['a'])
  assert.deepEqual(held([person('a', 'Synthetic Karim')], [person('p', 'Synthetik Karim', { cohort: 'published' })]), ['a'])
  assert.deepEqual(held([person('a', 'কৃত্রিম রহিম'), person('b', 'কৃত্রিম রহিম')]), ['a', 'b'], 'two people with one name are both held')
  const same = [person('a', 'কৃত্রিম রহিম'), person('b', 'কৃত্রিম রহিম')]
  assert.deepEqual(held(same, [], [{ a: 'a', b: 'b', decision: 'distinct', by: 'automated' }]), ['a', 'b'])
  assert.deepEqual(held(same, [], [{ a: 'a', b: 'b', decision: 'distinct', by: 'owner' }]), [])
  const chain = [{ a: 'a', b: 'b', decision: 'same', by: 'owner' }, { a: 'b', b: 'c', decision: 'same', by: 'owner' }, { a: 'a', b: 'c', decision: 'distinct', by: 'owner' }] as const
  assert.deepEqual(held([person('a', 'x one'), person('b', 'y two'), person('c', 'z three')], [], [...chain]), ['a', 'b', 'c'])
  const row = { locator: 'doc:1', content: 'same' }
  const repeat = holdDuplicates([person('a', 'Synthetic One', row)], [person('a2', 'Synthetic One', row)], [])
  assert.deepEqual([[...repeat.held], [...repeat.repeated]], [[], ['a2']], 'the same row twice is one import')
  assert.deepEqual(held([person('a', 'Synthetic One', row)], [person('a2', 'Synthetic One', { ...row, content: 'changed' })]), ['a'])
})

test('row checks find broken extraction and refuse a reference made the same way', () => {
  const expected: RowExpectation = { columns: 3, serialColumn: 0, coreColumns: [1, 2], nameColumn: 1, firstSerial: 1, lastSerial: 3 }
  const row = (cells: string[], page = '1') => ({ cells, page, locator: 'x' })
  const header = ['ক্রম', 'নাম', 'তথ্য']
  const clean3 = [row(['১', 'কৃত্রিম ক', 'ক']), row(['২', 'কৃত্রিম খ', 'খ']), row(['৩', 'কৃত্রিম গ', 'গ'], '2')]
  assert.deepEqual(validateRows({ header, rows: clean3, warnings: [] }, expected), [])
  const checks = (rows: typeof clean3) => validateRows({ header, rows, warnings: [] }, expected).map((issue) => issue.check)
  assert.ok(checks([clean3[0], clean3[2]]).includes('serial gap or repeat'))
  assert.ok(checks([clean3[0], row(header), clean3[1]]).includes('repeated heading'))
  assert.ok(checks([clean3[0], row(['', 'বাকি অংশ', '']), clean3[1]]).includes('wrapped row'))
  assert.ok(checks([row(['১', '42', 'ক']), clean3[1], clean3[2]]).includes('shifted column'))
  assert.ok(checks([row(['১', 'কৃত্রিম \ufffd', 'ক']), clean3[1], clean3[2]]).includes('malformed text'))
  assert.ok(checks([row(['১', 'কৃত্রিম ক', '-']), clean3[1], clean3[2]]).includes('empty core field'))
  assert.ok(validateRows({ header, rows: clean3, warnings: [] }, { ...expected, minimumConfidence: 0.9 }, [0.99, 0.5, 0.99]).some((issue) => issue.check === 'OCR confidence'))
  const primary = { method: 'pdfjs', rows: [['1', 'a']] }
  assert.equal(compareIndependent(primary, primary)[0].check, 'reference is not independent')
  assert.deepEqual(compareIndependent(primary, { method: 'typed by a person', rows: [['1', 'a']] }), [])
  assert.equal(compareIndependent(primary, { method: 'typed by a person', rows: [['1', 'b']] }).length, 1)
})

test('the command line writes only to temporary or private folders and prints no names', async () => {
  const root = process.cwd()
  await assert.rejects(safeOutput(root, 'src/data'), /must be under/)
  await assert.rejects(safeOutput(root, '/etc/geno'), /must be under/)
  const folder = await mkdtemp(join(tmpdir(), 'geno-v2-test-'))
  await symlink(join(root, 'src'), join(folder, 'link'))
  await assert.rejects(safeOutput(root, join(folder, 'link', 'x')), /must be under/)
  const before = await published()
  const run = (...args: string[]) => execFileSync(process.execPath, ['--experimental-strip-types', 'scripts/historical-data/cli.ts', ...args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  const first = run('v2-demo', '--out', join(folder, 'a'))
  const again = run('v2-demo', '--out', join(folder, 'b'))
  assert.equal(JSON.parse(first).manifestDigest, JSON.parse(again).manifestDigest, 'a dry run is repeatable')
  assert.ok(!/Synthetic Person|কৃত্রিম/.test(first))
  const input = { cohort: 'synthetic-demo', today, createdAt: `${today}T00:00:00Z`, candidates: cands(), sources: syntheticSources(), calibrations: syntheticCalibrations(), duplicates: [] }
  const { manifest } = await prepareBatch(input, { published: JSON.parse(await published()) as MartyrRecord[] }, today)
  await writeFile(join(folder, 'input.json'), JSON.stringify(input))
  await writeFile(join(folder, 'decision.json'), JSON.stringify(await decide(manifest)))
  const planned = JSON.parse(run('v2-plan', '--input', join(folder, 'input.json'), '--decision', join(folder, 'decision.json'), '--out', join(folder, 'c')))
  assert.deepEqual([planned.state, planned.rehearsedRecords], ['approved_pending_release', manifest.candidates.length])
  assert.equal(JSON.parse(await readFile(join(folder, 'c', 'synthetic-release.json'), 'utf8')).length, manifest.candidates.length)
  await writeFile(join(folder, 'broken.json'), '{ CANARY-SECRET')
  assert.throws(() => run('v2-qualify', '--input', join(folder, 'broken.json')), (error: { stderr: string }) => /not valid JSON/.test(error.stderr) && !error.stderr.includes('CANARY'))
  assert.equal(await published(), before)
  await rm(folder, { recursive: true })
})

test('the legacy records are untouched', async () => {
  const records = JSON.parse(await published()) as MartyrRecord[]
  const legacy = records.slice(0, 25)
  assert.equal(createHash('sha256').update(JSON.stringify(legacy)).digest('hex'), '1245e82075977d1eada1fe7b828c3ef4b345546d5e60041cf50feb117811a462')
  assert.ok(legacy.every((record) => record.verificationStatus === 'VERIFIED' && !record.evidenceBasis && !record.reviewMethod))
})

test('a candidate matching someone already public is held', async () => {
  const candidates = cands(3)
  const name = candidates[0].claims[0].value!
  const manifest = await buildManifest({ cohort: 'synthetic-demo', candidates, calibrations: [], createdAt: today, context: { ...context(), known: [{ id: 'p', cohort: 'published', names: [name] }] } })
  assert.deepEqual(manifest.exceptions, [{ id: 'syn-0001', codes: ['DUPLICATE_CANDIDATE'] }])
})

test('extracted rows become claims that stay held until a person clears them', async () => {
  const extracted = {
    sourceRecordId: 'SYN-1', nameBn: 'কৃত্রিম ক', nameEn: null, fatherName: 'কৃত্রিম পিতা', motherName: null, district: null, upazila: null, village: 'কৃত্রিম গ্রাম',
    birthDate: null, deathDate: null, incidentDate: null, circumstances: 'invented narrative', categories: ['MARTYRED_INTELLECTUAL'], categoryBasis: null,
    original: { নাম: 'কৃত্রিম ক' }, evidence: [{ sourceId: 'SYN-OFFICIAL', documentSha256: 'a'.repeat(64), locator: 'serial 1' }],
  } as unknown as HistoricalRecord
  const [candidate] = await toCandidates([extracted], { cohort: 'c', report: null, synthetic: true })
  assert.deepEqual(candidate.claims.map((claim) => claim.field), ['nameBn'], 'no category without a stated basis; no village, parent or narrative')
  assert.equal(candidate.extractionQA, 'pending')
  const codes = candidateCodes(candidate, context())
  for (const code of ['CORE_CLAIM_MISSING', 'EXTRACTION_MISMATCH', 'PRIVACY_RISK']) assert.ok(codes.includes(code as never), code)
})
