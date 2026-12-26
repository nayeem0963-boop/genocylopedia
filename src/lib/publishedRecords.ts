import published from '../data/published.json'
import type { MartyrRecord } from '../types/archive'

/** Records written by `npm run historical -- publish`. Empty until the owner publishes. */
// Synthetic previews stay invented-only, so their banner remains true.
export const publishedRecords = import.meta.env.MODE === 'synthetic' ? [] : published as unknown as MartyrRecord[]
