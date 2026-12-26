import { useSyncExternalStore } from 'react'

// Private review only: should the public pages show approved records, or also the proposals?
const KEY = 'genocyclopedia.staging.proposed'
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } }
const read = () => window.sessionStorage.getItem(KEY) !== 'no'

export const useShowProposed = () => useSyncExternalStore(subscribe, read, () => true)
export function setShowProposed(value: boolean) {
  window.sessionStorage.setItem(KEY, value ? 'yes' : 'no')
  listeners.forEach((listener) => listener())
}
