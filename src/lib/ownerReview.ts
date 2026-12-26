import { isDay } from './v2/policy.ts'
import { isTimestamp } from './v2/validate.ts'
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

const DECISION_KEYS = ['schema', 'version', 'manifestDigest', 'seeds', 'sampleIds', 'audit', 'approval']
const strings = (value: unknown) => Array.isArray(value) && value.every((item) => typeof item === 'string' && item !== '')
const onlyKeys = (value: Record<string, unknown>, keys: string[]) => Object.keys(value).every((key) => keys.includes(key))

/**
 * A batch decision file, checked strictly: unknown versions or fields are refused. The file is only
 * as trustworthy as whoever holds it; a digest ties it to content but does not authenticate anyone.
 */
export function parseBatchDecision(text: string): import('./v2/types.ts').BatchDecision {
  const value: unknown = JSON.parse(text)
  const fail = () => new Error('This is not a valid batch decision file.')
  if (!isObject(value) || !onlyKeys(value, DECISION_KEYS) || value.schema !== 'genocyclopedia.v2-decision' || value.version !== 1) throw fail()
  if (typeof value.manifestDigest !== 'string' || !/^[0-9a-f]{64}$/.test(value.manifestDigest) || !strings(value.seeds) || !strings(value.sampleIds)) throw fail()
  const distinct = (items: unknown[]) => new Set(items).size === items.length
  if (!(value.seeds as string[]).every((item) => item.trim()) || !distinct(value.sampleIds as string[])) throw fail()
  if (!Array.isArray(value.audit) || !value.audit.every((item) => isObject(item) && onlyKeys(item, ['id', 'result', 'at'])
    && typeof item.id === 'string' && item.id !== '' && isTimestamp(item.at) && ['pass', 'minor', 'critical'].includes(item.result as string))
    || !distinct(value.audit.map((item) => (item as { id: string }).id))) throw fail()
  const approval = value.approval
  if (approval !== null && !(isObject(approval) && onlyKeys(approval, ['at', 'expiresAt', 'by', 'authority']) && approval.authority === 'owner'
    && isTimestamp(approval.at) && typeof approval.expiresAt === 'string' && isDay(approval.expiresAt) && typeof approval.by === 'string' && approval.by.trim() !== ''
    // Nothing can be approved before the rows were checked.
    && (value.audit as { at: string }[]).every((item) => Date.parse(item.at) <= Date.parse(approval.at as string)))) throw fail()
  return value as unknown as import('./v2/types.ts').BatchDecision
}
