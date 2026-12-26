import assert from 'node:assert/strict'
import test from 'node:test'
import { applyOwnerReview, type RegistryDecision } from '../../scripts/historical-data/registry/index.ts'
import { syntheticDataset } from '../../scripts/historical-data/synthetic.ts'
import { approvalCovers, emptyReview, parseReview, verdictPending } from '../../src/lib/ownerReview.ts'
import { reconcile } from '../../src/lib/reconcile.ts'
import { addToPublished, stageRecords, toPublicRecord, blockers, fingerprint, publicRecords, type Presentation } from '../../src/lib/publication.ts'

const decision: RegistryDecision = { a: 'gazette:1', b: 'gazette:2', class: 'confirmed', confidence: 'high', evidence: 'e', reasoning: 'r' }

test('the owner’s verdict replaces an earlier decision and only "matches" counts as checked', () => {
  const review = emptyReview()
  review.pairs['gazette:1|gazette:2'] = { a: 'gazette:2', b: 'gazette:1', verdict: 'distinct', at: 'now' }
  review.pairs['gone|gazette:1'] = { a: 'gone', b: 'gazette:1', verdict: 'same', at: 'now' }
  review.checks = { 'gazette:1': { status: 'matches', at: 'now' }, 'gazette:2': { status: 'needs_correction', at: 'now' } }
  const result = applyOwnerReview(parseReview(JSON.stringify(review)), [{ key: 'gazette:1' }, { key: 'gazette:2' }], [decision])
  assert.deepEqual(result.decisions.map(({ a, b, class: type }) => [a, b, type]), [['gazette:1', 'gazette:2', 'distinct']])
  assert.deepEqual([...result.checked], ['gazette:1'])
})

test('a file that is not a review file is refused', () => {
  for (const text of ['[]', '{}', '{"checks":{},"pairs":[],"approvals":{}}'].concat('{"checks":{},"pairs":{"x":null},"approvals":{}}', '{"checks":{},"pairs":{},"approvals":{"x":{"at":"now"}}}')) assert.throws(() => parseReview(text))
})

const presentation = (identityId: string, keys: string[]): Presentation => ({
  identityId, sourceKeys: keys, checkKeys: keys.filter((key) => key.startsWith('gazette:')), nameBn: 'ক', nameEn: 'K', occupation: 'o',
  district: 'd', account: 'a', citations: [{ title: 't', organization: 'o', type: 'OTHER', url: 'https://example.org', text: 'x', accessedOn: '2026-01-01' }],
  differences: [], duplicateAssessment: 'none',
})

test('a record reaches the public archive only after every step, and any change withdraws it', () => {
  const dataset = syntheticDataset()
  const entry = dataset.entries.find((item) => item.key === 'gazette:3')!
  const item = presentation(entry.identityId, ['gazette:3'])
  const review = emptyReview()
  const at = '2026-01-02T00:00:00.000Z'
  const steps = [
    () => { review.checks['gazette:3'] = { status: 'matches', at } },
    () => { review.verifications[item.identityId] = { ticked: [], fingerprint: fingerprint(item), verifiedAt: at } },
    () => { review.reuse = { at } },
    () => { review.approvals[item.identityId] = { at, sourceKeys: ['gazette:3'], fingerprint: fingerprint(item) } },
  ]
  for (const step of steps) {
    assert.deepEqual(publicRecords(dataset, review, [item]), [])
    step()
  }
  assert.deepEqual(publicRecords(dataset, review, [item]).map((record) => [record.id, record.verificationStatus]), [[item.identityId, 'VERIFIED']])
  assert.deepEqual(publicRecords(dataset, review, [{ ...item, account: 'changed' }]), [])
  assert.deepEqual(publicRecords(dataset, review, [{ ...item, sourceKeys: ['gazette:3', 'gazette:4'] }]), [])
  assert.equal(parseReview(JSON.stringify(review)).reuse?.at, at)
  assert.ok(blockers(dataset, review, entry.identityId).length)
})

