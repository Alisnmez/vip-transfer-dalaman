import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const catalogue = JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json', import.meta.url), 'utf8')).map(item => ({ ...item, version: -1 }))

test.beforeEach(async ({ page }) => {
  await page.route('**/campaigns', route => route.fulfill({ json: [] }))
  await page.route('**/campaigns/quote?*', route => {
    const params = new URL(route.request().url()).searchParams
    const destination = params.get('pickup') === 'Dalaman Airport' ? params.get('destination') : params.get('pickup')
    const fare = catalogue.find(row => row.destination === destination && row.vehicleId === params.get('vehicle'))
    if (!fare) return route.fulfill({ status: 400, json: { message: 'Unknown fixture route' } })
    const total = params.get('trip') === 'round-trip' ? fare.roundTrip : fare.oneWay
    return route.fulfill({ json: { original: total, discount: 0, total } })
  })
  await page.route('**/route-prices', route => route.request().method() === 'GET' && !route.request().isNavigationRequest()
    ? route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(catalogue) })
    : route.continue())
})

for (const width of [390, 1280]) {
  test('Turkish TEST language persists and keeps the original booking destination at '+width, async ({page}) => {
    await page.setViewportSize({width,height:900})
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    const base = 'http://127.0.0.1:4173'
    await page.goto(base + '/')
    await page.locator('header').getByRole('combobox').selectOption('tr')
    await expect(page.locator('html')).toHaveAttribute('lang','tr')
    await expect(page.getByRole('heading', {name:'Dalaman Havalimanı Özel Transferleri'})).toBeVisible()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang','tr')
    await page.goto(base + '/routes')
    await page.getByPlaceholder('Varış noktası ara').fill('İçmeler')
    await expect(page.getByRole('heading',{name:'Güzergâh ve fiyatınızı bulun'})).toBeVisible()
    await expect(page.locator('#all-routes')).toContainText('İçmeler (Herhangi bir otel)')
    await page.goto(base + '/tr/routes/marmaris')
    await expect(page.locator('main h1')).toHaveText('Dalaman Havalimanı – Marmaris Özel Transfer')
    await page.locator('[data-route-landing-hero]').getByRole('link',{name:'Transfer rezervasyonu yap'}).click()
    await expect(page.getByRole('combobox',{name:'Varış Noktası',exact:true})).toHaveValue('Marmaris(Any Hotel)')
    await expect(page.getByRole('combobox',{name:'Varış Noktası',exact:true}).locator('option[value="Marmaris(Any Hotel)"]')).toHaveText('Marmaris (Herhangi bir otel)')
    await page.goto(base + '/guides/dalaman-airport-to-marmaris')
    await expect(page.locator('main article h1')).toContainText('Marmaris')
    await expect(page.getByText('Ek kaynaklar',{exact:true})).toBeVisible()
    await page.goto(base + '/booking/lookup')
    await expect(page.locator('main h1')).toHaveText('Rezervasyonumu Yönet')
    await page.goto(base + '/partners')
    await expect(page.getByText('İşletmeniz hakkında bilgi verin',{exact:true})).toBeVisible()
    await page.locator('header').getByRole('combobox').selectOption('en')
    await expect(page.locator('html')).toHaveAttribute('lang','en')
    expect(errors).toEqual([])
  })
}

