import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { syntheticDataset } from '../../scripts/historical-data/synthetic.ts'
import { searchKey } from '../../src/lib/search.ts'

test('the committed synthetic dataset matches the registry builder and keeps every source entry', async () => {
  const dataset = syntheticDataset()
  assert.deepEqual(JSON.parse(await readFile('src/data/syntheticPilot.json', 'utf8')), JSON.parse(JSON.stringify(dataset)))
  assert.equal(dataset.synthetic, true)
  assert.equal(dataset.entries.length, 103)
  assert.equal(dataset.records.length, 101)
  const [first, second] = [53, 55].map((number) => dataset.entries.find((entry) => entry.entryNumber === number)!)
  assert.equal(first.identityId, second.identityId)
  assert.notEqual(first.cells[2].text, second.cells[2].text)
  assert.ok(dataset.entries.every((entry) => !entry.humanChecked && dataset.records.some((record) => record.id === entry.identityId)))
  assert.ok(dataset.records.every((record) => record.verificationStatus !== 'VERIFIED'))
  assert.equal(dataset.counts.humanVerified, 0)
})

test('name search ignores spacing and punctuation', () => {
  assert.equal(searchKey('এস. এম. ফ'), searchKey('এস এম ফ'))
})
