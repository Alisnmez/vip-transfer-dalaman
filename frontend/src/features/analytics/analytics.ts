/**
 * Optional, first-party funnel instrumentation. Only bounded event names, safe
 * public paths and a coarse traffic category are passed to GA. Booking flow
 * tokens are used locally for deduplication and are never event parameters.
 */
export type AnalyticsEvent = 'booking_started' | 'booking_transfer_engaged' | 'booking_transfer_invalid' | 'booking_passenger_invalid' | 'booking_passenger_step' | 'booking_review_step' | 'booking_submit_attempted' | 'booking_submit_failed' | 'booking_request_submitted' | 'booking_route_selected' | 'booking_vehicle_selected' | 'booking_fare_viewed' | 'whatsapp_click'
type BookingEvent = Exclude<AnalyticsEvent, 'whatsapp_click'>
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
type Traffic = 'google_paid' | 'unattributed'
const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID ?? ''
const validId = /^G-[A-Z0-9]+$/.test(measurementId)
const consentKey = 'vip-analytics-consent'
const fixtureId = 'G-DWFIXTURE1'
const flowPrefix = 'vip-analytics-flow:'
const sourceKey = 'vip-analytics-source'
const listeners = new Set<() => void>()
const campaignKey = 'vip-analytics-category'
const campaigns = new Map([
  ['dw-uk-dlm-exact-pilot', 'uk_exact'], ['dw-uk-dlm-generic-pilot', 'uk_generic'],
  ['dw-de-dlm-pilot', 'de'], ['dw-tr-dlm-pilot', 'tr'],
])
const categories = new Set(campaigns.values())
const category = (value: unknown) => typeof value === 'string' && categories.has(value) ? value : undefined
type Attribution = { source: Traffic; campaign?: string }
const memory = new Map<string, Attribution & { seen: Set<BookingEvent> }>()
const bookingEvents: BookingEvent[] = ['booking_started', 'booking_transfer_engaged', 'booking_transfer_invalid', 'booking_passenger_invalid', 'booking_passenger_step', 'booking_review_step', 'booking_submit_attempted', 'booking_submit_failed', 'booking_request_submitted', 'booking_route_selected', 'booking_vehicle_selected', 'booking_fare_viewed']
let initialized = false
let deniedInPage = false
let lastPage: string | null = null
let traffic: Traffic = 'unattributed'
let campaign: string | undefined

function allowedHost(): boolean {
  const host = window.location?.hostname
  return validId && (measurementId === fixtureId
    ? host === 'localhost' || host === '127.0.0.1'
    : host === 'dalamanway.com' || host === 'www.dalamanway.com')
}
export function analyticsConsent(): boolean {
  try { return !deniedInPage && localStorage.getItem(consentKey) === 'granted' } catch { return false }
}
export function subscribeAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function canMeasure(): boolean {
  return allowedHost() && analyticsConsent()
}
const trackedPublicPaths = ['/', '/routes', '/vehicles', '/services', '/contact', '/faq', '/reviews', '/guides', '/booking-policy', '/booking']
const trackedPublicPattern = /^\/(?:(?:de|ru)\/)?routes\/(?:marmaris|fethiye|oludeniz|gocek|icmeler|dalyan|sarigerme|kalkan|kas)$|^\/guides\/[a-z0-9-]+$/
function safePath(pathname: string): string | null {
  const path = pathname.replace(/\/$/, '') || '/'
  if (path === '/de/booking') return path
  const publicPath = path.replace(/^\/tr(?=\/|$)/, '') || '/'
  return trackedPublicPaths.includes(publicPath) || trackedPublicPattern.test(publicPath) ? path : null
}
function pageParams(path: string) {
  return { page_path: path, page_location: 'https://dalamanway.com' + path, page_referrer: '', page_title: 'DalamanWay' }
}
function clearTraffic(): void {
  traffic = 'unattributed'
  campaign = undefined
  try {
    sessionStorage.removeItem(sourceKey)
    sessionStorage.removeItem(campaignKey)
  } catch { /* Optional storage. */ }
}
// An allowlisted UTM pair is a coarse source hint, not proof of an Ads click.
// Never retrieve or store gclid, gbraid, wbraid, campaign strings or raw URLs.
function readTraffic(): Attribution {
  if (!canMeasure()) return { source: 'unattributed' }
  try {
    if (sessionStorage.getItem(sourceKey) === 'google_paid') {
      traffic = 'google_paid'
      campaign = category(sessionStorage.getItem(campaignKey))
    }
  } catch { /* Optional storage. */ }
  if (safePath(window.location?.pathname ?? '')) {
    const params = new URLSearchParams(window.location?.search ?? '')
    if (params.getAll('utm_source').length === 1 && params.get('utm_source') === 'google' &&
        params.getAll('utm_medium').length === 1 && params.get('utm_medium') === 'cpc') {
      traffic = 'google_paid'
      const tags = params.getAll('utm_campaign')
      campaign = tags.length === 1 ? campaigns.get(tags[0]) : undefined
      try {
        sessionStorage.setItem(sourceKey, traffic)
        sessionStorage.removeItem(campaignKey)
        if (campaign) sessionStorage.setItem(campaignKey, campaign)
      } catch { /* Optional storage. */ }
    } else if (params.has('utm_source') || params.has('utm_medium') || params.has('utm_campaign')) {
      // A new tagged entry supersedes the tab's source. Existing flows keep their own snapshot.
      clearTraffic()
    }
  }
  return { source: traffic, campaign }
}
function parameters({ source, campaign }: Attribution) {
  return { dw_traffic_source: source, ...(source === 'google_paid' && category(campaign) ? { dw_campaign: campaign } : {}) }
}

