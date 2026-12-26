import assert from 'node:assert/strict'
import test from 'node:test'
import { applyOwnerReview, type RegistryDecision } from '../../scripts/historical-data/registry/index.ts'
import { syntheticDataset } from '../../scripts/historical-data/synthetic.ts'
import { approvalCovers, emptyReview, parseReview, verdictPending } from '../../src/lib/ownerReview.ts'
import { reconcile } from '../../src/lib/reconcile.ts'
import { publicationBlockers, type PublicationFacts } from '../../src/lib/publication.ts'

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

test('nothing is publishable while any requirement is missing', () => {
  const ready: PublicationFacts = { entries: 2, entriesChecked: 2, openDuplicates: 0, disputed: false, reusePermitted: true, approved: true }
  assert.deepEqual(publicationBlockers(ready), [])
  for (const change of [{ entriesChecked: 1 }, { openDuplicates: 1 }, { disputed: true }, { reusePermitted: false }, { approved: false }]) {
    assert.equal(publicationBlockers({ ...ready, ...change }).length, 1)
  }
  assert.equal(syntheticDataset().reusePermitted, false)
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
