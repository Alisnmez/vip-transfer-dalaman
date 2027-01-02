/**
 * Optional, first-party funnel instrumentation. Only bounded event names, safe
 * public paths, categories and an optional confirmed GBP quote go to GA. Booking flow
 * tokens are used locally for deduplication and are never event parameters.
 */
const bookingEvents = [
  'booking_started', 'booking_transfer_engaged', 'booking_transfer_invalid', 'booking_passenger_invalid',
  'booking_passenger_step', 'booking_review_step', 'booking_submit_attempted', 'booking_submit_failed',
  'booking_request_submitted', 'booking_route_selected', 'booking_vehicle_selected', 'booking_fare_viewed',
  'booking_date_entered', 'booking_time_entered', 'booking_transfer_continue',
  'booking_date_clicked', 'booking_time_clicked',
  'booking_return_date_entered', 'booking_return_time_entered', 'booking_schedule_ready',
] as const
type BookingEvent = typeof bookingEvents[number]
export type AnalyticsEvent = BookingEvent | 'whatsapp_click'
const blockers = [
  'capacity', 'route', 'pickup_date', 'pickup_time', 'return_date', 'return_time', 'schedule',
  'price_loading', 'price_error', 'fare', 'selection', 'flight', 'storage',
] as const
export type TransferBlocker = typeof blockers[number]
type AnalyticsWindow = Window & { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void }
type Traffic = 'google_paid' | 'unattributed'
const measurementId = import.meta.env.VITE_GA_MEASUREMENT_ID ?? ''
const validId = /^G-[A-Z0-9]+$/.test(measurementId)
const consentKey = 'vip-analytics-consent'
// A single saved choice prevents legacy analytics-only permission from being
// combined with an old or partially written advertising preference.
const analyticsAndAds = 'analytics-and-ad-measurement-v1'
const fixtureId = 'G-DWFIXTURE1'
const flowPrefix = 'vip-analytics-flow:'
const sourceKey = 'vip-analytics-source'
const listeners = new Set<() => void>()
const campaignKey = 'vip-analytics-category'
const campaigns = new Map([
  ['dw-uk-dlm-exact-pilot', 'uk_exact'], ['dw-uk-dlm-generic-pilot', 'uk_generic'],
  ['dw-de-dlm-pilot', 'de'], ['dw-tr-dlm-pilot', 'tr'],
  ['dw-uk-dlm-routes-27', 'uk_dlm_routes_27'], ['dw-uk-ayt-routes-27', 'uk_ayt_routes_27'],
  ['dw-uk-bjv-routes-27', 'uk_bjv_routes_27'], ['dw-de-dlm-routes-27', 'de_dlm_routes_27'],
  ['dw-de-ayt-routes-27', 'de_ayt_routes_27'], ['dw-tr-dlm-routes-27', 'tr_dlm_routes_27'],
  ['dw-tr-ayt-routes-27', 'tr_ayt_routes_27'], ['dw-tr-bjv-routes-27', 'tr_bjv_routes_27'],
])
const ukGeneral = 'uk_dlm_general_27'
const categories = new Set([...campaigns.values(), ukGeneral])
const category = (value: unknown) => typeof value === 'string' && categories.has(value) ? value : undefined
type Attribution = { source: Traffic; campaign?: string }
const memory = new Map<string, Attribution & { seen: Set<BookingEvent> }>()
let initialized = false
let storageFailed = false
let lastPage: string | null = null
let traffic: Traffic = 'unattributed'
let campaign: string | undefined

