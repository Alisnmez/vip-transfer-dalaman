import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import { alternativeResort } from '../src/shared/localization/route-locales.ts'
import { transferPrices } from '../src/features/booking/pricing.ts'
import { fleetCatalogue } from '../src/features/vehicle-type/fleetCatalogue.ts'
import { formatCurrency } from '../src/features/booking/formatters.ts'

const source = readFileSync(new URL('../src/pages/public/RouteDetailPage.tsx', import.meta.url), 'utf8')
const require = createRequire(import.meta.url)
const compiled = ts.transpileModule(source, {
  fileName: 'RouteDetailPage.tsx',
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const priceCompiled = ts.transpileModule(readFileSync(new URL('../src/components/PriceDisplay.tsx', import.meta.url), 'utf8'), {
  fileName: 'PriceDisplay.tsx',
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX },
}).outputText
const routes = {
  marmaris: 'Marmaris(Any Hotel)', fethiye: 'Fethiye City Center(Any Hotel)',
  oludeniz: 'Oludeniz(Any Hotel)', gocek: 'Gocek', icmeler: 'Icmeler(Any Hotel)',
  dalyan: 'Dalyan', sarigerme: 'Sarigerme', kalkan: 'Kalkan', kas: 'Kas',
}
const locales = { en: 'en-GB', de: 'de-DE', ru: 'ru-RU', tr: 'tr-TR', lt: 'lt-LT' }
const requests = { en: 'Request a transfer', de: 'Transfer anfragen', ru: 'Запросить трансфер', tr: 'Transfer rezervasyonu yap', lt: 'Užsisakyti pervežimą' }
const currency = (value, language, code) => new Intl.NumberFormat(locales[language], {
  style: 'currency', currency: code, minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(value)

// Import-boundary mocks keep this focused on the real page implementation. No hooks,
// network calls, production submissions, shared browser or helper file edits are needed.
function renderRoute({ slug = 'fethiye', language = 'en', loading = false, error = '', priceLookup, localized = false } = {}) {
  const conversionInputs = []
  const mockedImports = {
    '../../shared/localization/paymentCopy': { paymentCopy },
    'react-router-dom': {
      Link: ({ to, children, ...props }) => createElement('a', { ...props, href: to }, children),
      useParams: () => ({ slug: localized ? undefined : slug }),
      useLocation: () => ({ pathname: localized ? `/${language}/dalaman-${slug}-transfer` : `/routes/${slug}` }),
    },
    '../../content/guides': { travelGuides: [] },
    '../../content/guides/lithuanianGuides': { lithuanianGuides: {} },
    '../../content/guides/turkishGuides': { turkishGuides: {} },
    '../../shared/localization/turkishPreview': { turkishPreviewEnabled: () => true },
    '../../features/vehicle-type/fleetCatalogue': { fleetCatalogue },
    '../../features/booking/pricing': { transferPrices },
    '../../features/booking/useTransferPrices': {
      useTransferPrices: enabled => {
        assert.equal(enabled, slug in routes, 'Live fares must be enabled for every supported route')
        return {
          loading, error,
          findPriceDisplay: (destination, vehicleId, tripType) => {
            const amount = priceLookup ? priceLookup(destination, vehicleId, tripType)
              : transferPrices.find(price => price.destination === destination && price.vehicleId === vehicleId)?.[tripType === 'round-trip' ? 'roundTrip' : 'oneWay']
            return amount == null ? null : { amount }
          },
        }
      },
    },
    '../../features/booking/paymentTerms': {
      // Deliberately not a real exchange rate: proves the page delegates conversion
      // to the agreed shared API rather than duplicating or parsing a formatted fare.
      convertGbpToEur: amount => { conversionInputs.push(amount); return amount + 7.25 },
    },
    '../../features/route-price/airport-arrival-notes.json': {
      __esModule: true,
      default: Object.fromEntries(Object.keys(routes).map(key => [key, { en: 'Arrival details', de: 'Ankunft', ru: 'Прибытие', tr: 'Varış bilgileri' }])),
    },
    '../../features/route-price/routeJourney': { routeJourneyContent: () => null },
    '../../shared/localization/language': { useLanguage: () => ({ language, setLanguage: () => {} }) },
    './PublicNavbar': { PublicNavbar: () => null },
    '../../shared/localization/route-locales': {
      alternativeResort,
      matchLocalizedRoute: () => localized ? { slug, copy: { heading: 'Localized transfer heading', intro: 'Localized introduction' } } : null,
      routeLanguageLabels: Object.fromEntries(Object.keys(locales).map(key => [key, { name: key, fleet: 'Fleet', vehicle: 'Vehicle', passengers: 'Passengers', luggage: 'Luggage', fare: 'Fares' }])),
      routeLanguages: Object.keys(locales), routeLanguagePath: (destination, lang) => `/${lang}/${destination}`,
    },
  }
  const priceModule = { exports: {} }
  new Function('require', 'module', 'exports', priceCompiled)(name => {
    if (name === '../features/booking/formatters') return { formatCurrency }
    if (name === '../shared/localization/language') return mockedImports['../../shared/localization/language']
    return require(name)
  }, priceModule, priceModule.exports)
  mockedImports['../../components/PriceDisplay'] = priceModule.exports
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled)(
    name => Object.hasOwn(mockedImports, name) ? mockedImports[name] : require(name), module, module.exports,
  )
  const html = renderToStaticMarkup(createElement(module.exports.RouteDetailPage))
  const hero = html.slice(html.indexOf('data-route-landing-hero'), html.indexOf('<p class="mt-6 max-w-3xl'))
  return { html, hero, conversionInputs }
}

function assertRequest(hero, slug, language) {
  const formPath = language === 'de' ? '/de/booking' : '/booking'
  assert.ok(hero.includes(`href="${formPath}?destination=${encodeURIComponent(routes[slug])}"`), `${slug}/${language}: exact booking destination`)
  assert.ok(hero.includes(`>${requests[language]}</a>`), `${slug}/${language}: visible route request link`)
  assert.match(hero, /min-h-12 w-full/)
  assert.match(hero, /aria-describedby="route-starting-fare route-payment-terms"/)
  // Check positioning utilities, irrespective of the copy ("fixed" also describes fares).
  for (const [, classes] of hero.matchAll(/class="([^"]*)"/g)) {
    assert.doesNotMatch(classes, /fixed|sticky|z-\d+/)
  }
}

test('all nine route heroes expose a request CTA and current GBP/EUR fare in EN, DE, RU, TR and LT', () => {
  for (const [slug, destination] of Object.entries(routes)) {
    for (const language of Object.keys(locales)) {
      const { html, hero, conversionInputs } = renderRoute({ slug, language })
      assertRequest(hero, slug, language)
      assert.ok(hero.includes(paymentCopy[language].fixedFare), slug + '/' + language)
      const vehicleIds = new Set(fleetCatalogue.map(vehicle => vehicle.bookingVehicleId))
      const minimum = Math.min(...transferPrices.filter(price => price.destination === destination && vehicleIds.has(price.vehicleId)).map(price => price.oneWay))
      assert.ok(hero.includes(currency(minimum, language, 'GBP')), `${slug}/${language}: GBP primary fare`)
      assert.ok(hero.includes(currency(minimum + 7.25, language, 'EUR')), `${slug}/${language}: helper-derived EUR alternative`)
      assert.deepEqual(conversionInputs, [minimum])
      assert.ok(hero.indexOf(currency(minimum, language, 'GBP')) < hero.indexOf(currency(minimum + 7.25, language, 'EUR')))
      assert.ok(html.indexOf('<h1') < html.indexOf('data-route-landing-hero'))
      assert.ok(html.indexOf('data-route-landing-hero') < html.indexOf('<section'))
    }
  }
})

test('loading and error states keep the hero CTA and never display catalogue fallback fares', () => {
  for (const slug of Object.keys(routes)) {
    for (const language of Object.keys(locales)) {
      for (const state of [{ loading: true }, { error: 'Network failed' }]) {
        const { hero, conversionInputs } = renderRoute({ slug, language, ...state, priceLookup: () => 999 })
        assertRequest(hero, slug, language)
        assert.match(hero, /role="status"/)
        assert.doesNotMatch(hero, /999|£|€/)
        assert.deepEqual(conversionInputs, [])
      }
    }
  }
  assert.match(renderRoute({ loading: true }).hero, /Loading current prices…/)
  assert.match(renderRoute({ error: 'Network failed' }).hero, /Current prices could not be loaded\./)
})

test('missing, non-numeric and invalid live fares show a quote request without fabricated prices', () => {
  for (const value of [null, undefined, NaN, Infinity, -1, 0, '42.50']) {
    const { hero, conversionInputs } = renderRoute({ priceLookup: () => value })
    assertRequest(hero, 'fethiye', 'en')
    assert.match(hero, /Request the current fare from our team\./)
    assert.doesNotMatch(hero, /£|€|NaN|Infinity|42\.50/)
    assert.deepEqual(conversionInputs, [])
  }
})

test('starting fare comes from exact route numeric live prices, not another Fethiye area or static catalogue', () => {
  const lookups = []
  const { hero, conversionInputs } = renderRoute({
    priceLookup: (destination, vehicleId, tripType) => {
      lookups.push(destination)
      return tripType === 'one-way' ? vehicleId === 'vip-minivan' ? 63.75 : 90 : 180
    },
  })
  assert.ok(lookups.every(destination => destination === routes.fethiye))
  assert.match(hero, />From<\/span>/)
  assert.ok(hero.includes(currency(63.75, 'en', 'GBP')))
  assert.match(hero, /per vehicle · One way/)
  assert.deepEqual(conversionInputs, [63.75])
  assert.doesNotMatch(hero, /Calis|Çalış|£42\.50/)
  assert.match(source, /import \{ convertGbpToEur \} from '\.\.\/\.\.\/features\/booking\/paymentTerms'/)
})

test('localized route resolution retains the same destination CTA and translated cash confirmation copy', () => {
  const terms = {
    en: /GBP or EUR cash on the service day\. Review the published fare before submitting; your booking is confirmed after a successful save\./,
    de: /Barzahlung in GBP oder EUR am Tag der Fahrt\. Prüfen Sie vor dem Absenden den veröffentlichten Preis\. Ihre Buchung wird nach erfolgreicher Speicherung bestätigt\./,
    ru: /Оплата наличными в GBP или EUR в день поездки\. Проверьте опубликованную цену перед отправкой\. Бронирование подтверждается после успешного сохранения\./,
    tr: /GBP veya EUR.*nakit/i,
    lt: /grynaisiais GBP arba EUR.*patvirtinamas/,
  }
  for (const language of Object.keys(locales)) {
    const { hero, html } = renderRoute({ language, localized: true })
    assertRequest(hero, 'fethiye', language)
    assert.match(hero, terms[language])
    assert.match(html, /Localized transfer heading/)
    assert.doesNotMatch(hero, /after reviewing your request|nach Prüfung Ihrer Anfrage|после проверки заявки/)
    assert.doesNotMatch(hero, /instant confirmation|instantly confirmed|free cancellation|sofort bestätigt|kostenlose Stornierung|мгновенное подтверждение|бесплатная отмена/i)
  }
})

test('mobile hero reduces top/heading space and retains a second request link lower down', () => {
  const { html } = renderRoute()
  assert.match(html, /pt-28 sm:px-8 sm:pt-36/)
  assert.match(html, /text-3xl font-bold text-admin-primary sm:text-5xl/)
  assert.equal(html.split(`href="/booking?destination=${encodeURIComponent(routes.fethiye)}"`).length - 1, 2)
})

test('the example splits the live one-way Standard Vito fare without changing the booking total', () => {
  const priceLookup = (key, vehicle, trip) => key === 'Kas' && vehicle === 'vip-minivan' && trip === 'one-way' ? 93.5 : null
  const { html } = renderRoute({ slug: 'kas', priceLookup })
  assert.ok(html.includes('£93.50') && html.includes('£23.38 each one way'))
  for (const options of [{ loading: true }, { error: 'Offline' }, { priceLookup: () => null }, { priceLookup: () => -1 }]) {
    assert.ok(!renderRoute({ slug: 'kas', ...options }).html.includes('data-fare-example'))
  }
})

test('Icmeler shows one-way and return prices from its own route with a separate Marmaris link', () => {
  const { html } = renderRoute({ slug: 'icmeler', priceLookup: (destination, id, type) => {
    assert.equal(destination, 'Icmeler(Any Hotel)')
    return type === 'one-way' ? 45 : 90
  } })
  assert.match(html, /href="\/en\/marmaris"/)
  assert.ok(html.includes('£45.00') && html.includes('£90.00'))
  assert.match(html, /href="\/booking\?destination=Icmeler\(Any%20Hotel\)"/)
})
