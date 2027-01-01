import { test, expect } from '@playwright/test'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import { readFileSync } from 'node:fs'

const catalogue = JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json', import.meta.url), 'utf8')).map(item => ({ ...item, version: -1 }))

const base = 'http://127.0.0.1:4173'
const language = page => page.locator('header').getByRole('combobox')
const destination = page => page.locator('#booking-destination')
const fitsViewport = async page => {
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  // The only allowed network traffic is for local static files. API fixtures take priority.
  await page.route('**/*', route => {
    const request = route.request()
    if (new URL(request.url()).origin === base && request.method() === 'GET') return route.continue()
    return route.abort()
  })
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

for (const width of [320, 1024, 1440]) {
  test('Turkish checkout preserves booking data and confirmation after reload at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    const submitted = []
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('**/bookings', route => {
      expect(route.request().method()).toBe('POST')
      submitted.push(route.request().postDataJSON())
      return route.fulfill({ json: { id: 902, reference: 'ABCD123', status: 'CONFIRMED' } })
    })
    await page.goto(base + '/booking')
    await language(page).selectOption('tr')
    const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(Date.now() + 86_400_000))
    const localDate = tomorrow.split('-').reverse().join('.') + ' 15:30'
    await page.getByLabel('Varış Noktası', { exact: true }).selectOption('Marmaris(Any Hotel)')
    await page.getByLabel(/Alınış Tarihi/).fill(tomorrow)
    await page.getByLabel(/Alınış Saati/).fill('15:30')
    await fitsViewport(page)
    await page.getByLabel(/Uçuş Numarası/).press('Enter')
    await expect(page).toHaveURL(/\/booking\/passenger$/)
    await expect(page.locator('main')).toContainText(paymentCopy.tr.fixedFare)
    await page.getByPlaceholder('Örn. Ahmet').fill('Çağrı')
    await page.getByPlaceholder('Örn. Yılmaz').fill('Şahin')
    await page.getByLabel('Ülke telefon kodu').selectOption('+44')
    await page.getByPlaceholder('Telefon numarası', { exact: true }).fill('07700 900123')
    await page.getByLabel(/E-posta Adresi/).fill('booking@example.invalid')
    await page.getByLabel(/İkamet Ülkesi/).selectOption('United Kingdom')
    await page.locator('#passenger-transfer-address').fill('Example Hotel, Marmaris')
    await fitsViewport(page)
    const continueButton = page.getByRole('button', { name: 'Onay Adımına Geç' })
    await page.getByPlaceholder('Örn. Ahmet').fill('Ç')
    await continueButton.click()
    await expect(page.getByRole('alert')).toContainText('Ad ve soyad en az ikişer harf içermelidir.')
    expect(submitted).toHaveLength(0)
    await page.getByPlaceholder('Örn. Ahmet').fill('Çağrı')
    await continueButton.click()
    await expect(page.getByRole('heading', { name: 'Rezervasyonunuzu Kontrol Edin' })).toBeVisible()
    await expect(page.locator('main')).toContainText('Birleşik Krallık')
    await expect(page.locator('main')).toContainText(paymentCopy.tr.fixedFare)
    await expect(page.locator('main')).toContainText(localDate)
    await fitsViewport(page)
    await page.getByRole('checkbox', { name: 'Verdiğim tüm bilgilerin doğru olduğunu onaylıyorum.' }).check()
    await page.getByRole('button', { name: 'REZERVASYONU ONAYLA', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Transfer Rezervasyonunuz Onaylandı!' })).toBeVisible()
    await page.reload()
    await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
    await expect(page.locator('main')).toContainText(localDate)
    await fitsViewport(page)
    expect(submitted).toHaveLength(1)
    expect(submitted[0]).toMatchObject({
      customerName: 'Çağrı Şahin', pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris(Any Hotel)',
      email: 'booking@example.invalid', phoneNumber: '+447700900123', countryOfResidence: 'United Kingdom',
      transferDateTime: tomorrow + 'T15:30:00',
    })
    expect(errors).toEqual([])
  })
}

test('changing booking language keeps the selected route and restores English', async ({ page }) => {
  await page.goto(base + '/booking')
  await destination(page).selectOption('Marmaris(Any Hotel)')
  for (const [locale, title] of [
    ['en', 'Transfer Information'], ['de', 'Transferdaten'], ['ru', 'Данные трансфера'],
    ['tr', 'Transfer Bilgileri'], ['en', 'Transfer Information'],
  ]) {
    await language(page).selectOption(locale)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.locator('main h1')).toHaveText(title)
    await expect(destination(page)).toHaveValue('Marmaris(Any Hotel)')
    await expect(page.locator('aside')).toContainText(paymentCopy[locale].fixedFare)
  }
})

