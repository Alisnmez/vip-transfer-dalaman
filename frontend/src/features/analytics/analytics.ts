/**
 * Minimal privacy-first GA4 integration.
 * Analytics stays disabled until the visitor explicitly opts in.
 * Events are allowlisted: no booking IDs, customer details, routes or free text.
 */
export type AnalyticsEvent = 'booking_started' | 'booking_transfer_engaged' | 'booking_transfer_invalid' | 'booking_passenger_invalid' | 'booking_passenger_step' | 'booking_request_submitted' | 'whatsapp_click'
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }

const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID ?? ''
const validId = /^G-[A-Z0-9]+$/.test(measurementId)
const consentKey = 'vip-analytics-consent'
let initialized = false

export function analyticsConsent(): boolean {
  try { return localStorage.getItem(consentKey) === 'granted' } catch { return false }
}

export function initializeAnalytics(): void {
  if (initialized || !validId || !analyticsConsent()) return
  initialized = true
  const analyticsWindow = window as AnalyticsWindow
  analyticsWindow.dataLayer = analyticsWindow.dataLayer ?? []
  // GA expects the arguments object, not an array, in its dataLayer queue.
  // eslint-disable-next-line prefer-rest-params
  analyticsWindow.gtag = function () { analyticsWindow.dataLayer?.push(arguments) }
  analyticsWindow.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  analyticsWindow.gtag('js', new Date())
  analyticsWindow.gtag('config', measurementId, { send_page_view: false, anonymize_ip: true })
  const script = document.createElement('script')
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  document.head.appendChild(script)
}

export function setAnalyticsConsent(allowed: boolean): void {
  const previouslyAllowed = analyticsConsent()
  try { localStorage.setItem(consentKey, allowed ? 'granted' : 'denied') } catch { /* Analytics remains optional. */ }
  if (!validId) return
  const disableKey = `ga-disable-${measurementId}`
  Reflect.set(window, disableKey, !allowed)
  if (initialized) (window as AnalyticsWindow).gtag?.('consent', 'update', { analytics_storage: allowed ? 'granted' : 'denied' })
  if (allowed) {
    initializeAnalytics()
    // The router may have visited this page before consent. Never replay private paths.
    const pathname = window.location?.pathname
    if (!previouslyAllowed && typeof pathname === 'string') trackPublicPage(pathname)
    return
  }
  const host = window.location?.hostname ?? ''
  const domains = host.split('.').map((_, index, parts) => parts.slice(index).join('.'))
  for (const item of (document.cookie ?? '').split(';')) {
    const name = item.split('=')[0].trim()
    if (name !== '_ga' && name !== `_ga_${measurementId.slice(2)}`) continue
    const expired = `${name}=; Max-Age=0; Path=/`
    document.cookie = expired
    for (const domain of domains) {
      if (domain.includes('.')) document.cookie = `${expired}; Domain=${domain}`
    }
  }
}

export function trackAnalyticsEvent(event: AnalyticsEvent): boolean {
  if (!analyticsConsent() || !validId) return false
  initializeAnalytics()
  ;(window as AnalyticsWindow).gtag?.('event', event)
  return true
}

// Public pages that are safe to report. Booking, admin and customer pages never match.
const trackedPublicPaths = ['/', '/routes', '/vehicles', '/services', '/contact', '/faq', '/reviews', '/guides', '/booking-policy']
const trackedPublicPattern = /^\/(?:(?:de|ru)\/)?routes\/(?:marmaris|fethiye|oludeniz|gocek|icmeler|dalyan|sarigerme|kalkan|kas)$|^\/guides\/[a-z0-9-]+$/
export function trackPublicPage(pathname: string): void {
  if (!analyticsConsent() || !validId) return
  const path = pathname.replace(/\/$/, '') || '/'
  const publicPath = path.replace(/^\/tr(?=\/|$)/, '') || '/'
  if (!trackedPublicPaths.includes(publicPath) && !trackedPublicPattern.test(publicPath)) return
  initializeAnalytics()
  ;(window as AnalyticsWindow).gtag?.('event', 'page_view', { page_path: path })
}