export function initializeAnalytics(): void {
  if (initialized || !canMeasure()) return
  const analyticsWindow = window as AnalyticsWindow
  try {
    installAnalytics(analyticsWindow)
    initialized = true
  } catch {
    // A blocked tag or a read-only data layer must not prevent a booking.
  }
}

function installAnalytics(analyticsWindow: AnalyticsWindow) {
  analyticsWindow.dataLayer = analyticsWindow.dataLayer ?? []
  // GA expects the arguments object, not an array, in its dataLayer queue.
  // eslint-disable-next-line prefer-rest-params
  analyticsWindow.gtag = function () { analyticsWindow.dataLayer?.push(arguments) }
  analyticsWindow.gtag('consent', 'default', { analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied' })
  analyticsWindow.gtag('set', 'ads_data_redaction', true)
  analyticsWindow.gtag('set', 'url_passthrough', false)
  analyticsWindow.gtag('js', new Date())
  analyticsWindow.gtag('config', measurementId, {
    send_page_view: false, anonymize_ip: true, allow_google_signals: false,
    allow_ad_personalization_signals: false, ...pageParams('/'),
  })
  const script = document.createElement('script')
  script.async = true
  script.referrerPolicy = 'no-referrer'
  script.src = `https://www.googletagmanager.com/gtag/js?id=${measurementId}`
  document.head.appendChild(script)
}

function sendToTag(...args: unknown[]): boolean {
  try {
    const gtag = (window as AnalyticsWindow).gtag
    if (!initialized || !gtag) return false
    gtag(...args)
    return true
  } catch {
    // Do not block checkout or mark a failed event as sent.
    return false
  }
}

export function setAnalyticsConsent(allowed: boolean): void {
  const previouslyAllowed = analyticsConsent()
  deniedInPage = !allowed
  try { localStorage.setItem(consentKey, allowed ? 'granted' : 'denied') } catch { /* Analytics remains optional. */ }
  if (allowedHost()) {
    Reflect.set(window, `ga-disable-${measurementId}`, !allowed)
    if (initialized) sendToTag('consent', 'update', { analytics_storage: allowed ? 'granted' : 'denied' })
    if (allowed) {
      initializeAnalytics()
      // Report only the CURRENT safe public opening, never historical private steps.
      if (!previouslyAllowed) trackPublicPage(window.location?.pathname ?? '')
    } else {
      lastPage = null
      memory.clear()
      clearTraffic()
      try {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const key = sessionStorage.key(i)
          if (key?.startsWith(flowPrefix)) sessionStorage.removeItem(key)
        }
      } catch { /* Optional storage. */ }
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
  }
  for (const listener of listeners) listener()
}

export function trackAnalyticsEvent(event: AnalyticsEvent): boolean {
  return emitEvent(event, readTraffic())
}
function emitEvent(event: AnalyticsEvent, attribution: Attribution): boolean {
  if (!canMeasure() || (event !== 'whatsapp_click' && !bookingEvents.includes(event))) return false
  initializeAnalytics()
  return sendToTag('event', event, { ...pageParams(event === 'whatsapp_click' ? safePath(window.location?.pathname ?? '') ?? '/' : '/booking'), ...parameters(attribution) })
}

export function trackBookingStage(event: BookingEvent, flow: string | null): boolean {
  if (!canMeasure() || !flow || !/^[a-f0-9-]{36}$/.test(flow) || !bookingEvents.includes(event)) return false
  const key = flowPrefix + flow
  let state = memory.get(key)
  if (!state) {
    state = { seen: new Set<BookingEvent>(), ...readTraffic() }
    try {
      const previous = JSON.parse(sessionStorage.getItem(key) ?? 'null')
      if (previous && Array.isArray(previous.seen)) {
        for (const name of previous.seen) if (bookingEvents.includes(name)) state.seen.add(name)
        state.source = previous.source === 'google_paid' ? 'google_paid' : 'unattributed'
        state.campaign = state.source === 'google_paid' ? category(previous.campaign) : undefined
      }
    } catch { /* In-memory fallback. */ }
    memory.set(key, state)
  }
  if (state.seen.has(event)) return false
  if (!emitEvent(event, state)) return false
  state.seen.add(event)
  try { sessionStorage.setItem(key, JSON.stringify({ seen: [...state.seen], source: state.source, campaign: state.campaign })) } catch { /* In-memory fallback. */ }
  return true
}

// Only the public opening of booking is measured as a page view. Private
// passenger, confirmation, lookup and admin URLs are never passed to GA.
export function trackPublicPage(pathname: string): void {
  if (!canMeasure()) return
  const path = safePath(pathname)
  if (!path) { lastPage = null; return }
  // Query tags can change on the same public path without a second page view.
  const attribution = readTraffic()
  if (lastPage === path) return
  initializeAnalytics()
  if (sendToTag('event', 'page_view', { ...pageParams(path), ...parameters(attribution) })) lastPage = path
}
