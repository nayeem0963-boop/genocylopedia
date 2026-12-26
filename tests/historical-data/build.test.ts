// Builds the real bundles and looks inside them: the hosted outputs must never carry review data.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

/** Every file a host would serve, by name and content. */
async function bundle(mode: string, root = process.cwd(), env = process.env) {
  const folder = await mkdtemp(join(tmpdir(), 'geno-build-'))
  execFileSync(process.execPath, [join(process.cwd(), 'node_modules/vite/bin/vite.js'), 'build', '--mode', mode, '--outDir', folder], { cwd: root, env, stdio: 'pipe' })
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

/**
 * A copy of the app with invented secrets in every private file the app knows how to read. The
 * owner's own files are not copied, moved or written, and the canaries are planted on every machine.
 */
async function canaryFixture() {
  const root = await mkdtemp(join(tmpdir(), 'geno-canary-'))
  await symlink(join(process.cwd(), 'node_modules'), join(root, 'node_modules'))
  for (const item of ['src', 'scripts', 'index.html', 'vite.config.ts', 'public', 'postcss.config.js', 'tailwind.config.js']) await cp(item, join(root, item), { recursive: true }).catch((error: NodeJS.ErrnoException) => { if (error.code !== 'ENOENT') throw error })
  const values = ['name', 'original', 'alias', 'reviewer', 'permission', 'locator', 'note', 'address', 'staged', 'registry', 'history', 'presentation'].map((field) => `CANARY-${field}-7f3a91`)
  const [name, original, alias, reviewer, permission, locator, note, address, staged, registry, history, presentation] = values
  const files: Record<string, unknown> = {
    'v2/batch.json': { candidates: [{ claims: [{ value: name, original, evidence: [{ locator }] }], aliases: [alias], privateNotes: note, address }], sources: [{ reviewedBy: reviewer, permission: { basis: permission } }] },
    'v2/audit-history.jsonl': { seed: history }, 'approved/staged-records.json': [{ nameBn: staged }],
    'review/master-dataset.json': { records: [{ nameBn: registry }] }, 'review/batch-2.json': [{ note: presentation }],
  }
  for (const [path, value] of Object.entries(files)) {
    await mkdir(join(root, 'data/historical', path, '..'), { recursive: true })
    await writeFile(join(root, 'data/historical', path), JSON.stringify(value))
  }
  return { root, values }
}

test('hosted builds carry no private value and no data file; production carries no synthetic data', async (t) => {
  const owned = await privateValues()
  if (!owned.length) t.diagnostic('No owner data on this machine: the planted canaries are still checked.')
  const fixture = await canaryFixture()
  // Control: the private offline build of the same fixture does contain the batch, so the canaries are wired up.
  const local = { ...process.env, CI: '', NETLIFY: '' }
  const [production, synthetic, canaried, control] = await (async () => [
    await bundle('production'), await bundle('synthetic'),
    [await bundle('production', fixture.root), await bundle('synthetic', fixture.root)],
    await bundle('owner-review', fixture.root, local),
  ] as const)().finally(() => rm(fixture.root, { recursive: true, force: true }))
  assert.ok(control.text.includes(fixture.values[0]), 'the control build does not contain the planted batch')
  const values = owned
  for (const built of canaried) assert.equal(fixture.values.filter((value) => built.text.includes(value) || built.json.includes(value)).length, 0, 'a planted private value was built into a hosted bundle')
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
