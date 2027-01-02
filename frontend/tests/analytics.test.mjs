import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

async function setup() {
  const dir = await mkdtemp(join(tmpdir(), 'vip-analytics-'))
  const source = await readFile(resolve('src/features/analytics/analytics.ts'), 'utf8')
  await writeFile(join(dir, 'analytics.mts'), source.replace('import.meta.env.VITE_GA_MEASUREMENT_ID', "'G-TEST123'"))
  const values = new Map()
  const scripts = []
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }
  const sessionValues = new Map()
  globalThis.sessionStorage = {
    getItem: key => sessionValues.get(key) ?? null,
    setItem: (key, value) => sessionValues.set(key, value),
    removeItem: key => sessionValues.delete(key),
    key: index => [...sessionValues.keys()][index] ?? null,
    get length() { return sessionValues.size },
  }
  globalThis.window = { dataLayer: [], location: { hostname: 'dalamanway.com', pathname: '/booking/passenger' } }
  globalThis.document = {
    createElement: () => ({}),
    head: { appendChild: script => scripts.push(script) },
  }
  const analytics = await import(pathToFileURL(join(dir, 'analytics.mts')).href)
  return { analytics, scripts, values, cleanup: () => rm(dir, { recursive: true, force: true }) }
}

test('analytics requires consent and never sends private page paths', async () => {
  const { analytics, scripts, cleanup } = await setup()
  try {
    analytics.trackAnalyticsEvent('booking_started')
    analytics.trackPublicPage('/booking/confirmation')
    assert.equal(scripts.length, 0)
    assert.equal(window.dataLayer.length, 0)

    analytics.setAnalyticsConsent(true)
    assert.equal(scripts.length, 1)
    analytics.trackPublicPage('/admin/bookings/42')
    analytics.trackPublicPage('/routes/fethiye')
    analytics.trackAnalyticsEvent('booking_request_submitted')
    const events = window.dataLayer.filter(args => args[0] === 'event')
    assert.deepEqual(events.map(args => args[1]), ['page_view', 'booking_request_submitted'])
    assert.equal(events[0][2].page_path, '/routes/fethiye')
    assert.equal(events[0][2].page_location, 'https://dalamanway.com/routes/fethiye')
    assert.equal(JSON.stringify(events).includes('42'), false)

    analytics.setAnalyticsConsent(false)
    analytics.trackAnalyticsEvent('booking_started')
    assert.equal(window.dataLayer.filter(args => args[0] === 'event').length, 2)
  } finally {
    await cleanup()
  }
})
test('analytics reports guides, FAQ and translated routes and booking opening, never private booking or admin pages', async () => {
  const { analytics, cleanup } = await setup()
  try {
    analytics.setAnalyticsConsent(true)
    const reported = ['/guides', '/guides/dalaman-airport-to-fethiye/', '/faq', '/reviews', '/de/routes/marmaris', '/ru/routes/gocek', '/booking', '/tr/booking']
    const notReported = [ '/booking/lookup', '/booking/confirmation', '/admin', '/guides/Some_Page', '/de/routes/unknown']
    for (const path of [...reported, ...notReported]) analytics.trackPublicPage(path)
    const pages = window.dataLayer.filter(args => args[0] === 'event' && args[1] === 'page_view').map(args => args[2].page_path)
    assert.deepEqual(pages, ['/guides', '/guides/dalaman-airport-to-fethiye', '/faq', '/reviews', '/de/routes/marmaris', '/ru/routes/gocek', '/booking', '/tr/booking'])
  } finally {
    await cleanup()
  }
})

test('granting consent reports the current public page once without query parameters', async () => {
  const { analytics, scripts, cleanup } = await setup()
  try {
    window.location = {
      pathname: '/de/routes/marmaris',
      hostname: 'dalamanway.com',
      search: '?bookingReference=PRIVATE',
    }
    analytics.trackPublicPage(window.location.pathname)
    assert.equal(scripts.length, 0)
    analytics.setAnalyticsConsent(true)
    analytics.setAnalyticsConsent(true)
    const pages = window.dataLayer.filter(args => args[0] === 'event' && args[1] === 'page_view')
    assert.equal(pages.length, 1)
    assert.equal(pages[0][2].page_path, '/de/routes/marmaris')
    assert.equal(pages[0][2].page_location, 'https://dalamanway.com/de/routes/marmaris')
    assert.equal(JSON.stringify(pages).includes('PRIVATE'), false)
  } finally {
    await cleanup()
  }
})

