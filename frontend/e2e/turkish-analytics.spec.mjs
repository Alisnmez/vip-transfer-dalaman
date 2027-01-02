import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

const catalogue = JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json', import.meta.url), 'utf8')).map(item => ({ ...item, version: -1 }))

const base = 'http://127.0.0.1:4173'

test.beforeEach(async ({ page }) => {
  // The only allowed network traffic is for local static files. API fixtures take priority.
  await page.route('**/*', route => {
    const request = route.request()
    if (new URL(request.url()).origin === base && request.method() === 'GET') return route.continue()
    return route.abort()
  })
  // No Google request leaves the fixture. The fake gtag script does nothing.
  await page.route('https://www.googletagmanager.com/gtag/js?id=G-DWFIXTURE1', route => route.fulfill({ contentType: 'application/javascript', body: '/* fixture */' }))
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


const stages = page => page.evaluate(() => (window.dataLayer ?? []).filter(e => e[0] === 'event').map(e => ({ name: e[1], params: e[2] })))
const count = async (page, name) => (await stages(page)).filter(e => e.name === name).length

test('consented direct paid booking: stages, reload, validation, failed request and one successful request', async ({ page }) => {
  const submitted = []
  await page.route('**/bookings', route => {
    expect(route.request().method()).toBe('POST')
    submitted.push(route.request().postDataJSON())
    if (submitted.length === 1) return route.fulfill({ status: 400, json: { message: 'Fixture rejection' } })
    return route.fulfill({ json: { id: 902, reference: 'ABCD123', status: 'CONFIRMED' } })
  })
  await page.goto(base + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc&utm_campaign=dw-tr-dlm-pilot&gclid=SYNTHETIC_CLICK&email=PRIVATE')
  await page.locator('header').getByRole('combobox').selectOption('tr')
  await expect(page.getByLabel('Varış Noktası', { exact: true })).toHaveValue('Marmaris(Any Hotel)')
  expect(await stages(page)).toEqual([])
  await page.getByRole('button', { name: 'Analitiğe izin ver' }).click()
  for (const stage of ['page_view', 'booking_started', 'booking_route_selected', 'booking_vehicle_selected', 'booking_fare_viewed']) {
    await expect.poll(() => count(page, stage)).toBe(1)
  }
  expect((await stages(page)).every(e => e.params.dw_traffic_source === 'google_paid')).toBe(true)
  expect(JSON.stringify(await stages(page))).not.toMatch(/SYNTHETIC_CLICK|PRIVATE|Marmaris/)
  await page.reload()
  await expect(page.getByLabel('Varış Noktası', { exact: true })).toHaveValue('Marmaris(Any Hotel)')
  await expect.poll(() => count(page, 'page_view')).toBe(1)
  expect(await count(page, 'booking_started')).toBe(0)
  expect(await count(page, 'booking_fare_viewed')).toBe(0)
  const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() + 86_400_000))
  await page.getByLabel(/Alınış Tarihi/).fill(tomorrow)
  await page.getByLabel(/Alınış Saati/).fill('15:30')
  await page.getByLabel(/Uçuş Numarası/).press('Enter')
  await expect(page).toHaveURL(/\/booking\/passenger$/)
  await expect.poll(() => count(page, 'booking_passenger_step')).toBe(1)
  await page.getByPlaceholder('Örn. Ahmet').fill('Ç')
  await page.getByPlaceholder('Örn. Yılmaz').fill('Şahin')
  await page.getByLabel('Ülke telefon kodu').selectOption('+44')
  await page.getByPlaceholder('Telefon numarası', { exact: true }).fill('07700 900123')
  await page.getByLabel(/E-posta Adresi/).fill('booking@example.invalid')
  await page.getByLabel(/İkamet Ülkesi/).selectOption('United Kingdom')
  await page.locator('#passenger-transfer-address').fill('Example Hotel, Marmaris')
  const continueButton = page.getByRole('button', { name: 'Onay Adımına Geç' })
  await continueButton.click()
  await expect(page.getByRole('alert')).toContainText('Ad ve soyad en az ikişer harf içermelidir.')
  await expect(page.getByPlaceholder('Örn. Ahmet')).toBeFocused()
  await continueButton.click()
  expect(await count(page, 'booking_passenger_invalid')).toBe(1)
  expect(submitted).toHaveLength(0)
  await page.getByPlaceholder('Örn. Ahmet').fill('Çağrı')
  await continueButton.click()
  await expect(page.getByRole('heading', { name: 'Rezervasyonunuzu Kontrol Edin' })).toBeVisible()
  await page.getByRole('checkbox', { name: 'Verdiğim tüm bilgilerin doğru olduğunu onaylıyorum.' }).check()
  const confirm = page.getByRole('button', { name: 'REZERVASYONU ONAYLA', exact: true })
  expect(await count(page, 'booking_review_step')).toBe(1)
  expect(await count(page, 'booking_submit_attempted')).toBe(0)
  await confirm.click()
  await expect.poll(() => submitted.length).toBe(1)
  await expect(confirm).toBeEnabled()
  expect(await count(page, 'booking_submit_attempted')).toBe(1)
  expect(await count(page, 'booking_submit_failed')).toBe(1)
  expect(await count(page, 'booking_request_submitted')).toBe(0)
  await confirm.click()
  await expect(page.getByRole('heading', { name: 'Transfer Rezervasyonunuz Onaylandı!' })).toBeVisible()
  expect(submitted).toHaveLength(2)
  expect(await count(page, 'booking_submit_attempted')).toBe(1)
  expect(await count(page, 'booking_submit_failed')).toBe(1)
  expect((await stages(page)).every(event => event.params.dw_campaign === 'tr')).toBe(true)
  expect(await count(page, 'booking_request_submitted')).toBe(1)
  expect(JSON.stringify(await stages(page))).not.toMatch(/ABCD123|booking@example|07700|Çağrı|Marmaris|SYNTHETIC_CLICK/)
  await page.reload()
  await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
  for (const stage of ['booking_review_step', 'booking_submit_attempted', 'booking_submit_failed']) {
    expect(await count(page, stage)).toBe(0)
  }
  expect(await count(page, 'booking_request_submitted')).toBe(0)
  expect(submitted).toHaveLength(2)
})

test('rejected consent never emits an analytics event or loads Google', async ({ page }) => {
  let googleRequests = 0
  page.on('request', request => { if (request.url().includes('googletagmanager.com')) googleRequests++ })
  await page.goto(base + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc&gclid=SYNTHETIC_CLICK')
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await page.locator('#booking-destination').selectOption('Fethiye City Center(Any Hotel)')
  await page.reload()
  await expect(page.locator('#booking-destination')).toBeVisible()
  expect(await stages(page)).toEqual([])
  expect(googleRequests).toBe(0)
})

test('German route to booking keeps only consented campaign group in analytics', async ({ page }) => {
  await page.goto(base + '/de/routes/marmaris?utm_source=google&utm_medium=cpc&utm_campaign=dw-de-dlm-pilot&gclid=PRIVATE')
  await page.getByRole('button', { name: 'Analyse zulassen' }).click()
  await page.locator('[data-route-landing-hero] a[href*="booking?"]').first().click()
  await expect(page.locator('#booking-destination')).toHaveValue('Marmaris(Any Hotel)')
  await expect.poll(() => count(page, 'booking_fare_viewed')).toBe(1)
  expect((await stages(page)).every(event => event.params.dw_campaign === 'de')).toBe(true)
  expect(JSON.stringify(await stages(page))).not.toMatch(/PRIVATE|dw-de-dlm-pilot|gclid|utm_|destination=/)
})

for (const slug of ['marmaris', 'fethiye']) {
  test('German same-document opt-in after opening the booking form ' + slug, async ({ page }) => {
    await page.goto(base + '/de/routes/' + slug + '?utm_source=google&utm_medium=cpc&utm_campaign=dw-de-dlm-pilot&gclid=PRIVATE')
    await page.locator('[data-route-landing-hero] a[href*="booking?"]').first().click()
    await expect(page.locator('#booking-destination')).not.toHaveValue('')
    expect(await stages(page)).toEqual([])
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('vip-analytics-')))).toEqual([])
    expect(page.url()).not.toMatch(/PRIVATE|utm_|gclid/)
    await page.getByRole('button', { name: 'Beides erlauben', exact: true }).click()
    await expect.poll(() => count(page, 'booking_started')).toBe(1)
    const data = await stages(page)
    expect(data.every(event => event.params.dw_campaign === 'de')).toBe(true)
    expect(data.filter(event => event.name === 'page_view')).toHaveLength(1)
    expect(JSON.stringify(data)).not.toMatch(/PRIVATE|dw-de-dlm-pilot|gclid|utm_|destination=/)
  })
}

