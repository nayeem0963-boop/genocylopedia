// Synthetic data in synthetic mode; the owner's local, Git-ignored files in the private modes;
// nothing anywhere else. The mode checks are replaced at build time.
import type { Calibration, Candidate, SourceQualification } from './types.ts'

export interface BatchInput {
  cohort: string
  today: string
  createdAt: string
  candidates: Candidate[]
  sources: SourceQualification[]
  calibrations: Calibration[]
  /** Identifiers held by the cross-cohort duplicate comparison. */
  duplicates: string[]
  /** The owner's and the automated same/different decisions. Only the owner's "distinct" releases a hold. */
  decisions?: import('../../../scripts/historical-data/deduplication/index.ts').IdentityDecision[]
}

export async function loadBatch(): Promise<BatchInput | null> {
  if (import.meta.env.MODE === 'synthetic') {
    const data = await import('./synthetic.ts')
    return { cohort: 'synthetic-demo', today: data.SYNTHETIC_TODAY, createdAt: `${data.SYNTHETIC_TODAY}T00:00:00Z`, candidates: data.syntheticCandidates(), sources: data.syntheticSources(), calibrations: data.syntheticCalibrations(), duplicates: [] }
  }
  if ((import.meta.env.DEV && import.meta.env.MODE === 'historical') || import.meta.env.MODE === 'owner-review') {
    const files = import.meta.glob<BatchInput>('../../../data/historical/v2/batch.json', { import: 'default' })
    const load = Object.values(files)[0]
    if (load) return { ...await load(), today: new Date().toISOString().slice(0, 10) }
  }
  return null
}
