// Finds candidate duplicates. It never merges: people decide, through duplicate-decisions.json.
import type { HistoricalRecord } from '../lib/types.ts'
import { matchKey } from '../normalizers/bengali.ts'

export type DuplicateLevel = 'exact' | 'probable' | 'uncertain'
export interface DuplicatePair { a: string; b: string; level: DuplicateLevel; reasons: string[]; conflicts: string[] }
export interface Decision { a: string; b: string; decision: 'same' | 'distinct'; note: string }

const COMPARED = ['fatherName', 'motherName', 'district', 'upazila', 'village', 'birthDate', 'deathDate'] as const

function editDistanceAtMost(a: string, b: string, limit: number): boolean {
  if (Math.abs(a.length - b.length) > limit) return false
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    if (Math.min(...current) > limit) return false
    previous = current
  }
  return previous[b.length] <= limit
}

export function compareRecords(a: HistoricalRecord, b: HistoricalRecord): DuplicatePair | null {
  const scripts = (['nameBn', 'nameEn'] as const).filter((field) => a[field] && b[field])
  const sameName = scripts.some((field) => matchKey(a[field]) && matchKey(a[field]) === matchKey(b[field]))
  const closeName = !sameName && scripts.some((field) => {
    const left = matchKey(a[field])
    const right = matchKey(b[field])
    return Math.min(left.length, right.length) >= 6 && editDistanceAtMost(left, right, Math.min(left.length, right.length) >= 12 ? 2 : 1)
  })
  if (!sameName && !closeName) return null

  const agrees = (field: (typeof COMPARED)[number]) => Boolean(a[field] && b[field] && matchKey(a[field]) === matchKey(b[field]))
  const conflicts = COMPARED.filter((field) => a[field] && b[field] && !agrees(field))
  const agreements = COMPARED.filter(agrees)
  const reasons = [sameName ? 'same name after normalization' : 'similar name', ...agreements.map((field) => `same ${field}`)]
  const identicalSpelling = scripts.some((field) => a[field] === b[field])

  let level: DuplicateLevel = 'uncertain'
  if (!conflicts.length && identicalSpelling && agrees('fatherName') && agrees('district')) level = 'exact'
  else if (!conflicts.includes('fatherName') && (agrees('fatherName') || (sameName && agrees('village')) || (sameName && agrees('upazila')))) level = 'probable'
  else if (closeName && !agreements.length) return null
  return { a: a.sourceRecordId, b: b.sourceRecordId, level, reasons, conflicts }
}

/** Compares only records that share a name or a (district, name word) block, so large sets stay fast. */
export function findDuplicates(records: HistoricalRecord[]): DuplicatePair[] {
  const blocks = new Map<string, HistoricalRecord[]>()
  for (const record of records) {
    const keys = new Set<string>()
    for (const name of [record.nameBn, record.nameEn]) {
      const key = matchKey(name)
      if (!key) continue
      keys.add(`name:${key}`)
      for (const word of key.split(' ')) if (word.length >= 3) keys.add(`word:${matchKey(record.district)}:${word}`)
    }
    for (const key of keys) {
      const block = blocks.get(key)
      if (block) block.push(record)
      else blocks.set(key, [record])
    }
  }
  const pairs = new Map<string, DuplicatePair>()
  for (const block of blocks.values()) {
    for (let i = 0; i < block.length; i += 1) {
      for (let j = i + 1; j < block.length; j += 1) {
        const [a, b] = block[i].sourceRecordId < block[j].sourceRecordId ? [block[i], block[j]] : [block[j], block[i]]
        const id = `${a.sourceRecordId}|${b.sourceRecordId}`
        if (pairs.has(id)) continue
        const pair = compareRecords(a, b)
        if (pair) pairs.set(id, pair)
      }
    }
  }
  return [...pairs.values()]
}

const pairKey = (a: string, b: string) => [a, b].sort().join('|')

/**
 * Applies human decisions. "same" folds the second record's evidence into the first (conflicting
 * values stay in that evidence). Unresolved exact and probable pairs are held back.
 */
