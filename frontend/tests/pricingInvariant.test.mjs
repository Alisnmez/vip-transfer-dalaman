import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import { adminText } from '../src/shared/localization/adminTranslations.ts'
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { findTransferPrice, transferPrices, transferVehicles } from '../src/features/booking/pricing.ts'
import { createRequire } from 'node:module'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import ts from 'typescript'
import { alternativeResort } from '../src/shared/localization/route-locales.ts'
import { formatCurrency } from '../src/features/booking/formatters.ts'
import { matchesDestination, normalizeDestinationSearch } from '../src/shared/localization/destinationSearch.ts'
import { destinationLabel } from '../src/shared/localization/destinationLabels.ts'

const require = createRequire(import.meta.url)

// Transpile only the modules under test in memory; no generated files or extra dependencies.
function loadPriceModule(relative, mocks) {
  const source = readFileSync(new URL(relative, import.meta.url), 'utf8').replaceAll('import.meta.env', '({})')
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX,
  } })
  const module = { exports: {} }
  new Function('require', 'module', 'exports', outputText)(name => name in mocks ? mocks[name] : require(name), module, module.exports)
  return module.exports
}

const backendPrices = JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json', import.meta.url), 'utf8'))

test('all 531 backend fares and their exact frontend mirror use roundTrip = 2 * oneWay', () => {
  assert.deepEqual(transferPrices, backendPrices)
  assert.equal(transferPrices.length, 531)
  assert.equal(new Set(transferPrices.map(row => `${row.destination}\0${row.vehicleId}`)).size, 531)
  assert.equal(new Set(transferPrices.map(row => row.destination)).size, 59)
  for (const row of transferPrices) {
    const key = `${row.destination} / ${row.vehicleId}`
    assert.ok(Number.isFinite(row.oneWay) && row.oneWay > 0, key)
    assert.equal(row.roundTrip, row.oneWay * 2, key)
    assert.equal(findTransferPrice(row.destination, row.vehicleId, 'one-way'), row.oneWay, key)
    assert.equal(findTransferPrice(row.destination, row.vehicleId, 'round-trip'), row.oneWay * 2, key)
  }
  for (const destination of new Set(transferPrices.map(row => row.destination))) {
    assert.deepEqual(new Set(transferPrices.filter(row => row.destination === destination).map(row => row.vehicleId)),
      new Set(transferVehicles.map(vehicle => vehicle.id)))
  }
})

test('all 531 new normal tariffs match owner approval and retain the frozen previous sales evidence', () => {
  const sql = readFileSync(new URL('../../src/main/resources/db/migration/V19__owner_approved_normal_tariffs.sql', import.meta.url), 'utf8')
  const approved = new Map([...sql.matchAll(/\('((?:''|[^'])*)','((?:''|[^'])*)',(\d+\.\d{2}),(\d+\.\d{2}),-?\d+\)/g)]
    .map(match => [`${match[1].replaceAll("''", "'")}\0${match[2].replaceAll("''", "'")}`, { sale: Number(match[3]), normal: Number(match[4]) }]))
  assert.equal(approved.size, 531)
  const oneWaySnapshot = transferPrices.map(({ destination, vehicleId, oneWay }) => {
    const row = approved.get(`${destination}\0${vehicleId}`)
    assert.equal(oneWay, row.normal)
    return { destination, vehicleId, oneWay: row.sale }
  })
  const digest = createHash('sha256').update(JSON.stringify(oneWaySnapshot)).digest('hex')
  assert.equal(digest, 'bfa161283890b3195dc76d1af065e43c714c4020c7ee2809af24789fecd8fd57')
})