test('granting consent on a booking page never replays a private page view or missed event', async () => {
  const { analytics, cleanup } = await setup()
  try {
    window.location = { pathname: '/booking/confirmation', hostname: 'dalamanway.com' }
    analytics.trackAnalyticsEvent('booking_started')
    analytics.setAnalyticsConsent(true)
    assert.equal(window.dataLayer.filter(args => args[0] === 'event').length, 0)
  } finally {
    await cleanup()
  }
})

test('revocation stops reporting and a fresh grant reports only the current safe page', async () => {
  const { analytics, scripts, cleanup } = await setup()
  try {
    window.location = { pathname: '/routes/fethiye', hostname: 'dalamanway.com' }
    analytics.setAnalyticsConsent(true)
    analytics.setAnalyticsConsent(false)
    window.location.pathname = '/guides/dalaman-airport-to-fethiye'
    analytics.trackPublicPage(window.location.pathname)
    analytics.setAnalyticsConsent(true)
    const pages = window.dataLayer.filter(args => args[0] === 'event' && args[1] === 'page_view')
    assert.deepEqual(pages.map(args => args[2].page_path), ['/routes/fethiye', '/guides/dalaman-airport-to-fethiye'])
    assert.equal(scripts.length, 1)
  } finally {
    await cleanup()
  }
})

test('only consented public Kaş and Kalkan routes count as page views, never as bookings', async () => {
  const { analytics, cleanup, scripts } = await setup()
  try {
    const paths = ['kas', 'kalkan'].flatMap(slug => ['', '/de', '/ru'].map(prefix => prefix + '/routes/' + slug))
    for (const path of paths) analytics.trackPublicPage(path)
    assert.equal(scripts.length, 0)
    assert.equal(window.dataLayer.length, 0)
    analytics.setAnalyticsConsent(true)
    for (const path of paths) analytics.trackPublicPage(path)
    for (const path of ['/routes/kas?reference=123', '/routes/kas/private', '/booking?destination=Kas', '/admin']) analytics.trackPublicPage(path)
    analytics.setAnalyticsConsent(false)
    analytics.trackPublicPage('/routes/kalkan')
    const events = window.dataLayer.filter(args => args[0] === 'event')
    assert.deepEqual(events.map(args => [args[1], args[2].page_path]), paths.map(path => ['page_view', path]))
  } finally {
    await cleanup()
  }
})

test('first interaction and blocked-step signals require consent and send no form values', async () => {
  const { analytics, cleanup } = await setup()
  const signals = ['booking_transfer_engaged', 'booking_transfer_invalid', 'booking_passenger_invalid']
  try {
    window.location = { pathname: '/booking', hostname: 'dalamanway.com', search: '?email=PRIVATE' }
    for (const event of signals) assert.equal(analytics.trackAnalyticsEvent(event), false)
    analytics.setAnalyticsConsent(true)
    for (const event of signals) assert.equal(analytics.trackAnalyticsEvent(event), true)
    analytics.setAnalyticsConsent(false)
    for (const event of signals) assert.equal(analytics.trackAnalyticsEvent(event), false)
    const events = window.dataLayer.filter(args => args[0] === 'event')
    assert.deepEqual(events.map(args => args[1]), ['page_view', ...signals])
    assert.ok(!JSON.stringify(events).includes('PRIVATE'))
  } finally { await cleanup() }
})

const flowA = '12345678-1234-1234-1234-123456789abc'
const flowB = 'abcdef12-1234-1234-1234-123456789abc'
const funnel = ['booking_started', 'booking_route_selected', 'booking_vehicle_selected', 'booking_fare_viewed', 'booking_passenger_step', 'booking_request_submitted']
const events = () => window.dataLayer.filter(args => args[0] === 'event')

