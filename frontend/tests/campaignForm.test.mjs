import assert from 'node:assert/strict'
import test from 'node:test'
import { campaignDates, campaignOverlap, matchesCampaignSearch, offerValueError, toggleCampaignSelection } from '../src/pages/admin/campaignForm.ts'

const period = { id: 7, name: 'Summer season', active: true, starts_at: '2027-06-01T09:00:00Z', ends_at: '2027-07-01T09:00:00Z' }

test('UK dates use GMT/BST and permit optional open-ended discount dates', () => {
  assert.deepEqual(campaignDates('', ''), { startsAt: null, endsAt: null, error: null })
  assert.equal(campaignDates('2027-01-15T10:00', '').startsAt, '2027-01-15T10:00:00.000Z')
  assert.equal(campaignDates('', '2027-06-15T10:00').endsAt, '2027-06-15T09:00:00.000Z')
  assert.equal(campaignDates('2027-06-01T10:00', '2027-07-01T10:00', true).error, null)
})

test('required booking dates, invalid dates and reversed/equal dates give friendly errors', () => {
  assert.match(campaignDates('', '', true).error, /both/)
  assert.match(campaignDates('2027-06-01T10:00', '', true).error, /both/)
  for (const value of ['2027-02-30T10:00', 'not-a-date', '2027-03-28T01:30', '2027-10-31T01:30']) {
    assert.match(campaignDates(value, '').error, /valid UK dates/)
  }
  for (const end of ['2027-06-01T10:00', '2027-05-31T10:00']) {
    assert.match(campaignDates('2027-06-01T10:00', end).error, /later/)
  }
})

test('unchanged edits preserve full saved instants, including a short valid period', () => {
  const original = { startsAt: '2027-06-01T09:00:10Z', endsAt: '2027-06-01T09:00:20Z' }
  assert.deepEqual(campaignDates('2027-06-01T10:00', '2027-06-01T10:00', true, original), { ...original, error: null })
  const changed = campaignDates('2027-06-01T10:00', '2027-06-01T11:00', true, original)
  assert.equal(changed.startsAt, original.startsAt)
  assert.equal(changed.endsAt, '2027-06-01T10:00:00.000Z')
  assert.equal(campaignDates('', '', false, original).startsAt, null)
})

test('exclusive ends allow adjacent booking periods, but active overlaps identify the conflict', () => {
  assert.equal(campaignOverlap('2027-07-01T09:00:00Z', '2027-08-01T09:00:00Z', true, [period]), null)
  assert.equal(campaignOverlap('2027-05-01T09:00:00Z', period.starts_at, true, [period]), null)
  for (const [start, end] of [
    ['2027-06-10T09:00:00Z', '2027-06-20T09:00:00Z'],
    ['2027-05-01T09:00:00Z', '2027-08-01T09:00:00Z'],
    [period.starts_at, period.ends_at],
  ]) assert.match(campaignOverlap(start, end, true, [period]), /Summer season/)
})

test('overlap checks ignore the edited row and inactive drafts/periods', () => {
  assert.equal(campaignOverlap(period.starts_at, period.ends_at, true, [period], period.id), null)
  assert.equal(campaignOverlap(period.starts_at, period.ends_at, false, [period]), null)
  assert.equal(campaignOverlap(period.starts_at, period.ends_at, true, [{ ...period, active: false }]), null)
  assert.equal(campaignOverlap(null, null, true, [period]), null)
})

test('discount and usage errors match existing bounds without confusing GBP with percentages', () => {
  assert.equal(offerValueError('PERCENTAGE', 99.99, null), null)
  assert.match(offerValueError('PERCENTAGE', 100, null), /less than 100/)
  assert.equal(offerValueError('FIXED', 150, 4, 4), null)
  for (const value of [0, -1, NaN, Infinity, 100000000]) assert.ok(offerValueError('FIXED', value, null))
  for (const limit of [0, -1, 1.5, NaN]) assert.match(offerValueError('FIXED', 5, limit), /whole-number/)
  assert.match(offerValueError('FIXED', 5, 3, 4), /4 uses already recorded/)
})

test('checkbox selection preserves other selections and empty means unrestricted', () => {
  const selected = ['marmaris', 'retired-route']
  assert.deepEqual(toggleCampaignSelection(selected, 'fethiye'), ['marmaris', 'retired-route', 'fethiye'])
  assert.deepEqual(toggleCampaignSelection(selected, 'marmaris'), ['retired-route'])
  assert.deepEqual(selected, ['marmaris', 'retired-route'])
  assert.deepEqual(toggleCampaignSelection(['vip-vito'], 'vip-vito'), [])
})