test('catalog regeneration retains all existing one-way prices and cannot revive independent round trips', () => {
  const root = mkdtempSync(join(tmpdir(), 'vip-pricing-catalog-'))
  try {
    for (const relative of ['scripts/pricing/extend-catalogue.py', 'docs/pricing/original-catalogue-2026-11-18.json',
      'docs/pricing/distance-inputs-2026-11-18.json', 'src/main/resources/transfer-prices.json', 'frontend/src/features/booking/pricing.ts']) {
      const target = join(root, relative)
      mkdirSync(join(target, '..'), { recursive: true })
      copyFileSync(new URL('../../' + relative, import.meta.url), target)
    }
    const path = join(root, 'src/main/resources/transfer-prices.json')
    const regenerate = () => execFileSync('python3', [join(root, 'scripts/pricing/extend-catalogue.py')], { encoding: 'utf8' })
    regenerate()
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), backendPrices)
    const changed = structuredClone(backendPrices)
    changed[0].oneWay = 60.25
    changed[0].roundTrip = 1
    writeFileSync(path, JSON.stringify(changed))
    regenerate()
    const regenerated = JSON.parse(readFileSync(path, 'utf8'))
    assert.equal(regenerated.length, 531)
    for (let index = 0; index < regenerated.length; index++) {
      assert.equal(regenerated[index].oneWay, changed[index].oneWay)
      assert.equal(regenerated[index].roundTrip, changed[index].oneWay * 2)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('frontend lookup derives round-trip even if a cached round-trip field is stale or missing', () => {
  const row = transferPrices.find(row => row.destination === 'Marmaris(Any Hotel)' && row.vehicleId === 'vip-minivan')
  const original = { oneWay: row.oneWay, roundTrip: row.roundTrip }
  try {
    row.oneWay = 60.25
    for (const stale of [115.5, 0, undefined, null, NaN]) {
      row.roundTrip = stale
      assert.equal(findTransferPrice(row.destination, row.vehicleId, 'one-way'), 60.25)
      assert.equal(findTransferPrice(row.destination, row.vehicleId, 'round-trip'), 120.5)
    }
  } finally {
    Object.assign(row, original)
  }
})

test('unknown routes or vehicles do not acquire an invented derived fare', () => {
  for (const trip of ['one-way', 'round-trip']) {
    assert.equal(findTransferPrice('Unknown destination', 'vip-minivan', trip), null)
    assert.equal(findTransferPrice('Marmaris(Any Hotel)', 'unknown-vehicle', trip), null)
  }
})

test('public price formatting preserves the existing GBP/EUR locale and two-decimal approach', () => {
  for (const [language, locale] of Object.entries({ en: 'en-GB', de: 'de-DE', ru: 'ru-RU' })) {
    for (const currency of ['GBP', 'EUR']) {
      assert.equal(formatCurrency(1234.5, currency, language), new Intl.NumberFormat(locale, {
        style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
      }).format(1234.5))
    }
  }
})

test('price presentation requires both a real higher original and a positive server saving', () => {
  const { PriceDisplay } = loadPriceModule('../src/components/PriceDisplay.tsx', {
    '../features/booking/formatters': { formatCurrency },
    '../shared/localization/language': { useLanguage: () => ({ language: 'en' }) },
  })
  const render = props => renderToStaticMarkup(createElement(PriceDisplay, { amount: 95, ...props }))
  for (const props of [{}, { original: 100 }, { saving: 5 }, { original: null, saving: 5 },
    { original: 100, saving: null }, { original: 95, saving: 5 }, { original: 90, saving: 5 },
    { original: 0, saving: 5 }, { original: -100, saving: 5 }, { original: 100, saving: 0 },
    { original: 100, saving: -5 }, { original: NaN, saving: 5 }, { original: Infinity, saving: 5 },
    { original: 100, saving: NaN }, { original: 100, saving: Infinity }]) {
    const html = render(props)
    assert.ok(html.includes('£95.00'), JSON.stringify(props))
    assert.ok(!html.includes('<s>'), JSON.stringify(props))
    assert.ok(!html.includes('You save'), JSON.stringify(props))
  }
  // The server-provided saving is shown verbatim, never recomputed from the two fares.
  const realSaving = render({ original: 100, saving: 3.25, compact: true, className: 'test-price' })
  assert.ok(realSaving.includes('<s>£100.00</s>'))
  assert.ok(realSaving.includes('You save £3.25'))
  assert.ok(realSaving.indexOf('<s>') < realSaving.indexOf('£95.00'))
  assert.ok(realSaving.includes('text-slate-500') && realSaving.includes('text-secondary'))
  assert.ok(realSaving.includes('test-price') && realSaving.includes('text-lg'))
  assert.ok(render({ amount: 0 }).includes('£0.00'))
  assert.ok(render({ amount: 0, original: 95, saving: 95 }).includes('You save £95.00'))
  for (const amount of [-1, NaN, Infinity]) {
    assert.equal(render({ amount, original: 100, saving: 5 }), '<span class="">Unavailable</span>')
  }
})

test('price presentation localizes real savings through the global language and currency format', () => {
  for (const [language, label] of Object.entries({ en: 'You save', de: 'Sie sparen', ru: 'Вы экономите' })) {
    const { PriceDisplay } = loadPriceModule('../src/components/PriceDisplay.tsx', {
      '../features/booking/formatters': { formatCurrency },
      '../shared/localization/language': { useLanguage: () => ({ language }) },
    })
    const html = renderToStaticMarkup(createElement(PriceDisplay, { amount: 95, original: 100, saving: 5, currency: 'EUR' }))
    assert.ok(html.includes(`${label} ${formatCurrency(5, 'EUR', language)}`))
    assert.ok(html.includes(formatCurrency(95, 'EUR', language)))
    assert.ok(html.includes({ en: 'Normal tariff', de: 'Regulärer Tarif', ru: 'Обычный тариф' }[language]))
    assert.ok(!html.includes('Original price') && !html.includes('Ursprünglicher Preis') && !html.includes('Первоначальная цена'))
    assert.ok(html.includes('sr-only'))
  }
})

test('price lookup preserves server final numeric fares and optional per-journey metadata', () => {
  const rows = [
    { destination: 'Dalyan', vehicleId: 'vip-minivan', oneWay: 47.5, roundTrip: 91.25, version: 1,
      originalOneWay: 50, originalRoundTrip: 100, savingOneWay: 2.5, savingRoundTrip: 8.75,
      tariffOneWay: 50, tariffRoundTrip: 100 },
    { destination: 'Kalkan', vehicleId: 'vip-minivan', oneWay: 95, roundTrip: 185, version: 1 },
  ]
  const lookup = (loadedRevision = 0, error = '') => {
    const states = [rows, 0, loadedRevision, error]
    const { useTransferPrices } = loadPriceModule('../src/features/booking/useTransferPrices.ts', {
      react: { useState: () => [states.shift(), () => {}], useEffect: () => {}, useCallback: fn => fn },
      './api': { request: () => { throw new Error('No backend call is permitted in this test.') } },
    })
    return useTransferPrices()
  }
  const current = lookup()
  assert.equal(current.findPrice('Dalyan', 'vip-minivan', 'one-way'), 47.5)
  assert.equal(current.findPrice('Dalyan', 'vip-minivan', 'round-trip'), 91.25)
  assert.deepEqual(current.findPriceDisplay('Dalyan', 'vip-minivan', 'one-way'), { amount: 47.5, original: 50, saving: 2.5 })
  assert.deepEqual(current.findPriceDisplay('Dalyan', 'vip-minivan', 'round-trip'), { amount: 91.25, original: 100, saving: 8.75 })
  assert.deepEqual(current.findPriceDisplay('Kalkan', 'vip-minivan', 'round-trip'), { amount: 185, original: null, saving: null })
  assert.equal(current.findPriceDisplay('Unknown', 'vip-minivan', 'one-way'), null)
  assert.equal(current.findPriceDisplay('Dalyan', 'unknown', 'one-way'), null)
  for (const unavailable of [lookup(-1), lookup(0, 'Unavailable')]) {
    assert.equal(unavailable.findPrice('Dalyan', 'vip-minivan', 'one-way'), null)
    assert.equal(unavailable.findPriceDisplay('Dalyan', 'vip-minivan', 'one-way'), null)
  }
  const writes = []
  let hookIndex = 0
  const { RoutePricePage } = loadPriceModule('../src/pages/admin/RoutePricePage.tsx', {
    '../../shared/localization/adminCopy': { useAdminCopy: () => adminText.bind(null, 'en') },
    react: { useMemo: fn => fn(), useState: value => { const slot = hookIndex++; return [typeof value === 'function' ? value() : value, next => writes.push({ slot, next })] }, useEffect: () => {} },
    '../../features/booking/partnerAdminApi': { listOffers: () => Promise.resolve([]) },
    '../../features/booking/useTransferPrices': { useTransferPrices: () => ({ ...current, loading: false, refresh: () => {}, replacePrice: () => {} }) },
    '../../hooks/useAsyncAction': { useAsyncAction: () => ({ processing: false }) },
    '../../features/booking/api/errors': { BookingApiError: class extends Error {} },
    '../../features/booking/formatters': { formatCurrency },
    '../../features/booking/bookingVehicles': { bookingVehicles: [{ id: 'vip-minivan', name: 'VIP minivan' }] },
  })
  const admin = RoutePricePage()
  const html = renderToStaticMarkup(admin)
  // Admin now displays sale prices separately, never using them as editable normal tariffs.
  assert.ok(html.includes('Sale price (one way)') && html.includes('Sale price (round trip)'))
  const dalyan = html.match(/<tr[^>]*>\s*<td[^>]*>Dalyan<\/td>[\s\S]*?<\/tr>/)?.[0]
  assert.ok(dalyan, 'Dalyan tariff row is rendered')
  const cells = [...dalyan.matchAll(/<td[^>]*>([^<]*)<\/td>/g)].map(match => match[1])
  assert.deepEqual(cells.slice(2, 6), ['£50.00', '£100.00', '£47.50', '£91.25'])
  function editButton(element) {
    if (Array.isArray(element)) return element.map(editButton).find(Boolean)
    if (!element || typeof element !== 'object') return null
    return element.props?.['aria-label'] === 'Edit Dalyan VIP minivan' ? element : editButton(element.props?.children)
  }
  editButton(admin).props.onClick()
  // Identify the price editor's consecutive state writes (editing row, then normal fare),
  // not their absolute positions among unrelated panel reset writes.
  const editWrite = writes.find(entry => entry.next?.destination === 'Dalyan' && entry.next?.vehicleId === 'vip-minivan')
  assert.ok(editWrite, 'Edit selects the requested normal tariff row')
  assert.equal(editWrite.next.oneWay, 50)
  assert.equal(writes.find(entry => entry.slot === editWrite.slot + 1)?.next, '50.00')
  assert.ok(!writes.some(entry => entry.next === '47.50'), 'Discounted fare must never populate the normal tariff editor')
  const previousWindow = globalThis.window
  globalThis.window = new EventTarget()
  const effects = [], updates = [], states = [rows, 0, 0, '']
  let cleanup
  try {
    const module = loadPriceModule('../src/features/booking/useTransferPrices.ts', {
      react: { useState: () => [states.shift(), next => updates.push(next)], useEffect: fn => effects.push(fn), useCallback: fn => fn },
      './api': { request: () => { throw new Error('No backend call is permitted in this listener test.') } },
    })
    module.useTransferPrices()
    cleanup = effects[1]()
    window.dispatchEvent(new Event(module.campaignPricingChangeEvent))
    assert.equal(updates.length, 1)
    cleanup()
    window.dispatchEvent(new Event(module.campaignPricingChangeEvent))
    assert.equal(updates.length, 1, 'unmounted hook must not refresh')
  } finally { cleanup?.(); globalThis.window = previousWindow }
})

test('public price minima retain comparison metadata from the same winning backend row', () => {
  const rows = [
    { destination: 'Marmaris(Any Hotel)', vehicleId: 'first', oneWay: 95, roundTrip: 190, originalOneWay: 100, savingOneWay: 5 },
    { destination: 'Marmaris(Any Hotel)', vehicleId: 'second', oneWay: 80, roundTrip: 160, originalOneWay: 120, savingOneWay: 40 },
  ]
  const PriceDisplay = () => null
  const commonMocks = {
    '../../content/guides/lithuanianGuides': { lithuanianGuides: {} },
    '../../content/guides/turkishGuides': { turkishGuides: {} },
    '../../shared/localization/turkishPreview': { turkishPreviewEnabled: () => false },
    '../../shared/localization/destinationSearch': { matchesDestination, normalizeDestinationSearch },
    './AirportPreview': { AirportLinks: () => null },
    '../../shared/localization/paymentCopy': { paymentCopy },
    '../../shared/localization/destinationLabels': { destinationLabel },
    '../../components/PriceDisplay': { PriceDisplay },
    '../../shared/localization/language': { useLanguage: () => ({ language: 'en', setLanguage: () => {} }) },
    './PublicNavbar': { PublicNavbar: () => null },
    './HomeCampaignArt': { HomeCampaignArt: () => null },
    'react-router-dom': { Link: 'a', useOutletContext: () => null, useSearchParams: () => [new URLSearchParams()], useParams: () => ({ slug: 'marmaris' }), useLocation: () => ({ pathname: '/routes/marmaris' }) },
    '../../shared/localization/route-locales': { alternativeResort, routeLanguagePath: slug => `/routes/${slug}`, matchLocalizedRoute: () => null, routeLanguageLabels: { en: { vehicle: 'Vehicle', passengers: 'Passengers', luggage: 'Luggage' } } },
  }
  function displays(element) {
    if (Array.isArray(element)) return element.flatMap(displays)
    if (!element || typeof element !== 'object') return []
    return element.type === PriceDisplay ? [element.props] : displays(element.props?.children)
  }
  const vehicles = rows.map(row => ({ id: row.vehicleId, bookingVehicleId: row.vehicleId }))
  const { RoutesPage } = loadPriceModule('../src/pages/public/RoutesPage.tsx', {
    ...commonMocks,
    react: { useMemo: fn => fn(), useState: initial => [typeof initial === 'function' ? initial() : initial, () => {}] },
    '../../features/booking/bookingVehicles': { bookingVehicles: vehicles },
    '../../features/booking/useTransferPrices': { useTransferPrices: () => ({ prices: rows }) },
    '../../features/route-price/routeJourney': { routeJourneyContent: () => ({ minutes: 60 }) },
  })
  const featuredFare = displays(RoutesPage())[0]
  assert.deepEqual({ amount: featuredFare.amount, original: featuredFare.original, saving: featuredFare.saving }, { amount: 80, original: 120, saving: 40 })
  const { RouteDetailPage } = loadPriceModule('../src/pages/public/RouteDetailPage.tsx', {
    ...commonMocks,
    '../../content/guides': { travelGuides: [] },
    '../../features/vehicle-type/fleetCatalogue': { fleetCatalogue: vehicles },
    '../../features/booking/pricing': { transferPrices: rows },
    '../../features/booking/paymentTerms': { convertGbpToEur: amount => amount },
    '../../features/route-price/airport-arrival-notes.json': { __esModule: true, default: { marmaris: { en: 'Arrival notes' } } },
    '../../features/route-price/routeJourney': { routeJourneyContent: () => undefined },
    '../../features/booking/useTransferPrices': { useTransferPrices: () => ({
      findPriceDisplay: (_, vehicleId, trip) => {
        const row = rows.find(value => value.vehicleId === vehicleId)
        return { amount: trip === 'round-trip' ? row.roundTrip : row.oneWay, original: row.originalOneWay, saving: row.savingOneWay }
      },
    }) },
  })
  assert.deepEqual(displays(RouteDetailPage())[0], { amount: 80, original: 120, saving: 40 })
})