test.describe('mobile passenger contact', () => {
  test.use({ locale: 'en-US', viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true })

  for (const prefix of ['+44', '0044']) {
    test('typing ' + prefix + ' from the Turkish default preserves digits and focuses contact errors', async ({ page }) => {
      const submitted = []
      await page.route('**/bookings', route => {
        expect(route.request().method()).toBe('POST')
        submitted.push(route.request().postDataJSON().phoneNumber)
        return route.fulfill({ json: { id: 901, reference: 'ABCD123', status: 'CONFIRMED', price: route.request().postDataJSON().expectedPrice } })
      })
      const ads = prefix === '+44'
      const campaign = ads ? 'dw-uk-dlm-routes-27&utm_id=24684042171' : 'dw-uk-dlm-exact-pilot'
      await page.goto(base + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc&utm_campaign=' + campaign)
      await page.getByRole('button', { name: ads ? 'Allow both' : 'Accept analytics', exact: true }).click()
      const signals = await page.evaluate(() => window.dataLayer.filter(a => a[0] === 'consent').at(-1)[2])
      expect(signals).toEqual({ analytics_storage: 'granted', ad_storage: ads ? 'granted' : 'denied',
        ad_user_data: ads ? 'granted' : 'denied', ad_personalization: 'denied' })
      await expect(page.locator('#booking-destination')).toHaveValue('Marmaris(Any Hotel)')
      const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(Date.now() + 86_400_000))
      await page.getByLabel(/Pickup Date/).fill(tomorrow)
      await page.getByLabel(/Pickup Time/).fill('15:30')
      await page.getByRole('button', { name: 'Next: Passenger Details' }).tap()
      await page.getByLabel(/First Name/).fill('Test')
      await page.getByLabel(/Last Name/).fill('Passenger')
      const code = page.getByLabel('Country dialing code')
      const phone = page.locator('#passenger-phone')
      const email = page.getByLabel(/Email Address/)
      const next = page.getByRole('button', { name: 'Continue to Confirmation' })
      await expect(code).toHaveValue('+90')
      await phone.pressSequentially(prefix + '77009009821')
      await expect(code).toHaveValue('+44')
      await email.fill('test@invalid')
      await page.locator('#country-of-residence').selectOption('United Kingdom')
      await page.locator('#passenger-transfer-address').fill('Example Hotel, Marmaris')
      await next.click()
      await expect(phone).toBeFocused()
      await expect(phone).toBeInViewport()
      await expect(phone).toHaveAccessibleDescription(/Check your UK number/)
      await expect(page.getByRole('alert')).toBeInViewport()
      await phone.press('End')
      await phone.press('Backspace')
      await next.click()
      await expect(email).toBeFocused()
      await expect(email).toBeInViewport()
      await expect(email).toHaveAccessibleDescription(/Please enter a valid email address/)
      await expect(page.getByRole('alert')).toBeInViewport()
      expect(submitted).toHaveLength(0)
      await email.fill('contact@example.invalid')
      const country = page.locator('#country-of-residence')
      const address = page.locator('#passenger-transfer-address')
      await country.selectOption('')
      await address.clear()
      await next.click()
      await expect(country).toBeFocused()
      await expect(page.getByRole('alert')).toBeInViewport()
      await country.selectOption('United Kingdom')
      await next.click()
      await expect(address).toBeFocused()
      await expect(page.getByRole('alert')).toBeInViewport()
      await address.fill('Example Hotel, Marmaris')
      await next.click()
      await expect(page.getByRole('heading', { name: 'Review Your Booking' })).toBeVisible()
      await page.getByRole('checkbox', { name: 'I confirm that all information provided is correct.' }).check()
      await page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true }).click()
      await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
      expect(submitted).toEqual(['+447700900982'])
      const request = (await stages(page)).find(e => e.name === 'booking_request_submitted')
      expect(request.params.dw_campaign).toBe(ads ? 'uk_dlm_routes_27' : 'uk_exact')
      if (ads) {
        expect(request.params.currency).toBe('GBP')
        expect(request.params.value).toBeGreaterThan(0)
      } else {
        expect(request.params).not.toHaveProperty('value')
        expect(request.params).not.toHaveProperty('currency')
      }
      for (const stage of ['booking_date_entered', 'booking_time_entered', 'booking_transfer_continue']) {
        expect(await count(page, stage)).toBe(1)
      }
      for (const stage of ['booking_fare_viewed', 'booking_review_step', 'booking_submit_attempted', 'booking_request_submitted']) {
        expect(await count(page, stage)).toBe(1)
      }
      expect(await count(page, 'booking_submit_failed')).toBe(0)
      expect(JSON.stringify(await stages(page))).not.toMatch(/7700900982|contact@example|test@invalid|24684042171|utm_/)
    })
  }
})

