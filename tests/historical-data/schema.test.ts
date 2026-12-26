// Fails when the import payload, the SQL function and the schema drift apart.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { buildImportPayload } from '../../scripts/historical-data/importers/plan.ts'
import { VICTIM_CATEGORIES, type HistoricalRecord } from '../../scripts/historical-data/lib/types.ts'

const read = (path: string) => readFile(new URL(`../../${path}`, import.meta.url), 'utf8')

test('every payload field is read by the import function and every category is allowed', async () => {
  const migration = await read('supabase/migrations/20261225000000_historical_provenance.sql')
  const record = {
    sourceRecordId: 'fx:1', original: {}, categories: ['UNCERTAIN'],
    evidence: [{ sourceId: 'fx', title: 't', publisher: 'p', accessedOn: '2026-01-01', locator: 'row 1' }],
  } as unknown as HistoricalRecord
  const [payload] = buildImportPayload([record], [], new Set(), 'id', 'label').payload.records
  for (const key of [...Object.keys(payload), ...Object.keys(payload.evidence[0])]) {
    assert.ok(migration.includes(`'${key}'`), `migration does not read "${key}"`)
  }
  for (const category of VICTIM_CATEGORIES) assert.ok(migration.includes(`'${category}'`), category)
})

test('imports are pending and the functions are closed to API roles', async () => {
  const migration = await read('supabase/migrations/20261225000000_historical_provenance.sql')
  assert.match(migration, /'PENDING', p_importer/)
  assert.doesNotMatch(migration, /grant execute[^;]*to[^;]*\b(anon|authenticated)\b/)
  assert.doesNotMatch(migration, /drop table|truncate|drop column/i)
})