test('UK General only distinguishes an unambiguous consented campaign, never the ID', async () => {
  const { analytics, cleanup } = await setup()
  try {
    for (const [suffix, expected] of [
      ['&utm_id=24689038229', 'uk_dlm_general_27'],
      ['&utm_id=24664897416', 'uk_generic'],
      ['&utm_id=24689038229&utm_id=24689038229', undefined],
      ['&utm_id=PRIVATE', undefined],
      ['&utm_id=24689038229&utm_campaign=PRIVATE', undefined],
    ]) {
      window.location = { hostname: 'dalamanway.com', pathname: '/booking',
        search: '?utm_source=google&utm_medium=cpc&utm_campaign=dw-uk-dlm-generic-pilot&gclid=PRIVATE' + suffix }
      assert.equal(analytics.trackBookingStage('booking_started', flowA), false)
      assert.equal(sessionStorage.length, 0)
      analytics.setAnalyticsConsent(true)
      assert.equal(events().at(-1)[2].dw_campaign, expected)
      analytics.trackBookingStage('booking_fare_viewed', flowA)
      window.location = { hostname: 'dalamanway.com', pathname: '/booking/passenger', search: '' }
      analytics.trackBookingStage('booking_passenger_step', flowA)
      assert.ok(events().slice(-3).every(e => e[2].dw_campaign === expected))
      const stored = Array.from({ length: sessionStorage.length }, (_, i) => sessionStorage.getItem(sessionStorage.key(i)))
      assert.doesNotMatch(JSON.stringify([stored, window.dataLayer]), /24689038229|24664897416|PRIVATE|utm_|gclid|dw-uk-/)
      analytics.setAnalyticsConsent(false)
    }
  } finally { await cleanup() }
})

test('all eight regional campaigns survive a consented route to booking without exposing the URL', async () => {
  const { analytics, cleanup } = await setup()
  try {
    for (const pair of ['uk-dlm','de-ayt','tr-bjv','uk-ayt','uk-bjv','tr-dlm','tr-ayt','de-dlm']) {
      const path = pair.startsWith('tr') ? '/tr/routes' : '/routes'
      window.location = { hostname: 'dalamanway.com', pathname: path, search: '?utm_source=google&utm_medium=cpc&utm_campaign=dw-' + pair + '-routes-27&gclid=PRIVATE' }
      analytics.setAnalyticsConsent(true)
      window.location = { hostname: 'dalamanway.com', pathname: '/booking', search: '' }
      analytics.trackBookingStage('booking_started', flowA)
      assert.equal(events().at(-1)[2].dw_campaign, pair.replace('-', '_') + '_routes_27')
      analytics.setAnalyticsConsent(false)
    }
    assert.doesNotMatch(JSON.stringify(events()), /PRIVATE|gclid|utm_|dw-.*-routes-27/)
  } finally { await cleanup() }
})

test('only the first explicit combined choice on a direct German booking can classify the current document landing', async () => {
  const landing = 'https://dalamanway.com/de/routes/marmaris?utm_source=google&utm_medium=cpc&utm_campaign=dw-de-dlm-pilot&gclid=PRIVATE'
  for (const [mode, expected] of [['both','de'], ['analytics'], ['rejected'], ['different'], ['duplicate'], ['later'], ['external'], ['retagged']]) {
    const { analytics, cleanup } = await setup()
    try {
      let reads = 0
      window.performance = { getEntriesByType: () => {
        reads++
        return [{ type: 'navigate', name: mode === 'external' ? landing.replace('dalamanway.com', 'example.org')
          : mode === 'duplicate' ? landing + '&utm_campaign=PRIVATE' : landing }]
      } }
      window.history = { state: { idx: mode === 'later' ? 2 : 1 } }
      window.location = new URL('https://dalamanway.com/de/booking?destination=' + (mode === 'different' ? 'Fethiye' : 'Marmaris(Any%20Hotel)') +
        (mode === 'retagged' ? '&utm_medium=email' : ''))
      analytics.trackPublicPage('/de/booking')
      if (mode === 'rejected') analytics.setAnalyticsConsent(false)
      assert.equal(reads, 0)
      assert.equal(sessionStorage.length, 0)
      analytics.setAnalyticsConsent(true, mode !== 'analytics')
      if (['analytics','rejected'].includes(mode)) assert.equal(reads, 0)
      assert.equal(events()[0][2].dw_campaign, expected)
      assert.equal(window.dataLayer.find(e => e[0] === 'config')[2].page_location, 'https://dalamanway.com/de/booking')
      assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE|Marmaris|utm_|gclid|dw-de-dlm/)
      analytics.setAnalyticsConsent(false)
      analytics.setAnalyticsConsent(true, true)
      assert.equal(events().at(-1)[2].dw_campaign, undefined)
    } finally { await cleanup() }
  }
})

