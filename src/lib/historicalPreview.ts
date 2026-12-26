// Review modes for collected historical records.
//   historical: real records, local dev server only (`npm run preview:historical`).
//   synthetic:  invented records with the same shape, safe to build and host.
// The mode checks are replaced at build time, so other bundles contain neither dataset.
import type { VictimCategory } from '../types/archive'
import type { Presentation } from './publication'
import type { PilotDataset } from '../types/pilot'

/** Real records. The whole app shows them. Never true in a hosted build. */
export const isRealPilot = (import.meta.env.DEV && import.meta.env.MODE === 'historical') || import.meta.env.MODE === 'owner-review'
export const isSyntheticPilot = import.meta.env.MODE === 'synthetic'
/** The public pages read the collected records instead of the demo or Supabase archive. */
export const isHistoricalPreview = isRealPilot
/** The /historical review pages exist. In synthetic mode they are the only thing that differs. */
export const reviewEnabled = isRealPilot || isSyntheticPilot

export async function loadPilotDataset(): Promise<PilotDataset> {
  if (import.meta.env.MODE === 'synthetic') {
    return (await import('../data/syntheticPilot.json')).default as unknown as PilotDataset
  }
  if ((import.meta.env.DEV && import.meta.env.MODE === 'historical') || import.meta.env.MODE === 'owner-review') {
    const files = import.meta.glob<PilotDataset>('../../data/historical/review/master-dataset.json', { import: 'default' })
    const load = Object.values(files)[0]
    if (load) return load()
  }
  throw new Error('No review dataset is available. Run "npm run historical -- registry".')
}
/** Proposed public presentations of individuals. Real data, so only ever in the private modes. */
export async function loadPresentations(): Promise<Presentation[]> {
  if ((import.meta.env.DEV && import.meta.env.MODE === 'historical') || import.meta.env.MODE === 'owner-review') {
    const files = import.meta.glob<Presentation[]>('../../data/historical/review/batch-*.json', { import: 'default' })
    const latest = Object.keys(files).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)
    if (latest) return files[latest]()
  }
  return []
}

export const PILOT_NOTICE = 'Historical review dataset — awaiting human verification and publication approval. Record counts do not represent historical casualty totals.'

export const categoryLabels: Record<VictimCategory, string> = {
  CIVILIAN_GENOCIDE_VICTIM: 'Civilian genocide victim',
  FREEDOM_FIGHTER: 'Martyred freedom fighter or combatant',
  MARTYRED_INTELLECTUAL: 'Martyred intellectual',
  OTHER_WARTIME: 'Other wartime victim',
  UNCERTAIN: 'Classification uncertain',
}
