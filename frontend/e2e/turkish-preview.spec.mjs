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
