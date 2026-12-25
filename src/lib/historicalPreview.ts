// Local-only preview of collected historical records: `npm run preview:historical`.
// The DEV guard is replaced at build time, so production bundles contain none of this data.
import type { MartyrRecord, VictimCategory } from '../types/archive'

export const isHistoricalPreview = import.meta.env.DEV && import.meta.env.MODE === 'historical'

export async function loadPreviewRecords(): Promise<MartyrRecord[]> {
  if (import.meta.env.DEV && import.meta.env.MODE === 'historical') {
    const files = import.meta.glob<MartyrRecord[]>('../../data/historical/review/preview-records.json', { import: 'default' })
    const load = Object.values(files)[0]
    return load ? load() : []
  }
  return []
}

export const categoryLabels: Record<VictimCategory, string> = {
  CIVILIAN_GENOCIDE_VICTIM: 'Civilian genocide victim',
  FREEDOM_FIGHTER: 'Martyred freedom fighter or combatant',
  MARTYRED_INTELLECTUAL: 'Martyred intellectual',
  OTHER_WARTIME: 'Other wartime victim',
  UNCERTAIN: 'Classification uncertain',
}