// Regression: fixture names that differed only by a number produced 2,265 "possible duplicates".
test('the synthetic fixture does not flood the duplicate queue', () => {
  const dataset = syntheticDataset()
  assert.ok(dataset.counts.unresolvedCandidates <= 5, `${dataset.counts.unresolvedCandidates} unresolved pairs`)
  assert.equal(new Set(dataset.entries.map((entry) => entry.nameBn)).size, 100)
})

test('an approval is void once the individual’s source entries change', () => {
  const approval = { at: 'now', sourceKeys: ['gazette:2', 'gazette:1'] }
  assert.equal(approvalCovers(approval, ['gazette:1', 'gazette:2']), true)
  assert.equal(approvalCovers(approval, ['gazette:1', 'gazette:2', 'app:record-1']), false)
  assert.equal(approvalCovers(undefined, []), false)
})

test('a verdict that would change a merge stays unsettled until the rebuild', () => {
  assert.equal(verdictPending(false, 'same'), true)
  assert.equal(verdictPending(true, 'distinct'), true)
  assert.equal(verdictPending(true, 'same'), false)
  assert.equal(verdictPending(false, 'distinct'), false)
})

test('the reconciliation adds up and unmatched datasets are not double counted', () => {
  const dataset = syntheticDataset()
  const r = reconcile(dataset)
  assert.equal(r.gazetteEntries + r.draftEntries, dataset.counts.sourceEntries)
  assert.equal(r.individuals, dataset.counts.identities)
  assert.equal(r.inBoth + r.gazetteOnly + r.draftOnly, r.individuals)
})

test('an AI-assisted check never verifies, approves or voids anything', () => {
  const dataset = syntheticDataset()
  const identityId = dataset.entries[0].identityId
  const base: Presentation = { identityId, sourceKeys: [], checkKeys: [], nameBn: 'ক', nameEn: 'A', occupation: '', district: 'D', account: '', citations: [], differences: [], duplicateAssessment: '' }
  const checked: Presentation = { ...base, aiReviews: [{ reviewer: 'AI', date: '2026-12-26', result: 'Pass', note: '', reviewedVersion: fingerprint(base) }] }
  assert.equal(fingerprint(checked), fingerprint(base))
  assert.deepEqual(blockers(dataset, emptyReview(), identityId, checked), blockers(dataset, emptyReview(), identityId, base))
  assert.deepEqual(publicRecords(dataset, emptyReview(), [checked]), [])
  assert.ok(!JSON.stringify(toPublicRecord(checked)).includes('AI-assisted') && !('aiReviews' in toPublicRecord(checked)))
})

test('publishing only adds: published records are never dropped, replaced or downgraded', () => {
  const record = (id: string, note: string) => ({ ...toPublicRecord({ identityId: id, sourceKeys: [], checkKeys: [], nameBn: 'ক', nameEn: id, occupation: '', district: 'D', account: note, citations: [], differences: [], duplicateAssessment: '' }, { verifiedAt: '2026-01-01', approvedAt: '2026-01-02' }) })
  const published = [record('A', 'as published')]
  assert.deepEqual(addToPublished(published, []), published)
  const next = addToPublished(published, [record('A', 'changed'), record('B', 'new')])
  assert.deepEqual(next.map((item) => item.id), ['A', 'B'])
  assert.deepEqual(next[0], published[0])
})

test('staging accumulates across review cycles and holds duplicates back', () => {
  const record = (id: string, nameBn: string) => toPublicRecord({ identityId: id, sourceKeys: [], checkKeys: [], nameBn, nameEn: id, occupation: '', district: 'D', account: '', citations: [], differences: [], duplicateAssessment: '' }, { verifiedAt: '2026-01-01', approvedAt: '2026-01-02' })
  const first = stageRecords([record('A', 'ক')], [], [record('B', 'খ')])
  const second = stageRecords([record('A', 'ক')], first.staged, [record('A', 'ক'), record('B', 'changed'), record('C', 'গ'), record('X', 'ক')])
  assert.deepEqual(second.staged.map((item) => item.id), ['B', 'C'])
  assert.deepEqual(second.staged[0], first.staged[0])
  assert.deepEqual(second.duplicates, [{ id: 'X', matches: 'A' }])
  assert.deepEqual(second.present, ['A', 'B'])
})
