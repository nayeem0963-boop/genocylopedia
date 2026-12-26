import { useCallback, useSyncExternalStore } from 'react'
import { emptyReview, parseBatchDecision, parseReview, type OwnerReview } from './ownerReview'
import { alreadyRecorded, newEvent } from './v2/history'
import type { BatchDecision, HistoryEvent, Manifest } from './v2/types'
import { isSyntheticPilot } from './historicalPreview'

const KEY = `genocyclopedia.owner-review.${isSyntheticPilot ? 'synthetic' : 'real'}`
const listeners = new Set<() => void>()
let cache: { raw: string | null; value: OwnerReview } = { raw: null, value: emptyReview() }

function read(): OwnerReview {
  const raw = window.localStorage.getItem(KEY)
  if (raw !== cache.raw) {
    let value = emptyReview()
    try { if (raw) value = parseReview(raw) } catch (error) { console.error('Saved review decisions could not be read.', error) }
    cache = { raw, value }
  }
  return cache.value
}

const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }

/** For rendering outside a browser, where there are no decisions. */
let blank: OwnerReview | undefined
const serverReview = () => blank ??= emptyReview()

export function useOwnerReview() {
  const review = useSyncExternalStore(subscribe, read, serverReview)
  const update = useCallback((change: (next: OwnerReview) => void) => {
    const next = structuredClone(read())
    change(next)
    window.localStorage.setItem(KEY, JSON.stringify(next))
    listeners.forEach((listener) => listener())
  }, [])
  return { review, update }
}

const BATCH_KEY = `genocyclopedia.v2-decision.${isSyntheticPilot ? 'synthetic' : 'real'}`
let batchCache: { raw: string | null; value: Record<string, BatchDecision> } = { raw: null, value: {} }

function readBatches(): Record<string, BatchDecision> {
  const raw = window.localStorage.getItem(BATCH_KEY)
  if (raw !== batchCache.raw) {
    let value: Record<string, BatchDecision> = {}
    try {
      if (raw) value = Object.fromEntries(Object.values(JSON.parse(raw) as Record<string, unknown>).map((item) => parseBatchDecision(JSON.stringify(item))).map((item) => [item.manifestDigest, item]))
    } catch (error) { console.error('Saved batch decisions could not be read.', error) }
    batchCache = { raw, value }
  }
  return batchCache.value
}

/** Decisions are kept per manifest, so a failed audit is not forgotten when the inputs change and change back. */
export function useBatchDecision(manifestDigest: string) {
  const all = useSyncExternalStore(subscribe, readBatches)
  const save = useCallback((next: BatchDecision) => {
    window.localStorage.setItem(BATCH_KEY, JSON.stringify({ ...readBatches(), [next.manifestDigest]: next }))
    listeners.forEach((listener) => listener())
  }, [])
  return { decision: all[manifestDigest] ?? null, save }
}

const HISTORY_KEY = 'genocyclopedia.v2.history'
const CALIBRATION_KEY = 'genocyclopedia.v2.calibration'
const parsed = new Map<string, { text: string; value: unknown }>()
function stored<T>(key: string, empty: T): T {
  const text = window.localStorage.getItem(key)
  if (!text) return empty
  if (parsed.get(key)?.text !== text) parsed.set(key, { text, value: JSON.parse(text) })
  return parsed.get(key)!.value as T
}
const keep = (key: string, value: unknown) => { window.localStorage.setItem(key, JSON.stringify(value)); listeners.forEach((listener) => listener()) }

const NO_HISTORY: HistoryEvent[] = []
export const readHistory = () => stored<HistoryEvent[]>(HISTORY_KEY, NO_HISTORY)
/** Lines are only added. Nothing here removes one. */
export async function addHistory(manifest: Manifest, type: HistoryEvent['type'], seed: string, failedIds: string[]) {
  const chain = readHistory()
  const event = await newEvent(chain, manifest, type, seed, failedIds, new Date().toISOString())
  if (!alreadyRecorded(readHistory(), event)) keep(HISTORY_KEY, [...readHistory(), event])
}
export const useBatchHistory = () => useSyncExternalStore(subscribe, readHistory, () => NO_HISTORY)

export interface CalibrationSheet { seed: string; results: Record<string, 'pass' | 'minor' | 'critical'>; signedBy: string; signedAt: string }
const NO_SHEETS: Record<string, CalibrationSheet> = {}
const readSheets = () => stored<Record<string, CalibrationSheet>>(CALIBRATION_KEY, NO_SHEETS)
export function useCalibrationSheets() {
  const sheets = useSyncExternalStore(subscribe, readSheets, () => NO_SHEETS)
  const save = useCallback((key: string, sheet: CalibrationSheet) => keep(CALIBRATION_KEY, { ...readSheets(), [key]: sheet }), [])
  return { sheets, save }
}
