// All people, places and sources here are invented test fixtures, not historical records.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createCollector, parseRobots } from '../../scripts/historical-data/collectors/fetch.ts'
import { applyDecisions, findDuplicates, probableUniqueCount } from '../../scripts/historical-data/deduplication/index.ts'
import { toAppRecords, toCsv } from '../../scripts/historical-data/exporters/index.ts'
import { buildImportPayload, toSql } from '../../scripts/historical-data/importers/plan.ts'
import type { Mapping, SourceEntry } from '../../scripts/historical-data/lib/types.ts'
import { matchKey, parseDate, textExtractionProblem, valueOrNull } from '../../scripts/historical-data/normalizers/bengali.ts'
import { mapTable } from '../../scripts/historical-data/normalizers/map.ts'
import { parseCsv, parseDocument, parseHtmlTable } from '../../scripts/historical-data/parsers/index.ts'
import { validateRecords, validateRegistry } from '../../scripts/historical-data/validators/index.ts'

const source: SourceEntry = {
  id: 'test-source', publisher: 'Test fixture', title: 'Fictional list', url: 'https://example.org/list',
  publicationDate: null, accessDate: '2026-01-01', accessStatus: 'accessed', geographicCoverage: 'none',
  victimCategories: ['UNCERTAIN'], format: 'csv', reportedRecordCount: null, reportedCountBasis: null,
  actualRecordCount: null, reliability: 'fixture', reuse: { status: 'permitted', conditions: 'fixture' },
  extractionFeasibility: 'fixture', evidenceType: 'OTHER', allowedHosts: ['example.org'],
}
const mapping: Mapping = {
  sourceId: 'test-source', format: 'csv', file: 'x.csv',
  columns: { sourceEntryNumber: 'ক্রমিক', nameBn: 'নাম', fatherName: 'পিতা', district: 'জেলা', deathDate: 'মৃত্যু' },
}
const csv = [
  'ক্রমিক,নাম,পিতা,জেলা,মৃত্যু',
  '১,পরীক্ষা ব্যক্তি এক,পরীক্ষা পিতা,পরীক্ষা জেলা,১৪ ডিসেম্বর ১৯৭১',
  '২,শহীদ পরীক্ষা ব্যক্তি এক,পরীক্ষা পিতা,পরীক্ষা জেলা,—',
  '৩,পরীক্ষা ব্যক্তি এক,অন্য অভিভাবক,পরীক্ষা জেলা,',
  '৪,"=কাল্পনিক, নাম",,,১৯৭১',
].join('\r\n')

async function extract() {
  const table = await parseDocument(new TextEncoder().encode(csv), mapping, 'x.csv')
  return mapTable(table, mapping, source, { sha256: 'a'.repeat(64), accessedOn: '2026-01-01', url: source.url })
}

test('Bengali text, missing values and original spellings are preserved', async () => {
  const records = await extract()
  assert.equal(records.length, 4)
  assert.equal(records[0].nameBn, 'পরীক্ষা ব্যক্তি এক')
  assert.equal(records[0].nameEn, null)
  assert.equal(records[0].deathDate, '1971-12-14')
  assert.equal(records[1].deathDate, null)
  assert.equal(records[1].nameBn, 'শহীদ পরীক্ষা ব্যক্তি এক')
  assert.equal(records[3].fatherName, null)
  assert.equal(records[3].deathDate, null, 'a bare year is not turned into a date')
  assert.equal(records[3].original['মৃত্যু'], '১৯৭১')
  assert.deepEqual(records[0].categories, ['UNCERTAIN'])
  assert.match(records[0].sourceRecordId, /entry-1$/)
})

test('normalization keys fold spelling variants and titles only', () => {
  assert.equal(matchKey('শহিদ ডা. আলী'), matchKey('আলি'))
  assert.equal(matchKey('মোঃ করিম'), matchKey('করিম'))
  assert.notEqual(matchKey('করিম'), matchKey('রহিম'))
  assert.equal(valueOrNull(' অজ্ঞাত '), null)
})

test('only complete unambiguous dates are accepted', () => {
  assert.equal(parseDate('14/12/1971'), null)
  assert.equal(parseDate('14/12/1971', 'DMY'), '1971-12-14')
  assert.equal(parseDate('31 April 1971'), null)
  assert.equal(parseDate('ডিসেম্বর ১৯৭১'), null)
  assert.equal(parseDate('25th March 1971'), '1971-03-25')
})

test('unreliable PDF text is flagged', () => {
  assert.match(textExtractionProblem('†gvt Avãyj Kwig, wcZv: †gvt iwng Dw×b, †Rjv: h‡kvi, ‡gvU')!, /legacy/)
  assert.match(textExtractionProblem('নাম িপতা')!, /out of order/)
  assert.equal(textExtractionProblem('শহিদের নাম ও পিতার নাম'), null)
})

test('CSV and HTML tables parse; scripts stay inert text', () => {
  assert.deepEqual(parseCsv('a,"b ""c""\nd"\n'), [['a', 'b "c"\nd']])
  assert.deepEqual(
    parseHtmlTable('<table><tr><th>নাম</th><th>জেলা</th></tr><tr><td rowspan="2">ক<script>alert(1)</script></td><td>খ</td></tr><tr><td>গ</td></tr></table>'),
    [['নাম', 'জেলা'], ['কalert(1)', 'খ'], ['কalert(1)', 'গ']],
  )
  assert.throws(() => parseHtmlTable('<p>none</p>'))
})

