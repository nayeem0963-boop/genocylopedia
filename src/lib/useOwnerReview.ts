import { useCallback, useSyncExternalStore } from 'react'
import { emptyReview, parseBatchDecision, parseReview, type OwnerReview } from './ownerReview'
import type { BatchDecision } from './v2/types'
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

export function useOwnerReview() {
  const review = useSyncExternalStore(subscribe, read)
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
