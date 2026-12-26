// Builds the real bundles and looks inside them: the hosted outputs must never carry review data.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'

async function bundle(mode: string) {
  const folder = await mkdtemp(join(tmpdir(), 'geno-build-'))
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--mode', mode, '--outDir', folder], { stdio: 'pipe' })
  const assets = join(folder, 'assets')
  const text = (await Promise.all((await readdir(assets)).map((name) => readFile(join(assets, name), 'utf8')))).join('\n')
  await rm(folder, { recursive: true })
  return text
}

/** Names from the local private registry, when this machine has one. */
async function privateNames(): Promise<string[]> {
  const file = await readFile('data/historical/review/master-dataset.json', 'utf8').catch(() => null)
  if (!file) return []
  const { entries } = JSON.parse(file) as { entries: { nameBn: string | null }[] }
  return entries.map((entry) => entry.nameBn ?? '').filter((name) => name.length >= 8)
}

test('production carries no synthetic or private records; synthetic carries no private ones', async () => {
  const names = await privateNames()
  const [production, synthetic] = [await bundle('production'), await bundle('synthetic')]
  assert.ok(!production.includes('কৃত্রিম'), 'synthetic fixture in the production bundle')
  assert.ok(synthetic.includes('কৃত্রিম'), 'synthetic fixture missing from the synthetic bundle')
  for (const name of names) assert.ok(!production.includes(name) && !synthetic.includes(name), 'a private record name is in a hosted bundle')
})