test('first step progress, bounded blocker and booking value are consented and never replayed', async () => {
  const { analytics, cleanup } = await setup()
  try {
    const stages = ['booking_date_entered', 'booking_time_entered', 'booking_transfer_continue',
      'booking_date_clicked', 'booking_time_clicked',
      'booking_return_date_entered', 'booking_return_time_entered', 'booking_schedule_ready']
    for (const stage of stages) assert.equal(analytics.trackBookingStage(stage, flowA), false)
    analytics.setAnalyticsConsent(true)
    for (const stage of stages) {
      assert.equal(analytics.trackBookingStage(stage, flowA), true)
      assert.equal(analytics.trackBookingStage(stage, flowA), false)
    }
    analytics.trackBookingStage('booking_transfer_invalid', flowA, 'pickup_date')
    assert.equal(events().at(-1)[2].dw_blocker, 'pickup_date')
    analytics.trackBookingStage('booking_request_submitted', flowA, 42.5)
    assert.equal(events().at(-1)[2].value, undefined)
    analytics.setAnalyticsConsent(true, true)
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA, 42.5), false)
    analytics.trackBookingStage('booking_transfer_invalid', flowB, 'PRIVATE')
    assert.equal(events().at(-1)[2].dw_blocker, undefined)
    analytics.trackBookingStage('booking_request_submitted', flowB, 42.5)
    assert.equal(events().at(-1)[2].value, 42.5)
    assert.equal(events().at(-1)[2].currency, 'GBP')
    assert.doesNotMatch(JSON.stringify(sessionStorage.getItem('vip-analytics-flow:' + flowB)), /42\.5|PRIVATE/)
    assert.doesNotMatch(JSON.stringify(events()), /PRIVATE/)
  } finally { await cleanup() }
})

test('consented UTM classification and all booking stages are bounded and emitted once, not click or booking IDs', async () => {
  const { analytics, cleanup, scripts } = await setup()
  try {
    window.location = { hostname: 'dalamanway.com', pathname: '/booking', search: '?utm_source=google&utm_medium=cpc&gclid=SYNTHETIC_CLICK&email=PRIVATE' }
    for (const stage of funnel) assert.equal(analytics.trackBookingStage(stage, flowA), false)
    assert.equal(scripts.length, 0)
    analytics.setAnalyticsConsent(true)
    for (const stage of funnel) {
      assert.equal(analytics.trackBookingStage(stage, flowA), true)
      assert.equal(analytics.trackBookingStage(stage, flowA), false)
    }
    assert.deepEqual(events().map(e => e[1]), ['page_view', ...funnel])
    assert.ok(events().every(e => e[2].dw_traffic_source === 'google_paid'))
    const serialized = JSON.stringify(window.dataLayer)
    for (const secret of ['SYNTHETIC_CLICK', 'PRIVATE', flowA, 'gclid=', 'utm_source=']) assert.ok(!serialized.includes(secret))
    assert.ok(serialized.includes('"ad_storage":"denied"'))
    assert.ok(serialized.includes('"ad_user_data":"denied"'))
    assert.ok(serialized.includes('"allow_google_signals":false'))
    assert.ok(window.dataLayer.some(e => e[0] === 'set' && e[1] === 'ads_data_redaction' && e[2] === true))
    assert.ok(window.dataLayer.some(e => e[0] === 'set' && e[1] === 'url_passthrough' && e[2] === false))
    assert.equal(scripts[0].referrerPolicy, 'no-referrer')
    assert.equal(analytics.trackBookingStage('booking_started', flowB), true)
  } finally { await cleanup() }
})

