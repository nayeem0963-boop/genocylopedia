import { useCallback, useSyncExternalStore } from 'react'
import { emptyReview, parseReview, type OwnerReview } from './ownerReview'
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
