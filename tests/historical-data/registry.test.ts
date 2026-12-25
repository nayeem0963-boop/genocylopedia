import assert from 'node:assert/strict'
import test from 'node:test'
import { buildRegistry, counts, nameSignal, type RegistryDecision } from '../../scripts/historical-data/registry/index.ts'
import { validate } from '../../scripts/historical-data/registry/write.ts'
import type { HistoricalRecord } from '../../scripts/historical-data/lib/types.ts'
import type { MartyrRecord } from '../../src/types/archive.ts'

// All names are invented.
const gazette = (number: number, nameBn: string, fatherName: string | null = null, district: string | null = null): HistoricalRecord => ({
  sourceRecordId: `T:entry-${number}`, nameBn, nameEn: null, fatherName, motherName: null, district, upazila: null, village: null,
  birthDate: null, deathDate: null, incidentDate: null, circumstances: null, categories: ['MARTYRED_INTELLECTUAL'], categoryBasis: 'Test', original: { 'নাম': nameBn },
  evidence: [{ sourceId: 'T', title: 'Test', publisher: 'Test', sourceType: 'OTHER', url: null, accessedOn: '2026-01-01', page: '1', gazetteReference: null, locator: `entry ${number}`, extractionMethod: 'test', documentSha256: 't' }],
  review: { extractionChecked: false, historicallyVerified: false, communityApproved: false },
})
const app = (id: string, nameBn: string): MartyrRecord => ({
  id, eventId: 'e', nameEn: 'Invented', nameBn, district: 'Pabna', upazila: 'Not specified', incidentDescription: 'Invented.', verificationStatus: 'PENDING',
  evidenceSources: [{ id: 's', martyrId: id, title: 't', sourceOrganization: 'o', sourceType: 'OTHER', citationText: 'c' }], auditLogs: [], createdAt: '2026-01-01',
})
const decision = (a: string, b: string, type: RegistryDecision['class']): RegistryDecision => ({ a, b, class: type, confidence: 'low', evidence: 'x', reasoning: 'x' })
const build = (decisions: RegistryDecision[]) => buildRegistry({
  gazette: [gazette(1, 'কল্পিত রহিম', 'পিতা এক', 'ক'), gazette(2, 'কল্পিত রহিম'), gazette(3, 'অন্য সালাম', 'পিতা দুই', 'খ')],
  app: [app('record-1', 'কল্পিত রহিম'), app('sample-001', 'নমুনা')], decisions, generatedAt: '2026-01-01',
})

test('matching names alone never merge, and samples are left out', () => {
  const registry = build([])
  assert.equal(registry.identities.length, 4)
  assert.equal(counts(registry).unresolvedCandidates, 3)
  assert.ok(validate(registry).every(([, ok]) => ok))
})

test('a confirmed decision merges, keeps every source, and is reversible', () => {
  const merged = build([decision('gazette:1', 'app:record-1', 'confirmed')])
  assert.equal(merged.identities.length, 3)
  assert.equal(merged.entries.length, 4)
  const identity = merged.identities.find((item) => item.sourceKeys.includes('app:record-1'))!
  assert.deepEqual(identity.sourceKeys, ['gazette:1', 'app:record-1'])
  assert.equal(identity.id, build([]).identities[0].id)
  assert.equal(merged.records.find((record) => record.id === identity.id)!.evidenceSources.length, 2)
  assert.ok(validate(merged).every(([, ok]) => ok))
})

test('conflicting and unknown decisions are rejected', () => {
  assert.throws(() => build([decision('gazette:1', 'gazette:2', 'confirmed'), decision('gazette:2', 'app:record-1', 'confirmed'), decision('gazette:1', 'app:record-1', 'distinct')]), /conflict/)
  assert.throws(() => build([decision('gazette:1', 'gazette:9', 'confirmed')]), /unknown source entry/)
})

test('name signals cover initials and contained names', () => {
  assert.ok(nameSignal('ড. আ. ন. ম. কল্পিত রহিম', 'এ.এন.এম. কল্পিত রহিম'))
  assert.ok(nameSignal('আবু কল্পিত রহিম চৌধুরী', 'রহিম চৌধুরী'))
  assert.equal(nameSignal('কল্পিত রহিম', 'অন্য সালাম'), null)
})