test('flow markers recover after reload, storage is cleared on withdrawal', async () => {
  const { analytics, cleanup } = await setup()
  try {
    window.location = { hostname: 'dalamanway.com', pathname: '/booking' }
    analytics.setAnalyticsConsent(true)
    sessionStorage.setItem('vip-analytics-flow:' + flowA, JSON.stringify({ seen: ['booking_started', 'booking_route_selected'], source: 'google_paid' }))
    assert.equal(analytics.trackBookingStage('booking_started', flowA), false)
    assert.equal(analytics.trackBookingStage('booking_route_selected', flowA), false)
    assert.equal(analytics.trackBookingStage('booking_fare_viewed', flowA), true)
    analytics.setAnalyticsConsent(false)
    assert.equal(sessionStorage.length, 0)
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), false)
    assert.equal(events().filter(e => e[1] === 'booking_request_submitted').length, 0)
  } finally { await cleanup() }
})

test('Railway and arbitrary hosts never initialize real analytics even with consent', async () => {
  const { analytics, cleanup, scripts } = await setup()
  try {
    for (const hostname of ['dw-test-web-test.up.railway.app', 'localhost', 'dalamanway.com.invalid']) {
      window.location = { hostname, pathname: '/booking', search: '?utm_source=google&utm_medium=cpc' }
      analytics.setAnalyticsConsent(true)
      analytics.trackPublicPage('/booking')
      assert.equal(analytics.trackBookingStage('booking_started', flowA), false)
    }
    assert.equal(scripts.length, 0)
    assert.equal(events().length, 0)
    assert.equal(sessionStorage.length, 0)
  } finally { await cleanup() }
})

test('unrecognised UTM and click-only visits never report paid source or campaign strings', async () => {
  const { analytics, cleanup } = await setup()
  try {
    window.location = { hostname: 'dalamanway.com', pathname: '/booking', search: '?gclid=SYNTHETIC&utm_campaign=PRIVATE&utm_source=google&utm_source=other&utm_medium=cpc' }
    analytics.setAnalyticsConsent(true)
    analytics.trackBookingStage('booking_started', flowA)
    assert.ok(events().every(e => e[2].dw_traffic_source === 'unattributed'))
    assert.ok(!JSON.stringify(window.dataLayer).includes('PRIVATE'))
  } finally { await cleanup() }
})

test('paid pilots keep only the consented category from route to booking and clear on opt-out', async () => {
  const { analytics, cleanup } = await setup()
  try {
    for (const [label, expected] of [['uk-dlm-exact','uk_exact'], ['uk-dlm-generic','uk_generic'], ['de-dlm','de'], ['tr-dlm','tr']]) {
      window.location = { hostname: 'dalamanway.com', pathname: '/de/routes/fethiye', search: '?utm_source=google&utm_medium=cpc&utm_campaign=dw-' + label + '-pilot&gclid=PRIVATE' }
      analytics.trackPublicPage('/de/routes/fethiye')
      assert.equal(sessionStorage.length, 0)
      analytics.setAnalyticsConsent(true)
      window.location = { hostname: 'dalamanway.com', pathname: '/de/booking', search: '?destination=Fethiye' }
      analytics.trackPublicPage('/de/booking')
      for (const stage of funnel) assert.ok(analytics.trackBookingStage(stage, flowA))
      assert.ok(events().slice(-8).every(e => e[2].dw_campaign === expected))
      assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), false)
      analytics.setAnalyticsConsent(false)
      assert.equal(sessionStorage.length, 0)
    }
    assert.doesNotMatch(JSON.stringify(events()), /PRIVATE|gclid|utm_|dw-.*-pilot|12345678-|destination=/)
  } finally { await cleanup() }
})