function allowedHost(): boolean {
  const host = window.location?.hostname
  return validId && (measurementId === fixtureId
    ? host === 'localhost' || host === '127.0.0.1'
    : host === 'dalamanway.com' || host === 'www.dalamanway.com')
}
export function savedAnalyticsChoice(): 'analytics' | 'both' | 'denied' | null {
  if (storageFailed) return 'denied'
  try {
    const value = localStorage.getItem(consentKey)
    if (value === analyticsAndAds) return 'both'
    if (value === 'granted') return 'analytics'
    return value === 'denied' ? 'denied' : null
  } catch { return 'denied' }
}
export function analyticsConsent(): boolean {
  const choice = savedAnalyticsChoice()
  return choice === 'analytics' || choice === 'both'
}
function consentSignals(analytics: boolean, ads: boolean) {
  return {
    analytics_storage: analytics ? 'granted' : 'denied',
    ad_storage: analytics && ads ? 'granted' : 'denied',
    ad_user_data: analytics && ads ? 'granted' : 'denied',
    ad_personalization: 'denied',
  }
}
export function subscribeAnalyticsConsent(listener: () => void): () => void {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
function canMeasure(): boolean {
  return allowedHost() && analyticsConsent()
}
const trackedPublicPaths = ['/', '/routes', '/vehicles', '/services', '/about', '/contact', '/faq', '/reviews', '/guides', '/booking-policy', '/booking']
const trackedPublicPattern = /^\/(?:(?:de|ru)\/)?routes\/(?:marmaris|fethiye|oludeniz|gocek|icmeler|dalyan|sarigerme|kalkan|kas)$|^\/guides\/[a-z0-9-]+$/
function safePath(pathname: string): string | null {
  if (!pathname || pathname.startsWith('//')) return null
  const path = pathname.replace(/\/$/, '') || '/'
  if (path === '/de/booking') return path
  const publicPath = path.replace(/^\/tr(?=\/|$)/, '') || '/'
  return trackedPublicPaths.includes(publicPath) || trackedPublicPattern.test(publicPath) ? path : null
}
// Private checkout steps share one public label for tag configuration and
// contact events. Never invent a home visit or report a private page view.
function measurementPath(): string | null {
  const path = window.location.pathname
  return /^\/booking\/(?:passenger|confirmation)\/?$/.test(path) ? '/booking' : safePath(path)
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
// Never extract click IDs or persist raw URLs or campaign strings.
function googleCpc(params: URLSearchParams) {
  return params.getAll('utm_source').length === 1 && params.get('utm_source') === 'google' &&
    params.getAll('utm_medium').length === 1 && params.get('utm_medium') === 'cpc'
}

// First explicit opt-in only. Look at this document's public landing after consent,
// never the browser history, a referrer, or a previous document. Do not replay a view.
function firstGermanBookingCampaign(): string | undefined {
  if (window.location.pathname !== '/de/booking' || window.history?.state?.idx !== 1) return
  const current = new URLSearchParams(window.location.search)
  if (current.getAll('destination').length !== 1 || Array.from(current.keys()).some(key => key !== 'destination')) return
  const entry = window.performance?.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
  if (entry?.type !== 'navigate') return
  const landing = new URL(entry.name)
  if (landing.origin !== window.location.origin || !googleCpc(landing.searchParams)) return
  const targets: Record<string, string> = {
    '/de/routes/marmaris': 'Marmaris(Any Hotel)',
    '/de/routes/fethiye': 'Fethiye City Center(Any Hotel)',
  }
  if (targets[landing.pathname] !== current.get('destination')) return
  const labels = landing.searchParams.getAll('utm_campaign')
  const group = labels.length === 1 ? campaigns.get(labels[0]) : undefined
  if (group === 'de' || group === 'de_dlm_routes_27') return group
}

// The January UK General campaign reuses the pilot's UTM label. Compare
// only its public campaign number after consent. Never store or send the ID.
function paidCampaign(params: URLSearchParams) {
  const tags = params.getAll('utm_campaign')
  const group = tags.length === 1 ? campaigns.get(tags[0]) : undefined
  if (group !== 'uk_generic') return group
  const ids = params.getAll('utm_id')
  if (ids.length === 0) return group
  if (ids.length !== 1) return
  if (ids[0] === '24689038229') return ukGeneral
  if (ids[0] === '24664897416') return group
}

function rememberPaid(group?: string) {
  traffic = 'google_paid'
  campaign = group
  try {
    sessionStorage.setItem(sourceKey, traffic)
    sessionStorage.removeItem(campaignKey)
    if (campaign) sessionStorage.setItem(campaignKey, campaign)
  } catch { /* Optional storage. */ }
}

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
    if (googleCpc(params)) {
      rememberPaid(paidCampaign(params))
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
  const path = measurementPath()
  if (!path) return
  const analyticsWindow = window as AnalyticsWindow
  try {
    installAnalytics(analyticsWindow, path)
    initialized = true
  } catch {
    // A blocked tag or a read-only data layer must not prevent a booking.
  }
}

function installAnalytics(analyticsWindow: AnalyticsWindow, path: string) {
  analyticsWindow.dataLayer = analyticsWindow.dataLayer ?? []
  // GA expects the arguments object, not an array, in its dataLayer queue.
  // eslint-disable-next-line prefer-rest-params
  analyticsWindow.gtag = function () { analyticsWindow.dataLayer?.push(arguments) }
  analyticsWindow.gtag('consent', 'default', consentSignals(false, false))
  const ads = savedAnalyticsChoice() === 'both'
  analyticsWindow.gtag('consent', 'update', consentSignals(true, ads))
  analyticsWindow.gtag('set', 'ads_data_redaction', !ads)
  analyticsWindow.gtag('set', 'url_passthrough', false)
  analyticsWindow.gtag('js', new Date())
  analyticsWindow.gtag('config', measurementId, {
    send_page_view: false, anonymize_ip: true, allow_google_signals: false,
    allow_ad_personalization_signals: false, ...pageParams(path),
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

function clearMeasurementCookies(clearAnalytics: boolean) {
  try {
    const host = window.location?.hostname ?? ''
    const domains = host.split('.').map((_, i, parts) => parts.slice(i).join('.'))
    for (const item of (document.cookie ?? '').split(';')) {
      const name = item.split('=')[0].trim()
      const ga = name === '_ga' || name === `_ga_${measurementId.slice(2)}`
      if (!(clearAnalytics && ga) && !/^_gcl_[a-zA-Z0-9_]+$/.test(name)) continue
      const expired = `${name}=; Max-Age=0; Path=/`
      document.cookie = expired
      for (const domain of domains) {
        if (domain.includes('.')) document.cookie = `${expired}; Domain=${domain}`
      }
    }
  } catch { /* Cookies may be unavailable. */ }
  try { localStorage.removeItem?.('_gcl_ls') } catch { /* Optional storage. */ }
}

function applyChoice(reportOpening: boolean, fromAnotherTab = false) {
  const choice = savedAnalyticsChoice()
  const allowed = choice === 'analytics' || choice === 'both'
  const ads = choice === 'both'
  if (allowedHost()) {
    if (allowed) Reflect.set(window, `ga-disable-${measurementId}`, false)
    if (initialized) {
      sendToTag('consent', 'update', consentSignals(allowed, ads))
      sendToTag('set', 'ads_data_redaction', !ads)
    }
    if (!ads) clearMeasurementCookies(!allowed)
    if (allowed) {
      // A settings change elsewhere must never load Google on an idle private tab.
      if (!fromAnotherTab) initializeAnalytics()
      // Never replay private steps or an earlier conversion after a consent change.
      if (reportOpening) trackPublicPage(window.location?.pathname ?? '')
    } else {
      Reflect.set(window, `ga-disable-${measurementId}`, true)
      lastPage = null
      memory.clear()
      clearTraffic()
      try {
        for (let i = sessionStorage.length - 1; i >= 0; i--) {
          const key = sessionStorage.key(i)
          if (key?.startsWith(flowPrefix)) sessionStorage.removeItem(key)
        }
      } catch { /* Optional storage. */ }
    }
  }
  for (const listener of listeners) listener()
}

export function setAnalyticsConsent(allowed: boolean, measureAds = false): void {
  const previous = savedAnalyticsChoice()
  const previouslyAllowed = previous === 'analytics' || previous === 'both'
  const value = !allowed ? 'denied' : measureAds ? analyticsAndAds : 'granted'
  try {
    localStorage.setItem(consentKey, value)
    storageFailed = localStorage.getItem(consentKey) !== value
  } catch {
    storageFailed = true
    try { localStorage.removeItem?.(consentKey) } catch { /* Fail closed in this tab. */ }
  }
  if (previous === null && allowedHost() && savedAnalyticsChoice() === 'both') {
    try {
      const group = firstGermanBookingCampaign()
      if (group) rememberPaid(group)
    } catch { /* No attribution when navigation timing is unavailable. */ }
  }
  applyChoice(!previouslyAllowed)
}

// Stop advertising measurement in a booking tab when settings change elsewhere.
if (typeof window !== 'undefined') {
  window.addEventListener?.('storage', event => {
    if (event.key !== consentKey && event.key !== null) return
    applyChoice(false, true)
  })
}

export function trackAnalyticsEvent(event: AnalyticsEvent): boolean {
  return emitEvent(event, readTraffic())
}
function emitEvent(event: AnalyticsEvent, attribution: Attribution, detail?: TransferBlocker | number): boolean {
  if (!canMeasure() || (event !== 'whatsapp_click' && !bookingEvents.includes(event))) return false
  const path = measurementPath()
  if (!path) return false
  initializeAnalytics()
  const blocker = event === 'booking_transfer_invalid' && typeof detail === 'string' && blockers.includes(detail)
    ? { dw_blocker: detail } : {}
  // A requested fare is not a collected payment. Never issue a purchase or send booking IDs.
  const amount = event === 'booking_request_submitted' && savedAnalyticsChoice() === 'both' &&
    typeof detail === 'number' && Number.isFinite(detail) && detail > 0 && detail <= 100000
    ? { value: Math.round(detail * 100) / 100, currency: 'GBP' } : {}
  return sendToTag('event', event, {
    ...pageParams(event === 'whatsapp_click' ? path : '/booking'),
    ...parameters(attribution), ...blocker, ...amount,
  })
}

export function trackBookingStage(event: BookingEvent, flow: string | null, detail?: TransferBlocker | number): boolean {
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
  if (!emitEvent(event, state, detail)) return false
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
