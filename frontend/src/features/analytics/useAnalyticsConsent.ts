import { useSyncExternalStore } from 'react'
import { analyticsConsent, subscribeAnalyticsConsent } from './analytics'

export function useAnalyticsConsent(): boolean {
  return useSyncExternalStore(subscribeAnalyticsConsent, analyticsConsent, () => false)
}