test('unknown, repeated and forged categories never become campaign dimensions', async () => {
  const { analytics, cleanup } = await setup()
  try {
    analytics.setAnalyticsConsent(true)
    for (const tag of ['PRIVATE', 'dw-de-dlm-pilot&utm_campaign=dw-de-dlm-pilot', 'constructor', '']) {
      window.location = { hostname: 'dalamanway.com', pathname: '/booking', search: '?utm_source=google&utm_medium=cpc&utm_campaign=' + tag }
      analytics.trackAnalyticsEvent('booking_started')
    }
    sessionStorage.setItem('vip-analytics-flow:' + flowA, JSON.stringify({ seen: [], source: 'google_paid', campaign: 'PRIVATE' }))
    analytics.trackBookingStage('booking_started', flowA)
    assert.ok(events().every(e => !('dw_campaign' in e[2])))
    assert.doesNotMatch(JSON.stringify(events()), /PRIVATE|utm_|constructor|pilot/)
  } finally { await cleanup() }
})

test('a different or ambiguous tagged entry clears the previous paid source for new flows only', async () => {
  const { analytics, cleanup } = await setup()
  try {
    const paid = '?utm_source=google&utm_medium=cpc&utm_campaign=dw-uk-dlm-exact-pilot'
    window.location = { hostname: 'dalamanway.com', pathname: '/booking', search: paid }
    analytics.setAnalyticsConsent(true)
    assert.ok(analytics.trackBookingStage('booking_started', flowA))
    for (const search of [
      '?utm_source=facebook&utm_medium=social&utm_campaign=PRIVATE',
      '?utm_source=google&utm_medium=organic',
      '?utm_source=google&utm_source=other&utm_medium=cpc',
      '?utm_source=google&utm_medium=cpc&utm_medium=cpc',
      '?utm_source=google', '?utm_medium=cpc', '?utm_campaign=PRIVATE',
    ]) {
      window.location.search = paid
      analytics.trackAnalyticsEvent('whatsapp_click')
      assert.equal(events().at(-1)[2].dw_campaign, 'uk_exact')
      window.location.search = search
      analytics.trackAnalyticsEvent('whatsapp_click')
      assert.equal(events().at(-1)[2].dw_traffic_source, 'unattributed')
      assert.equal('dw_campaign' in events().at(-1)[2], false)
      assert.equal(sessionStorage.getItem('vip-analytics-source'), null)
      assert.equal(sessionStorage.getItem('vip-analytics-category'), null)
    }
    window.location.search = '?destination=Marmaris'
    assert.ok(analytics.trackBookingStage('booking_started', flowB))
    assert.equal(events().at(-1)[2].dw_traffic_source, 'unattributed')
    assert.ok(analytics.trackBookingStage('booking_passenger_step', flowA))
    assert.equal(events().at(-1)[2].dw_campaign, 'uk_exact')
    assert.equal(analytics.trackBookingStage('booking_started', flowA), false)
    assert.doesNotMatch(JSON.stringify(events()), /PRIVATE|facebook|Marmaris|utm_|12345678-/)
  } finally { await cleanup() }
})

test('a tagged return to the same route updates attribution without a duplicate page view', async () => {
  const { analytics, cleanup } = await setup()
  try {
    window.location = { hostname: 'dalamanway.com', pathname: '/de/routes/marmaris', search: '?utm_source=google&utm_medium=cpc&utm_campaign=dw-de-dlm-pilot' }
    analytics.setAnalyticsConsent(true)
    window.location.search = '?utm_source=newsletter&utm_medium=email'
    analytics.trackPublicPage(window.location.pathname)
    assert.equal(events().length, 1)
    window.location = { hostname: 'dalamanway.com', pathname: '/de/booking', search: '?destination=Marmaris' }
    analytics.trackBookingStage('booking_started', flowA)
    assert.equal(events().at(-1)[2].dw_traffic_source, 'unattributed')
    assert.equal('dw_campaign' in events().at(-1)[2], false)
  } finally { await cleanup() }
})