test('mobile German prefixes switch the default but never override a manual choice', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.goto(base + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc&utm_campaign=dw-de-dlm-routes-27')
  await page.getByRole('button', { name: 'Accept analytics', exact: true }).click()
  await page.getByLabel(/Pickup Date/).fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10))
  await page.getByLabel(/Pickup Time/).fill('15:30')
  await expect(page.locator('[data-transfer-preview]')).toContainText('£')
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  const phone = page.locator('#passenger-phone')
  const code = page.getByLabel('Country dialing code')
  await phone.pressSequentially('004915100000000')
  await expect(code).toHaveValue('+49')
  await phone.fill('+44 7700900982')
  await expect(code).toHaveValue('+44')
  await phone.fill('+49 (0)151 00000000')
  await expect(code).toHaveValue('+49')
  await code.selectOption('+90')
  await phone.fill('+49 151 00000000')
  await expect(code).toHaveValue('+90')
  expect((await stages(page)).every(event => event.params.dw_campaign === 'de_dlm_routes_27')).toBe(true)
  expect(JSON.stringify(await stages(page))).not.toMatch(/15100000000|7700900982|destination=|gclid/)
})

for (const [label, expected, destination] of [
  ['dw-uk-dlm-generic-pilot&utm_id=24689038229', 'uk_dlm_general_27', ''],
  ['dw-uk-dlm-routes-27&utm_id=24684042171', 'uk_dlm_routes_27', 'Marmaris'],
  ['dw-uk-dlm-routes-27&utm_id=24684042171', 'uk_dlm_routes_27', 'Icmeler'],
]) {
  test('mobile UK booking measures a valid schedule once from ' + (destination || 'General'), async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    const route = destination ? 'destination=' + destination + '(Any%20Hotel)&' : ''
    await page.goto(base + '/booking?' + route + 'utm_source=google&utm_medium=cpc&utm_campaign=' + label + '&gclid=PRIVATE')
    const select = page.locator('#booking-destination')
    await expect(select).toHaveValue(destination ? destination + '(Any Hotel)' : '')
    expect(await stages(page)).toEqual([])
    await page.getByRole('button', { name: 'Accept analytics', exact: true }).click()
    if (!destination) await select.selectOption('Marmaris(Any Hotel)')
    await expect.poll(() => count(page, 'booking_fare_viewed')).toBe(1)
    const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    const next = page.getByRole('button', { name: 'Next: Passenger Details' })
    if (destination) await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
    const pickupDate = page.getByLabel(/Pickup Date/)
    const pickupTime = page.getByLabel(/Pickup Time/)
    // A user can tap a field and leave it blank. A focus from validation is not a tap.
    await pickupDate.focus()
    expect(await count(page, 'booking_date_clicked')).toBe(0)
    await pickupDate.click()
    await pickupDate.click()
    expect(await count(page, 'booking_date_clicked')).toBe(1)
    expect(await count(page, 'booking_date_entered')).toBe(0)
    await pickupDate.fill(day)
    expect(await count(page, 'booking_schedule_ready')).toBe(0)
    await pickupTime.click()
    expect(await count(page, 'booking_time_clicked')).toBe(1)
    expect(await count(page, 'booking_time_entered')).toBe(0)
    await pickupTime.fill('15:30')
    if (destination) {
      expect(await count(page, 'booking_schedule_ready')).toBe(0)
      const missingDate = destination === 'Marmaris'
      if (!missingDate) await page.getByLabel(/Return Date/).fill(day)
      await next.click()
      const invalid = (await stages(page)).find(e => e.name === 'booking_transfer_invalid')
      expect(invalid.params.dw_blocker).toBe(missingDate ? 'return_date' : 'return_time')
      if (missingDate) await page.getByLabel(/Return Date/).fill(day)
      await page.getByLabel(/Return Time/).fill('14:30')
      expect(await count(page, 'booking_schedule_ready')).toBe(0)
      await page.getByLabel(/Return Time/).fill('18:30')
    }
    await page.getByLabel(/Pickup Time/).fill('15:45')
    expect(await count(page, 'booking_schedule_ready')).toBe(1)
    await next.click()
    await expect.poll(() => count(page, 'booking_passenger_step')).toBe(1)
    for (const stage of ['booking_date_entered', 'booking_time_entered', 'booking_fare_viewed', 'booking_transfer_continue']) {
      expect(await count(page, stage)).toBe(1)
    }
    for (const stage of ['booking_return_date_entered', 'booking_return_time_entered']) {
      expect(await count(page, stage)).toBe(destination ? 1 : 0)
    }
    const data = await stages(page)
    expect(data.every(event => event.params.dw_campaign === expected)).toBe(true)
    expect(JSON.stringify(data)).not.toContain(day)
    expect(JSON.stringify(data)).not.toMatch(/PRIVATE|utm_|gclid|Marmaris|Icmeler|24689038229|24684042171|15:30|15:45|18:30/)
  })
}

