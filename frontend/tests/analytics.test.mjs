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
  globalThis.window = { dataLayer: [] }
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
    assert.deepEqual(events[0][2], { page_path: '/routes/fethiye' })
    assert.equal(JSON.stringify(events).includes('42'), false)

    analytics.setAnalyticsConsent(false)
    analytics.trackAnalyticsEvent('booking_started')
    assert.equal(window.dataLayer.filter(args => args[0] === 'event').length, 2)
  } finally {
    await cleanup()
  }
})
test('analytics reports guides, FAQ and translated routes but never booking or admin pages', async () => {
  const { analytics, cleanup } = await setup()
  try {
    analytics.setAnalyticsConsent(true)
    const reported = ['/guides', '/guides/dalaman-airport-to-fethiye/', '/faq', '/reviews', '/de/routes/marmaris', '/ru/routes/gocek']
    const notReported = ['/booking', '/booking/lookup', '/booking/confirmation', '/admin', '/guides/Some_Page', '/de/routes/unknown']
    for (const path of [...reported, ...notReported]) analytics.trackPublicPage(path)
    const pages = window.dataLayer.filter(args => args[0] === 'event' && args[1] === 'page_view').map(args => args[2].page_path)
    assert.deepEqual(pages, ['/guides', '/guides/dalaman-airport-to-fethiye', '/faq', '/reviews', '/de/routes/marmaris', '/ru/routes/gocek'])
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
    assert.deepEqual(pages[0][2], { page_path: '/de/routes/marmaris' })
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
    assert.deepEqual(events.map(args => [args[1], args[2]]), paths.map(page_path => ['page_view', { page_path }]))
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
    assert.deepEqual(events.map(args => [...args]), signals.map(name => ['event', name]))
  } finally { await cleanup() }
})
