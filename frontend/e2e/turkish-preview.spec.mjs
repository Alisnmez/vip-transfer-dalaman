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

for (const width of [390, 1280]) {
  test('Dalaman search accepts Turkish spelling and isolates AYT and BJV at ' + width, async ({ page }) => {
    const base = 'http://127.0.0.1:4173'
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
    await page.goto(base + '/routes')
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
      const preview = page.locator('[data-airport-preview="' + code + '"]')
      await expect(preview.locator('li')).toHaveCount(6)
      await expect(preview).not.toContainText(/£|GBP|€/)
      await expect(preview.locator('a[href*="booking"]')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
    }
    await page.goBack()
    await expect(page.locator('[data-airport-preview="AYT"]')).toBeVisible()
    await page.locator('[data-airport-links] a[href="/routes"]').click()
    await expect(results).toHaveCount(59)
  })
}

test('invalid airport links do not mount Dalaman quotes or booking inputs', async ({ page }) => {
  const requests = []
  page.on('request', request => {
    if (/route-prices|campaigns\/quote/.test(request.url())) requests.push(request.url())
  })
  for (const [path, code] of [
    ['/booking?origin=AYT&destination=Side', 'AYT'],
    ['/tr/booking?origin=BJV&destination=Bitez', 'BJV'],
    ['/routes/kalkan?origin=AYT', 'AYT'],
    ['/booking/passenger?origin=BJV', 'BJV'],
    ['/routes?origin=DLM&origin=BJV', 'invalid'],
    ['/booking?origin=unknown', 'invalid'],
  ]) {
    await page.goto('http://127.0.0.1:4173' + path)
    await expect(page.locator('[data-airport-preview="' + code + '"]')).toBeVisible()
    await expect(page.locator('#booking-destination, #all-routes')).toHaveCount(0)
  }
  expect(requests).toEqual([])
})