test('mobile transfer keeps the next step visible and focuses the first missing field', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(base + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc')
  await page.getByRole('button', { name: 'Accept analytics' }).click()
  const next = page.getByRole('button', { name: 'Next: Passenger Details' })
  await expect(page.locator('[data-transfer-preview]')).toContainText('£')
  await expect(next).toBeInViewport({ ratio: 1 })
  await next.click()
  await expect(page.getByLabel(/Pickup Date/)).toBeFocused()
  await expect(page.getByLabel(/Pickup Date/)).toBeInViewport({ ratio: 1 })
  await expect(page.getByRole('alert')).toBeInViewport()
  await expect.poll(() => count(page, 'booking_transfer_invalid')).toBe(1)
  expect((await stages(page)).find(event => event.name === 'booking_transfer_invalid').params.dw_blocker).toBe('pickup_date')
  await page.locator('#booking-destination').selectOption('')
  await next.click()
  await expect(page.locator('#booking-destination')).toBeFocused()
  await expect(page.locator('#booking-destination')).toBeInViewport({ ratio: 1 })
  expect(await count(page, 'booking_transfer_continue')).toBe(1)
  expect(await count(page, 'booking_transfer_invalid')).toBe(1)
  expect(await count(page, 'booking_request_submitted')).toBe(0)
})

