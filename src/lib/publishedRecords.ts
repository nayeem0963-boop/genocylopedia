import published from '../data/published.json'
import type { MartyrRecord } from '../types/archive'

/** Records written by `npm run historical -- publish`. Empty until the owner publishes. */
export const publishedRecords = published as unknown as MartyrRecord[]