test('Turkish lookup localises trip, fare, status and both local dates without translating customer text', async ({ page }) => {
  await page.route('**/bookings/public-lookup', route => route.fulfill({ json: {
    reference: 'QA12345', status: 'COMPLETED', customerName: 'Çağrı Şahin', passengerCount: 2,
    pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris(Any Hotel)', transferDateTime: '2027-06-01T23:30:00',
    returnDateTime: '2027-06-08T01:15:00', tripType: 'round-trip', hotelName: 'One Way', price: 99.5,
  } }))
  await page.goto(base + '/tr/booking/lookup')
  const view = page.getByRole('region', { name: 'Rezervasyonu görüntüle' })
  await view.locator('input[type="text"]').fill('qa12345')
  await view.locator('input[type="email"]').fill('fixture@example.invalid')
  await view.locator('input[type="email"]').press('Enter')
  for (const value of ['Tamamlandı', 'Gidiş-Dönüş', '01.06.2027 23:30', '08.06.2027 01:15', 'One Way', '99,50']) {
    await expect(view).toContainText(value)
  }
  await expect(view).not.toContainText('round-trip')
})

test('Turkish guide resources, contact details and review form fit a small phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 900 })
  await page.goto(base + '/tr/contact')
  await expect(page.locator('html')).toHaveAttribute('lang', 'tr')
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible()
  await expect(page.locator('main a[href="/tr/booking/lookup"]')).toBeVisible()
  await expect(page.locator('main a[href="/tr/partners"]')).toContainText('partner programı')
  await fitsViewport(page)
  // Keep the mobile navigation path covered as well as the direct link.
  await page.locator('button[aria-controls="mobile-navigation"]').click()
  const manage = page.locator('#mobile-navigation a[href="/tr/booking/lookup"]')
  await expect(manage).toBeVisible()
  await expect(manage).toHaveText('Rezervasyon Yönetimi')
  await manage.click()
  await expect(page).toHaveURL(base + '/tr/booking/lookup')
  await expect(page.locator('main h1')).toContainText('Rezervasyon')
  await fitsViewport(page)
  await page.goto(base + '/tr/booking-policy')
  await expect(page.locator('main a[href^="mailto:"]')).toBeVisible()
  await expect(page.locator('main a[href="/tr/booking/lookup"]')).toBeVisible()
  await expect(page.locator('main')).toContainText(paymentCopy.tr.changeDeadline)
  await fitsViewport(page)
  await page.goto(base + '/tr/reviews')
  await expect(page.locator('#review-comment')).toBeVisible()
  await fitsViewport(page)
  await page.goto(base + '/tr/guides')
  await page.locator('main a[href="/tr/guides/dalaman-airport-to-marmaris"]').click()
  await expect(page).toHaveURL(/\/tr\/guides\/dalaman-airport-to-marmaris$/)
  await expect(page.locator('article a[href="/tr/booking?destination=Marmaris"]')).toBeVisible()
  await expect(page.locator('article a[href="/tr/guides/marmaris-beyond-the-beach"]')).toBeVisible()
  await expect(page.locator('article')).toContainText('22 Aralık 2026')
  await expect(page.getByRole('link', { name: 'MUTTAŞ 48-26 hattı ve durakları' })).toBeVisible()
  await expect(page.locator('article')).not.toContainText('in Turkish')
  await fitsViewport(page)
})