export function applyDecisions(records: HistoricalRecord[], pairs: DuplicatePair[], decisions: Decision[]) {
  const byId = new Map(records.map((record) => [record.sourceRecordId, record]))
  const mergedInto = new Map<string, string>()
  const resolve = (id: string): string => mergedInto.has(id) ? resolve(mergedInto.get(id)!) : id
  for (const { a, b, decision } of decisions) {
    if (decision !== 'same') continue
    const target = byId.get(resolve(a))
    const extra = byId.get(resolve(b))
    if (!target || !extra || target === extra) continue
    // Each citation keeps its own source cells, so conflicting values survive the merge.
    const evidence = [target, extra].flatMap((record) => record.evidence.map((item) => ({ ...item, original: item.original ?? record.original })))
    byId.set(target.sourceRecordId, { ...target, evidence })
    byId.delete(extra.sourceRecordId)
    mergedInto.set(extra.sourceRecordId, target.sourceRecordId)
  }
  const decided = new Set(decisions.map(({ a, b }) => pairKey(a, b)))
  const held = new Set<string>()
  for (const pair of pairs) {
    if (pair.level === 'uncertain' || decided.has(pairKey(pair.a, pair.b))) continue
    held.add(resolve(pair.a))
    held.add(resolve(pair.b))
  }
  return { records: [...byId.values()], held }
}

/** Groups linked by exact or probable pairs count once. */
export function probableUniqueCount(records: HistoricalRecord[], pairs: DuplicatePair[]): number {
  const parent = new Map(records.map((record) => [record.sourceRecordId, record.sourceRecordId]))
  const root = (id: string): string => parent.get(id) === id ? id : root(parent.get(id)!)
  for (const pair of pairs) if (pair.level !== 'uncertain') parent.set(root(pair.a), root(pair.b))
  return new Set(records.map((record) => root(record.sourceRecordId))).size
}

/** One identity to compare in the batch pathway: proposed, published, staged or historical. */
export interface Identity { id: string; cohort: string; names: string[]; fatherName?: string | null; district?: string | null; locator?: string | null; content?: string
  /** The one registry entry an identity consists of, or the entry a proposed row already is. */
  selfKey?: string }
export interface IdentityDecision { a: string; b: string; decision: 'same' | 'distinct'; by: 'owner' | 'automated' }

const squash = (name: string) => matchKey(name).replace(/\./g, '').replace(/ /g, '')

/**
 * Which proposed candidates must be held. Nothing is merged. A similar name is enough to hold, never
 * to merge; only the owner's decision that two people are distinct releases the hold.
 */
export function holdDuplicates(proposed: Identity[], others: Identity[], decisions: IdentityDecision[]) {
  const held = new Map<string, string>()
  const repeated = new Set<string>()
  const distinct = new Set(decisions.filter((item) => item.decision === 'distinct' && item.by === 'owner').map(({ a, b }) => pairKey(a, b)))
  const same = decisions.filter((item) => item.decision === 'same')
  const parent = new Map<string, string>()
  const root = (id: string): string => parent.has(id) ? root(parent.get(id)!) : id
  for (const { a, b } of same) if (root(a) !== root(b)) parent.set(root(b), root(a))
  for (const { a, b, decision } of decisions) if (decision === 'distinct' && root(a) === root(b)) { held.set(a, 'conflicting decisions'); held.set(b, 'conflicting decisions') }
  const names = (item: Identity) => item.names.map(squash).filter(Boolean)
  proposed.forEach((item, index) => {
    for (const other of [...proposed.slice(index + 1), ...others]) {
      const match = names(item).some((a) => names(other).some((b) => a === b || (Math.min(a.length, b.length) >= 6 && editDistanceAtMost(a, b, 1))))
      // A registry identity made of exactly this row is the row itself, not another person.
      if (match && item.selfKey && other.cohort === 'registry' && other.selfKey === item.selfKey) continue
      // The same row of the same source, imported again with the same content, is one import.
      if (item.locator && item.locator === other.locator) {
        if (item.content === other.content && other.cohort === item.cohort) { repeated.add(other.id); continue }
        held.set(item.id, 'same source row'); held.set(other.id, 'same source row'); continue
      }
      const decided = same.some(({ a, b }) => pairKey(a, b) === pairKey(item.id, other.id))
      if (decided || (match && !distinct.has(pairKey(item.id, other.id)))) { held.set(item.id, decided ? 'decided same' : 'possible same person'); held.set(other.id, 'possible same person') }
    }
  })
  return { held: new Set(proposed.filter((item) => held.has(item.id)).map((item) => item.id)), repeated: new Set([...repeated]) }
}