import { turkishPublicPaths, turkishPage } from '../src/shared/localization/turkishPages.ts'
import { turkishPath } from '../src/shared/localization/turkishPreview.ts'
import { localizedRouteCopy } from '../src/shared/localization/route-locales.ts'
const allPaths = [...turkishPublicPaths.map(turkishPath), ...Object.keys(localizedRouteCopy).map(slug => '/tr/routes/' + slug), '/tr/booking/lookup']
for (const width of [320, 1024, 1440]) {
  test('Turkish direct links, responsive layout and metadata at ' + width, async ({page}) => {
    test.setTimeout(120000)
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.setViewportSize({width,height:900})
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent','denied'))
    for (const path of allPaths) {
      await page.goto('http://127.0.0.1:4173' + path, { waitUntil: 'domcontentloaded' })
      await expect(page.locator('header select'), path).toHaveValue('tr')
      await expect(page.locator('html'), path).toHaveAttribute('lang', 'tr')
      await expect(page.locator('main h1').first(), path).toBeVisible()
      const title = turkishPage(path)?.title || localizedRouteCopy[path.split('/').pop()].tr.heading + ' | DalamanWay'
      await expect(page, path).toHaveTitle(title)
      await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
      await expect(page.locator('link[rel=canonical]')).toHaveCount(0)
      if (path === '/tr/routes') {
        await expect(page.locator('#all-routes article')).toHaveCount(59)
        await page.evaluate(() => document.fonts.ready)
        expect(await page.locator('#all-routes article a').evaluateAll(links =>
          links.every(link => link.getBoundingClientRect().right <= innerWidth)), path).toBeTruthy()
      }
      expect.soft(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(width)
    }
    expect(errors).toEqual([])
  })
  test('language changes preserve the query, fragment and the header layout at ' + width, async ({page}) => {
    await page.setViewportSize({width,height:900})
    await page.goto('http://127.0.0.1:4173/routes?vehicle=vito#all-routes')
    for (const lang of ['tr', 'de', 'ru', 'en']) {
      await page.locator('header select').selectOption(lang)
      await expect(page.locator('html')).toHaveAttribute('lang',lang)
      await expect(page).toHaveURL('http://127.0.0.1:4173' + (lang === 'tr' ? '/tr' : '') + '/routes?vehicle=vito#all-routes')
      expect.soft(await page.evaluate(() => {
        const elements = [...document.querySelectorAll('header > div > *')].map(e => e.getBoundingClientRect()).filter(r => r.width)
        return elements.every((r,i) => r.left >= 0 && r.right <= innerWidth && (!i || r.left >= elements[i-1].right))
      }), lang).toBeTruthy()
    }
  })
}

async function verifyLithuanianBooking(page, origin, width) {
  await page.setViewportSize({ width, height: 900 })
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.goto(origin + '/')
  const languages = page.locator('header select').first()
  await expect(languages.locator('option[value="lt"]')).toHaveText('Lietuvių')
  await languages.selectOption('lt')
  await expect(page.locator('html')).toHaveAttribute('lang', 'lt')
  await expect(page.getByRole('heading', { name: 'Privatūs pervežimai iš Dalamano oro uosto', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Atmesti', exact: true }).click()
  await page.goto(origin + '/routes/marmaris')
  await expect(page.getByRole('heading', { name: /Privatus pervežimas iš Dalamano oro uosto.*Marmaris/ }).first()).toBeVisible()
  await page.goto(origin + '/booking?destination=Marmaris')
  await page.reload()
  await expect(languages).toHaveValue('lt')
  await expect(page.locator('#booking-destination')).toHaveValue('Marmaris(Any Hotel)')
  const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
  await page.getByLabel(/Paėmimo data/).first().fill(day)
  await page.locator('input[type=time]').first().fill('15:30')
  const card = page.getByRole('button').filter({ has: page.getByRole('heading', { name: 'Standard Vito', exact: true }) })
  await expect(card).toContainText(/£|GBP/, { timeout: 30000 })
  await card.click()
  for (const lang of ['tr', 'lt']) {
    await languages.selectOption(lang)
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(page.locator('#booking-destination')).toHaveValue('Marmaris(Any Hotel)')
    await expect(page.locator('input[type=date]').first()).toHaveValue(day)
    await expect(page.locator('input[type=time]').first()).toHaveValue('15:30')
  }
  await page.getByRole('button', { name: 'Toliau – keleivio duomenys' }).click()
  await expect(page.getByLabel(/Vardas/).first()).toBeVisible()
  expect(errors).toEqual([])
}

for (const width of [390, 1280]) {
  test('Lithuanian and Turkish preserve booking data at ' + width, async ({ page }) => {
    await verifyLithuanianBooking(page, 'http://127.0.0.1:4173', width)
  })
}

const regional = JSON.parse(readFileSync(new URL('../../src/main/resources/regional-test-prices.json', import.meta.url), 'utf8'))
function fares(code) {
  return Object.entries(regional[code]).flatMap(([destination, vehicles]) =>
    Object.entries(vehicles).map(([vehicleId, source]) => {
      const oneWay = Math.ceil(source * 2) / 2
      return { origin: code, destination, vehicleId, oneWay, roundTrip: 2 * oneWay, version: -1 }
    }))
}

for (const width of [390, 1280]) {
  test('Dalaman search and regional fleet, return and airport switch at ' + width, async ({ page }) => {
    await page.route('**/route-prices?origin=*', route => {
      const code = new URL(route.request().url()).searchParams.get('origin')
      return route.fulfill({ json: fares(code) })
    })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
    await page.goto('http://127.0.0.1:4173/routes')
    const results = page.locator('#all-routes article')
    const search = page.locator('#all-routes input[type=search]')
    for (const [q, key] of [['Kaş', 'Kas'], ['Ölü Deniz', 'Oludeniz'], ['Kalkan', 'Kalkan']]) {
      await search.fill(q)
      await expect(results).toHaveCount(1)
      await expect(results.locator('a[href*="booking?"]').first()).toHaveAttribute('href', new RegExp('destination=' + key))
    }
    await search.fill('Bodrum')
    await expect(results).toHaveCount(14)
    for (const code of ['AYT', 'BJV']) {
      await page.locator('[data-airport-links] a[href*="origin=' + code + '"]').click()
      const list = page.locator('[data-airport-preview="' + code + '"]')
      await expect(list.locator('li')).toHaveCount(16)
      await expect(list.locator('[data-vehicle]')).toHaveCount(fares(code).length)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    await page.goBack()
    const preview = page.locator('[data-airport-preview="AYT"]')
    await preview.getByRole('searchbox').fill('Kas')
    await expect(preview.locator('li')).toHaveCount(1)
    await preview.getByRole('searchbox').fill('Side')
    await preview.getByRole('combobox').last().selectOption('round-trip')
    const row = preview.locator('[data-town="Side"] [data-vehicle="premium-vip-minivan"]')
    await expect(row).toContainText('£102.00')
    await row.locator('a').click()
    await expect(page.locator('#booking-pickup')).toHaveValue('Antalya Airport')
    await expect(page.locator('#booking-destination')).toHaveValue('Side')
    await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toContainText('£102.00')
    await page.getByText('Swap pickup and destination', {exact:false}).first().click()
    await expect(page.locator('#booking-destination')).toHaveValue('Antalya Airport')
    await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toContainText('£102.00')
    await page.locator('#booking-airport').selectOption('BJV')
    await expect(page.locator('#booking-pickup')).toHaveValue('Milas-Bodrum Airport')
    await expect(page.locator('#booking-destination')).toHaveValue('')
    await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toHaveCount(0)
    await expect(page.locator('[data-selected-fare]').filter({hasText: /£102\.00/})).toHaveCount(0)
    await page.locator('#booking-destination').selectOption('Bitez')
    await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toContainText('£31.00')
    await page.locator('#booking-airport').selectOption('DLM')
    await expect(page.locator('#booking-pickup')).toHaveValue('Dalaman Airport')
    await expect(page.locator('#booking-destination')).toHaveValue('')
  })
}

test('ambiguous and mismatched links cannot mount Dalaman quotes or booking inputs', async ({ page }) => {
  const requests = []
  page.on('request', request => {
    if (/route-prices|campaigns\/quote/.test(request.url())) requests.push(request.url())
  })
  for (const path of ['/routes/kalkan?origin=AYT', '/booking/passenger?origin=BJV',
    '/routes?origin=DLM&origin=BJV', '/booking?origin=unknown', '/booking?origin=BJV&origin=AYT']) {
    await page.goto('http://127.0.0.1:4173' + path)
    await expect(page.locator('[data-airport-preview="invalid"]')).toBeVisible()
    await expect(page.locator('#booking-destination, #all-routes')).toHaveCount(0)
  }
  expect(requests).toEqual([])
})

test('old Dalaman response and delayed airport replies never supply a regional quote', async ({ page }) => {
  await page.route('**/route-prices?origin=AYT', async route => {
    await new Promise(resolve => setTimeout(resolve, 600))
    await route.fulfill({ json: fares('AYT') }).catch(() => {})
  })
  await page.route('**/route-prices?origin=BJV', route => route.fulfill({ json: catalogue }))
  await page.goto('http://127.0.0.1:4173/routes?origin=AYT')
  await page.locator('[data-airport-links] a[href*="origin=BJV"]').click()
  const scope = page.locator('[data-airport-preview="BJV"]')
  await expect(scope.getByRole('alert')).toBeVisible()
  await expect(scope.locator('a[href*="booking"]')).toHaveCount(0)
  await expect(scope).not.toContainText('£')
})

for (const [width, prefix, origin, town, price] of [
  [390, '/tr', 'AYT', 'Side', '51,00'],
  [1280, '', 'BJV', 'Bitez', '31.00'],
]) {
  test('public catalogue links to the correct booking airport at ' + width, async ({ page, request }) => {
    // Fulfil the public hostname entirely from local fixtures. Never send a live request.
    const writes = []
    await page.route('**/*', async route => {
      const req = route.request()
      const url = new URL(req.url())
      if (req.method() !== 'GET') {
        writes.push(url.pathname)
        return route.abort()
      }
      if (url.pathname.endsWith('/route-prices')) {
        const code = url.searchParams.get('origin')
        return route.fulfill({ json: code ? fares(code) : catalogue, headers: { 'Access-Control-Allow-Origin': '*' } })
      }
      if (url.hostname !== 'dalamanway.com') return route.abort()
      const response = await request.get('http://127.0.0.1:4173' + url.pathname + url.search, {maxRedirects: 0})
      return route.fulfill({response})
    })
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
    await page.setViewportSize({width, height: 900})
    await page.goto('https://dalamanway.com' + prefix + '/routes?origin=' + origin)
    await expect(page).toHaveURL(new RegExp('/routes[?]origin=' + origin + '$'))
    const main = page.locator('[data-airport-preview="' + origin + '"]')
    await expect(main.locator('[data-town]')).toHaveCount(16)
    await expect(main.locator('[data-town="' + town + '"]')).toContainText(price)
    await expect(main.locator('[data-airport-notice]')).not.toBeEmpty()
    await expect(main).not.toContainText('TEST only')
    await expect(main.locator('form,input[type=email],input[type=tel]')).toHaveCount(0)
    await expect(main.locator('[data-vehicle] a[href*="booking?origin=' + origin + '"]')).toHaveCount(fares(origin).length)
    await expect(page.locator('header a[href*="booking?origin=' + origin + '"]').first()).toHaveCount(1)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await main.locator('[data-town="' + town + '"] [data-vehicle] a').first().click()
    await expect(page.locator('#booking-airport')).toHaveValue(origin)
    await expect(page.locator('#booking-destination')).toHaveValue(town)
    // Leave the intercepted document before draining any outstanding local image requests.
    // No requests from the public hostname may escape to the network during teardown.
    await page.goto('about:blank')
    await page.unrouteAll({ behavior: 'wait' })
    expect(writes).toEqual([])
  })
}

for (const [origin, airport, town, vehicle, trip, reverse, total] of [
  ['AYT', 'Antalya Airport', 'Side', 'premium-vip-minivan', 'one-way', false, 48.5],
  ['BJV', 'Milas-Bodrum Airport', 'Bitez', 'vip-minivan', 'round-trip', true, 58.5],
]) {
  test(origin + ' isolated booking saves the correct airport, direction and campaign fare once', async ({page}) => {
    await page.setViewportSize({width: reverse ? 1280 : 390, height: 900})
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
    const submitted = []
    const [pickup, destination] = reverse ? [town, airport] : [airport, town]
    const rows = fares(origin)
    const row = rows.find(item => item.destination === town && item.vehicleId === vehicle)
    const field = reverse ? 'roundTrip' : 'oneWay'
    const original = row[field]
    row[field] = total
    await page.route('**/route-prices?origin=*', route => route.fulfill({ json: rows }))
    await page.route('**/campaigns/quote?*', route => {
      const params = new URL(route.request().url()).searchParams
      if (params.get('pickup') !== pickup || params.get('destination') !== destination ||
          params.get('vehicle') !== vehicle || params.get('trip') !== trip) return route.fulfill({ status: 400 })
      return route.fulfill({json: {original, discount: original - total, total}})
    })
    await page.route('**/bookings', route => {
      submitted.push(route.request().postDataJSON())
      return route.fulfill({json: {id: 902, reference: 'ABCD123', status: 'CONFIRMED'}})
    })
    const params = new URLSearchParams({origin, destination: town, vehicle, tripType: trip})
    await page.goto('http://127.0.0.1:4173/booking?' + params)
    await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toContainText('£' + total)
    if (reverse) await page.getByText('Swap pickup and destination', {exact:false}).first().click()
    const day = offset => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)
    await page.getByLabel(/Pickup Date/).fill(day(4))
    await page.getByLabel(/Pickup Time/).fill('15:30')
    if (reverse) {
      await page.getByLabel(/Return Date/).fill(day(8))
      await page.getByLabel(/Return Time/).fill('15:30')
    }
    await page.getByRole('button', {name:'Next: Passenger Details'}).click()
    await expect(page).toHaveURL(new RegExp('/booking/passenger[?]origin=' + origin + '$'))
    await page.getByLabel(/First Name/).fill('Test')
    await page.getByLabel(/Last Name/).fill('Passenger')
    await page.getByLabel('Country dialing code').selectOption('+44')
    await page.locator('#passenger-phone').fill('07700 900123')
    await page.getByLabel(/Email Address/).fill('booking@example.invalid')
    await page.getByLabel(/Country of Residence/).selectOption('United Kingdom')
    await page.locator('#passenger-transfer-address').fill('Example Hotel, ' + town)
    await page.getByRole('button', {name:'Continue to Confirmation'}).click()
    await expect(page).toHaveURL(new RegExp('/booking/confirmation[?]origin=' + origin + '$'))
    await page.getByRole('checkbox', {name:'I confirm that all information provided is correct.'}).check()
    await page.getByRole('button', {name:'CONFIRM BOOKING',exact:true}).click()
    await expect(page.getByText('ABCD123', {exact:true})).toBeVisible()
    await page.reload()
    await expect(page.getByText('ABCD123', {exact:true})).toBeVisible()
    expect(submitted).toHaveLength(1)
    expect(submitted[0]).toMatchObject({pickUpLocation:pickup,dropOffLocation:destination,vehicleId:vehicle,tripType:trip,expectedPrice:total})
  })
}

test('About page keeps the same DalamanWay identity across language changes', async ({page}) => {
  const { about } = await import('../src/features/info/about.ts')
  const { brandProfiles } = await import('../src/shared/seo/brandProfiles.ts')
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.setViewportSize({width: 320, height: 900})
  const base = 'http://127.0.0.1:4173'
  await page.goto(base + '/about')
  for (const language of ['en', 'tr', 'de', 'ru', 'lt', 'en']) {
    await page.locator('header select').first().selectOption(language)
    const prefix = language === 'tr' ? '/tr' : ''
    await expect(page).toHaveURL(base + prefix + '/about')
    await expect(page.locator('main h1')).toHaveText(about[language].heading)
    await expect(page.locator('main a[href="' + prefix + '/routes"]')).toHaveText(about[language].routes)
    await expect(page.locator('main a[href="' + prefix + '/contact"]')).toHaveText(about[language].contact)
    for (const { url } of brandProfiles) await expect(page.locator('main a[href="' + url + '"]')).toBeVisible()
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), language).toBe(true)
  }
})