for (const locale of ['en', 'de', 'ru', 'tr']) {
  test('fixed fare stays conditional across the public journey in ' + locale, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 900 })
    const condition = paymentCopy[locale].fixedFare
    await page.goto(base + '/')
    await language(page).selectOption(locale)
    const prefix = locale === 'tr' ? '/tr' : ''
    for (const path of ['/', '/routes', '/routes/marmaris', '/faq', '/booking-policy']) {
      if (path !== '/') {
        const pathPrefix = path.startsWith('/routes/') && locale !== 'en' ? '/' + locale : prefix
        await page.goto(base + pathPrefix + path)
      }
      await expect(language(page)).toHaveValue(locale)
      const main = page.locator('main')
      if (path === '/faq') await main.locator('details').filter({ hasText: condition }).locator('summary').click()
      const message = main.getByText(condition, { exact: path !== '/booking-policy' })
      await expect(message).toHaveCount(1)
      await expect(message).toBeVisible()
      if (locale !== 'en') await expect(main).not.toContainText(paymentCopy.en.fixedFare)
      await fitsViewport(page)
    }
  })
}

test('homepage retains the brand and matching metadata after a route visit', async ({ page }) => {
  await page.goto(base + '/')
  const title = 'Private Dalaman Airport Transfers | DalamanWay'
  const checkHome = async () => {
    await expect(page).toHaveTitle(title)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
    const description = await page.locator('meta[name="description"]').getAttribute('content')
    expect(description).toContain('GBP')
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description)
    await expect(page.locator('a[href^="mailto:"]').first()).toBeVisible()
  }
  await checkHome()
  await page.locator('a[href="/routes/marmaris"]:visible').first().click()
  await expect(page).toHaveURL(/\/routes\/marmaris$/)
  await page.goBack()
  await expect(page).toHaveURL(base + '/')
  await checkHome()
})