test('an offscreen fare is measured only when the price comes into view', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 600 })
  await page.goto(base + '/booking?destination=Marmaris')
  const preview = page.locator('[data-transfer-preview]')
  await expect(preview).toContainText('£')
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await expect(preview).not.toBeInViewport()
  // The consent panel is now inline. A pointer click would auto-scroll the price into view.
  // Exercise the same consent handler while keeping the observed viewport unchanged.
  await page.getByRole('button', { name: 'Accept analytics' }).dispatchEvent('click')
  await expect.poll(() => count(page, 'booking_route_selected')).toBe(1)
  await expect(preview).not.toBeInViewport()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))))
  expect(await count(page, 'booking_fare_viewed')).toBe(0)
  await page.evaluate(() => window.scrollTo(0, 0))
  await expect.poll(() => count(page, 'booking_fare_viewed')).toBe(1)
  await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
  expect(await count(page, 'booking_fare_viewed')).toBe(1)
})

for (const scenario of ['timeout', 'invalid receipt', 'consent rejected', 'tag failure']) {
  test('mobile confirmation protects the booking and its measurement on ' + scenario, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 })
    await page.addInitScript(allowed => {
      localStorage.setItem('vip-analytics-consent', allowed ? 'granted' : 'denied')
      const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
        .format(new Date(Date.now() + 86_400_000))
      sessionStorage.setItem('bookingTransferInfo', JSON.stringify({
        pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris(Any Hotel)', pickUpDate: tomorrow,
        pickUpTime: '15:30', vehicleId: 'vip-minivan', passengerCount: 2, luggageCount: 2, babySeatCount: 0, tripType: 'one-way',
      }))
      sessionStorage.setItem('bookingPassengerInfo', JSON.stringify({
        customerName: 'Fixture Passenger', phoneNumber: '+447700900123', email: 'fixture@example.invalid',
        countryOfResidence: 'United Kingdom', transferAddress: 'Fixture Hotel, Marmaris',
      }))
    }, scenario !== 'consent rejected')
    let posts = 0
    await page.route('**/bookings', route => {
      expect(route.request().method()).toBe('POST')
      posts++
      if (scenario === 'timeout') return route.fulfill({ status: 408, json: {} })
      const reference = scenario === 'invalid receipt' ? '' : 'ABCD123'
      return route.fulfill({ json: { id: 901, reference, status: 'CONFIRMED' } })
    })
    await page.goto(base + '/booking/confirmation')
    await page.getByRole('checkbox', { name: 'I confirm that all information provided is correct.' }).check()
    if (scenario === 'tag failure') await page.evaluate(() => { window.gtag = () => { throw new Error('Tag blocked') } })
    await page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true }).click()
    if (scenario === 'timeout' || scenario === 'invalid receipt') {
      await expect(page.getByRole('alert')).toBeVisible()
      expect(await count(page, 'booking_submit_attempted')).toBe(1)
      expect(await count(page, 'booking_submit_failed')).toBe(0)
      expect(await count(page, 'booking_request_submitted')).toBe(0)
    } else {
      await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
      if (scenario === 'consent rejected') expect(await stages(page)).toEqual([])
    }
    expect(posts).toBe(1)
  })
}

