import { useSyncExternalStore } from 'react'

const prefix = 'dalamanway:booking-viewed:'
const fallback = new Set<number>()
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach(listener => listener())
}

function onStorage(event: StorageEvent) {
  if (event.key === null || event.key.startsWith(prefix)) notify()
}

function subscribe(listener: () => void) {
  if (!listeners.size) window.addEventListener('storage', onStorage)
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (!listeners.size) window.removeEventListener('storage', onStorage)
  }
}

function isViewed(id: number) {
  if (fallback.has(id)) return true
  try { return window.localStorage.getItem(`${prefix}${id}`) === '1' } catch { return false }
}

export function markBookingViewed(id: number) {
  if (!Number.isSafeInteger(id) || id < 1 || isViewed(id)) return
  // Store only the ID and a flag. Independent keys avoid overwriting a different
  // booking opened from another tab at the same time.
  try { window.localStorage.setItem(`${prefix}${id}`, '1') } catch { fallback.add(id) }
  notify()
}

export function useBookingViewed(id: number) {
  return useSyncExternalStore(subscribe, () => isViewed(id), () => false)
}
