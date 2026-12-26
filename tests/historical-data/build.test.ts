// Builds the real bundles and looks inside them: the hosted outputs must never carry review data.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

/** Every file a host would serve, by name and content. */
async function bundle(mode: string) {
  const folder = await mkdtemp(join(tmpdir(), 'geno-build-'))
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', mode, '--outDir', folder], { stdio: 'pipe' })
  const files = (await readdir(folder, { recursive: true, withFileTypes: true })).filter((item) => item.isFile())
  const json = files.filter((item) => item.name.endsWith('.json')).map((item) => item.name)
  const text = (await Promise.all(files.map((item) => readFile(join(item.parentPath, item.name), 'utf8')))).join('\n')
  await rm(folder, { recursive: true })
  return { text, json, maps: files.some((item) => item.name.endsWith('.map')) }
}

const stringsIn = (value: unknown): string[] => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(stringsIn) : []

/** Names, parents, villages and citation links from the local private registry, when this machine has one. */
async function privateValues(): Promise<string[]> {
  const file = await readFile('data/historical/review/master-dataset.json', 'utf8').catch(() => null)
  if (!file) return []
  const { entries } = JSON.parse(file) as { entries: { nameBn: string | null; fatherName: string | null; cells: { heading: string; text: string }[] }[] }
  const presented = (await Promise.all(['first-five.json', 'batch-2.json'].map((name) => readFile(`data/historical/review/${name}`, 'utf8').then((text) => JSON.parse(text) as { nameEn: string; account: string }[], () => [])))).flat()
  // What the owner has approved and published is public; everything else must stay out of hosted builds.
  const published = await readFile('src/data/published.json', 'utf8').then((text) => stringsIn(JSON.parse(text)))
  return entries.flatMap((entry) => [
    entry.nameBn, entry.fatherName,
    ...entry.cells.filter((cell) => cell.heading === 'English name').map((cell) => cell.text),
    ...entry.cells.flatMap((cell) => cell.heading.startsWith('Citation ') ? cell.text.match(/https?:\/\/\S+/g) ?? [] : []),
  ]).concat(presented.flatMap((item) => [item.nameEn, item.account])).filter((value): value is string => (value?.length ?? 0) >= 8 && !published.some((text) => text.includes(value!)))
}

/** Invented secrets in every sensitive field of a private batch file, so the check runs on any machine. */
async function plantCanaries() {
  const file = 'data/historical/v2/batch.json'
  if (await readFile(file, 'utf8').then(() => true, () => false)) return { values: [] as string[], remove: async () => {} }
  const values = ['name', 'original', 'alias', 'reviewer', 'permission', 'locator', 'note', 'address'].map((field) => `CANARY-${field}-7f3a91`)
  const [name, original, alias, reviewer, permission, locator, note, address] = values
  await mkdir('data/historical/v2', { recursive: true })
  await writeFile(file, JSON.stringify({ candidates: [{ claims: [{ value: name, original, evidence: [{ locator }] }], aliases: [alias], privateNotes: note, address }], sources: [{ reviewedBy: reviewer, permission: { basis: permission } }] }))
  return { values, remove: () => rm(file) }
}

test('hosted builds carry no private value and no data file; production carries no synthetic data', async (t) => {
  const owned = await privateValues()
  if (!owned.length) t.diagnostic('No owner data on this machine: only the planted canaries were checked.')
  const canaries = await plantCanaries()
  const values = [...owned, ...canaries.values]
  const [production, synthetic] = await (async () => [await bundle('production'), await bundle('synthetic')])().finally(canaries.remove)
  assert.ok(!production.maps && !synthetic.maps, 'source maps would be served')
  assert.ok(!production.text.includes('SYN-OFFICIAL') && !production.text.includes('Synthetic Person'), 'batch fixtures in the production bundle')
  assert.ok(!production.text.includes('কৃত্রিম'), 'synthetic fixture in the production bundle')
  assert.ok(synthetic.text.includes('কৃত্রিম'), 'synthetic fixture missing from the synthetic bundle')
  const published = JSON.parse(await readFile('src/data/published.json', 'utf8')) as { nameBn: string; verificationStatus: string; evidenceBasis?: string; reviewMethod?: string }[]
  for (const record of published) {
    // Legacy records are person-checked; a batch record must say what it is and may not say "Verified".
    assert.equal(record.verificationStatus, record.evidenceBasis ? 'DOCUMENTED' : 'VERIFIED')
    assert.equal(Boolean(record.evidenceBasis), Boolean(record.reviewMethod))
    assert.ok(production.text.includes(record.nameBn), 'a published record is missing from the production bundle')
    assert.ok(!synthetic.text.includes(record.nameBn), 'a real record is in the synthetic bundle')
  }
  assert.ok(production.text.includes('Public submissions are temporarily unavailable'), 'the submissions notice is missing')
  assert.ok(!production.text.includes('open-data.csv'), 'the dead Open Data link is back')
  assert.ok(!/community[- ](verified|reviewed) archive/i.test(production.text), 'a community verification claim is back')
  for (const built of [production, synthetic]) {
    assert.deepEqual(built.json, [], 'a static data file would be served')
    assert.equal(values.filter((value) => built.text.includes(value)).length, 0, 'a private value is in a hosted bundle')
  }
})