test('review and submission signals require consent, remain private and occur once per flow', async () => {
  const { analytics, cleanup } = await setup()
  const signals = ['booking_review_step', 'booking_submit_attempted', 'booking_submit_failed']
  try {
    window.location = { hostname: 'dalamanway.com', pathname: '/booking/confirmation', search: '?reference=PRIVATE' }
    for (const signal of signals) assert.equal(analytics.trackBookingStage(signal, flowA), false)
    assert.equal(sessionStorage.length, 0)
    analytics.setAnalyticsConsent(true)
    for (const signal of signals) {
      assert.equal(analytics.trackBookingStage(signal, flowA), true)
      assert.equal(analytics.trackBookingStage(signal, flowA), false)
    }
    assert.deepEqual(events().map(e => e[1]), signals)
    assert.doesNotMatch(JSON.stringify(events()), /PRIVATE|confirmation|12345678-|reference=/)
    analytics.setAnalyticsConsent(false)
    for (const signal of signals) assert.equal(analytics.trackBookingStage(signal, flowB), false)
    assert.equal(sessionStorage.length, 0)
  } finally { await cleanup() }
})

test('a blocked tag cannot break the booking or consume its deduplication marker', async () => {
  const { analytics, cleanup } = await setup()
  try {
    analytics.setAnalyticsConsent(true)
    const tag = window.gtag
    window.gtag = () => { throw new Error('Blocked by browser') }
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), false)
    analytics.trackPublicPage('/booking')
    window.gtag = tag
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), true)
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), false)
  } finally { await cleanup() }
})

function consentUpdates() {
  return window.dataLayer.filter(args => args[0] === 'consent' && args[1] === 'update').map(args => args[2])
}
const denied = {
  analytics_storage: 'denied', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
}
const analyticsOnly = { ...denied, analytics_storage: 'granted' }
const combined = { ...analyticsOnly, ad_user_data: 'granted', ad_storage: 'granted' }

test('a saved legacy consent never grants ad measurement, including after reload', async () => {
  const { analytics, values, cleanup } = await setup()
  try {
    values.set('vip-analytics-consent', 'granted')
    analytics.initializeAnalytics()
    assert.equal(analytics.savedAnalyticsChoice(), 'analytics')
    assert.deepEqual(consentUpdates(), [analyticsOnly])
    assert.equal(window.dataLayer.some(a => a[2]?.ad_user_data === 'granted'), false)
  } finally { await cleanup() }
})

test('explicit measurement choice sets v2 signals before config and never replays a booking', async () => {
  const { analytics, scripts, cleanup } = await setup()
  try {
    analytics.setAnalyticsConsent(false, true)
    assert.equal(scripts.length, 0)
    window.location = { hostname: 'dalamanway.com', pathname: '/booking', search: '?email=PRIVATE&gclid=PRIVATE' }
    analytics.setAnalyticsConsent(true, true)
    assert.equal(analytics.savedAnalyticsChoice(), 'both')
    assert.deepEqual([...window.dataLayer[0]], ['consent', 'default', denied])
    assert.deepEqual([...window.dataLayer[1]], ['consent', 'update', combined])
    assert.ok(window.dataLayer.findIndex(a => a[0] === 'config') > 1)
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), true)
    analytics.setAnalyticsConsent(true)
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), false)
    analytics.setAnalyticsConsent(true, true)
    analytics.setAnalyticsConsent(false)
    assert.deepEqual(consentUpdates(), [combined, analyticsOnly, combined, denied])
    assert.equal(scripts.length, 1)
    assert.equal(events().filter(a => a[1] === 'booking_request_submitted').length, 1)
    assert.equal(window['ga-disable-G-TEST123'], true)
    assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE|gclid|12345678-/)
  } finally { await cleanup() }
})

