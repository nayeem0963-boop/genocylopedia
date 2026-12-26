import test from 'node:test'
import assert from 'node:assert/strict'
import {
  importGazetteRows,
  loadExistingRecords,
  parseCsv,
} from './import-gazette.mjs'

test('CSV parser preserves Bengali text and quoted commas', () => {
  const rows = parseCsv('nameEn,nameBn,district,upazila,incidentDescription\r\n,,,,"নমুনা, লেখা"\r\n')
  assert.equal(rows[0].nameBn, '')
  assert.equal(rows[0].incidentDescription, 'নমুনা, লেখা')
})

test('rows missing evidence fields remain pending and are flagged without invented names', () => {
  const result = importGazetteRows([{
    nameEn: '',
    nameBn: '',
    district: '',
    upazila: '',
    incidentDate: '',
    sourceUrl: '',
    category: 'shaheed_muktijoddha',
    affiliation: 'epr_bgb',
    serialNumber: '0007',
    memoNumber: 'Memo 12',
    publicationDate: '2026-01-02',
    sourceAgency: 'Gazette Office',
  }], [], { createdAt: '2026-01-01T00:00:00.000Z' })

  assert.equal(result.records.length, 1)
  assert.equal(result.records[0].nameEn, '')
  assert.equal(result.records[0].verificationStatus, 'PENDING')
  assert.match(result.records[0].auditLogs[0].detail, /NEEDS_URL_CHECK/u)
  assert.equal(result.records[0].gazetteRef.memoNumber, 'Memo 12')
  assert.equal(result.records[0].gazetteRef.publicationDate, '2026-01-02')
  assert.equal(result.records[0].evidenceSources[0].citationText, 'Serial number: 0007; Memo number: Memo 12; NEEDS_URL_CHECK: missing nameEn, nameBn, district, upazila, incidentDate, incidentDescription, sourceUrl')
  assert.equal(result.flaggedForReview, 1)
})

test('an exact existing bilingual identity is skipped as a duplicate', async () => {
  const existing = (await loadExistingRecords()).find((record) => record.id.startsWith('sample-'))
  assert.ok(existing)
  const result = importGazetteRows([{
    nameEn: existing.nameEn,
    nameBn: existing.nameBn,
    district: existing.district,
    upazila: existing.upazila,
  }], [existing])

  assert.equal(result.records.length, 0)
  assert.equal(result.skippedDuplicates, 1)
})

test('invalid category values are rejected', () => {
  assert.throws(() => importGazetteRows([{
    nameEn: '',
    nameBn: '',
    district: '',
    upazila: '',
    category: 'invented-category',
  }], []), /unsupported category/u)
})

test('malformed quoted CSV values are rejected', () => {
  assert.throws(
    () => parseCsv('nameEn,nameBn,district,upazila\n"a"extra,,,,'),
    /unexpected text after a quoted field/u,
  )
})

test('a quote inside an unquoted CSV field is rejected', () => {
  assert.throws(
    () => parseCsv('nameEn,nameBn,district,upazila\nab"cd,,,'),
    /quote inside an unquoted field/u,
  )
})