test('duplicates are graded, never merged without a decision', async () => {
  const records = await extract()
  const pairs = findDuplicates(records)
  const level = (i: number, j: number) => pairs.find((pair) => pair.a === records[i].sourceRecordId && pair.b === records[j].sourceRecordId)?.level
  assert.equal(level(0, 1), 'probable', 'title differs, so spelling is not identical')
  assert.equal(level(0, 2), 'uncertain', 'different fathers')
  assert.deepEqual(findDuplicates([records[0], { ...records[0], sourceRecordId: 'z' }]).map((pair) => pair.level), ['exact'])
  assert.equal(probableUniqueCount(records, pairs), 3)

  const undecided = applyDecisions(records, pairs, [])
  assert.equal(undecided.records.length, 4)
  assert.equal(undecided.held.size, 2)

  const decided = applyDecisions(records, pairs, [{ a: records[0].sourceRecordId, b: records[1].sourceRecordId, decision: 'same', note: 'test' }])
  assert.equal(decided.records.length, 3)
  assert.equal(decided.records[0].evidence.length, 2)
  assert.deepEqual(decided.records[0].evidence.map((item) => item.original), [records[0].original, records[1].original])
  const [merged] = buildImportPayload(decided.records, [], decided.held, 'id', 'test').payload.records
  assert.deepEqual(merged.evidence.map((item) => item.original_fields), [records[0].original, records[1].original])
  assert.equal(decided.held.size, 0)
})

test('validation requires traceable evidence and a basis for categories', async () => {
  const [record] = await extract()
  const errors = (value: typeof record) => validateRecords([value], [source]).filter((issue) => issue.level === 'error')
  assert.equal(errors(record).length, 0)
  assert.ok(errors({ ...record, evidence: [] }).length)
  assert.ok(errors({ ...record, categories: ['MARTYRED_INTELLECTUAL'] }).length)
  assert.ok(errors({ ...record, nameBn: '[নমুনা রেকর্ড] ক' }).length)
  assert.ok(validateRecords([record], [{ ...source, reuse: { status: 'permission_required', conditions: 'x' } }]).some((issue) => issue.level === 'error'))
  assert.throws(() => mapTable({ header: ['a'], rows: [], warnings: [] }, { ...mapping, columns: {}, categories: ['FREEDOM_FIGHTER'] }, source, { sha256: '', accessedOn: '', url: null }))
  assert.deepEqual(validateRegistry([source]), [])
  assert.ok(validateRegistry([{ ...source, accessStatus: 'not_attempted', actualRecordCount: 5 }]).length)
})

test('exports keep records pending and neutralize spreadsheet formulas', async () => {
  const records = await extract()
  const app = toAppRecords(records, '2026-01-01T00:00:00Z')
  assert.ok(app.every((record) => record.verificationStatus === 'PENDING' && record.evidenceSources.length === 1))
  assert.match(toCsv(records), /"'=কাল্পনিক, নাম"/)
})

test('import plan excludes held records and resists SQL injection', async () => {
  const records = await extract()
  records[3].circumstances = "$payload$); drop table martyrs; -- '"
  const { held } = applyDecisions(records, findDuplicates(records), [])
  const plan = buildImportPayload(records, validateRecords(records, [source]), held, '00000000-0000-4000-8000-000000000001', 'test')
  assert.equal(plan.payload.records.length, 2)
  assert.equal(plan.held, 2)
  const sql = toSql(plan.payload, '00000000-0000-4000-8000-000000000002', true)
  assert.match(sql, /\$payload_0\$\{/)
  assert.match(sql, /, true\);/)
  assert.throws(() => toSql(plan.payload, "x'; drop table martyrs; --", true))
})

test('collector enforces hosts, robots and reuse, and resumes from cache', async () => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'collect-'))
  const calls: string[] = []
  const fetchImpl = (async (input: URL) => {
    calls.push(input.pathname)
    if (input.pathname === '/robots.txt') return new Response('User-agent: *\nDisallow: /private\n')
    if (input.pathname === '/moved') return new Response(null, { status: 302, headers: { location: 'https://evil.example.net/x' } })
    return new Response('নাম')
  }) as typeof fetch
  try {
    const collect = createCollector({ cacheDir, delayMs: 0, fetchImpl })
    const first = await collect('https://example.org/list', source)
    assert.equal(await readFile(first.path, 'utf8'), 'নাম')
    const again = await collect('https://example.org/list', source)
    assert.equal(again.fromCache, true)
    assert.equal(calls.filter((path) => path === '/list').length, 1)
    await assert.rejects(collect('https://example.org/private/a', source), /robots/)
    await assert.rejects(collect('https://example.org/moved', source), /not an allowed host/)
    await assert.rejects(collect('http://example.org/a', source), /https/)
    await assert.rejects(collect('https://example.org/b', { ...source, reuse: { status: 'prohibited', conditions: 'x' } }), /not collecting/)
  } finally {
    await rm(cacheDir, { recursive: true, force: true })
  }
  assert.deepEqual(parseRobots('User-agent: other\nUser-agent: *\nDisallow: /a*b'), ['/a'])
})