for (const [locale, width, air, drinks] of [
  ['en', 1440, 'Air conditioning', 'Complimentary water and soft drinks'],
  ['tr', 390, 'Klima', 'Ücretsiz su ve alkolsüz içecekler'],
  ['de', 320, 'Klimaanlage', 'Kostenloses Wasser und Softdrinks'],
  ['ru', 1024, 'Кондиционер', 'Бесплатная вода и безалкогольные напитки'],
  ['lt', 768, 'Oro kondicionierius', 'Nemokamas vanduo ir gaivieji gėrimai'],
]) {
  test('booking vehicle photos and inclusions ' + locale + ' at ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(base + '/booking')
    if (locale !== 'en') await language(page).selectOption(locale)
    const picker = page.locator('[data-vehicle-picker]')
    const options = picker.locator('#booking-vehicles > button')
    const views = picker.locator('[data-vehicle-views] button')
    await expect(options).toHaveCount(7)
    await expect(picker.locator('[data-booking-amenities]')).toHaveCount(7)
    await expect(options.locator('[data-booking-amenities]').filter({ hasText: air })).toHaveCount(7)
    for (const card of await options.all()) {
      await expect(card.locator('[data-vehicle-feature]')).toHaveCount(6)
      await expect(card.locator('[data-booking-amenities]')).toContainText(/Wi-Fi|WLAN|belaidis/)
    }
    if (width < 640) {
      await expect(picker.locator('#booking-vehicles > button:visible')).toHaveCount(1)
      await picker.locator('button[aria-expanded][aria-controls="booking-vehicles"]').click()
    }
    await expect(picker.locator('#booking-vehicles > button:visible')).toHaveCount(7)
    const standard = options.filter({ has: page.getByRole('heading', { name: /^Standard / }) })
    const vip = options.filter({ has: page.getByRole('heading', { name: /^VIP / }) })
    await expect(standard).toHaveCount(3)
    await expect(standard.filter({ hasText: /water_drop/ })).toHaveCount(0)
    await expect(standard.filter({ hasText: drinks })).toHaveCount(0)
    await expect(vip.filter({ hasText: drinks })).toHaveCount(4)
    await expect(picker.locator('button button')).toHaveCount(0)
    const frames = options.locator('[data-booking-photo]')
    const photos = frames.locator('img[aria-hidden="false"]')
    const verify = async side => {
      await page.mouse.move(1, 1)
      await expect(frames).toHaveCount(7)
      for (const frame of await frames.all()) {
        await frame.scrollIntoViewIfNeeded()
        await frame.locator('img[src$="-' + side + '.webp"]').evaluate(img => img.decode())
        await expect(frame).toHaveAttribute('data-booking-photo', side)
      }
      await expect(photos).toHaveCount(7)
      expect(await photos.evaluateAll((images, side) => images.every(img => {
        const { width, height } = img.getBoundingClientRect()
        const frame = img.closest('[data-booking-photo]').getBoundingClientRect()
        return img.src.endsWith(side + '.webp') && img.naturalWidth > 0 && width > 0 && height > 0
          && getComputedStyle(img).objectFit === 'contain' && Math.abs(width - frame.width) < 1
          && Math.abs(height - frame.height) < 1
          && (side !== 'exterior' || Math.abs(height - width * img.naturalHeight / img.naturalWidth) < 1)
      }), side)).toBe(true)
      expect(await picker.evaluate(el => el.scrollWidth <= el.clientWidth + 1)).toBe(true)
      expect(await options.evaluateAll(cards => cards.every(card => card.scrollWidth <= card.clientWidth + 1))).toBe(true)
      if (locale === 'en' || locale === 'tr') {
        await picker.screenshot({path: info.outputPath('booking-' + side + '-' + width + '.png'), animations: 'disabled'})
      }
    }
    await verify('exterior')
    const dimensions = () => frames.evaluateAll(list => list.map(el => [el.clientWidth, el.clientHeight]))
    const measured = await dimensions()
    const preview = async (card, from, to) => {
      const frame = card.locator('[data-booking-photo]')
      await card.locator('[data-booking-amenities]').hover()
      await expect(frame).toHaveAttribute('data-booking-photo', to)
      await expect(picker.locator('[data-booking-photo="' + to + '"]')).toHaveCount(1)
      expect(await dimensions()).toEqual(measured)
      await page.mouse.move(1, 1)
      await expect(frame).toHaveAttribute('data-booking-photo', from)
    }
    await vip.first().dispatchEvent('pointerover', { pointerType: 'touch' })
    await expect(frames.nth(1)).toHaveAttribute('data-booking-photo', 'exterior')
    if (width >= 640) {
      await preview(vip.first(), 'exterior', 'interior')
      await preview(vip.nth(2), 'exterior', 'interior')
      await expect(standard.first()).toHaveAttribute('aria-pressed', 'true')
    }
    await destination(page).selectOption('Marmaris(Any Hotel)')
    await vip.first().click()
    const fare = vip.first().locator('[data-selected-fare]')
    await expect(fare).toContainText(/£|GBP/)
    const before = await fare.textContent()
    await views.last().click()
    await verify('interior')
    expect(await dimensions()).toEqual(measured)
    if (width >= 640) await preview(vip.nth(2), 'interior', 'exterior')
    await expect(vip.first()).toHaveAttribute('aria-pressed', 'true')
    await expect(fare).toHaveText(before)
    await views.first().click()
    await expect(photos.first()).toHaveAttribute('src', /exterior[.]webp$/)
    await expect(fare).toHaveText(before)
    await expect(destination(page)).toHaveValue('Marmaris(Any Hotel)')
    await fitsViewport(page)
  })
}
