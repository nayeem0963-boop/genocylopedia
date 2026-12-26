// The owner's review decisions. Kept in this browser and exported as a file that
// `npm run historical -- registry` reads; nothing is sent anywhere.
export interface OwnerReview {
  /** Source entry key -> does the extracted text match the source? */
  checks: Record<string, { status: 'matches' | 'needs_correction'; at: string }>
  /** "a|b" -> the owner's verdict on two entries. */
  pairs: Record<string, { a: string; b: string; verdict: 'same' | 'distinct' | 'unsure'; at: string }>
  /** Individual id -> approved for publication. */
  approvals: Record<string, { at: string; sourceKeys: string[]; fingerprint?: string }>
  /** Individual id -> checklist progress, and when the owner marked it verified. */
  verifications: Record<string, { ticked: string[]; fingerprint: string; verifiedAt?: string }>
  /** The owner's statement that they may publish from the cited sources. */
  reuse: { at: string } | null
}

export const emptyReview = (): OwnerReview => ({ checks: {}, pairs: {}, approvals: {}, verifications: {}, reuse: null })
export const reviewPairKey = (a: string, b: string) => [a, b].sort().join('|')

/** An approval covers exactly the source entries the owner saw; a later merge or split voids it. */
export const approvalCovers = (approval: OwnerReview['approvals'][string] | undefined, sourceKeys: string[]) =>
  Boolean(approval) && [...approval!.sourceKeys].sort().join('|') === [...sourceKeys].sort().join('|')

/** Would this verdict change who is merged with whom? Until the registry is rebuilt, it is unsettled. */
export function verdictPending(merged: boolean, verdict?: 'same' | 'distinct' | 'unsure') {
  if (verdict === undefined) return false
  return merged ? verdict !== 'same' : verdict !== 'distinct'
}

const isObject = (item: unknown): item is Record<string, unknown> => typeof item === 'object' && item !== null && !Array.isArray(item)
const every = (map: unknown, ok: (item: Record<string, unknown>) => boolean) => isObject(map) && Object.values(map).every((item) => isObject(item) && ok(item))

/** Accepts only the expected shape, so a wrong or damaged file cannot half-load. */
export function parseReview(text: string): OwnerReview {
  const value: unknown = JSON.parse(text)
  if (!isObject(value)
    || !every(value.checks, (item) => item.status === 'matches' || item.status === 'needs_correction')
    || !every(value.pairs, (item) => typeof item.a === 'string' && typeof item.b === 'string' && ['same', 'distinct', 'unsure'].includes(item.verdict as string))
    || !every(value.approvals, (item) => Array.isArray(item.sourceKeys))) throw new Error('This is not an owner review file.')
  if (value.verifications !== undefined && !every(value.verifications, (item) => Array.isArray(item.ticked) && typeof item.fingerprint === 'string')) throw new Error('This is not an owner review file.')
  if (value.reuse !== undefined && value.reuse !== null && !(isObject(value.reuse) && typeof value.reuse.at === 'string')) throw new Error('This is not an owner review file.')
  return { ...emptyReview(), ...value } as OwnerReview
}