test('compact booking actions fit small screens without hiding the vehicle options or the consent choice', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto(base + '/booking?destination=Marmaris')
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  const next = page.getByRole('button', { name: 'Next: Passenger Details' })
  await expect(next).toBeInViewport({ ratio: 1 })
  const vehicles = page.locator('#booking-vehicles button:visible')
  await expect(vehicles).toHaveCount(1)
  await page.getByRole('button', { name: 'Compare vehicles' }).click()
  await expect(vehicles).toHaveCount(7)
  await page.getByRole('button', { name: 'Show selected vehicle' }).click()
  await expect(vehicles).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  expect(await stages(page)).toEqual([])
})

test('discounted fares leave the full action visible on a short phone after the analytics choice', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.route('**/route-prices', route => route.fulfill({ json: catalogue.map(row =>
    row.destination === 'Marmaris(Any Hotel)' && row.vehicleId === 'vip-minivan'
      ? { ...row, originalOneWay: 52.50, savingOneWay: 2.50, oneWay: 50 }
      : row) }))
  await page.route('**/campaigns', route => route.fulfill({ json: [{
    id: 1, type: 'PERCENTAGE', value: 5, bannerEnabled: true, bannerTemplate: 'XMAS_CLASSIC',
    startsAt: new Date(Date.now() - 86400000).toISOString(),
    endsAt: new Date(Date.now() + 86400000).toISOString(),
  }] }))
  await page.goto(base + '/booking?destination=Marmaris')
  await expect(page.locator('[data-transfer-preview]')).toContainText('You save £2.50')
  await page.getByRole('button', { name: 'Reject', exact: true }).click()
  await page.evaluate(() => window.scrollTo(0, 0))
  const next = page.getByRole('button', { name: 'Next: Passenger Details' })
  await expect(next).toBeInViewport({ ratio: 1 })
  await next.click()
  await expect(page.getByLabel(/Pickup Date/)).toBeFocused()
  await expect(page.getByLabel(/Pickup Date/)).toBeInViewport({ ratio: 1 })
  expect(await stages(page)).toEqual([])
})

test('saved ad measurement survives a reload and is revocable in a second tab', async ({ page }) => {
  const latest = () => page.evaluate(() => (window.dataLayer ?? []).filter(a => a[0] === 'consent').at(-1)?.[2])
  await page.goto(base + '/booking?destination=Marmaris')
  await page.getByRole('button', { name: 'Allow both', exact: true }).click()
  await page.reload()
  await expect.poll(latest).toMatchObject({ ad_user_data: 'granted', ad_personalization: 'denied' })
  const settings = await page.context().newPage()
  await settings.route('**/*', route => {
    const request = route.request()
    if (new URL(request.url()).origin === base && request.method() === 'GET') return route.continue()
    return route.abort()
  })
  await settings.goto(base + '/faq#analytics-choice')
  await settings.getByRole('button', { name: 'Reject', exact: true }).click()
  await expect.poll(latest).toEqual({ ad_user_data: 'denied', ad_storage: 'denied',
    analytics_storage: 'denied', ad_personalization: 'denied' })
  await settings.close()
})

test('booking footer reopens preferences without losing the selected transfer or replaying the opening', async ({ page }) => {
  await page.goto(base + '/booking?destination=Marmaris')
  await page.getByRole('button', { name: 'Allow both', exact: true }).click()
  const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(Date.now() + 86_400_000))
  await page.getByLabel(/Pickup Date/).fill(date)
  await page.getByRole('link', { name: 'Cookie settings' }).click()
  await page.getByRole('button', { name: 'Accept analytics', exact: true }).click()
  await expect(page.getByLabel(/Pickup Date/)).toHaveValue(date)
  await expect(page.locator('#booking-destination')).toHaveValue('Marmaris(Any Hotel)')
  expect(await page.evaluate(() => window.dataLayer.filter(a => a[0] === 'consent').at(-1)[2])).toMatchObject({
    analytics_storage: 'granted', ad_user_data: 'denied', ad_storage: 'denied',
  })
  expect(await count(page, 'page_view')).toBe(1)
})

