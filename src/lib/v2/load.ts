// Synthetic data in synthetic mode; the owner's local, Git-ignored files in the private modes;
// nothing anywhere else. The mode checks are replaced at build time.
import type { SourceEntry } from '../../../scripts/historical-data/lib/types.ts'
import type { PilotDataset } from '../../types/pilot.ts'
import { publishedRecords } from '../publishedRecords'
import type { Datasets } from './population.ts'
import type { HistoryEvent } from './types.ts'
import { parseBatchInput, type BatchInput } from './validate.ts'

export interface LoadedBatch { input: BatchInput; datasets: Datasets; history: HistoryEvent[]; registry: SourceEntry[] }

const first = async <T,>(files: Record<string, () => Promise<T>>) => Object.values(files)[0]?.()

export async function loadBatch(): Promise<LoadedBatch | null> {
  if (import.meta.env.MODE === 'synthetic') {
    const data = await import('./synthetic.ts')
    return { input: await data.syntheticBatch(), datasets: { published: publishedRecords }, history: [], registry: data.syntheticRegistry() }
  }
  if ((import.meta.env.DEV && import.meta.env.MODE === 'historical') || import.meta.env.MODE === 'owner-review') {
    const found = await first(import.meta.glob<unknown>('../../../data/historical/v2/batch.json', { import: 'default' }))
    if (!found) return null
    const history = await first(import.meta.glob<string>('../../../data/historical/v2/audit-history.jsonl', { query: '?raw', import: 'default' }))
    return {
      input: { ...parseBatchInput(found), today: new Date().toISOString().slice(0, 10) },
      datasets: {
        published: publishedRecords,
        staged: await first(import.meta.glob<Datasets['published']>('../../../data/historical/approved/staged-records.json', { import: 'default' })),
        registry: await first(import.meta.glob<PilotDataset>('../../../data/historical/review/master-dataset.json', { import: 'default' })),
      },
      history: (history ?? '').split('\n').filter(Boolean).map((line) => JSON.parse(line) as HistoryEvent),
      registry: await first(import.meta.glob<SourceEntry[]>('../../../data/historical/sources/registry.json', { import: 'default' })) ?? [],
    }
  }
  return null
}
