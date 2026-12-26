// Who a batch is compared with. The review page and the command line both build it here, from the
// same files, so they cannot disagree about who is already known.
import type { MartyrRecord } from '../../types/archive.ts'
import type { PilotDataset } from '../../types/pilot.ts'
import type { Identity } from '../../../scripts/historical-data/deduplication/index.ts'
import { digest } from './digest.ts'
import type { BatchInput } from './validate.ts'
import { buildManifest, identitiesOf } from './policy.ts'
import type { PopulationCohort } from './types.ts'

/** Undefined means the file is not there. An empty list means it is there and holds nobody. */
export interface Datasets { published: MartyrRecord[]; staged?: MartyrRecord[]; registry?: PilotDataset }

export async function cohortsFrom(datasets: Datasets, synthetic: boolean) {
  const known: Identity[] = []
  const report: PopulationCohort[] = []
  const add = async (cohort: PopulationCohort['cohort'], identities: Identity[] | undefined) => {
    // Invented candidates are compared with nobody real: the synthetic preview holds no genuine record.
    if (synthetic) report.push({ cohort, status: 'not_applicable', count: 0, digest: '' })
    else if (!identities) report.push({ cohort, status: 'missing', count: 0, digest: '' })
    else {
      known.push(...identities)
      report.push({ cohort, status: 'included', count: identities.length, digest: await digest(identities) })
    }
  }
  const registry = datasets.registry
  await add('published', identitiesOf(datasets.published, 'published'))
  await add('staged', datasets.staged && identitiesOf(datasets.staged, 'staged'))
  await add('registry', registry && identitiesOf(registry.records, 'registry').map((identity) => {
    const entries = registry.entries.filter((entry) => entry.identityId === identity.id)
    return entries.length === 1 ? { ...identity, selfKey: entries[0].key } : identity
  }))
  return { known, report }
}

/** The one way a batch is frozen. */
export async function prepareBatch(input: BatchInput, datasets: Datasets, today: string) {
  const { known, report } = await cohortsFrom(datasets, input.candidates.every((item) => item.synthetic))
  const context = { sources: input.sources, today, duplicates: new Set(input.duplicates), decisions: input.decisions, known }
  const manifest = await buildManifest({ cohort: input.cohort, candidates: input.candidates, context, calibrations: input.calibrations, createdAt: input.createdAt, sampling: input.sampling, population: report })
  return { manifest, context }
}