test('desktop checkout continues without a cookie decision or a floating panel over the form', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto(base + '/booking?destination=Marmaris')
  const panel = page.getByRole('complementary', { name: 'Analytics preference' })
  await expect(panel).toHaveCSS('position', 'static')
  await page.getByLabel(/Pickup Date/).fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10))
  await page.getByLabel(/Pickup Time/).fill('15:30')
  await expect(page.locator('[data-transfer-preview]')).toContainText('£')
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  await expect(page.getByLabel(/First Name/)).toBeVisible()
  await expect(panel).toHaveCSS('position', 'static')
  await page.getByRole('button', { name: 'Continue to Confirmation' }).click()
  await expect(page.getByLabel(/First Name/)).toBeFocused()
  expect(await page.evaluate(() => localStorage.getItem('vip-analytics-consent'))).toBeNull()
  expect(await stages(page)).toEqual([])
})

const fareIds = ['vip-minivan', 'premium-vip-minivan', 'maybach']
const pounds = value => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value)
const fareNames = { 'vip-minivan': 'Standard Vito', 'premium-vip-minivan': 'VIP Vito', maybach: 'VIP Maybach' }
const vehicleCard = (page, id) => page.locator('#booking-vehicles > button').filter({
  has: page.locator('h3').filter({ hasText: fareNames[id] }),
})

for (const [width, height] of [[320, 568], [360, 640], [390, 844], [1280, 800]]) {
  test('single first-screen fare and vehicle selection below the form at ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height })
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
    for (const destination of ['Marmaris(Any Hotel)', 'Icmeler(Any Hotel)', '']) {
      const slug = destination.split('(')[0] || 'empty'
      await page.goto(base + '/booking' + (destination ? '?destination=' + encodeURIComponent(destination) : ''))
      await expect(page.locator('#booking-destination')).toHaveValue(destination)
      const preview = page.locator('[data-transfer-preview]')
      const total = page.locator('aside [data-selected-fare]')
      if (destination) {
        const fare = id => catalogue.find(row => row.vehicleId === id && row.destination === destination)
        await expect(preview.locator('button, [data-quick-fares], [data-quick-vehicle]')).toHaveCount(0)
        await expect(preview).not.toContainText(/Vito|Maybach|Sprinter/)
        await expect(preview.locator('[data-selected-fare]')).toHaveText(pounds(fare(fareIds[0]).oneWay))
        await expect(preview.locator('[data-selected-fare]')).toBeInViewport({ ratio: 1 })
        await expect(vehicleCard(page, fareIds[0])).toHaveAttribute('aria-pressed', 'true')
        await expect(preview.locator('[data-fixed-fare]')).toContainText('provided your journey details stay the same')
        if (width === 360 || width === 390) {
          const note = await preview.locator('[data-fixed-fare]').boundingBox()
          const action = await page.locator('.transfer-actions').boundingBox()
          expect(note.y + note.height).toBeLessThanOrEqual(action.y)
        }
        expect(await page.evaluate(() => window.scrollY)).toBe(0)
        await page.screenshot({ path: info.outputPath('opening-' + slug + '-' + width + '.png') })
        if (width < 640) await page.getByRole('button', { name: 'Compare vehicles' }).click()
        for (const id of fareIds) await expect(vehicleCard(page, id)).toContainText(pounds(fare(id).oneWay))
        await vehicleCard(page, fareIds[1]).click()
        await expect(preview.locator('[data-selected-fare]')).toHaveText(pounds(fare(fareIds[1]).oneWay))
        await expect(total).toContainText(pounds(fare(fareIds[1]).oneWay))
        await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
        await page.getByRole('button', { name: /Swap pickup and destination/ }).click()
        await expect(page.locator('#booking-pickup')).toHaveValue(destination)
        for (const id of fareIds) await expect(vehicleCard(page, id)).toContainText(pounds(fare(id).roundTrip))
        await vehicleCard(page, 'maybach').click()
        await expect(preview.locator('[data-selected-fare]')).toHaveText(pounds(fare('maybach').roundTrip))
        await expect(total).toContainText(pounds(fare('maybach').roundTrip))
        await expect(page.getByLabel(/Return Time/)).toHaveAccessibleDescription(/UTC\+3/)
        await expect(page.getByLabel(/Pickup Time/)).toHaveAccessibleDescription(/UTC\+3/)
      } else {
        await expect(preview).toContainText('Choose a destination')
        await expect(preview).not.toContainText('£')
        await expect(preview.locator('button, [data-selected-fare]')).toHaveCount(0)
        await page.screenshot({ path: info.outputPath('opening-empty-' + width + '.png') })
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
      expect(await stages(page)).toEqual([])
    }
  })
}