test('withdrawal removes Ads cookies while preserving GA when analytics stays enabled', async () => {
  const { analytics, cleanup } = await setup()
  try {
    const deleted = []
    Object.defineProperty(document, 'cookie', {
      get: () => '_ga=ok; _gcl_aw=sample; _gcl_au=sample; essential=keep',
      set: value => deleted.push(value.split('=')[0]),
    })
    analytics.setAnalyticsConsent(true, true)
    analytics.setAnalyticsConsent(true)
    assert.deepEqual([...new Set(deleted)].sort(), ['_gcl_au', '_gcl_aw'])
    analytics.setAnalyticsConsent(false)
    assert.ok(deleted.includes('_ga'))
    assert.ok(!deleted.includes('essential'))
  } finally { await cleanup() }
})

test('failure to save a downgrade fails closed even when a previous choice was both', async () => {
  const { analytics, cleanup } = await setup()
  try {
    analytics.setAnalyticsConsent(true, true)
    localStorage.setItem = () => { throw new Error('Storage disabled') }
    analytics.setAnalyticsConsent(true)
    assert.equal(analytics.analyticsConsent(), false)
    assert.deepEqual(consentUpdates().at(-1), denied)
    assert.equal(analytics.trackBookingStage('booking_request_submitted', flowA), false)
  } finally { await cleanup() }
})

test('booking consent never attributes a private step to the homepage or replays a view', async () => {
  for (const step of ['passenger', 'confirmation']) {
    const { analytics, cleanup } = await setup()
    try {
      window.location = new URL('https://dalamanway.com/booking/' + step + '?reference=PRIVATE')
      analytics.setAnalyticsConsent(true, true)
      assert.equal(events().length, 0)
      analytics.trackBookingStage(step === 'passenger' ? 'booking_passenger_step' : 'booking_review_step', flowA)
      analytics.trackAnalyticsEvent('whatsapp_click')
      const commands = window.dataLayer.filter(args => ['config', 'event'].includes(args[0]))
      assert.deepEqual(commands.map(args => args[2].page_location), Array(3).fill('https://dalamanway.com/booking'))
      assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE|reference=|pickup|\/passenger|\/confirmation/)
    } finally { await cleanup() }
  }
})

test('unsupported paths never initialize a tag or emit a fictitious home contact', async () => {
  for (const path of ['/admin', '/partners/account', '/booking/lookup', '/unknown', '']) {
    const { analytics, scripts, cleanup } = await setup()
    try {
      window.location.pathname = path
      analytics.setAnalyticsConsent(true)
      analytics.trackPublicPage(path)
      assert.equal(analytics.trackAnalyticsEvent('whatsapp_click'), false)
      assert.equal(scripts.length, 0)
      assert.deepEqual(events(), [])
      window.location.pathname = '/'
      analytics.trackPublicPage('/')
      assert.deepEqual(events().map(e => e[2].page_path), ['/'])
      window.location.pathname = path
      assert.equal(analytics.trackAnalyticsEvent('whatsapp_click'), false)
      assert.equal(events().length, 1)
    } finally { await cleanup() }
  }
})

test('paid public entry reports a clean page and a custom group without overriding GA session attribution', async () => {
  for (const path of ['/booking', '/tr/booking', '/de/booking', '/de/routes/marmaris']) {
    const { analytics, cleanup } = await setup()
    try {
      window.location = new URL('https://dalamanway.com' + path + '?utm_source=google&utm_medium=cpc&utm_campaign=dw-de-dlm-pilot&gclid=PRIVATE#PRIVATE')
      analytics.trackPublicPage(path)
      assert.equal(window.dataLayer.length, 0)
      analytics.setAnalyticsConsent(true, true)
      analytics.trackPublicPage(path)
      assert.equal(events().length, 1)
      assert.equal(events()[0][2].dw_campaign, 'de')
      for (const args of window.dataLayer.filter(a => a[0] === 'config' || a[0] === 'event')) {
        assert.equal(args[2].page_location, 'https://dalamanway.com' + path)
        assert.equal(args[2].page_path, path)
        assert.equal(args[2].page_referrer, '')
      }
      assert.doesNotMatch(JSON.stringify(window.dataLayer), /PRIVATE|gclid|utm_|campaign_source|campaign_medium|campaign_name/)
    } finally { await cleanup() }
  }
})