test('route and vehicle search is case-insensitive and ignores surrounding query spaces', () => {
  assert.equal(matchesCampaignSearch('Dalaman Airport → Marmaris', '  MARMARIS '), true)
  assert.equal(matchesCampaignSearch('VIP Mercedes Vito', 'mercedes'), true)
  assert.equal(matchesCampaignSearch('VIP Mercedes Vito', ''), true)
  assert.equal(matchesCampaignSearch('VIP Mercedes Vito', 'sprinter'), false)
})

// Compile the existing TSX component in memory; no files or dependencies are generated.
import { readFile } from 'node:fs/promises'
import ts from 'typescript'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { londonCampaignEndDate } from '../src/features/booking/londonTime.ts'
const bannerSource = await readFile(new URL('../src/components/CampaignBanner.tsx', import.meta.url), 'utf8')
async function loadBanner(harness = false) {
  let source = bannerSource
    .replace("import { request } from '../features/booking/api'", harness ? 'const request = globalThis.__campaignHarness.request' : 'const request = async () => []')
    .replace("import { campaignPricingChangeEvent } from '../features/booking/useTransferPrices'", "const campaignPricingChangeEvent = 'dw:campaign-pricing-change'")
    .replace("from './testCampaignTheme'", `from '${new URL('../src/components/testCampaignTheme.ts', import.meta.url).href}'`)
    .replace("from '../features/booking/londonTime'", `from '${new URL('../src/features/booking/londonTime.ts', import.meta.url).href}'`)
    .replace("from '../features/booking/formatters'", `from '${new URL('../src/features/booking/formatters.ts', import.meta.url).href}'`)
    .replace("from '../shared/localization/route-locales'", `from '${new URL('../src/shared/localization/route-locales.ts', import.meta.url).href}'`)
    .replace("from '../shared/localization/language'", `from '${new URL('../src/shared/localization/language.ts', import.meta.url).href}'`)
    .replaceAll('import.meta.env.VITE_API_BASE_URL', "''")
  source = source
    .replace("from 'react-router-dom'", `from '${import.meta.resolve('react-router-dom')}'`)
    .replace("from 'react-dom'", `from '${import.meta.resolve('react-dom')}'`)
  if (harness) source = source
    .replace(/import \{ Link, useLocation \} from '[^']+'/, "const Link = 'a'; const useLocation = () => ({ pathname: '/' })")
    .replace("import { useEffect, useId, useState } from 'react'", 'const { useEffect, useState } = globalThis.__campaignHarness; const useId = () => "offer-test-description"')
    .replace(/import \{ parseLanguage, useLanguage \} from '[^']+'/,
      "const parseLanguage = value => value === 'de' || value === 'ru' ? value : 'en'; const useLanguage = () => ({ language: 'en' })")
  const result = ts.transpileModule(source, { compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2023 } })
  const js = result.outputText.replaceAll('"react/jsx-runtime"', JSON.stringify(import.meta.resolve('react/jsx-runtime'))).replaceAll("from 'react'", `from '${import.meta.resolve('react')}'`)
  return import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`)
}
const banner = await loadBanner()
const december = { id: 42, name: 'December offer', type: 'PERCENTAGE', value: 5, restricted: false, bannerEnabled: true, startsAt: '2026-12-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z', priceIncludesDiscount: true }

test('banner default is MINIMAL and invalid legacy colours/speeds safely fall back', () => {
  assert.deepEqual(banner.bannerAppearance({}), { template: 'MINIMAL', background: '#F5F7F8', text: '#19343B', speed: 24 })
  assert.equal(banner.bannerTemplate('toString'), 'MINIMAL')
  for (const template of ['MINIMAL', 'LUXURY', 'SEASONAL', 'MODERN']) assert.equal(banner.bannerAppearance({ bannerTemplate: template }).template, template)
  assert.equal(banner.validBannerColor('#Aa00fF'), true)
  for (const color of ['#fff', 'red', 'url(evil)', '#12345678', null]) assert.equal(banner.validBannerColor(color), false)
  for (const speed of [7, 121, 24.5, NaN]) assert.equal(banner.bannerAppearance({ bannerSpeed: speed }).speed, 24)
  assert.deepEqual(banner.bannerAppearance({ bannerTemplate: 'LUXURY', bannerBackground: '#123456', bannerTextColor: '#ABCDEF', bannerSpeed: 120 }), { template: 'LUXURY', background: '#123456', text: '#ABCDEF', speed: 120 })
})
test('public and admin share the effective legacy colour and preserve saved explicit choices', () => {
  const inherited = banner.campaignBannerAppearance({ ...december, bannerTemplate: 'MINIMAL' })
  assert.equal(inherited.template, 'GOLD_LINE')
  assert.equal(inherited.background, banner.bannerPalettes.GOLD_LINE.background)
  assert.equal(banner.campaignBannerAppearance({ ...december, bannerTemplate: 'XMAS_CLASSIC' }).template, 'XMAS_CLASSIC')
  const explicit = banner.campaignBannerAppearance({ ...december, bannerTemplate: 'MINIMAL', bannerBackground: '#F5F7F8' })
  assert.equal(explicit.template, 'MINIMAL')
  assert.equal(explicit.background, '#F5F7F8')
})
test('banner opt-in, active booking dates and exclusive end filter old or stale campaigns', () => {
  const start = Date.parse(december.startsAt), end = Date.parse(december.endsAt)
  assert.equal(banner.campaignBannerActive(december, start - 1), false)
  assert.equal(banner.campaignBannerActive(december, start), true)
  assert.equal(banner.campaignBannerActive(december, end - 1), true)
  assert.equal(banner.campaignBannerActive(december, end), false)
  for (const change of [{ bannerEnabled: undefined }, { bannerEnabled: false }, { value: 0 }, { active: false }, { dateBasis: 'TRAVEL' }, { startsAt: 'invalid' }, { endsAt: 'invalid' }]) assert.equal(banner.campaignBannerActive({ ...december, ...change }, start), false)
  assert.equal(banner.campaignBannerActive({ ...december, startsAt: null, endsAt: null }, start), true)
})
test('campaign end-date is the last included UK day in all languages, including BST', () => {
  assert.equal(londonCampaignEndDate(december.endsAt, 'en'), '31 December 2026')
  assert.match(londonCampaignEndDate(december.endsAt, 'de'), /31\. Dezember 2026/)
  assert.match(londonCampaignEndDate(december.endsAt, 'ru'), /31 декабря 2026/)
  assert.equal(londonCampaignEndDate('2027-07-01T23:00:00Z'), '1 July 2027')
  assert.equal(londonCampaignEndDate('2027-07-01T22:59:59Z'), '1 July 2027')
  assert.equal(londonCampaignEndDate('invalid'), '')
  assert.equal(londonCampaignEndDate(null), '')
})
const decemberNow = Date.parse('2026-12-08T12:00:00Z')

test('all 26 templates have translated headlines and keep the booking deadline separate', () => {
  const designs = Object.keys(banner.bannerPalettes)
  assert.equal(designs.length, 26)
  const expected = { en: 'Book by 31 December', de: 'Bis 31. Dezember buchen', ru: 'Бронируйте по 31 декабря', tr: 'Son rezervasyon: 31 Aralık' }
  for (const language of ['en', 'de', 'ru', 'tr']) {
    const headlines = new Set()
    for (const template of designs) {
      const offer = banner.campaignBannerContent({ ...december, bannerTemplate: template, bannerBackground: '#17262D' }, language, decemberNow)
      headlines.add(offer.headline)
      assert.doesNotMatch(offer.headline, /5\s*%/)
      assert.equal(offer.deadline, expected[language])
      assert.match(offer.included, /already included|bereits.*enthalten|уже включена|fiyata zaten dahil/i)
      if (language !== 'en') assert.notEqual(offer.headline, banner.campaignBannerContent({ ...december, bannerTemplate: template, bannerBackground: '#17262D' }, 'en', decemberNow).headline)
    }
    assert.equal(headlines.size, 25) // Classic and Premium Christmas share the same offer.
  }
  assert.equal(banner.campaignBannerContent({ ...december, bannerTemplate: 'XMAS_CLASSIC' }, 'en', decemberNow).headline, 'Christmas offer on Dalaman airport transfers')
  assert.equal(banner.campaignBannerContent({ ...december, bannerTemplate: 'XMAS_PREMIUM', restricted: true }, 'en', decemberNow).headline, 'Christmas offer on selected Dalaman transfers')
  assert.match(banner.campaignBannerContent({ ...december, type: 'FIXED', value: 5.5, restricted: true }, 'en', decemberNow).headline, /£5\.50 off selected transfers$/)
  assert.equal(banner.campaignBannerContent({ ...december, bannerTemplate: 'SPRING', restricted: true }, 'en', decemberNow).headline, 'Spring savings on Dalaman airport transfers · Selected transfers only')
  assert.match(banner.campaignBannerContent({ ...december, value: 12, bannerTemplate: 'PEAK_SUMMER' }, 'en', decemberNow).headline, /12% off transfers/)
})

test('deadline follows the real UK cutoff, including open-ended offers and next-year BST', () => {
  const content = endsAt => banner.campaignBannerContent({ ...december, endsAt }, 'en', decemberNow)
  assert.equal(content(null).deadline, '')
  assert.equal(content(null).routeFares, 'See transfer prices')
  assert.equal(content('2027-07-01T15:30:00Z').deadline, 'Book by 1 July 2027 · 16:30 UK time')
  assert.equal(content('2027-07-01T23:00:00Z').deadline, 'Book by 1 July 2027')
})

test('custom headings preserve single-pass placeholders and the real booking deadline', () => {
  const custom = { ...december, name: '{discount}<b>December</b>', value: 12, bannerMessage: { en: '{name}: {discount} / {endDate} / {unknown}', de: 'Sonderaktion', ru: 'Предложение' } }
  assert.equal(banner.campaignBannerContent(custom, 'en', decemberNow).headline, '{discount}<b>December</b>: 12% / 31 December 2026 / {unknown}')
  assert.match(banner.campaignBannerContent(custom, 'de', decemberNow).headline, /Sonderaktion.*12.*Rabatt/)
  assert.match(banner.campaignBannerContent({ ...custom, restricted: true }, 'ru', decemberNow).headline, /Предложение.*некоторые трансферы/)
})

test('shared renderer continuously scrolls the three messages and honours reduced motion', () => {
  for (const template of Object.keys(banner.bannerPalettes)) {
    const html = renderToStaticMarkup(createElement(banner.CampaignBannerView, { campaign: { ...december, bannerTemplate: template, bannerMessage: { en: '<img src=x>' }, bannerSpeed: 40 }, language: 'en', now: decemberNow }))
    assert.doesNotMatch(html, /<img/)
    assert.equal((html.match(/class="dw-campaign-headline dw-campaign-slide-text"/g) || []).length, 1)
    assert.match(html, /Book by 31 December/)
    assert.match(html, /--banner-speed:40s/)
    assert.match(html, /prefers-reduced-motion:reduce/)
    assert.doesNotMatch(html, /Fare details|Final GBP fares are rounded up/)
    assert.match(html, /dw-offer-ticker .*linear infinite/)
    assert.equal((html.match(/class="dw-campaign-group"/g) || []).length, 10)
    assert.match(html, /data-message="1"><strong[^>]*>Book by 31 December/)
    assert.equal((html.match(/data-message="[012]"/g) || []).length, 30)
    assert.match(html, /No deposit\. Pay your driver in cash\./)
    assert.doesNotMatch(html, /<button\b/)
  }
})

test('an open-ended offer uses the second segment for fares without a duplicate CTA', () => {
  const html = renderToStaticMarkup(createElement(banner.CampaignBannerView, {
    campaign: { ...december, endsAt: null, bannerSpeed: 0 }, language: 'en', now: decemberNow,
  }))
  assert.match(html, /data-message="1"><strong[^>]*>See transfer prices →/)
  assert.equal((html.match(/dw-campaign-slide-text dw-campaign-cta"/g) || []).length, 1)
  assert.doesNotMatch(html, /dw-campaign-secondary dw-campaign-cta"/)
})

test('public banner refresh ignores late responses, expires on its timer and cleans up on unmount', async t => {
  let clock = Date.parse('2026-12-31T23:59:55Z')
  t.mock.method(Date, 'now', () => clock)
  const previousWindow = globalThis.window, previousDocument = globalThis.document
  const slots = [], pending = [], requests = [], timers = new Map(), listeners = new Map()
  const priceEvents = []
  let cursor = 0, timerId = 0
  const harness = {
    useState(initial) { const i = cursor++; slots[i] ??= { value: typeof initial === 'function' ? initial() : initial }; return [slots[i].value, next => { slots[i].value = typeof next === 'function' ? next(slots[i].value) : next }] },
    useEffect(setup, deps) { const i = cursor++, old = slots[i]; if (!old || deps.some((value, n) => !Object.is(value, old.deps[n]))) { pending.push(() => { old?.cleanup?.(); slots[i] = { deps, cleanup: setup() } }) } },
    request(url, options) { return new Promise((resolve, reject) => requests.push({ url, options, resolve, reject })) },
  }
  globalThis.__campaignHarness = harness
  globalThis.window = {
    setInterval(fn, delay) { const id = ++timerId; timers.set(id, { fn, delay, interval: true }); return id },
    clearInterval(id) { timers.delete(id) },
    setTimeout(fn, delay) { const id = ++timerId; timers.set(id, { fn, delay, interval: false }); return id },
    clearTimeout(id) { timers.delete(id) },
    dispatchEvent(event) { priceEvents.push(event.type); return true },
  }
  globalThis.document = { visibilityState: 'visible', addEventListener(name, fn) { listeners.set(name, fn) }, removeEventListener(name) { listeners.delete(name) } }
  try {
    const component = await loadBanner(true)
    const render = () => { cursor = 0; const result = component.CampaignBanner(); while (pending.length) pending.shift()(); return result }
    const tick = async () => { await Promise.resolve(); await Promise.resolve() }
    assert.equal(render(), null)
    assert.equal(requests[0].url, '/campaigns')
    assert.equal(requests[0].options.cache, 'no-store')
    requests[0].resolve([december]); await tick()
    assert.ok(render())
    const expiry = [...timers.values()].find(timer => !timer.interval)
    assert.equal(expiry.delay, 5000)
    const refresh = [...timers.values()].find(timer => timer.interval).fn
    refresh(); refresh()
    requests[2].resolve([{ ...december, bannerEnabled: false }]); await tick()
    assert.equal(render(), null)
    requests[1].resolve([december]); await tick()
    assert.equal(render(), null, 'older response cannot resurrect a disabled banner')
    refresh(); requests[3].resolve([december]); await tick(); assert.ok(render())
    clock = Date.parse(december.endsAt)
    ;[...timers.values()].find(timer => !timer.interval).fn()
    assert.equal(render(), null, 'exclusive expiry removes the banner without awaiting refresh')
    assert.equal([...timers.values()].filter(timer => !timer.interval).length, 0)
    assert.ok(priceEvents.length >= 3 && priceEvents.every(name => name === 'dw:campaign-pricing-change'))
    refresh(); requests[4].resolve([december]); await tick(); assert.equal(render(), null, 'stale expired server data stays hidden')
    refresh()
    for (const slot of slots) slot?.cleanup?.()
    assert.equal(timers.size, 0)
    assert.equal(listeners.size, 0)
    const eventsBeforeUnmountResponse = priceEvents.length
    requests[5].resolve([december]); await tick()
    assert.equal(render(), null)
    assert.equal(priceEvents.length, eventsBeforeUnmountResponse)
  } finally {
    globalThis.window = previousWindow; globalThis.document = previousDocument
    delete globalThis.__campaignHarness
  }
})


test('Turkish defaults cover every banner theme without exposing the hidden five percent', () => {
  for (const template of Object.keys(banner.bannerPalettes)) {
    const offer = banner.campaignBannerContent({ ...december, bannerTemplate: template, bannerBackground: '#17262D' }, 'tr', decemberNow)
    assert.ok(offer.headline.trim(), template)
    assert.doesNotMatch(offer.headline, /%5|5%/)
    assert.match(offer.deadline, /31 Aralık/)
    assert.match(offer.payment, /Ön ödeme yok.*nakit/)
    assert.notEqual(offer.headline, banner.campaignBannerContent({ ...december, bannerTemplate: template, bannerBackground: '#17262D' }, 'en', decemberNow).headline)
  }
  const restricted = banner.campaignBannerContent({ ...december, bannerTemplate: 'XMAS_PREMIUM', restricted: true }, 'tr', decemberNow)
  assert.match(restricted.headline, /Seçili.*Noel/)
  const exact = banner.campaignBannerContent({ ...december, value: 12, restricted: true, endsAt: '2026-12-31T21:15:00Z' }, 'tr', decemberNow)
  assert.match(exact.headline, /Seçili transferlerde %12 indirim/)
  assert.match(exact.deadline, /31 Aralık.*21:15 Birleşik Krallık saati/)
  assert.equal(banner.campaignBannerActive({ ...december, endsAt: '2027-01-01T00:00:00Z' }, Date.parse('2027-01-01T00:00:00Z')), false)
})

test('campaign trust and fare CTA use four-language cash and price wording without a price promise', () => {
  const expected = {
    en: ['No deposit. Pay your driver in cash.', 'See transfer prices'],
    de: ['Keine Anzahlung. Bar beim Fahrer zahlen.', 'Transferpreise ansehen'],
    ru: ['Без предоплаты. Оплата водителю наличными.', 'Посмотреть цены на трансфер'],
    tr: ['Ön ödeme yok. Şoförünüze nakit ödeyin.', 'Güzergâhınızın fiyatlarını görün'],
  }
  for (const [locale, [payment, routeFares]] of Object.entries(expected)) {
    const content = banner.campaignBannerContent({ ...december, bannerTemplate: 'XMAS_CLASSIC', restricted: true }, locale, decemberNow)
    assert.equal(content.payment, payment)
    assert.equal(content.routeFares, routeFares)
    assert.doesNotMatch(content.headline, /5\s*%|best price/)
  }
})