test('published fares refresh at the UK 31 December boundary without resetting selection', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 })
  await page.clock.install({ time: new Date('2026-12-31T23:59:40Z') })
  let ended = false
  await page.route('**/campaigns', route => route.fulfill({ json: [{
    id: 1, type: 'PERCENTAGE', value: 5, bannerEnabled: true, bannerTemplate: 'XMAS_CLASSIC',
    startsAt: '2026-12-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z',
  }] }))
  const normal = [52.50, 64, 76]
  const sale = [50, 61, 72]
  await page.route('**/route-prices', route => route.fulfill({ json: fareIds.map((vehicleId, i) => ({
    destination: 'Marmaris(Any Hotel)', vehicleId, version: 1,
    oneWay: ended ? normal[i] : sale[i], roundTrip: 2 * (ended ? normal[i] : sale[i]),
    originalOneWay: ended ? null : normal[i], savingOneWay: ended ? null : normal[i] - sale[i],
  })) }))
  await page.goto(base + '/booking?destination=Marmaris')
  await expect(page.locator('.dw-campaign').first()).toBeVisible()
  for (const [i, id] of fareIds.entries()) await expect(vehicleCard(page, id)).toContainText(pounds(sale[i]))
  await expect(page.locator('[data-transfer-preview]')).toContainText('You save £2.50')
  await page.getByRole('button', { name: 'Compare vehicles' }).click()
  await vehicleCard(page, 'maybach').click()
  ended = true
  await page.clock.fastForward(21000)
  for (const [i, id] of fareIds.entries()) await expect(vehicleCard(page, id)).toContainText(pounds(normal[i]))
  await expect(vehicleCard(page, 'maybach')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('[data-transfer-preview]')).not.toContainText('You save')
  await expect(page.locator('aside [data-selected-fare]')).toContainText(pounds(normal[2]))
  expect(await stages(page)).toEqual([])
})

test('no invented standard price or automatic paid upgrade when the tariff is missing', async ({ page }) => {
  await page.route('**/route-prices', route => route.fulfill({ json: catalogue.filter(row => row.vehicleId !== 'vip-minivan') }))
  await page.goto(base + '/booking?destination=Marmaris')
  await expect(page.locator('[data-transfer-preview] button')).toHaveCount(0)
  await expect(vehicleCard(page, 'premium-vip-minivan')).toBeVisible()
  await expect(vehicleCard(page, 'maybach')).toBeVisible()
  await expect(vehicleCard(page, 'vip-minivan')).toHaveCount(0)
  await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toHaveCount(0)
  await vehicleCard(page, 'premium-vip-minivan').click()
  await expect(vehicleCard(page, 'premium-vip-minivan')).toHaveAttribute('aria-pressed', 'true')
})

test('late analytics choice on the passenger step keeps the page private and never reports home', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(base + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc&utm_campaign=dw-uk-dlm-exact-pilot')
  await expect(vehicleCard(page, 'vip-minivan')).toBeVisible()
  await page.getByLabel(/Pickup Date/).fill(new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10))
  await page.getByLabel(/Pickup Time/).fill('15:30')
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  await expect(page.getByLabel(/First Name/)).toBeVisible()
  expect(await stages(page)).toEqual([])
  await page.getByRole('button', { name: 'Accept analytics' }).click()
  const data = await page.evaluate(() => window.dataLayer.map(entry => [...entry]))
  expect(data.find(e => e[0] === 'config')[2].page_location).toBe('https://dalamanway.com/booking')
  for (const stage of ['page_view', 'booking_date_entered', 'booking_time_entered', 'booking_schedule_ready']) {
    expect(await count(page, stage)).toBe(0)
  }
  expect(JSON.stringify(data)).not.toMatch(/\/passenger|utm_|Marmaris|gclid|dw-uk/)
})
