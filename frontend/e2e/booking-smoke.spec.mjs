import { test, expect } from '@playwright/test'
import { destinationRoutes } from '../scripts/destination-routes.mjs'
import { travelGuides } from '../src/content/guides/index.ts'
import { localizedRouteCopy, routeLanguagePath } from '../src/shared/localization/route-locales.ts'
import { readFileSync } from 'node:fs'

const catalogue = JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json', import.meta.url), 'utf8')).map(item => ({ ...item, version: -1 }))
const marmarisFares = [["Standard Vito","£44.50"],["VIP Vito","£54.50"],["VIP Maybach","£64.50"],["Standard Sprinter 1–9","£70.00"],["Standard Sprinter 1–15","£82.50"],["VIP Sprinter 1–9","£82.50"],["VIP Sprinter 1–15","£100.00"]]
const fleetNames = marmarisFares.map(([name]) => name)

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

test('localized route URLs select their language and keep the destination on booking', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('dalamanway-language', 'en'))
  await page.goto('http://127.0.0.1:4173/de/routes/marmaris')
  await expect(page.getByRole('heading', { name: 'Privater Transfer vom Flughafen Dalaman nach Marmaris' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')
  await page.getByRole('combobox', { name: 'Sprache der Website' }).selectOption('ru')
  await expect(page).toHaveURL(/\/ru\/routes\/marmaris$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await page.locator('[data-route-landing-hero]').getByRole('link', { name: 'Запросить трансфер', exact: true }).click()
  await expect(page.getByRole('combobox', { name: 'Пункт назначения', exact: true })).toHaveValue('Marmaris(Any Hotel)')
  await page.goto('http://127.0.0.1:4173/ru/routes/gocek')
  await expect(page.getByRole('heading', { name: 'Индивидуальный трансфер из аэропорта Даламан в Гёджек' })).toBeVisible()
  await page.getByRole('link', { name: 'English', exact: true }).click()
  await expect(page).toHaveURL(/\/routes\/gocek$/)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

for (const width of [320, 390, 1440]) {
  test(`language selector keeps its arrow clear of all three labels at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('http://127.0.0.1:4173/')
    const select = page.locator('header').getByRole('combobox')
    await expect(select).toHaveCSS('appearance', 'none')
    await expect(select).toHaveCSS('background-image', 'none')
    const arrow = page.locator('[data-language-chevron]')
    await expect(arrow).toHaveCSS('pointer-events', 'none')
    for (const language of ['en', 'de', 'ru']) {
      await select.selectOption(language)
      await expect(page.locator('html')).toHaveAttribute('lang', language)
      const box = await select.boundingBox()
      const icon = await arrow.boundingBox()
      const textEnd = await select.evaluate(field => {
        const style = getComputedStyle(field)
        const context = document.createElement('canvas').getContext('2d')
        context.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
        return field.getBoundingClientRect().left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) + context.measureText(field.selectedOptions[0].label).width
      })
      expect(icon.x).toBeGreaterThan(textEnd + 2)
      expect(icon.x + icon.width).toBeLessThan(box.x + box.width)
      expect(Math.abs(icon.y + icon.height / 2 - (box.y + box.height / 2))).toBeLessThan(1)
      expect(await page.evaluate(() => document.documentElement.scrollWidth), `Document bounds in ${language}`).toBe(width)
      if (width === 320 && language === 'ru') {
        const main = page.getByRole('main')
        for (const heading of [
          main.getByRole('heading', { name: 'Профессиональные трансферы из аэропорта Даламан', exact: true }),
          main.getByRole('heading', { name: 'Готовы к комфортной поездке?', exact: true }),
        ]) {
          await expect(heading).toBeVisible()
          const fit = await heading.evaluate(element => {
            const container = element.getBoundingClientRect()
            const text = document.createRange()
            text.selectNodeContents(element)
            return [...text.getClientRects()].every(rect => rect.left >= container.left - 1 && rect.right <= container.right + 1)
          })
          expect(fit).toBe(true)
        }
        await page.locator('header').getByRole('link').first().focus()
        await page.keyboard.press('Tab')
        await expect(select).toBeFocused()
      }
    }
  })
}

async function dragHeadingText(page, heading) {
  await heading.scrollIntoViewIfNeeded()
  const bounds = await heading.evaluate(element => {
    window.getSelection()?.removeAllRanges()
    const range = document.createRange()
    range.selectNodeContents(element)
    const rect = Array.from(range.getClientRects()).find(box => box.width > 30 && box.height > 8)
    if (!rect) throw new Error('Heading text has no measurable line')
    return { x: rect.x, y: rect.y + rect.height / 2, width: rect.width }
  })
  await page.mouse.move(bounds.x + 2, bounds.y)
  await page.mouse.down()
  await page.mouse.move(bounds.x + bounds.width - 3, bounds.y, { steps: 10 })
  await page.mouse.up()
  return page.evaluate(() => window.getSelection()?.toString().trim() ?? '')
}

for (const width of [390, 1440]) {
  test(`marketing copy resists drag selection without blocking the booking flow at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
    await page.goto('http://127.0.0.1:4173/')
    const heading = page.locator('main h1')
    await expect(heading).toHaveCSS('user-select', 'none')
    expect(await dragHeadingText(page, heading)).toBe('')
    await page.locator('main').getByRole('link', { name: 'Book Now', exact: true }).first().click()
    await expect(page).toHaveURL(/\/booking$/)
    await expect(page.locator('.marketing-copy')).toHaveCount(0)
    await expect(page.locator('main h1')).not.toHaveCSS('user-select', 'none')
  })
}

test('public navigation fits compact desktop widths in all supported languages', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('http://127.0.0.1:4173/')
  const names = [
    { code: 'en', nav: 'Main navigation', menu: 'Open menu' },
    { code: 'de', nav: 'Hauptnavigation', menu: 'Menü öffnen' },
    { code: 'ru', nav: 'Главное меню', menu: 'Открыть меню' },
  ]
  const header = page.locator('header').first()
  for (const width of [1280, 1100, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 })
    for (const { code, nav, menu } of names) {
      await header.getByRole('combobox').selectOption(code)
      const navigation = header.getByRole('navigation', { name: nav, exact: true })
      await expect(navigation).toBeVisible()
      await expect(navigation.locator('a')).toHaveCount(4)
      await expect(header.getByRole('button', { name: menu, exact: true })).toBeHidden()
      await page.evaluate(() => document.fonts.ready)
      const bounds = await navigation.evaluate(node => {
        const area = element => {
          const { left, right, width } = element.getBoundingClientRect()
          return { left, right, width }
        }
        return { nav: area(node), logo: area(node.previousElementSibling), controls: area(node.nextElementSibling),
          viewport: document.documentElement.clientWidth, items: [...node.children].map(area) }
      })
      const fits = bounds.logo.width > 0 && bounds.logo.right <= bounds.nav.left + 1 &&
        bounds.nav.right <= bounds.controls.left + 1 && bounds.controls.right <= bounds.viewport + 1 &&
        bounds.items.every(item => item.left >= bounds.nav.left - 1 && item.right <= bounds.nav.right + 1)
      expect(fits, `${width}px / ${code}: ${JSON.stringify(bounds)}`).toBe(true)
    }
  }
  await header.getByRole('combobox').selectOption('en')
  const explore = header.getByRole('button', { name: 'Explore', exact: true })
  await explore.click()
  await expect(header.locator('#explore-navigation').getByRole('link', { name: 'FAQ', exact: true })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(explore).toHaveAttribute('aria-expanded', 'false')
})

test('public navigation keeps the hamburger below the desktop breakpoint', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await page.goto('http://127.0.0.1:4173/')
  for (const width of [390, 768, 1023]) {
    await page.setViewportSize({ width, height: 800 })
    const trigger = page.getByRole('button', { name: 'Open menu', exact: true })
    await expect(trigger).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Main navigation', exact: true })).toBeHidden()
    await trigger.click()
    const menu = page.getByRole('navigation', { name: 'Mobile navigation', exact: true })
    await expect(menu.getByRole('link', { name: 'Routes', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Close menu', exact: true }).click()
    await expect(menu).toBeHidden()
  }
})

test('copy restrictions spare contact, policy, booking inputs and route prices', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.goto('http://127.0.0.1:4173/contact')
  const heading = page.locator('main h1')
  expect((await dragHeadingText(page, heading)).length).toBeGreaterThan(0)
  await expect(page.locator('main a[href^="mailto:"]')).not.toHaveCSS('user-select', 'none')
  await page.goto('http://127.0.0.1:4173/booking-policy')
  await expect(page.locator('main h1')).not.toHaveCSS('user-select', 'none')
  await page.goto('http://127.0.0.1:4173/booking/lookup')
  const reference = page.getByRole('region', { name: 'View booking' }).locator('input[type="text"]')
  await reference.fill('QA12345')
  await reference.press('ControlOrMeta+a')
  expect(await reference.evaluate(field => field.value.slice(field.selectionStart, field.selectionEnd))).toBe('QA12345')
  await page.goto('http://127.0.0.1:4173/routes')
  const routeSearch = page.getByPlaceholder('Search destinations', { exact: true })
  await routeSearch.fill('Marmaris')
  await routeSearch.press('ControlOrMeta+a')
  expect(await routeSearch.evaluate(field => field.value.slice(field.selectionStart, field.selectionEnd))).toBe('Marmaris')
  await page.goto('http://127.0.0.1:4173/de/routes/marmaris')
  await expect(page.locator('main h1')).toHaveCSS('user-select', 'none')
  await expect(page.locator('#route-starting-fare')).not.toHaveCSS('user-select', 'none')
  await expect(page.locator('#route-payment-terms')).not.toHaveCSS('user-select', 'none')
})

test('booking lookup works from the keyboard and clears the old result when shared details change', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 })
  let lookups = 0
  await page.route('**/bookings/public-lookup', route => {
    lookups++
    return route.fulfill({ json: {
      reference: 'QA12345', status: 'CONFIRMED', customerName: 'Fixture Passenger', passengerCount: 2,
      pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris', transferDateTime: '2027-06-01T12:00:00',
    } })
  })
  await page.goto('http://127.0.0.1:4173/booking/lookup')
  const view = page.getByRole('region', { name: 'View booking' })
  await view.getByLabel('Booking reference').fill('qa12345')
  await view.getByLabel('Booking email address').fill('fixture@example.invalid')
  await view.getByLabel('Booking email address').press('Enter')
  await expect(view.getByRole('heading', { name: 'Booking QA12345' })).toBeVisible()
  expect(lookups).toBe(1)
  await page.locator('#booking-reference').fill('QA54321')
  await expect(view.getByRole('heading', { name: 'Booking QA12345' })).toHaveCount(0)
  await expect(view.getByLabel('Booking reference')).toHaveValue('QA54321')
  expect(lookups).toBe(1)
})

test('a late lookup notice does not replace the result for the current form', async ({ page }) => {
  let releaseFirst
  const firstOnHold = new Promise(resolve => { releaseFirst = resolve })
  await page.route('**/bookings/public-lookup', async route => {
    const { bookingReference } = route.request().postDataJSON()
    if (bookingReference === 'QA12345') {
      await firstOnHold
      return route.fulfill({ status: 404, json: { message: 'Not found' } })
    }
    return route.fulfill({ json: {
      reference: bookingReference, status: 'CONFIRMED', customerName: 'Fixture Passenger', passengerCount: 2,
      pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris', transferDateTime: '2027-06-01T12:00:00',
    } })
  })
  await page.goto('http://127.0.0.1:4173/booking/lookup')
  const view = page.getByRole('region', { name: 'View booking' })
  const reference = view.getByLabel('Booking reference')
  const find = view.getByRole('button', { name: 'Find My Booking' })
  await reference.fill('QA12345')
  await view.getByLabel('Booking email address').fill('fixture@example.invalid')
  const started = page.waitForRequest('**/bookings/public-lookup')
  await find.click()
  await started
  await reference.fill('QA54321')
  await find.click()
  const booking = view.getByRole('heading', { name: 'Booking QA54321' })
  await expect(booking).toBeVisible()
  const firstResponse = page.waitForResponse(response => response.url().endsWith('/bookings/public-lookup') && response.status() === 404)
  releaseFirst()
  await (await firstResponse).finished()
  await expect(booking).toBeVisible()
  await expect(view.getByRole('alert')).toHaveCount(0)
})

// Exercise the real admin UI against deterministic, disposable API fixtures.
// PostgreSQL integration tests verify the real API separately.
async function adminFixture(page, { width = 1280, height = 900, extraDashboardBookings = false, scrollRows = 0, customerEmail = 'test@example.invalid', unreadTransfers = false, calendarStatus, calendarRows = 1, calendarBookings } = {}) {
  await page.setViewportSize({ width, height })
  const turkeyDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
  const day = turkeyDate.format(new Date())
  const tomorrow = turkeyDate.format(new Date(Date.now() + 86_400_000))
  const yesterday = turkeyDate.format(new Date(Date.now() - 86_400_000))
  const booking = { id: 901, customerName: 'Menu test passenger', passengerCount: 2,
    pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris', transferDateTime: `${day}T15:30:00`,
    price: 50, status: 'CONFIRMED', phoneNumber: '+447700900123', email: customerEmail,
    transferAddress: 'Test hotel', vehicleId: 'mercedes-vito', tripType: 'one-way' }
  const dashboardBooking = { ...booking, transferDateTime: `${tomorrow}T15:30:00` }
  const later = { ...dashboardBooking, id: 899, customerName: 'Later pickup', transferDateTime: `${tomorrow}T18:30:00` }
  const earlier = { ...dashboardBooking, id: 904, customerName: 'Nearest pickup', transferDateTime: `${tomorrow}T09:00:00`,
    vehicleId: 'vip-minivan', luggageCount: 3, flightNumber: 'LS123', price: 52.5 }
  const started = { ...booking, id: 905, customerName: 'Past scheduled pickup', status: 'CONFIRMED', transferDateTime: `${yesterday}T09:00:00` }
  const longBookings = Array.from({ length: scrollRows }, (_, i) => ({ ...booking, id: 1001 + i, customerName: `Booking record ${i + 1}` }))
  const longTransfers = longBookings.map((row, i) => ({ id: row.id, leg: 'outbound', customer_name: `Transfer leg ${i + 1}`,
    local_pickup: row.transferDateTime, origin: row.pickUpLocation, destination: row.dropOffLocation,
    status: row.status, stage: 'Scheduled', priority: 4 }))
  const transferRows = unreadTransfers ? ['outbound', 'return'].map(leg => ({
    id: booking.id, leg, customer_name: booking.customerName, local_pickup: booking.transferDateTime,
    origin: booking.pickUpLocation, destination: booking.dropOffLocation, status: booking.status, stage: 'Scheduled', priority: 3,
  })) : longTransfers
  const reviews = Array.from({ length: 11 }, (_, i) => ({ id: i + 1, customerName: `Review passenger ${i + 1}`,
    rating: 5, comment: 'A punctual and comfortable transfer.', createdAt: '2026-11-18T09:00:00Z', status: 'PENDING' }))
  const requests = []
  const prices = catalogue.map(item => ({ ...item }))
  const offers = [{ id: 17, name: 'Fixture general offer', active: true, startsAt: null, endsAt: null, partnerId: null }, { id: 18, name: 'Disabled fixture offer', active: false, startsAt: null, endsAt: null, partnerId: null }]
  await page.route('**/campaigns/quote?*', route => {
    const params = new URL(route.request().url()).searchParams
    const destination = params.get('pickup') === 'Dalaman Airport' ? params.get('destination') : params.get('pickup')
    const fare = prices.find(row => row.destination === destination && row.vehicleId === params.get('vehicle'))
    if (!fare) return route.fulfill({ status: 400, json: { message: 'Unknown fixture route' } })
    const total = params.get('trip') === 'round-trip' ? fare.roundTrip : fare.oneWay
    return route.fulfill({ json: { original: total, discount: 0, total } })
  })
  await page.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname
    if (path.startsWith('/bookings/dispatch') && !req.isNavigationRequest()) {
      requests.push({ path, search: url.search, method: req.method(), body: req.postData() })
      const page = Number(url.searchParams.get('page') || 0)
      const payload = path.endsWith('/counts') ? (unreadTransfers ? { unread: 2 } : {}) : (path === '/bookings/dispatch' ? { rows: transferRows.slice(page * 25, (page + 1) * 25), total: transferRows.length } : [])
      return route.fulfill({json:payload})
    }
    if (path === '/admin/pricing-offers' && req.method() === 'GET' && !req.isNavigationRequest()) return route.fulfill({ json: offers })
    if (!['/route-prices', '/admin/auth-check', '/admin/session/login', '/admin/session/csrf', '/admin/session/logout', '/bookings/dashboard', '/bookings/page', '/bookings/calendar', '/bookings/901', '/bookings/901/status', '/bookings/901/email-status', '/reviews/moderation'].includes(path) && !/^\/reviews\/\d+\/moderation$/.test(path)) return route.continue()
    if (req.isNavigationRequest()) return route.continue()
    requests.push({ path, search: url.search, method: req.method(), body: req.postData() })
    const reply = body => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
    if (path === '/route-prices' && req.method() === 'GET') return reply(prices)
    if (path === '/admin/session/login') {
      expect(req.headers().authorization).toBe(`Basic ${Buffer.from('fixture-admin:fixture-only').toString('base64')}`)
      return route.fulfill({ status: 204, body: '' })
    }
    if (path === '/admin/session/csrf') return reply({ token: 'fixture-csrf-token' })
    if (path === '/admin/session/logout') {
      expect(req.headers().authorization).toBe(`Basic ${Buffer.from('fixture-admin:fixture-only').toString('base64')}`)
      expect(req.headers()['x-admin-request']).toBe('1')
      return route.fulfill({ status: 204, body: '' })
    }
    if (path === '/admin/auth-check') return route.fulfill({ status: 401, contentType: 'application/json', body: '{}' })
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method())) {
      expect(req.headers().authorization).toBe(`Basic ${Buffer.from('fixture-admin:fixture-only').toString('base64')}`)
      expect(req.headers()['x-admin-request']).toBe('1')
    }
    if (path === '/route-prices') {
      const edited = req.postDataJSON()
      expect(edited.roundTrip).toBe(Number((edited.oneWay * 2).toFixed(2)))
      const row = prices.find(item => item.destination === edited.destination && item.vehicleId === edited.vehicleId)
      if (row.version !== edited.version) return route.fulfill({ status: 409, contentType: 'application/json', body: '{}' })
      Object.assign(row, edited, { version: row.version + 1 })
      return reply(row)
    }
    if (path === '/bookings/dashboard') return reply(extraDashboardBookings
      ? { total: 4, pending: 0, today: 0, upcoming: [later, dashboardBooking, earlier], started: [started] }
      : { total: 1, pending: 0, today: 0, upcoming: [dashboardBooking] })
    if (path === '/bookings/page') {
      const page = Number(url.searchParams.get('page') || 0)
      return reply(scrollRows
        ? { content: longBookings.slice(page * 25, (page + 1) * 25), totalElements: scrollRows, totalPages: Math.ceil(scrollRows / 25), number: page }
        : { content: [booking], totalElements: 1, totalPages: 1, number: 0 })
    }
    if (path === '/bookings/calendar') {
      const month = url.searchParams.get('month')
      const rows = calendarBookings ?? Array.from({ length: calendarRows }, (_, i) => ({
        ...booking, id: booking.id + i, customerName: i ? `Calendar fixture ${i + 1}` : booking.customerName,
        status: calendarStatus ?? booking.status,
      }))
      // Mirror the API booking-level contract; a booking can appear in both monthly responses.
      return reply(rows.filter(row => [row.transferDateTime, row.returnDateTime].some(time => time?.slice(0, 7) === month)))
    }
    if (path === '/bookings/901/email-status') return reply([])
    if (path === '/bookings/901/status') { booking.status = req.postDataJSON().status; return reply(booking) }
    if (path === '/bookings/901') {
      if (req.method() === 'PUT') {
        expect(req.postDataJSON()).not.toHaveProperty('price')
        Object.assign(booking, req.postDataJSON())
      }
      return reply(booking)
    }
    if (path === '/reviews/moderation') {
      const filtered = reviews.filter(r => r.status === url.searchParams.get('status'))
      const number = Number(url.searchParams.get('page'))
      return reply({ content: filtered.slice(number * 10, number * 10 + 10), number, totalElements: filtered.length, totalPages: Math.ceil(filtered.length / 10) })
    }
    const review = reviews.find(r => r.id === Number(path.split('/')[2]))
    review.status = req.postDataJSON().status
    return reply({ status: review.status })
  })
  await page.goto('http://127.0.0.1:4173/admin')
  await page.getByLabel('Username', { exact: true }).fill('fixture-admin')
  await page.getByLabel('Password', { exact: true }).fill('fixture-only')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Booking overview' })).toBeVisible()
  return { requests, booking, prices, reviews }
}

test('Bookings confirms DalamanWay cash once and reads it back without changing service status', async ({ page }) => {
  const { booking, requests } = await adminFixture(page)
  let confirmation = null
  let available = true
  const actions = []
  await page.route(/\/bookings\/901$/, route => route.request().isNavigationRequest()
    ? route.fallback()
    : route.fulfill({ json: { ...booking, status: 'COMPLETED' } }))
  await page.route(/\/bookings\/901\/programme-2027\/cash(?:\/confirm)?$/, async route => {
    const req = route.request()
    if (req.method() === 'GET') {
      return available ? route.fulfill({ json: { expectedPence: 5000, currency: 'GBP', confirmation,
        observation: confirmation ? null : {state: 'WITH_DRIVER', observedPence: 5000,
          observedAt: '2027-07-01T10:00:00Z', recordedAt: '2027-07-01T10:15:00Z'} } })
        : route.fulfill({ status: 204 })
    }
    const evidence = req.postDataJSON()
    actions.push({ method: req.method(), evidence, csrf: req.headers()['x-csrf-token'] })
    confirmation = { bookingId: 901, serviceStatus: 'COMPLETED', customerCashStatus: 'DALAMANWAY_VERIFIED',
      ...evidence, recordedAt: '2027-07-02T09:30:00Z', partnerEarningsStatus: 'EARNED', earnedPence: 400 }
    return route.fulfill({ json: confirmation })
  })
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  const cash = page.getByRole('region', { name: '2027 DalamanWay cash confirmation' })
  await expect(cash.getByText('Cash with driver — not verified by DalamanWay', { exact: true })).toBeVisible()
  await expect(cash.getByText('Observed amount', { exact: true })).toBeVisible()
  await expect(cash.getByText('£50.00', { exact: true })).toHaveCount(2)
  await expect(cash.getByText('No earnings recorded', { exact: true })).toBeVisible()
  await cash.getByLabel('GBP cash received by DalamanWay').fill('25')
  await cash.getByLabel('Actual cash receipt time (UTC)').fill('2027-07-01T11:15')
  await cash.getByRole('button', { name: 'Confirm DalamanWay cash (Paid)' }).click()
  await expect(cash.getByRole('alert')).toBeVisible()
  expect(actions).toHaveLength(0)
  await cash.getByLabel('GBP cash received by DalamanWay').fill('50')
  await cash.getByRole('button', { name: 'Confirm DalamanWay cash (Paid)' }).click()
  await expect(cash.getByText('Paid — DalamanWay verified', { exact: true })).toBeVisible()
  await expect(cash.getByText('Earned £4.00', { exact: true })).toBeVisible()
  await expect(cash.getByText('Cash with driver — not verified by DalamanWay', { exact: true })).toHaveCount(0)
  await expect(page.getByLabel('Booking status', { exact: true })).toHaveValue('COMPLETED')
  expect(actions).toEqual([{ method: 'POST', evidence: {
    receivedPence: 5000, currency: 'GBP', receivedAt: '2027-07-01T11:15:00.000Z',
  }, csrf: 'fixture-csrf-token' }])
  // This fixture deliberately provides no persistent admin session. Reauthenticate after reload.
  const reloadAsAdmin = async () => {
    await page.reload()
    await page.getByLabel('Username', { exact: true }).fill('fixture-admin')
    await page.getByLabel('Password', { exact: true }).fill('fixture-only')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Booking #901' })).toBeVisible()
  }
  await reloadAsAdmin()
  await expect(cash.getByText('Paid — DalamanWay verified', { exact: true })).toBeVisible()
  await expect(cash.getByRole('button', { name: 'Confirm DalamanWay cash (Paid)' })).toHaveCount(0)
  await expect(page.getByLabel('Booking status', { exact: true })).toHaveValue('COMPLETED')
  available = false
  await reloadAsAdmin()
  await expect(cash).toHaveCount(0)
  expect(actions).toHaveLength(1)
  expect(requests.some(r => r.method === 'PATCH' && r.path === '/bookings/901/status')).toBe(false)
})

test('2027 partner report is read-only, scoped to the selected partner and hidden without TEST capability', async ({ page }, testInfo) => {
  await adminFixture(page)
  const partners = [41, 42, 43].map((id, index) => ({
    id, name: ['Fixture Alpha', 'Fixture Beta', 'Legacy only'][index], active: true, archived: false, version: 0,
  }))
  const totals = { outstanding: 0, credit: 0, bookings: 0, eligible_bookings: 0, earned: 0, pending: 0,
    bonus: 0, paid: 0, balance: 0, net_revenue: 0, contribution: 0, unknown_costs: 0 }
  const requests = []
  let reportDueToday = false
  let holdAlpha = false
  let releaseAlpha
  await page.route(/\/admin\/(partners|partner-program)(?:\/|\?|$)/, async route => {
    const req = route.request()
    if (req.isNavigationRequest()) return route.fallback()
    const url = new URL(req.url())
    requests.push({ path: url.pathname, method: req.method(), from: url.searchParams.get('from'), to: url.searchParams.get('to'), period: url.searchParams.get('period') })
    if (url.pathname === '/admin/partners') return route.fulfill({ json: partners })
    if (url.pathname.endsWith('/summary')) return route.fulfill({ json: { ...totals,
      report_schedule: { daysUntil: reportDueToday ? 0 : 1, sendAt: '2027-07-05T09:00:00Z' },
      partner_overview: [
      { partner_id: 41, bookings: 3, earned: 4, paid: 0, outstanding: 4, cash_waiting: 100, commission_waiting_for_cash: 8, reports_enabled: true },
      { partner_id: 42, bookings: 2, earned: 24, paid: 10, outstanding: 14, cash_waiting: 0, commission_waiting_for_cash: 0 },
      { partner_id: 43, bookings: 1, earned: 0, paid: 0, outstanding: 0, cash_waiting: null, commission_waiting_for_cash: null },
    ] } })
    if (url.pathname.endsWith('/weekly-preview')) {
      const alpha = url.pathname.includes('/41/')
      if (alpha && holdAlpha) await new Promise(resolve => { releaseAlpha = resolve })
      const earned = alpha ? '£4.00' : '£24.00'
      const item = 'New commission recorded (GBP)'
      const cashRows = [
        { item: 'New referred bookings', value: alpha ? '3' : '2' },
        { item: 'Customer cash confirmed (GBP)', value: alpha ? '£50.00' : '£300.00' },
        { item: 'Cash with driver — recorded at close (GBP)', value: alpha ? '£50.00' : '£0.00' },
        { item: 'No cash collected — recorded at close', value: alpha ? '1' : '0' },
      ]
      const earningsRows = [
        { item: 'New eligible paid transfers (one-way TEST scope)', value: alpha ? '1' : '2' },
        { item, value: earned },
        { item: '2027 bonus for this period', value: 'Not included in this preview' },
        { item: 'Next 2027 bonus milestone', value: 'Not calculated in this preview' },
      ]
      const exceptionRows = [
        { item: 'Bookings with a reported cash difference at close', value: alpha ? '1' : '0' },
        { item: 'Bookings with a reported refund at close', value: '0' },
        { item: 'Cash exception treatment', value: 'Reported only — no financial adjustment applied' },
        ...(alpha ? [{ item: 'Cash exception for booking reference ***5M8W',
          value: 'Cash difference reported · Observed at 1 Jul 2027 11:15:00 UTC · Recorded at 2 Jul 2027 09:31:00 UTC' }] : []),
      ]
      const payoutRows = [
        { item: 'Unpaid earned balance before reservations (GBP)', value: alpha ? '£4.00' : '£14.00' },
        { item: 'Recorded payouts (GBP)', value: alpha ? '£0.00' : '£10.00' },
        { item: 'Payouts recorded in the reporting period (GBP)', value: alpha ? '£0.00' : '£10.00' },
        { item: 'Most recent actual payout at close', value: alpha ? 'Not recorded' : '2 Jul 2027 09:30:20 UTC' },
        { item: 'Payout group for the supplied cycle', value: alpha ? 'Not recorded' : 'Partly paid' },
        { item: 'Reserved for payout (GBP)', value: alpha ? '£0.00' : '£10.00' },
        { item: 'Available balance (GBP)', value: '£4.00' },
        { item: 'Payout status', value: 'Below £20 minimum — carried forward' },
        { item: 'New payout group candidate (GBP)', value: '£0.00' },
        { item: 'Scheduled payment date', value: 'To be confirmed' },
      ]
      const detailRows = alpha ? [
        { item: 'Booking reference ***7K8W', value: '1 Jul 2027 · Fare £50.00 · Customer cash confirmed · Commission earned £4.00 · Booked at 1 Jun 2027 10:00:00 UTC · Cash received at 1 Jul 2027 11:15:00 UTC · DalamanWay confirmed at 2 Jul 2027 09:30:00 UTC' },
      ] : [
        { item: 'Booking reference ***9D2X', value: '1 Jul 2027 · Fare £100.00 · Customer cash confirmed · Commission earned £8.00' },
        { item: 'Booking reference ***9D2X', value: '2 Jul 2027 · Fare £200.00 · Customer cash confirmed · Commission earned £16.00' },
      ]
      const detailEnd = cashRows.length + detailRows.length
      const pendingRows = alpha ? [
        { item: 'Pending booking reference ***5M8W', value: 'Originally scheduled 1 Jul 2027 · Expected fare £50.00 · Cash with driver £50.00 · No commission earned yet' },
        { item: 'Pending booking reference ***7N8B', value: 'Originally scheduled 1 Jul 2027 · Expected fare £50.00 · No cash collected · No commission earned yet' },
      ] : []
      const pendingEnd = detailEnd + pendingRows.length
      const earningsEnd = pendingEnd + exceptionRows.length + earningsRows.length
      const movementRows = alpha ? [
        { item: 'Balance movement', value: 'Not included — evidence at both cutoffs is required' },
      ] : [
        { item: 'Opening available balance (GBP)', value: '£0.00' },
        { item: 'Earnings added in the period (GBP)', value: '£24.00' },
        { item: 'Payouts deducted in the period (GBP)', value: '£10.00' },
        { item: 'Net change in payout reservations (GBP)', value: '£10.00' },
        { item: 'Closing available balance (GBP)', value: '£4.00' },
      ]
      const payoutEnd = earningsEnd + payoutRows.length
      const preview = [...cashRows, ...detailRows, ...pendingRows, ...exceptionRows, ...earningsRows, ...payoutRows, ...movementRows]
      return route.fulfill({ json: {
        preview,
        sections: [{ heading: 'Referrals and customer cash', fromInclusive: 0, toExclusive: cashRows.length },
          { heading: 'Customer cash confirmed in this period', fromInclusive: cashRows.length, toExclusive: detailEnd },
          ...(pendingRows.length ? [{ heading: 'Customer cash not yet confirmed at close', fromInclusive: detailEnd, toExclusive: pendingEnd }] : []),
          { heading: 'Cash exceptions (reported only)', fromInclusive: pendingEnd, toExclusive: pendingEnd + exceptionRows.length },
          { heading: 'Partner earnings', fromInclusive: pendingEnd + exceptionRows.length, toExclusive: earningsEnd },
          { heading: 'Payout information', fromInclusive: earningsEnd, toExclusive: payoutEnd },
          { heading: 'Available balance movement', fromInclusive: payoutEnd, toExclusive: preview.length }],
        csv: ['"Item","Value"', ...preview.map(row => `"${row.item}","${row.value}"`)].join('\r\n') + '\r\n',
        draft: { subject: 'DalamanWay weekly partner report',
          body: preview.map(row => `${row.item}: ${row.value}`).join('\n'),
          html: `<!doctype html><h1>Your weekly partner report</h1><p>Commission you earned: ${earned}</p>${alpha ? '<p>' + exceptionRows.at(-1).value + '</p>' : ''}` } } })
    }
    const alpha = url.pathname.endsWith('/41')
    const booking = { booking_id: 401, reference: 'DW-QA-41', status: 'COMPLETED', trip_type: 'one-way',
      fare: 50, discount: 0, commission: 4, received: 25, refunded: 0, refund_review: 'NONE',
      supplier_cost: null, revision: 1, earned_at: null, reversed_at: null }
    return route.fulfill({ json: { totals: alpha ? { ...totals, bookings: 3, earned: 4, outstanding: 4 } : totals,
      bookings: alpha ? [booking] : [], payments: [], bonuses: [], events: [], reports: [], legacy: [],
      ...(url.pathname.endsWith('/43') ? {} : { programme2027Preview: true }) } })
  })
  await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'Partners', exact: true }).click()
  const partnerCard = name => page.getByRole('article', { name, exact: true })
  const select = name => partnerCard(name).getByRole('button', { name: 'View partner' })
  const figure = (name, label) => partnerCard(name).locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd')
  for (const [label, expected] of [['Bookings', '3'], ['Earned', '£4.00'], ['Still to pay', '£4.00'],
    ['Customer cash not yet received', '£100.00'], ['Commission waiting for cash', '£8.00']]) {
    await expect(figure('Fixture Alpha', label)).toHaveText(expected)
  }
  await expect(figure('Fixture Beta', 'Paid to partner')).toHaveText('£10.00')
  await expect(figure('Legacy only', 'Customer cash not yet received')).toHaveText('Not recorded')
  await expect(partnerCard('Fixture Alpha').getByText('Report due in 1 day', { exact: true })).toBeVisible()
  await expect(partnerCard('Fixture Beta').getByText(/Report due/)).toHaveCount(0)
  reportDueToday = true
  const nav = page.getByRole('navigation', { name: 'Admin navigation' })
  await nav.getByRole('link', { name: 'Dashboard', exact: true }).click()
  await nav.getByRole('link', { name: 'Partners', exact: true }).click()
  await expect(partnerCard('Fixture Alpha').getByText('Report due today', { exact: true })).toBeVisible()
  const panel = page.getByRole('region', { name: '2027 partner report preview' })
  const run = async () => {
    await panel.getByLabel('First day in the report').fill('2027-06-26')
    await panel.getByLabel('Last day in the report').fill('2027-07-02')
    await panel.getByRole('button', { name: 'Preview 2027 report' }).click()
  }
  const tabs = page.getByRole('tablist', { name: 'Partner sections' })
  const chooseTab = name => tabs.getByRole('tab', { name, exact: true })
  const back = page.getByRole('button', { name: 'Back to partners' })
  await select('Fixture Alpha').click()
  await expect(page.getByRole('heading', { name: 'At a glance' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('partner-overview-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 900 })
  await expect(page.getByRole('heading', { name: 'Fixture Alpha', exact: true })).toBeFocused()
  await expect(page.getByRole('heading', { name: 'At a glance' })).toBeVisible()
  await expect(page.getByText('Bookings brought in', { exact: true })).toBeVisible()
  await expect(panel).not.toBeVisible()
  await expect(page.getByLabel('Amount paid (GBP)', { exact: true })).not.toBeVisible()
  await chooseTab('Overview').press('ArrowRight')
  await expect(chooseTab('Bookings & cash')).toBeFocused()
  await expect(chooseTab('Bookings & cash')).toHaveAttribute('aria-selected', 'true')
  await expect(page.getByLabel('Cash we received (GBP)')).not.toBeVisible()
  await page.getByText('DW-QA-41', { exact: true }).click()
  await expect(page.getByLabel('Cash we received (GBP)')).toHaveValue('25')
  await expect(page.getByLabel('Supplier cost (GBP, optional)')).toHaveAccessibleDescription(/Leave blank if unknown/)
  await page.screenshot({ path: testInfo.outputPath('partner-booking-fields-mobile.png'), fullPage: true })
  await chooseTab('Partner payments').click()
  await expect(page.getByLabel('Cash we received (GBP)')).not.toBeVisible()
  await page.getByText('Record a payment already made', { exact: true }).click()
  await expect(page.getByLabel('Amount paid (GBP)', { exact: true })).toHaveAccessibleDescription(/already paid the partner/)
  await expect(page.getByText('Saving here does not send money.', { exact: false })).toBeVisible()
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth])
  expect(widths[0]).toBeLessThanOrEqual(widths[1])
  await page.setViewportSize({ width: 1280, height: 900 })
  await chooseTab('Weekly reports').click()
  await expect(page.getByLabel('Amount paid (GBP)', { exact: true })).not.toBeVisible()
  await panel.getByRole('button', { name: 'Preview previous UK week' }).click()
  await expect(panel.getByRole('region', { name: 'Partner earnings' })).toBeVisible()
  await run()
  const cashSection = panel.getByRole('region', { name: 'Referrals and customer cash' })
  const confirmedSection = panel.getByRole('region', { name: 'Customer cash confirmed in this period' })
  await expect(confirmedSection.getByText('Booking reference ***7K8W', { exact: true })).toBeVisible()
  await expect(confirmedSection.getByText(/Cash received at 1 Jul 2027 11:15:00 UTC/)).toBeVisible()
  await expect(confirmedSection.getByText(/DalamanWay confirmed at 2 Jul 2027 09:30:00 UTC/)).toBeVisible()
  const pendingSection = panel.getByRole('region', { name: 'Customer cash not yet confirmed at close' })
  await expect(pendingSection.getByText('Pending booking reference ***5M8W', { exact: true })).toBeVisible()
  await expect(pendingSection.getByText('Pending booking reference ***7N8B', { exact: true })).toBeVisible()
  await expect(pendingSection.getByText(/No commission earned yet/)).toHaveCount(2)
  await expect(confirmedSection.getByText('Pending booking reference ***5M8W', { exact: true })).toHaveCount(0)
  const earningsSection = panel.getByRole('region', { name: 'Partner earnings' })
  const exceptionSection = panel.getByRole('region', { name: 'Cash exceptions (reported only)' })
  const payout = panel.getByRole('region', { name: 'Payout information' })
  const movement = panel.getByRole('region', { name: 'Available balance movement' })
  const field = (section, label) => section.locator('dl > div').filter({ has: page.getByText(label, { exact: true }) }).locator('dd')
  const payoutField = label => field(payout, label)
  await expect(cashSection.getByText('New referred bookings', { exact: true })).toBeVisible()
  await expect(cashSection.getByText('3', { exact: true })).toBeVisible()
  await expect(cashSection.getByText('Cash with driver — recorded at close (GBP)', { exact: true })).toBeVisible()
  await expect(cashSection.getByText('£50.00', { exact: true })).toHaveCount(2)
  await expect(earningsSection.getByText('New eligible paid transfers (one-way TEST scope)', { exact: true })).toBeVisible()
  await expect(earningsSection.getByText('1', { exact: true })).toBeVisible()
  await expect(exceptionSection.getByText('Reported only — no financial adjustment applied', { exact: true })).toBeVisible()
  const notice = 'Cash exception for booking reference ***5M8W'
  const noticeTimes = 'Cash difference reported · Observed at 1 Jul 2027 11:15:00 UTC · Recorded at 2 Jul 2027 09:31:00 UTC'
  await expect(field(exceptionSection, notice)).toHaveText(noticeTimes)
  await expect(field(earningsSection, 'New commission recorded (GBP)')).toHaveText('£4.00')
  await expect(field(earningsSection, '2027 bonus for this period')).toHaveText('Not included in this preview')
  await expect(field(earningsSection, 'Next 2027 bonus milestone')).toHaveText('Not calculated in this preview')
  await expect(payoutField('Payout status')).toHaveText('Below £20 minimum — carried forward')
  await expect(payoutField('New payout group candidate (GBP)')).toHaveText('£0.00')
  await expect(payoutField('Most recent actual payout at close')).toHaveText('Not recorded')
  await expect(field(movement, 'Balance movement')).toHaveText('Not included — evidence at both cutoffs is required')
  await expect(field(movement, 'Opening available balance (GBP)')).toHaveCount(0)
  await panel.getByText('View email draft', { exact: true }).click()
  const draftFrame = panel.frameLocator('iframe[title="Weekly partner email draft"]')
  await expect(draftFrame.getByText('Commission you earned: £4.00', { exact: true })).toBeVisible()
  await expect(draftFrame.getByText(noticeTimes, { exact: true })).toBeVisible()
  const [email] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: 'Download email draft' }).click()])
  expect(email.suggestedFilename()).toBe('dalamanway-partner-email.html')
  for (const [label, expected] of [['Download preview CSV', '"New eligible paid transfers (one-way TEST scope)","1"'],
    ['Download report draft', 'Cash with driver — recorded at close (GBP): £50.00']]) {
    const [download] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: label }).click()])
    const stream = await download.createReadStream()
    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)
    const contents = Buffer.concat(chunks).toString('utf8')
    expect(contents).toContain(expected)
    expect(contents).toContain(noticeTimes)
  }
  holdAlpha = true
  await panel.getByRole('button', { name: 'Preview 2027 report' }).click()
  await expect.poll(() => typeof releaseAlpha).toBe('function')
  await back.click()
  await expect(select('Fixture Alpha')).toBeFocused()
  await select('Fixture Beta').click()
  await chooseTab('Weekly reports').click()
  await expect(earningsSection.getByText('£4.00', { exact: true })).toHaveCount(0)
  await expect(panel.getByLabel('First day in the report')).toHaveValue('')
  releaseAlpha()
  await run()
  await expect(earningsSection.getByText('£24.00', { exact: true })).toBeVisible()
  await expect(confirmedSection.getByText('Booking reference ***9D2X', { exact: true })).toHaveCount(2)
  await expect(pendingSection).toHaveCount(0)
  await expect(exceptionSection.getByText(notice, { exact: true })).toHaveCount(0)
  await expect(confirmedSection.getByText('Booking reference ***7K8W', { exact: true })).toHaveCount(0)
  await expect(confirmedSection.getByText(/Fare £100\.00/)).toBeVisible()
  await expect(confirmedSection.getByText(/Fare £200\.00/)).toBeVisible()
  await expect(payoutField('Payout group for the supplied cycle')).toHaveText('Partly paid')
  await expect(payoutField('Recorded payouts (GBP)')).toHaveText('£10.00')
  await expect(payoutField('Reserved for payout (GBP)')).toHaveText('£10.00')
  await expect(payoutField('Available balance (GBP)')).toHaveText('£4.00')
  await expect(payoutField('Most recent actual payout at close')).toHaveText('2 Jul 2027 09:30:20 UTC')
  await expect(payoutField('Scheduled payment date')).toHaveText('To be confirmed')
  await expect(field(movement, 'Opening available balance (GBP)')).toHaveText('£0.00')
  await expect(field(movement, 'Net change in payout reservations (GBP)')).toHaveText('£10.00')
  await expect(field(movement, 'Closing available balance (GBP)')).toHaveText('£4.00')
  for (const [label, expected] of [['Download preview CSV', ['"Recorded payouts (GBP)","£10.00"', '"Closing available balance (GBP)","£4.00"']],
    ['Download report draft', ['Opening available balance (GBP): £0.00', 'Closing available balance (GBP): £4.00']]]) {
    const [download] = await Promise.all([page.waitForEvent('download'), panel.getByRole('button', { name: label }).click()])
    const stream = await download.createReadStream()
    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)
    const contents = Buffer.concat(chunks).toString('utf8')
    for (const row of expected) expect(contents).toContain(row)
    expect(contents).not.toContain('evidence at both cutoffs is required')
  }
  await expect(panel.getByRole('button', { name: /schedule payout|record payment|send/i })).toHaveCount(0)
  await expect(earningsSection.getByText('£4.00', { exact: true })).toHaveCount(0)
  await back.click()
  await select('Legacy only').click()
  await expect(page.getByRole('heading', { name: 'Legacy only', exact: true })).toBeVisible()
  await chooseTab('Weekly reports').click()
  await expect(page.getByRole('heading', { name: 'Current report settings' })).toBeVisible()
  await expect(panel).toHaveCount(0)
  expect(requests.every(row => row.method === 'GET')).toBe(true)
  const previewRequests = requests.filter(row => row.path.endsWith('/weekly-preview'))
  expect(previewRequests[0]).toEqual({
    path: '/admin/partner-program/41/programme-2027/weekly-preview', method: 'GET',
    from: null, to: null, period: 'previous-uk-week',
  })
  expect(previewRequests.slice(1)).toEqual([41, 41, 42].map(id => ({
    path: `/admin/partner-program/${id}/programme-2027/weekly-preview`, method: 'GET',
    from: '2027-06-26T00:00:00Z', to: '2027-07-03T00:00:00Z', period: null,
  })))
})

test('admin Dashboard renders API counts, refreshes and opens booking details', async ({ page }) => {
  const { booking, requests } = await adminFixture(page)
  booking.transferDateTime = '2020-01-02T18:45:00'
  await expect(page.getByText('Total bookings', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect.poll(() => requests.filter(r => r.path === '/bookings/dashboard').length).toBe(2)
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  await expect(page.getByRole('heading', { name: 'Booking #901' })).toBeVisible()
  const status = page.getByLabel('Booking status', { exact: true })
  page.once('dialog', dialog => dialog.dismiss())
  await status.selectOption('COMPLETED')
  await expect(status).toHaveValue('CONFIRMED')
  expect(requests.some(r => r.method === 'PATCH')).toBe(false)
  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('Mark this transfer as completed?')
    expect(dialog.message()).toContain('thank-you email')
    expect(dialog.message()).toContain('No copy goes back to the sender.')
    await dialog.accept()
  })
  await expect(page.getByLabel('Booking status', { exact: true }).locator('option')).toHaveText(['Confirmed', 'Completed', 'Cancelled'])
  await page.getByLabel('Booking status', { exact: true }).selectOption('COMPLETED')
  await expect(page.getByLabel('Booking status', { exact: true })).toHaveValue('COMPLETED')
  expect(requests.filter(r => r.path === '/bookings/901/status' && r.method === 'PATCH').map(r => JSON.parse(r.body)))
    .toEqual([{ status: 'COMPLETED', completionConfirmed: true }])
})

test('a past outbound pickup cannot close a booking with a future return', async ({ page }) => {
  const { booking, requests } = await adminFixture(page)
  Object.assign(booking, { tripType: 'round-trip', transferDateTime: '2020-01-02T18:45:00', returnDateTime: '2099-01-03T11:00:00' })
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  const status = page.getByLabel('Booking status', { exact: true })
  await status.selectOption('COMPLETED')
  await expect(page.getByText(/You cannot complete this booking before the final pick-up/)).toBeVisible()
  await expect(status).toHaveValue('CONFIRMED')
  expect(requests.some(r => r.method === 'PATCH')).toBe(false)
})

test('the thank-you link opens the review form without submitting a review', async ({ page }) => {
  const writes = []
  await page.route('**/reviews**', route => {
    if (route.request().isNavigationRequest()) return route.fallback()
    if (route.request().method() !== 'GET') writes.push(route.request().method())
    return route.fulfill({ json: { content: [], totalPages: 0, number: 0, totalElements: 0 } })
  })
  await page.setViewportSize({ width: 375, height: 600 })
  await page.goto('http://127.0.0.1:4173/reviews#share-review')
  await expect(page.locator('#share-review')).toBeInViewport()
  await expect(page.locator('#share-review form')).toBeVisible()
  expect(writes).toEqual([])
})

test('24-hour pickup replies are per leg, reversible and independent of booking status on mobile', async ({ page }) => {
  const { requests } = await adminFixture(page, { width: 360 })
  const calls = []
  const emails = []
  const rows = ['outbound', 'return'].map((leg, i) => ({
    id: 901, customer_name: 'Reply fixture', leg, local_pickup: '2027-01-01 ' + (i ? '16' : '10') + ':15:00',
    origin: i ? 'Hotel' : 'Airport', destination: i ? 'Airport' : 'Hotel', status: 'CONFIRMED', priority: 1,
    stage: 'Assigned', can_reconfirm: true, needs_reconfirmation: true, pickup_confirmed_at: null, revision: 1,
    pickup_email_available: true, pickup_email_status: null, driver: 'Alex', phone: i ? null : '+447700900001', plate: '48 ABC',
  }))
  await page.route('**/bookings/dispatch**', async route => {
    const request = route.request()
    const url = new URL(request.url())
    const pending = rows.filter(r => r.needs_reconfirmation)
    if (url.pathname.endsWith('/counts')) return route.fulfill({ json: { reconfirm: pending.length } })
    if (url.pathname === '/bookings/dispatch/901') return route.fulfill({ json: rows })
    if (request.method() === 'POST') {
      emails.push({ path: url.pathname, body: request.postDataJSON(), csrf: request.headers()['x-csrf-token'] })
      rows[0].pickup_email_status = 'PENDING'
      return route.fulfill({ status: 202, json: { queued: true } })
    }
    if (request.method() === 'PUT') {
      const body = request.postDataJSON()
      const row = rows.find(r => url.pathname === '/bookings/dispatch/901/' + r.leg)
      calls.push({ leg: row.leg, body })
      row.revision++
      row.needs_reconfirmation = !body.pickupConfirmed
      row.pickup_confirmed_at = body.pickupConfirmed ? '2027-01-01T04:30:00Z' : null
      return route.fulfill({ json: { warning: '' } })
    }
    const result = url.searchParams.get('view') === 'reconfirm' ? pending : rows
    return route.fulfill({ json: { rows: result, total: result.length } })
  })
  await page.getByRole('link', { name: /24-hour pickup confirmations/ }).click()
  const results = page.getByRole('list', { name: 'Transfer results' })
  const mark = results.getByRole('button', { name: 'Customer confirmed', exact: true })
  await expect(mark).toHaveCount(2)
  await expect(page.getByRole('button', { name: 'Send email' })).toHaveCount(0)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  page.once('dialog', dialog => dialog.dismiss())
  await mark.first().click()
  expect(calls).toHaveLength(0)
  page.on('dialog', dialog => dialog.accept())
  await mark.first().click()
  await expect(mark).toHaveCount(1)
  await expect(results.getByRole('listitem')).toHaveCount(1)
  await expect(results).toContainText('Return')
  expect(calls).toEqual([{ leg: 'outbound', body: { expectedPickup: '2027-01-01T10:15:00', pickupConfirmed: true, revision: 1 } }])
  const mail = page.getByRole('region', { name: 'Pickup email', exact: true })
  const open = mail.getByRole('button', { name: 'Send email', exact: true })
  await open.click()
  await expect(mail).toContainText('Alex')
  await expect(mail).toContainText('48 ABC')
  const send = mail.getByRole('button', { name: 'Send to customer', exact: true })
  await expect(send).toBeDisabled()
  await mail.getByRole('button', { name: 'Cancel', exact: true }).click()
  expect(emails).toEqual([])
  await open.click()
  await mail.getByLabel('Meeting point', { exact: true }).fill('  Arrivals hall  ')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await send.click()
  await expect(mail).toContainText('Pickup email queued.')
  await expect(open).toHaveCount(0)
  expect(emails).toEqual([{ path: '/bookings/dispatch/901/outbound', csrf: 'fixture-csrf-token',
    body: { revision: 2, expectedPickup: '2027-01-01T10:15:00', meetingPoint: 'Arrivals hall' } }])
  await mark.click()
  await expect(page.getByText('No pickups are awaiting confirmation in the next 24 hours.')).toBeVisible()
  await expect(open).toBeDisabled()
  await expect(mail).toContainText('Save an assigned driver’s name and phone number before sending.')
  expect(emails).toHaveLength(1)
  await page.getByRole('link', { name: 'View all pickups and undo a confirmation' }).click()
  const undo = results.getByRole('button', { name: 'Undo confirmation' })
  await expect(undo).toHaveCount(2)
  await undo.last().click()
  await expect(undo).toHaveCount(1)
  await page.getByRole('button', { name: '24-hour pickup confirmations' }).click()
  await expect(mark).toHaveCount(1)
  await expect(results.getByRole('listitem')).toHaveCount(1)
  await expect(results).toContainText('Return')
  expect(calls.at(-1)).toEqual({ leg: 'return', body: { expectedPickup: '2027-01-01T16:15:00', pickupConfirmed: false, revision: 2 } })
  expect(requests.filter(r => r.path.startsWith('/bookings') && r.method !== 'GET')).toEqual([])
})

const sidebarOrder = ['Dashboard', 'Bookings', 'Calendar', 'Driver receipts', 'Manage Booking Requests', 'Route Prices', 'Campaigns & Coupons', 'Partners', 'Customer Reviews']

for (const width of [320, 1280]) {
  test(`admin marks only the opened booking read across lists at ${width}px`, async ({ page }) => {
    const { requests } = await adminFixture(page, { width, unreadTransfers: true, extraDashboardBookings: true })
    const sidebar = page.getByRole('navigation', { name: 'Admin navigation' })
    const nav = width === 320 ? page.getByRole('navigation', { name: 'Mobile shortcuts' }) : sidebar
    if (width === 320) await page.getByRole('button', { name: 'Open navigation' }).click()
    const items = sidebar.getByRole('link')
    await expect(items).toHaveCount(sidebarOrder.length)
    for (const [index, label] of sidebarOrder.entries()) await expect(items.nth(index)).toHaveAccessibleName(label)
    if (width === 320) await items.first().click()

    const dashboard = page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ })
    const badge = dashboard.getByText('Unread', { exact: true })
    await expect(badge).toBeVisible()
    const [badgeBox, cardBox] = await Promise.all([badge.boundingBox(), dashboard.boundingBox()])
    expect(cardBox.x + cardBox.width - (badgeBox.x + badgeBox.width)).toBeLessThan(20)
    expect(badgeBox.y - cardBox.y).toBeLessThan(20)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)

    await nav.getByRole('link', { name: 'Bookings', exact: true }).click()
    const transfers = page.getByRole('list', { name: 'Transfer results' })
    await expect(transfers.getByText('Unread', { exact: true })).toHaveCount(2)
    const recordsTab = page.getByRole('link', { name: 'Booking records', exact: true })
    await recordsTab.click()
    const records = page.getByRole('region', { name: 'Booking results' })
    await expect(records.getByText('Unread', { exact: true }).filter({ visible: true })).toBeVisible()
    await records.getByRole('link', { name: 'View details' }).click()
    await expect(page.getByRole('heading', { name: 'Booking #901' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to bookings' }).click()
    await expect(records.getByText('Menu test passenger', { exact: true }).filter({ visible: true })).toBeVisible()
    await expect(records.getByText('Unread', { exact: true })).toHaveCount(0)
    await page.getByRole('link', { name: 'Transfer operations', exact: true }).click()
    await expect(transfers.getByRole('link', { name: /#901/ })).toHaveCount(2)
    await expect(transfers.getByText('Unread', { exact: true })).toHaveCount(0)
    await nav.getByRole('link', { name: width === 320 ? 'Home' : 'Dashboard', exact: true }).click()
    await expect(dashboard).toBeVisible()
    await expect(badge).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Upcoming pickups' }).getByRole('link', { name: /Nearest pickup.*Unread/ })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Unread transfer notices: 2', exact: true })).toBeVisible()
    expect(requests.filter(r => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method) && r.path !== '/admin/session/login')).toEqual([])

    await page.reload()
    await page.getByLabel('Username', { exact: true }).fill('fixture-admin')
    await page.getByLabel('Password', { exact: true }).fill('fixture-only')
    await page.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(dashboard).toBeVisible()
    await expect(badge).toHaveCount(0)
  })
}

test('admin unread booking survives failed detail loads and syncs from another tab', async ({ context, page }) => {
  await adminFixture(page)
  const detail = page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ })
  await page.route('**/bookings/901', route => route.request().isNavigationRequest() ? route.fallback() : route.fulfill({ status: 503, json: { message: 'Fixture detail unavailable' } }))
  await detail.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Fixture detail unavailable' })).toBeVisible()
  await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'Dashboard', exact: true }).click()
  const unread = detail.getByText('Unread', { exact: true })
  await expect(unread).toBeVisible()

  const other = await context.newPage()
  await adminFixture(other)
  await other.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  await expect(other.getByRole('heading', { name: 'Booking #901' })).toBeVisible()
  await expect(unread).toHaveCount(0)
  await other.close()
})

test('admin Email customer offers a draft and copies the address without sending', async ({ page }) => {
  const customerEmail = 'qa+booking@example.invalid'
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: {
    writeText: async value => { window.__copiedCustomerEmail = value },
  } }))
  const { requests } = await adminFixture(page, { width: 390, customerEmail })
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  const emailButton = page.getByRole('button', { name: 'Email customer', exact: true })
  await expect(emailButton).toHaveAttribute('aria-expanded', 'false')
  await emailButton.click()
  await expect(emailButton).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByLabel('Customer email address')).toHaveValue(customerEmail)
  const gmail = page.getByRole('link', { name: 'Open Gmail draft (new tab)' })
  const url = new URL(await gmail.getAttribute('href'))
  expect(url.origin).toBe('https://mail.google.com')
  expect(url.searchParams.get('to')).toBe(customerEmail)
  expect(url.searchParams.get('su')).toBe('DalamanWay booking #901')
  expect(url.searchParams.get('view')).toBe('cm')
  await expect(gmail).toHaveAttribute('target', '_blank')
  await page.context().route('https://mail.google.com/**', route => route.fulfill({ contentType: 'text/html', body: '<title>Draft fixture</title>' }))
  const [draftTab] = await Promise.all([page.waitForEvent('popup'), gmail.click()])
  await expect(draftTab).toHaveURL(url.href)
  await draftTab.close()
  await expect(page.getByRole('link', { name: 'Use default mail app' })).toHaveAttribute('href', /^mailto:qa%2Bbooking@example\.invalid\?subject=/)
  await page.getByRole('button', { name: 'Copy email address' }).click()
  await expect(page.getByText('Email address copied.', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => window.__copiedCustomerEmail)).toBe(customerEmail)
  expect(requests.filter(r => ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method) && r.path !== '/admin/session/login')).toEqual([])
  await emailButton.click()
  await expect(gmail).toBeHidden()
})

test('admin booking with no email does not offer a draft', async ({ page }) => {
  await adminFixture(page, { customerEmail: '' })
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  await expect(page.getByText('No customer email on file.', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Email customer', exact: true })).toHaveCount(0)
})

test('admin Dashboard puts the nearest pickup first on mobile and separates past pickups', async ({ page }) => {
  await adminFixture(page, { width: 390, extraDashboardBookings: true })
  const upcoming = page.getByRole('region', { name: 'Upcoming pickups' })
  await expect(upcoming.getByRole('link')).toHaveText([/Nearest pickup/, /Menu test passenger/, /Later pickup/])
  const first = upcoming.getByRole('link').first()
  await expect(first).toContainText('09:00')
  await expect(first).toContainText('Standard Vito')
  await expect(first).toContainText('LS123')
  await expect(first).toContainText('£52.50')
  await expect(first).toHaveAttribute('href', '/admin/bookings/904')
  await expect(page.getByRole('region', { name: 'Confirmed pickups past their scheduled time' }))
    .toContainText('Past scheduled pickup')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('admin Bookings combines search, status and date filters and clears them', async ({ page }) => {
  const { requests } = await adminFixture(page)
  await page.getByRole('link', { name: 'Bookings', exact: true }).click()
  await page.getByRole('navigation', { name: 'Booking views' }).getByRole('link', { name: 'Booking records', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Booking management' })).toBeVisible()
  await page.getByLabel('Search all bookings').fill('Menu test')
  await page.getByLabel('Status', { exact: true }).selectOption('COMPLETED')
  await expect(page.getByLabel('Transfer date from (Turkey)')).toBeHidden()
  await page.getByRole('button', { name: 'Date and sort', exact: true }).click()
  await page.getByLabel('Transfer date from (Turkey)').fill('2026-11-01')
  await page.getByLabel('Transfer date to (Turkey)').fill('2026-11-30')
  await expect.poll(() => requests.filter(r => r.path === '/bookings/page').map(r => {
    const p = new URLSearchParams(r.search)
    return { search: p.get('search'), status: p.get('status'), from: p.get('from'), to: p.get('to') }
  })).toContainEqual({ search: 'Menu test', status: 'COMPLETED', from: '2026-11-01', to: '2026-11-30' })
  await expect(page.getByLabel('Transfer date from (Turkey)')).toHaveValue('2026-11-01')
  await expect(page.getByLabel('Transfer date to (Turkey)')).toHaveValue('2026-11-30')
  await page.getByLabel('Transfer date from (Turkey)').fill('2026-12-01')
  await expect(page.getByLabel('Transfer date to (Turkey)')).toHaveValue('')
  await expect.poll(() => requests.filter(r => r.path === '/bookings/page').map(r => {
    const p = new URLSearchParams(r.search)
    return { search: p.get('search'), status: p.get('status'), from: p.get('from'), to: p.get('to') }
  })).toContainEqual({ search: 'Menu test', status: 'COMPLETED', from: '2026-12-01', to: null })
  await page.getByRole('button', { name: 'Clear filters' }).click()
  await expect(page.getByLabel('Search all bookings')).toHaveValue('')
  await expect(page.getByLabel('Status', { exact: true })).toHaveValue('all')
  await expect(page.getByLabel('Transfer date from (Turkey)')).toHaveValue('')
})

for (const [width, height] of [[1280, 670], [820, 650], [390, 740]]) {
  test(`admin Bookings scrolls both views to the last row and paging at ${width}px`, async ({ page }) => {
    await adminFixture(page, { width, height, scrollRows: 60 })
    const navigation = width < 768 ? page.getByRole('navigation', { name: 'Mobile shortcuts' }) : page.locator('#admin-navigation')
    await navigation.getByRole('link', { name: 'Bookings', exact: true }).click()
    const tabs = page.getByRole('navigation', { name: 'Booking views' })
    for (const [view, rowName] of [['Transfer operations', 'Transfer leg 25'], ['Booking records', 'Booking record 25']]) {
      await tabs.getByRole('link', { name: view }).click()
      if (view === 'Transfer operations') await page.getByRole('button', { name: 'Advanced filters' }).click()
      const row = page.getByText(rowName, { exact: true }).filter({ visible: true })
      await expect(row).toBeVisible()
      await page.evaluate(() => window.scrollTo(0, 0))
      await expect(row).not.toBeInViewport()
      const area = await tabs.boundingBox()
      await page.mouse.move(area.x + area.width / 2, area.y + area.height / 2)
      await page.mouse.wheel(0, 420)
      await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 2500 }).toBeGreaterThan(0)
      await page.keyboard.press('End')
      await expect(row).toBeInViewport()
      const next = page.getByRole('button', { name: 'Next', exact: true })
      await expect(next).toBeInViewport()
      await next.click()
      if (view === 'Transfer operations') await expect(page).toHaveURL(/[?&]page=1/)
      else await expect(page.getByRole('navigation', { name: 'Booking pages', exact: true })).toContainText('Page 2 of 3')
      await expect(page.getByText(view === 'Transfer operations' ? 'Transfer leg 26' : 'Booking record 26', { exact: true }).filter({ visible: true })).toBeVisible()
    }
  })
}

test('admin with 120 results can move through both views from the top of the list', async ({ page }) => {
  await adminFixture(page, { scrollRows: 120 })
  await page.locator('#admin-navigation').getByRole('link', { name: 'Bookings', exact: true }).click()
  await expect(page.getByText('1–25 of 120 transfer legs', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Next transfer page', exact: true }).click()
  await expect(page).toHaveURL(/[?&]view=all/)
  await expect(page.getByText('26–50 of 120 transfer legs', { exact: false })).toBeVisible()
  await page.getByRole('navigation', { name: 'Booking views' }).getByRole('link', { name: 'Booking records', exact: true }).click()
  await expect(page.getByText('1–25 of 120 bookings', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Next booking page', exact: true }).click()
  await expect(page.getByText('26–50 of 120 bookings', { exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Booking pages (top)', exact: true })).toContainText('Page 2 of 5')
})

test('admin Calendar changes views and periods and filters booking status', async ({ page }) => {
  await adminFixture(page)
  await page.getByRole('link', { name: 'Calendar', exact: true }).click()
  for (const view of ['Month', 'Week', 'Day']) {
    await page.getByRole('button', { name: view, exact: true }).click()
    await expect(page.getByRole('button', { name: view, exact: true })).toHaveAttribute('aria-pressed', 'true')
  }
  await page.getByLabel('Booking status', { exact: true }).selectOption('CANCELLED')
  await expect(page.getByRole('link', { name: /Menu test passenger/ })).toHaveCount(0)
  await page.getByLabel('Booking status', { exact: true }).selectOption('ALL')
  await expect(page.getByRole('link', { name: /Menu test passenger/ })).toBeVisible()
  await page.getByRole('button', { name: 'Next period' }).click()
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(page.getByRole('link', { name: /Menu test passenger/ })).toBeVisible()
})

test('admin Calendar shows both legs on their local dates, reverses return route and counts once', async ({ page }) => {
  const localToday = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  const monthDate = new Date(localToday.slice(0, 7) + '-01T12:00:00Z')
  monthDate.setUTCMonth(monthDate.getUTCMonth() + 1)
  const outboundDay = monthDate.toISOString().slice(0, 7) + '-17'
  monthDate.setUTCMonth(monthDate.getUTCMonth() + 1)
  const returnDay = monthDate.toISOString().slice(0, 7) + '-10'
  const booking = {
    id: 901, customerName: 'Round trip fixture', passengerCount: 2, price: 90, status: 'CONFIRMED',
    pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Test Marina',
    transferDateTime: outboundDay + 'T14:10:00', returnDateTime: returnDay + 'T15:25:00',
    tripType: 'round-trip',
  }
  await adminFixture(page, { calendarBookings: [booking] })
  await page.locator('#admin-navigation').getByRole('link', { name: 'Calendar', exact: true }).click()
  await page.getByRole('button', { name: 'Month', exact: true }).click()
  const next = page.getByRole('button', { name: 'Next period' })
  await next.click()
  const cards = page.locator('a.event-card').filter({ hasText: 'Round trip fixture' })
  const outbound = page.locator(`[data-calendar-day="${outboundDay}"]`).locator('a.event-card')
  await expect(outbound).toHaveCount(1)
  await expect(outbound).toContainText('14:10 · Outbound')
  await expect(outbound).toContainText('Dalaman Airport → Test Marina')
  await expect(outbound).toHaveAttribute('href', '/admin/bookings/901')
  await expect(cards).toHaveCount(1)
  await next.click()
  const dateCell = page.locator(`[data-calendar-day="${returnDay}"]`)
  const inbound = dateCell.locator('a.event-card')
  await expect(inbound).toHaveCount(1)
  await expect(inbound).toContainText('15:25 · Return')
  await expect(inbound).toContainText('Test Marina → Dalaman Airport')
  await expect(inbound).toHaveAttribute('href', '/admin/bookings/901')
  await expect(cards).toHaveCount(1)
  await expect(page.getByText('1 transfers in selected period', { exact: false })).toBeVisible()
  await page.getByLabel('Booking status', { exact: true }).selectOption('CANCELLED')
  await expect(cards).toHaveCount(0)
  await page.getByLabel('Booking status', { exact: true }).selectOption('CONFIRMED')
  await expect(inbound).toBeVisible()
  await dateCell.getByRole('button', { name: '10 1', exact: true }).click()
  const agenda = page.getByRole('dialog', { name: 'Daily transfer agenda' })
  await expect(agenda.getByText(returnDay + ' · 1 transfers', { exact: true })).toBeVisible()
  await expect(agenda.getByRole('link', { name: /15:25 · Return · Round trip fixture/ })).toHaveAttribute('href', '/admin/bookings/901')
  await expect(agenda.getByText('Test Marina → Dalaman Airport', { exact: true })).toBeVisible()
  await expect(agenda.getByText(/Total booking fare £90\.00/)).toBeVisible()
  await agenda.getByRole('button', { name: 'Close agenda', exact: true }).click()
  await page.getByRole('button', { name: 'Day', exact: true }).click()
  await expect(page.getByRole('heading', { name: returnDay, exact: true })).toBeVisible()
  await expect(inbound).toBeVisible()
  await page.getByRole('button', { name: 'Week', exact: true }).click()
  await expect(inbound).toBeVisible()
  await expect(cards).toHaveCount(1)
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(inbound).toBeVisible()
  await expect(cards).toHaveCount(1)
})

test('admin booking records and cancelled calendar details have readable contrast', async ({ page }) => {
  await adminFixture(page, { calendarStatus: 'CANCELLED' })
  const navigation = page.locator('#admin-navigation')
  await navigation.getByRole('link', { name: 'Bookings', exact: true }).click()
  await page.getByRole('navigation', { name: 'Booking views' }).getByRole('link', { name: 'Booking records', exact: true }).click()
  const row = page.getByRole('row').filter({ hasText: 'Menu test passenger' })
  await expect(row).toBeVisible()
  const passengers = row.getByText('#901 · 2 passengers', { exact: true })
  await row.hover()
  // The actual CSS colours are #1F2937 on #F1F5F9, 13.40:1.
  await expect(row).toHaveCSS('background-color', 'rgb(241, 245, 249)')
  await expect(passengers).toHaveCSS('color', 'rgb(31, 41, 55)')
  await page.mouse.move(0, 0)
  await row.getByRole('link', { name: 'View details' }).focus()
  await expect(passengers).toHaveCSS('color', 'rgb(31, 41, 55)')

  await navigation.getByRole('link', { name: 'Calendar', exact: true }).click()
  const card = page.locator('a.event-card').filter({ hasText: 'Menu test passenger' })
  await expect(card).toBeVisible()
  await expect(card.getByText('Cancelled', { exact: true })).toBeVisible()
  // #1F2937 on #FFF1F2, 13.36:1. Keep the existing status background.
  await expect(card).toHaveCSS('background-color', 'rgb(255, 241, 242)')
  for (const label of ['Dalaman Airport → Marmaris', '#901 · 2 pax']) {
    await expect(card.getByText(label, { exact: true })).toHaveCSS('color', 'rgb(31, 41, 55)')
  }
})

test('admin Calendar opens the selected day with matching date and transfers', async ({ page }) => {
  await adminFixture(page)
  await page.locator('#admin-navigation').getByRole('link', { name: 'Calendar', exact: true }).click()
  const booking = page.locator('a.event-card').filter({ hasText: 'Menu test passenger' })
  await expect(booking).toBeVisible()

  // Select a visible day other than today. Only today has a fixture booking.
  await page.getByRole('button', { name: 'View day', exact: true }).first().click()
  const agenda = page.getByRole('dialog', { name: 'Daily transfer agenda' })
  const summary = agenda.getByText(/^\d{4}-\d{2}-\d{2} · 0 transfers$/)
  await expect(summary).toBeVisible()
  const selectedDate = (await summary.innerText()).slice(0, 10)
  await agenda.getByRole('button', { name: 'Close agenda', exact: true }).click()

  await page.getByRole('button', { name: 'Day', exact: true }).click()
  await expect(page.getByRole('heading', { name: selectedDate, exact: true })).toBeVisible()
  await expect(page.getByText('0 transfers in selected period', { exact: false })).toBeVisible()
  await expect(booking).toHaveCount(0)

  const nextDay = new Date(selectedDate + 'T12:00:00Z')
  nextDay.setUTCDate(nextDay.getUTCDate() + 1)
  await page.getByRole('button', { name: 'Next period' }).click()
  await expect(page.getByRole('heading', { name: nextDay.toISOString().slice(0, 10), exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Today', exact: true }).click()
  await expect(booking).toBeVisible()
})

test('admin daily agenda supports keyboard entry, focus loop and dismissal', async ({ page }) => {
  await adminFixture(page)
  await page.locator('#admin-navigation').getByRole('link', { name: 'Calendar', exact: true }).click()
  await expect(page.locator('a.event-card').filter({ hasText: 'Menu test passenger' })).toBeVisible()
  const trigger = page.getByRole('button', { name: 'View day', exact: true }).first()
  await trigger.focus()
  await page.keyboard.press('Enter')

  const agenda = page.getByRole('dialog', { name: 'Daily transfer agenda' })
  const close = agenda.getByRole('button', { name: 'Close agenda', exact: true })
  const list = agenda.getByRole('link', { name: 'View all bookings', exact: true })
  await expect(agenda).toBeVisible()
  await expect(close).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(list).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(close).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(agenda).toBeHidden()
  await expect(trigger).toBeFocused()

  await page.keyboard.press('Enter')
  await close.click()
  await expect(agenda).toBeHidden()
  await expect(trigger).toBeFocused()
})

test.describe('mobile daily agenda', () => {
  test.use({ hasTouch: true, isMobile: true })

  test('fits 390px, scrolls the transfer list and closes by touch', async ({ page }) => {
    const { booking } = await adminFixture(page, { width: 390, height: 740, calendarRows: 12 })
    const shortcuts = page.getByRole('navigation', { name: 'Mobile shortcuts' })
    await shortcuts.getByRole('link', { name: 'Calendar', exact: true }).tap()
    await page.getByRole('button', { name: 'Day', exact: true }).tap()
    const dayLabel = booking.transferDateTime.slice(5, 10)
    await page.getByRole('button', { name: `${dayLabel} 12`, exact: true }).tap()

    const agenda = page.getByRole('dialog', { name: 'Daily transfer agenda' })
    const close = agenda.getByRole('button', { name: 'Close agenda', exact: true })
    await expect(agenda).toBeVisible()
    const bounds = await agenda.boundingBox()
    expect(bounds.x).toBeGreaterThanOrEqual(0)
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(390)
    const last = agenda.getByRole('link', { name: /Calendar fixture 12/ })
    await expect(last).not.toBeInViewport()
    await last.scrollIntoViewIfNeeded()
    await expect(last).toBeInViewport()
    await expect(close).toBeInViewport()
    await close.tap()
    await expect(agenda).toBeHidden()

    await page.getByRole('button', { name: 'Previous period', exact: true }).tap()
    await page.getByRole('button', { name: 'View day', exact: true }).tap()
    await expect(agenda.getByText('No matching transfers on this day.')).toBeVisible()
    await close.tap()
    await expect(agenda).toBeHidden()
  })
})

test('admin Calendar Day fits mobile and laptop without horizontal scrolling', async ({ page }) => {
  await adminFixture(page, { width: 390 })
  await page.getByRole('navigation', { name: 'Mobile shortcuts' }).getByRole('link', { name: 'Calendar', exact: true }).click()
  await expect(page).toHaveURL(/\/admin\/calendar$/)
  const booking = page.locator('a.event-card').filter({ hasText: 'Menu test passenger' })
  await expect(booking).toBeVisible()
  const calendarOverflow = () => booking.evaluate(link => {
    const grid = link.closest('.grid')
    const scrollArea = grid?.parentElement
    if (!scrollArea) throw new Error('Calendar scroll area not found')
    return scrollArea.scrollWidth - scrollArea.clientWidth
  })

  // Seven columns need horizontal scrolling at this width.
  expect(await calendarOverflow()).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Day', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Day', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(booking).toBeVisible()
  await expect.poll(calendarOverflow).toBe(0)
  await page.setViewportSize({ width: 1024, height: 900 })
  await expect.poll(calendarOverflow).toBe(0)
})

test('admin Customer Reviews paginates, publishes, archives and restores', async ({ page }) => {
  await adminFixture(page)
  await page.getByRole('link', { name: 'Customer Reviews', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Customer review moderation' })).toBeVisible()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 11', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Approve', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Review published.')
  await expect(page.getByRole('heading', { name: 'Review passenger 1', exact: true })).toBeVisible()
  await expect(page.getByText('No pending reviews.', { exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Published', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 11', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Archive', exact: true }).click()
  await page.getByRole('button', { name: 'Archived', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 11', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Restore and publish', exact: true }).click()
  await page.getByRole('button', { name: 'Published', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 11', exact: true })).toBeVisible()
})

test('admin review pagination hides stale rows while the next page loads', async ({ page }) => {
  await adminFixture(page)
  await page.getByRole('link', { name: 'Customer Reviews', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 1', exact: true })).toBeVisible()
  let release
  const waiting = new Promise(resolve => { release = resolve })
  await page.route('**/reviews/moderation?*', async route => {
    if (new URL(route.request().url()).searchParams.get('page') === '1') await waiting
    await route.fallback()
  })
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByText('Loading reviews...', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Review passenger 1', exact: true })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Next', exact: true })).toBeDisabled()
  release()
  await expect(page.getByRole('heading', { name: 'Review passenger 11', exact: true })).toBeVisible()
})

test('admin review refresh recovers when another admin empties the final page', async ({ page }) => {
  const { reviews } = await adminFixture(page)
  await page.getByRole('link', { name: 'Customer Reviews', exact: true }).click()
  await page.getByRole('button', { name: 'Next', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 11', exact: true })).toBeVisible()
  reviews[10].status = 'APPROVED'
  await page.getByRole('button', { name: 'Refresh', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Review passenger 1', exact: true })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Moderation pages', exact: true })).toHaveCount(0)
})

test('admin Route Prices requires sign-in, filters, saves and publishes edited fares', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/admin/route-prices')
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible()
  await expect(page.getByRole('table')).toHaveCount(0)
  const { requests } = await adminFixture(page)
  await page.getByRole('link', { name: 'Route Prices', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pricing Management', exact: true })).toBeVisible()
  await expect(page.getByText('Active Campaigns', { exact: true }).locator('..')).toContainText('1')
  await expect(page.getByRole('button', { name: /Marmaris\(Any Hotel\) — \d+ prices/ })).toBeVisible()
  await expect(page.getByRole('table').locator('tbody td').filter({ hasText: /^Edit$/ })).toHaveCount(25)
  await expect(page.getByLabel('Vehicle', { exact: true }).locator('option')).toHaveText(['All vehicles', ...fleetNames])
  await expect(page.getByText('Matching prices:', { exact: false })).toContainText('413')
  const readsBeforeSearch = requests.filter(r => r.path === '/route-prices').length
  await page.getByLabel('Search route or vehicle').fill('marmaris')
  await expect(page.getByRole('cell', { name: 'Marmaris(Any Hotel)', exact: true }).first()).toBeVisible()
  const group = page.getByRole('button', { name: /Marmaris\(Any Hotel\) — \d+ prices/ })
  await group.click()
  await expect(group).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('cell', { name: 'Marmaris(Any Hotel)', exact: true })).toHaveCount(0)
  await group.click()
  await expect(group).toHaveAttribute('aria-expanded', 'true')
  await expect(page.getByRole('cell', { name: 'Marmaris(Any Hotel)', exact: true }).first()).toBeVisible()
  expect(requests.filter(r => r.path === '/route-prices').length).toBe(readsBeforeSearch)
  await page.getByLabel('Search route or vehicle').fill('')
  await page.getByLabel('Destination', { exact: true }).selectOption({ label: 'Marmaris(Any Hotel)' })
  await expect(page.getByRole('cell', { name: 'Marmaris(Any Hotel)', exact: true }).first()).toBeVisible()
  await expect(page.getByRole('cell', { name: 'Fethiye', exact: true })).toHaveCount(0)
  await page.getByLabel('Vehicle', { exact: true }).selectOption({ label: 'Standard Vito' })
  await page.getByRole('button', { name: 'Edit Marmaris(Any Hotel) Standard Vito', exact: true }).click()
  await page.getByLabel('One-way price (GBP)', { exact: true }).fill('60.25')
  await expect(page.getByLabel('Round-trip price (GBP)', { exact: true })).toHaveAttribute('readonly', '')
  await expect(page.getByLabel('Round-trip price (GBP)', { exact: true })).toHaveValue('120.50')
  await page.getByRole('button', { name: 'Save prices', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Prices saved for Marmaris')
  await page.getByRole('button', { name: 'Refresh prices', exact: true }).click()
  await expect(page.getByRole('cell', { name: '£60.25', exact: true })).toBeVisible()
  await expect(page.getByRole('cell', { name: '£120.50', exact: true })).toBeVisible()
  await page.getByLabel('Search route or vehicle').fill('no-such-destination')
  await expect(page.getByText('No prices match your filters.')).toBeVisible()
  await page.goto('http://127.0.0.1:4173/routes')
  await page.getByLabel('Vehicle', { exact: true }).selectOption('vip-minivan')
  await page.getByPlaceholder('Search destinations', { exact: true }).fill('Marmaris(Any Hotel)')
  await expect(page.getByText('Current price: £60.25', { exact: true })).toBeVisible()
})

test('price history requires explicit restore confirmation and keeps stale restores blocked', async ({ page }) => {
  await adminFixture(page, { width: 390 })
  const original = { id: 17, createdAt: '2026-12-07T09:00:00Z', actor: 'fixture-admin', changeType: 'BULK_FIXED', amount: 5, restoredFrom: null, rowCount: 1 }
  const change = { destination: 'Marmaris(Any Hotel)', vehicleId: 'vip-minivan', rowId: 8, version: 3, before: 44.5, after: 49.5, beforeRoundTrip: 89, afterRoundTrip: 99 }
  const reversed = { ...change, before: change.after, after: change.before, beforeRoundTrip: change.afterRoundTrip, afterRoundTrip: change.beforeRoundTrip }
  const entries = [original]
  let reject = true
  let restoreCalls = 0
  await page.route('**/route-prices/history**', async route => {
    const req = route.request()
    const path = new URL(req.url()).pathname
    if (path === '/route-prices/history') return route.fulfill({ json: { entries, page: 0, totalEntries: entries.length } })
    if (path === '/route-prices/history/17') return route.fulfill({ json: { event: original, changes: [change] } })
    if (path === '/route-prices/history/17/restore-preview') return route.fulfill({ json: { eventId: 17, revision: 'fixture-exact-revision', changes: [reversed] } })
    if (path === '/route-prices/history/17/restore') {
      expect(req.method()).toBe('PUT')
      expect(req.postDataJSON()).toEqual({ revision: 'fixture-exact-revision' })
      expect(req.headers()['x-admin-request']).toBe('1')
      restoreCalls++
      if (reject) return route.fulfill({ status: 409, json: { message: 'Stale revision' } })
      const event = { ...original, id: 18, changeType: 'RESTORE', amount: null, restoredFrom: 17 }
      entries.unshift(event)
      return route.fulfill({ json: { event, changes: [{ ...reversed, version: 4 }] } })
    }
    return route.fulfill({ status: 404, json: {} })
  })
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.locator('#admin-navigation').getByRole('link', { name: 'Route Prices', exact: true }).click()
  await page.getByRole('button', { name: 'Price History', exact: true }).click()
  await page.getByRole('button', { name: 'View price change 17' }).click()
  await expect(page.getByText('One-way normal: £44.50 → £49.50', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Preview Restore' }).click()
  await expect(page.getByRole('heading', { name: 'Confirm restore of 1 tariffs' })).toBeVisible()
  expect(restoreCalls).toBe(0)
  await page.getByRole('button', { name: 'Cancel restore' }).click()
  expect(restoreCalls).toBe(0)
  await page.getByRole('button', { name: 'Preview Restore' }).click()
  await page.getByRole('button', { name: 'Confirm Restore' }).click()
  await expect(page.getByRole('alert').filter({ hasText: 'Restore was rejected' })).toBeVisible()
  expect(restoreCalls).toBe(1)
  reject = false
  await page.getByRole('button', { name: 'Preview Restore' }).click()
  await page.getByRole('button', { name: 'Confirm Restore' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Restored 1 normal tariffs' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'View price change 18' })).toBeVisible()
  expect(restoreCalls).toBe(2)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('campaign management starts with saved cards, preserves failed switches and duplicates inactive', async ({ page }) => {
  await adminFixture(page, { width: 390 })
  const initial = { id: 17, name: 'December test', active: true, startsAt: null, endsAt: null,
    partnerId: null, code: null, dateBasis: 'BOOKING', discountType: 'PERCENTAGE', discountValue: 5,
    commissionType: null, commissionValue: null, usageLimit: 10, usedCount: 2, destinations: [], vehicles: [],
    version: 3, bannerEnabled: false, bannerTemplate: 'MINIMAL', bannerSpeed: 24, bannerMessage: {}, priceIncludesDiscount: false }
  const rows = [initial, { ...initial, id: 20, partnerId: 7, name: 'Villa welcome', code: 'VILLA5' }]
  const writes = []
  let reject = true
  await page.route('**/admin/partners', route => route.fulfill({ json: [{ id: 7, name: 'Villa partner' }, { id: 9, name: 'Hotel partner' }] }))
  await page.route('**/admin/partner-program/campaigns', route => route.fulfill({ json: [] }))
  await page.route('**/admin/partner-program/applications', route => route.fulfill({ json: [] }))
  await page.route('**/admin/pricing-offers**', async route => {
    if (route.request().isNavigationRequest()) return route.continue()
    const method = route.request().method()
    if (method === 'GET') return route.fulfill({ json: rows })
    const body = route.request().postDataJSON()
    writes.push({ method, body })
    if (method === 'PUT') {
      expect(body.version).toBe(rows[0].version)
      expect(body.discountValue).toBe(5)
      if (reject) return route.fulfill({ status: 409, json: { message: 'Conflict' } })
      rows[0] = { ...rows[0], ...body, version: rows[0].version + 1 }
      return route.fulfill({ json: rows[0] })
    }
    expect(method).toBe('POST')
    expect(body.active).toBe(false)
    expect(body).not.toHaveProperty('id')
    expect(body).not.toHaveProperty('usedCount')
    expect(body).not.toHaveProperty('version')
    const created = { ...body, id: 18, version: 0, usedCount: 0 }
    rows.push(created)
    return route.fulfill({ json: created })
  })
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.locator('#admin-navigation').getByRole('link', { name: 'Campaigns & Coupons', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Campaign Management' })).toBeVisible()
  await expect(page.locator('#offer-editor')).toHaveCount(0)
  await expect(page.locator('#period-editor')).toHaveCount(0)
  const card = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'December test', exact: true }) })
  const coupons = page.getByRole('region', { name: 'Partner coupons' })
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await expect(coupons.getByRole('link', { name: 'Manage partners' })).toHaveAttribute('href', '/admin/partners')
    await expect(coupons.getByRole('article')).toContainText('Villa partner')
    await expect(coupons.getByRole('article')).toContainText('VILLA5')
    await coupons.getByLabel('Filter by partner').selectOption('9')
    await expect(coupons.getByText('No coupons for this partner.')).toBeVisible()
    await expect(card).toBeVisible()
    await coupons.getByLabel('Filter by partner').selectOption('7')
    await expect(coupons.getByRole('article')).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  const toggle = card.getByRole('switch')
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  await toggle.click()
  await expect(page.getByRole('alert').filter({ hasText: 'Unable to confirm campaign status' })).toBeVisible()
  await expect(toggle).toHaveAttribute('aria-checked', 'true')
  reject = false
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-checked', 'false')
  await expect(card).toContainText('Inactive')
  await card.getByRole('button', { name: 'Duplicate', exact: true }).click()
  const editor = page.locator('#offer-editor')
  await expect(editor.getByLabel('Name', { exact: true })).toHaveValue('December test (copy)')
  await expect(editor.getByLabel('Discount value', { exact: true })).toHaveValue('5')
  await expect(editor.getByRole('switch', { name: 'Active', exact: true })).not.toBeChecked()
  await expect(editor.getByRole('radio', { name: 'Luxury Gold Line', exact: true })).toBeChecked()
  await expect(editor.getByLabel('Pick banner background colour')).toHaveValue('#202c35')
  await expect(editor.locator('.dw-campaign--GOLD_LINE')).toHaveCount(1)
  await editor.getByText('Seasonal', { exact: true }).click()
  await editor.getByRole('radio', { name: 'Christmas Classic', exact: true }).check()
  await editor.getByLabel('Animate banner messages and background').uncheck()
  await expect(editor.locator('.dw-campaign--XMAS_CLASSIC')).toHaveAttribute('data-static', 'true')
  await editor.getByRole('button', { name: 'Save offer', exact: true }).click()
  expect(writes.at(-1).body).toMatchObject({ bannerTemplate: 'XMAS_CLASSIC', bannerSpeed: 0 })
  const savedCopy = page.getByRole('article').filter({ has: page.getByRole('heading', { name: 'December test (copy)', exact: true }) })
  await expect(savedCopy).toBeVisible()
  await savedCopy.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(editor.getByRole('radio', { name: 'Christmas Classic', exact: true })).toBeVisible()
  await expect(editor.getByRole('radio', { name: 'Christmas Classic', exact: true })).toBeChecked()
  await expect(editor.locator('.dw-campaign--XMAS_CLASSIC')).toHaveCount(1)
  expect(writes.map(item => item.method)).toEqual(['PUT', 'PUT', 'POST'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('admin scoped fixed adjustment previews on mobile and requires explicit confirmation', async ({ page }) => {
  const { prices } = await adminFixture(page, { width: 390 })
  const row = prices.find(item => item.destination === 'Marmaris(Any Hotel)' && item.vehicleId === 'vip-minivan')
  const original = row.oneWay
  const calls = []
  const preview = { revision: 'fixture-preview', changes: [{ destination: row.destination, vehicleId: row.vehicleId,
    before: original, after: original + 5, beforeRoundTrip: original * 2, afterRoundTrip: (original + 5) * 2,
    beforeSaleOneWay: 42.5, afterSaleOneWay: 47.5, beforeSaleRoundTrip: 85, afterSaleRoundTrip: 94.5 }] }
  await page.route('**/route-prices/bulk**', async route => {
    const req = route.request()
    const body = req.postDataJSON()
    calls.push({ method: req.method(), body })
    expect(body.fixedAmount).toBe(5)
    expect(body.destinations).toEqual([row.destination])
    expect(body.vehicleIds).toEqual([row.vehicleId])
    if (req.method() === 'PUT') {
      expect(body.revision).toBe(preview.revision)
      Object.assign(row, { oneWay: original + 5, roundTrip: (original + 5) * 2, version: 1 })
    }
    await route.fulfill({ json: preview })
  })
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.locator('#admin-navigation').getByRole('link', { name: 'Route Prices', exact: true }).click()
  await page.getByRole('button', { name: 'Bulk Adjustment', exact: true }).click()
  await page.getByLabel('Adjustment method').selectOption('fixedAmount')
  await page.getByLabel('Amount (£)', { exact: true }).fill('5')
  await expect(page.getByLabel('Adjustment scope')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Preview changes', exact: true })).toBeDisabled()
  expect(calls).toHaveLength(0)
  await page.getByLabel('Destination', { exact: true }).selectOption({ label: row.destination })
  await page.getByLabel('Vehicle', { exact: true }).selectOption({ label: 'Standard Vito' })
  await page.getByLabel('Adjustment scope').selectOption('all')
  await expect(page.getByText('All 413 active vehicle tariffs are in scope, including those outside the list filters.')).toBeVisible()
  await expect(page.getByText('413 tariffs in scope (before preview).', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Use list filters', exact: true }).click()
  await expect(page.getByLabel('Adjustment scope')).toHaveValue('combinations')
  await expect(page.getByRole('checkbox', { name: row.destination, exact: true })).toBeChecked()
  await expect(page.getByRole('checkbox', { name: 'Standard Vito', exact: true })).toBeChecked()
  await expect(page.getByText('1 tariffs in scope (before preview).', { exact: true })).toBeVisible()
  await page.getByLabel('Search route or vehicle').fill('marmaris')
  await expect(page.getByLabel('Adjustment scope')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Preview changes', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Use list filters', exact: true })).toHaveCount(0)
  await page.getByLabel('Search route or vehicle').fill('')
  await page.getByRole('button', { name: 'Use list filters', exact: true }).click()
  await page.getByRole('button', { name: 'Preview changes', exact: true }).click()
  await expect(page.getByText('1 tariffs will change.', { exact: false })).toBeVisible()
  expect(row.oneWay).toBe(original)
  expect(calls.map(call => call.method)).toEqual(['POST'])
  await page.getByLabel('Amount (£)', { exact: true }).fill('6')
  await expect(page.getByRole('button', { name: 'Confirm Changes', exact: true })).toHaveCount(0)
  await page.getByLabel('Amount (£)', { exact: true }).fill('5')
  await page.getByRole('button', { name: 'Preview changes', exact: true }).click()
  await page.getByRole('button', { name: 'Confirm Changes', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Updated 1 normal tariffs.')
  expect(row.oneWay).toBe(original + 5)
  expect(calls.map(call => call.method)).toEqual(['POST', 'POST', 'PUT'])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390)
})

test('admin stale price edit shows a useful conflict and reloads current prices', async ({ page }) => {
  const { prices } = await adminFixture(page)
  await page.getByRole('link', { name: 'Route Prices', exact: true }).click()
  await page.getByRole('button', { name: 'Edit Marmaris(Any Hotel) Standard Vito', exact: true }).click()
  await page.getByLabel('One-way price (GBP)', { exact: true }).fill('55.25')
  const current = prices.find(row => row.destination === 'Marmaris(Any Hotel)' && row.vehicleId === 'vip-minivan')
  current.version = 0
  current.oneWay = 60.50
  await page.getByRole('button', { name: 'Save prices', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('changed by another admin')
  await expect(page.getByRole('form', { name: 'Edit route prices' })).toHaveCount(0)
  await expect(page.getByRole('cell', { name: '£60.50', exact: true })).toBeVisible()
})

test('admin mobile navigation opens each menu and signs out', async ({ page }) => {
  await adminFixture(page, { width: 390 })
  for (const menu of ['Calendar', 'Bookings', 'Customer Reviews', 'Route Prices', 'Dashboard']) {
    await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
    await page.locator('#admin-navigation').getByRole('link', { name: menu, exact: true }).click()
    await expect(page.getByRole('button', { name: 'Open navigation', exact: true })).toHaveAttribute('aria-expanded', 'false')
  }
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click()
  await page.getByRole('button', { name: 'Sign out', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible()
})

test('booking transfer and passenger routes render without browser errors', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))

  for (const route of ['/', '/booking', '/booking/passenger']) {
    const response = await page.goto(`http://127.0.0.1:4173${route}`)
    expect(response?.status(), `HTTP status for ${route}`).toBeLessThan(400)
    await expect(page.locator('body')).toBeVisible()
    await expect(page.locator('body')).not.toBeEmpty()
    await page.screenshot({ path: `test-results/route-${route.replaceAll('/', '-') || 'home'}.png`, fullPage: true })
  }

  expect(errors, 'Uncaught browser errors').toEqual([])
})

for (const airportPickup of [true, false]) {
  const addressName = airportPickup ? 'Drop-off Address in Turkey' : 'Pickup Address in Turkey'
  test(`passenger form exposes and focuses its labels for ${addressName}`, async ({ page }) => {
    await page.setViewportSize({ width: airportPickup ? 390 : 1440, height: 900 })
    await page.addInitScript(pickup => {
      sessionStorage.setItem('bookingTransferInfo', JSON.stringify({ pickUpLocation: pickup ? 'Dalaman Airport' : 'Marmaris(Any Hotel)' }))
    }, airportPickup)
    await page.goto('http://127.0.0.1:4173/booking/passenger')
    const phone = page.getByRole('textbox', { name: /^Phone Number\b/i })
    const address = page.getByRole('textbox', { name: addressName, exact: true })
    const requests = page.getByRole('textbox', { name: 'Special Requests', exact: true })
    await expect(phone).toBeVisible()
    await expect(phone).toHaveAttribute('required', '')
    await expect(address).toHaveAccessibleDescription(/Enter the hotel, villa, apartment/)
    await page.locator('label').filter({ hasText: addressName }).click()
    await expect(address).toBeFocused()
    await expect(requests).toBeVisible()
    if (airportPickup) {
      await page.getByRole('textbox', { name: 'First Name', exact: true }).fill('Fixture')
      await page.getByRole('textbox', { name: 'Last Name', exact: true }).fill('Passenger')
      await page.getByRole('textbox', { name: 'Email Address', exact: true }).fill('fixture@example.invalid')
      await phone.fill('5551234')
      await page.getByRole('button', { name: /Continue to Confirmation/i }).click()
      await expect(phone).toHaveAttribute('aria-invalid', 'true')
      await expect(phone).toHaveAccessibleDescription(/Turkish mobile numbers must contain 10 digits/)
      await phone.fill('5551234567')
      await expect(phone).not.toHaveAttribute('aria-invalid')
    }
  })
}

test('admin booking pages require sign-in before displaying private data', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))

  for (const route of ['/admin', '/admin/bookings', '/admin/bookings/123']) {
    const response = await page.goto(`http://127.0.0.1:4173${route}`)
    expect(response?.status(), `HTTP status for ${route}`).toBeLessThan(400)
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible()
    await expect(page.getByLabel('Username')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Sign out' })).toHaveCount(0)
  }

  expect(errors, 'Uncaught admin browser errors').toEqual([])
})

test('mobile booking and admin routes render at common phone widths', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))

  for (const width of [320, 375, 390]) {
    await page.setViewportSize({ width, height: 812 })
    for (const route of ['/', '/booking', '/booking/passenger']) {
      const response = await page.goto(`http://127.0.0.1:4173${route}`)
      expect(response?.status(), `HTTP status for ${route} at ${width}px`).toBeLessThan(400)
      await expect(page.locator('body')).toBeVisible()
      await expect(page.locator('body')).not.toBeEmpty()
      const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
      const overflowingElements = horizontalOverflow ? await page.evaluate(() => [...document.querySelectorAll('body *')].filter(element => element.getBoundingClientRect().right > window.innerWidth + 1 && getComputedStyle(element).position !== 'fixed').slice(0, 8).map(element => `${element.tagName.toLowerCase()}.${String(element.className).slice(0, 100)}`)) : []
      expect(horizontalOverflow, `Unexpected horizontal overflow on ${route} at ${width}px: ${overflowingElements.join(', ')}`).toBe(false)
    }
    await page.goto('http://127.0.0.1:4173/admin/bookings')
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible()
    await expect(page.getByLabel('Username')).toBeVisible()
    await expect(page.getByLabel('Password')).toBeVisible()
    const adminHorizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)
    expect(adminHorizontalOverflow, `Unexpected horizontal overflow on admin sign-in at ${width}px`).toBe(false)
  }
  expect(errors, 'Uncaught mobile browser errors').toEqual([])
})

test('incomplete transfer cannot proceed to passenger details', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto('http://127.0.0.1:4173/booking')
  await expect(page.getByRole('heading', { name: 'Transfer Information' })).toBeVisible()
  await page.getByLabel(/Flight Number/).press('Enter')
  await expect(page.getByRole('alert')).toContainText('Please enter pickup, destination, date and time')
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  await expect(page).toHaveURL(/\/booking(?:\?.*)?$/)
  await expect(page.getByRole('alert')).toContainText('Please enter pickup, destination, date and time')
  expect(errors, 'Uncaught errors during transfer validation').toEqual([])
})

test('mobile past pickup date stays visible and blocks continuing until corrected', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.goto('http://127.0.0.1:4173/booking')
  await page.getByRole('combobox', { name: 'Destination', exact: true }).selectOption('Marmaris(Any Hotel)')
  const date = days => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  const pickup = page.getByLabel(/Pickup Date/)
  await pickup.fill(date(3))
  await page.getByLabel(/Pickup Time/).fill('12:00')
  await pickup.fill(date(-2))

  const error = 'Please select today or a future date in Turkey.'
  const next = page.getByRole('button', { name: 'Next: Passenger Details' })
  await expect(pickup).toHaveValue(date(-2))
  await expect(pickup).toHaveAttribute('aria-invalid', 'true')
  await expect(pickup).toHaveAccessibleDescription(error)
  await next.click()
  await expect(page).toHaveURL(/\/booking(?:\?.*)?$/)
  await expect(pickup).toBeFocused()
  await expect(page.getByRole('alert').filter({ hasText: error })).toBeInViewport()

  await pickup.fill(date(4))
  await expect(page.getByRole('alert').filter({ hasText: error })).toHaveCount(0)
  await next.click()
  await expect(page).toHaveURL(/\/booking\/passenger(?:\?.*)?$/)
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('bookingTransferInfo')).pickUpDate)).toBe(date(4))
})

test('mobile invalid return date stays visible and blocks continuing until corrected', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.goto('http://127.0.0.1:4173/booking')
  await page.getByRole('combobox', { name: 'Destination', exact: true }).selectOption('Marmaris(Any Hotel)')
  await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
  const date = days => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10)
  await page.getByLabel(/Pickup Date/).fill(date(3))
  await page.getByLabel(/Pickup Time/).fill('12:00')
  const returning = page.getByLabel(/Return Date/)
  await returning.fill(date(5))
  await page.getByLabel(/Return Time/).fill('12:00')
  await returning.fill(date(2))

  const error = 'Return date cannot be before pickup date or today.'
  await expect(returning).toHaveValue(date(2))
  await expect(returning).toHaveAttribute('aria-invalid', 'true')
  await expect(returning).toHaveAccessibleDescription(error)
  await expect(page.getByRole('alert').filter({ hasText: error })).toBeVisible()
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  await expect(page).toHaveURL(/\/booking(?:\?.*)?$/)
  await expect(returning).toBeFocused()
  await expect(page.getByRole('alert').filter({ hasText: error })).toBeInViewport()

  await returning.fill(date(5))
  await expect(returning).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('alert').filter({ hasText: error })).toHaveCount(0)
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  await expect(page).toHaveURL(/\/booking\/passenger(?:\?.*)?$/)
})

test('mobile same-day return time explains earlier and equal times before continuing', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 740 })
  await page.goto('http://127.0.0.1:4173/booking')
  await page.getByRole('combobox', { name: 'Destination', exact: true }).selectOption('Marmaris(Any Hotel)')
  await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
  const date = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)
  await page.getByLabel(/Pickup Date/).fill(date)
  await page.getByLabel(/Pickup Time/).fill('12:00')
  await page.getByLabel(/Return Date/).fill(date)
  const returning = page.getByLabel(/Return Time/)
  const next = page.getByRole('button', { name: 'Next: Passenger Details' })
  const error = 'Please choose a return date and time after your outbound pickup.'

  for (const invalid of ['11:59', '12:00']) {
    await returning.fill(invalid)
    await expect(returning).toHaveAttribute('aria-invalid', 'true')
    await expect(returning).toHaveAccessibleDescription(error)
    await next.click()
    await expect(page).toHaveURL(/\/booking(?:\?.*)?$/)
    await expect(returning).toBeFocused()
    await expect(page.getByRole('alert').filter({ hasText: error })).toBeInViewport()
  }

  await returning.fill('12:01')
  await expect(returning).not.toHaveAttribute('aria-invalid', 'true')
  await expect(page.getByRole('alert').filter({ hasText: error })).toHaveCount(0)
  await next.click()
  await expect(page).toHaveURL(/\/booking\/passenger(?:\?.*)?$/)
})

test('malformed stored transfer draft does not crash the booking page', async ({ page }) => {
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    sessionStorage.setItem('bookingTransferInfo', '{invalid json')
  })
  await page.goto('http://127.0.0.1:4173/booking')
  await expect(page.getByRole('heading', { name: 'Transfer Information' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Next: Passenger Details' })).toBeVisible()
  expect(errors, 'Uncaught errors with malformed stored draft').toEqual([])
})

test('legacy persistent booking data is cleared while language preference survives', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bookingTransferInfo', JSON.stringify({ customerName: 'Legacy Person' }))
    localStorage.setItem('bookingPassengerInfo', JSON.stringify({ email: 'legacy@example.invalid' }))
    localStorage.setItem('lastBookingReceipt', JSON.stringify({ customerName: 'Legacy Person' }))
    localStorage.setItem('dalamanway-language', 'en')
  })
  await page.goto('http://127.0.0.1:4173/booking')
  await expect(page.getByRole('heading', { name: 'Transfer Information' })).toBeVisible()
  const remaining = await page.evaluate(() => ({
    transfer: localStorage.getItem('bookingTransferInfo'),
    passenger: localStorage.getItem('bookingPassengerInfo'),
    receipt: localStorage.getItem('lastBookingReceipt'),
    language: localStorage.getItem('dalamanway-language'),
  }))
  expect(remaining).toEqual({ transfer: null, passenger: null, receipt: null, language: 'en' })
})

test('session booking drafts survive reload but are not persistent or shared with a fresh tab', async ({ page, context }) => {
  await page.goto('http://127.0.0.1:4173/booking')
  await page.evaluate(() => {
    sessionStorage.setItem('bookingTransferInfo', JSON.stringify({ pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris(Any Hotel)' }))
    sessionStorage.setItem('bookingPassengerInfo', JSON.stringify({ customerName: 'Test Passenger' }))
  })
  await page.reload()
  const sameTab = await page.evaluate(() => ({
    transfer: sessionStorage.getItem('bookingTransferInfo'),
    passenger: sessionStorage.getItem('bookingPassengerInfo'),
    persistentTransfer: localStorage.getItem('bookingTransferInfo'),
    persistentPassenger: localStorage.getItem('bookingPassengerInfo'),
  }))
  expect(JSON.parse(sameTab.transfer).pickUpLocation).toBe('Dalaman Airport')
  expect(JSON.parse(sameTab.passenger).customerName).toBe('Test Passenger')
  expect(sameTab.persistentTransfer).toBeNull()
  expect(sameTab.persistentPassenger).toBeNull()
  const freshTab = await context.newPage()
  await freshTab.goto('http://127.0.0.1:4173/booking')
  const isolated = await freshTab.evaluate(() => ({
    transfer: sessionStorage.getItem('bookingTransferInfo'),
    passenger: sessionStorage.getItem('bookingPassengerInfo'),
  }))
  expect(isolated).toEqual({ transfer: null, passenger: null })
  await freshTab.close()
})

for (const width of [1280, 390]) {
  test(`successful booking keeps the completed flow out of forms at ${width}px`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: 800 })
    if (width === 1280) {
      await page.addInitScript(() => {
        let attempts = 0
        Object.defineProperty(navigator, 'clipboard', {
          configurable: true,
          value: { writeText: async value => {
            if (++attempts === 1) throw new Error('Clipboard permission temporarily denied')
            if (value !== 'ABCD123') throw new Error('Unexpected reference')
          } },
        })
      })
    }
    let releaseSave
    let submissionCount = 0
    const saveReady = new Promise(resolve => { releaseSave = resolve })
    await page.route('**/bookings', async route => {
      expect(route.request().method()).toBe('POST')
      submissionCount += 1
      expect(route.request().postDataJSON().email).toBe('booking@example.invalid')
      expect(route.request().postDataJSON().phoneNumber).toBe('+447700900123')
      await saveReady
      await route.fulfill({ json: { id: 902, reference: 'ABCD123', status: 'CONFIRMED' } })
    })
    await page.goto('http://127.0.0.1:4173/booking')
    const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' })
      .format(new Date(Date.now() + 86_400_000))
    await page.getByLabel('Destination', { exact: true }).selectOption('Marmaris(Any Hotel)')
    await page.getByLabel(/Pickup Date/).fill(tomorrow)
    await page.getByLabel(/Pickup Time/).fill('15:30')
    await page.getByLabel(/Flight Number/).press('Enter')
    await expect(page).toHaveURL(/\/booking\/passenger$/)
    await page.getByLabel(/First Name/).fill('Test')
    await page.getByLabel(/Last Name/).fill('Passenger')
    await page.getByLabel('Country dialing code').selectOption('+44')
    await page.getByPlaceholder('Phone number', { exact: true }).fill('07700 900123')
    await page.getByLabel(/Email Address/).fill('booking@example.invalid')
    await page.getByLabel(/Country of Residence/).selectOption('United Kingdom')
    await page.getByPlaceholder('e.g. Green Nature Diamond Hotel, Siteler, Marmaris', { exact: true }).fill('Example Hotel, Marmaris')
    const continueButton = page.getByRole('button', { name: 'Continue to Confirmation' })
    await continueButton.click()
    await expect(page.getByRole('heading', { name: 'Review Your Booking' })).toBeVisible()
    await page.goBack()
    await expect(page.getByLabel(/Email Address/)).toHaveValue('booking@example.invalid')
    await expect(page.locator('#passenger-phone')).toHaveValue('7700900123')
    await page.locator('#passenger-phone').fill('+44 7700 900123')
    await continueButton.click()
    await page.getByRole('checkbox', { name: 'I confirm that all information provided is correct.' }).check()
    await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!' })).toHaveCount(0)
    await page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true }).click()
    await expect(page.locator('button[aria-busy="true"]')).toBeDisabled()
    await expect(page.locator('button[aria-busy="true"]').getByRole('status')).toHaveText('PROCESSING...')
    await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!' })).toHaveCount(0)
    releaseSave()
    await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!' })).toBeVisible()
    await expect(page.getByText('Your transfer booking is confirmed. Please keep your booking reference.')).toBeVisible()
    const storage = await page.evaluate(() => ({
      transfer: sessionStorage.getItem('bookingTransferInfo'),
      passenger: sessionStorage.getItem('bookingPassengerInfo'),
      persistent: ['bookingTransferInfo', 'bookingPassengerInfo', 'lastBookingReceipt'].map(key => localStorage.getItem(key)),
    }))
    expect(storage).toEqual({ transfer: null, passenger: null, persistent: [null, null, null] })
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('lastBookingReceipt')).status)).toBe('CONFIRMED')
    await page.reload()
    await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!' })).toBeVisible()
    if (width === 1280) {
      const copyReference = page.getByRole('button', { name: 'Copy Booking Reference', exact: true })
      const copyError = page.getByText('Unable to copy automatically. Please select the booking reference above.')
      await copyReference.click()
      await expect(copyError).toBeVisible()
      await copyReference.click()
      await expect(copyError).toHaveCount(0)
      await expect(page.getByText('Booking reference copied.', { exact: true })).toBeVisible()
    }
    const freshTab = await context.newPage()
    await freshTab.goto('http://127.0.0.1:4173/booking/confirmation')
    await expect(freshTab.getByRole('heading', { name: 'Review Your Booking' })).toBeVisible()
    await expect(freshTab.getByText('ABCD123', { exact: true })).toHaveCount(0)
    await freshTab.close()

    for (const step of ['back', 'back again', 'reload', 'forward']) {
      if (step === 'reload') await page.reload()
      else if (step === 'forward') await page.goForward()
      else await page.goBack()
      await expect(page).toHaveURL(/\/booking\/confirmation$/)
      await expect(page.getByText('ABCD123', { exact: true })).toBeVisible()
      await expect(page.getByLabel(/Email Address/)).toHaveCount(0)
    }
    if (width === 390) {
      const savedReceipt = await page.evaluate(() => JSON.parse(sessionStorage.getItem('lastBookingReceipt')))
      // A previous history entry must never display a receipt belonging to another flow.
      await page.evaluate(receipt => {
        sessionStorage.setItem('lastBookingReceipt', JSON.stringify({
          ...receipt, flowId: crypto.randomUUID(), reference: 'OTHER12',
        }))
      }, savedReceipt)
      await page.goBack()
      await expect(page).toHaveURL(/\/booking\/lookup$/)
      await expect(page.getByText('OTHER12', { exact: true })).toHaveCount(0)
      await expect(page.getByRole('heading', { name: 'Review Your Booking' })).toHaveCount(0)

      await page.evaluate(receipt => {
        sessionStorage.setItem('lastBookingReceipt', JSON.stringify({
          ...receipt, savedAt: Date.now() - 25 * 60 * 60 * 1000,
        }))
      }, savedReceipt)
      await page.goForward()
      await expect(page).toHaveURL(/\/booking\/lookup$/)
      await expect(page.getByText('ABCD123', { exact: true })).toHaveCount(0)

      const prefill = new URLSearchParams({ destination: 'Marmaris(Any Hotel)', vehicle: 'mercedes-vito', tripType: 'round-trip' })
      await page.goto(`http://127.0.0.1:4173/booking?${prefill}`)
      await expect(page.getByRole('heading', { name: 'Transfer Information' })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Destination', exact: true })).toHaveValue('Marmaris(Any Hotel)')
      await expect(page.getByLabel(/Return Date/)).toBeVisible()
      await expect(page.getByRole('button', { name: 'Round Trip', exact: true, pressed: true })).toBeVisible()
      await expect(page.getByRole('button', { pressed: true }).filter({ has: page.getByRole('heading', { name: 'Standard Vito', exact: true }) })).toBeVisible()
      expect(new URL(page.url()).searchParams.get('vehicle')).toBe('mercedes-vito')
    } else {
      await page.getByRole('link', { name: 'Back to Home', exact: true }).click()
      await page.getByRole('link', { name: 'Book Now', exact: true }).filter({ visible: true }).first().click()
      await expect(page).toHaveURL(/\/booking$/)
      await expect(page.getByRole('heading', { name: 'Transfer Information' })).toBeVisible()
    }
    expect(submissionCount).toBe(1)
  })
}

test('booking terms and data-use summary are available before entering passenger details', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/booking/passenger')
  await page.getByText('How we use your booking details', { exact: true }).click()
  await expect(page.getByText(/We use your name, contact details and journey information/)).toBeVisible()
  await page.getByText('Changes and cancellations', { exact: true }).click()
  await expect(page.getByText(/Wait for written confirmation before treating your transfer/)).toBeVisible()
  await expect(page.locator('details').getByRole('link', { name: 'Manage Booking', exact: true })).toHaveAttribute('href', '/booking/lookup')
  await page.getByRole('combobox', { name: 'Website language' }).selectOption('de')
  await expect(page.getByText('So verwenden wir Ihre Buchungsdaten', { exact: true })).toBeVisible()
  await page.getByRole('combobox', { name: 'Sprache der Website' }).selectOption('ru')
  await expect(page.getByText('Изменение и отмена бронирования', { exact: true })).toBeVisible()
})

test('expanded resorts show all vehicle fares and return prices before booking', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/routes')
  await expect(page.getByText('59 destinations found · Prices in GBP, per vehicle', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Vehicle', { exact: true }).locator('option')).toHaveText([...fleetNames])
  await page.getByLabel('Vehicle', { exact: true }).selectOption('vip-minivan')
  await page.getByPlaceholder('Search destinations', { exact: true }).fill('Alanya')
  await expect(page.getByText('Current price: £263.00', { exact: true })).toBeVisible()
  await page.getByLabel('Journey type', { exact: true }).selectOption('round-trip')
  await expect(page.getByText('Current price: £526.00', { exact: true })).toBeVisible()
  await page.goto('http://127.0.0.1:4173/booking')
  const destination = page.getByRole('combobox', { name: 'Destination', exact: true })
  await expect(destination.locator('optgroup option')).toHaveCount(59)
  for (const name of ['Bozburun', 'Sogut', 'Marmaris Cruise Port', 'Turunc Kumlubuk', 'Alanya', 'Yalikavak', 'Didim']) {
    await destination.selectOption(name)
    await expect(destination).toHaveValue(name)
  }
})

test('booking uses the seven public fleet categories with their existing fares and limits', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/booking')
  const vehicleCard = name => page.getByRole('button').filter({ has: page.getByRole('heading', { name, exact: true }) })
  const oneWay = page.getByRole('button', { name: 'One Way', exact: true })
  const roundTrip = page.getByRole('button', { name: 'Round Trip', exact: true })
  await expect(oneWay).toHaveAttribute('aria-pressed', 'true')
  await expect(roundTrip).toHaveAttribute('aria-pressed', 'false')
  await expect(page.getByRole('button', { pressed: true }).filter({ has: page.getByRole('heading', { level: 3 }) })).toHaveCount(1)
  for (const name of [...fleetNames]) {
    await expect(vehicleCard(name)).toBeVisible()
  }
  for (const name of ['PRIVATE TAXI', 'PRIVATE PREMIUM VIP MINIVAN', 'PRIVATE MERCEDES MAYBACH +', 'PRIVATE VIP MINIBUS LONG']) {
    await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(0)
  }
  await page.getByRole('combobox', { name: 'Destination', exact: true }).selectOption('Marmaris(Any Hotel)')
  for (const [name, amount] of marmarisFares) {
    await vehicleCard(name).click()
    await expect(vehicleCard(name)).toHaveAttribute('aria-pressed', 'true')
    await expect(vehicleCard(name).getByText('Current price: ' + amount, { exact: true })).toBeVisible()
  }
  await vehicleCard('VIP Maybach').click()
  for (let i = 0; i < 3; i++) await page.getByRole('button', { name: 'Increase Passengers', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Increase Passengers', exact: true })).toBeDisabled()
  for (let i = 0; i < 4; i++) await page.getByRole('button', { name: 'Increase Luggages', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Increase Luggages', exact: true })).toBeDisabled()
  await vehicleCard('Standard Sprinter 1–9').click()
  await roundTrip.press('Enter')
  await expect(oneWay).toHaveAttribute('aria-pressed', 'false')
  await expect(roundTrip).toHaveAttribute('aria-pressed', 'true')
  await expect(vehicleCard('Standard Sprinter 1–9').getByText('Current price: £140.00', { exact: true })).toBeVisible()
})


test('admin vehicle editing offers the current fleet and preserves only the saved old category', async ({ page }) => {
  await adminFixture(page)
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  await page.getByRole('button', { name: 'Edit booking details', exact: true }).click()
  const vehicle = page.getByRole('combobox', { name: 'Vehicle', exact: true })
  await expect(vehicle).toHaveValue('mercedes-vito')
  await expect(vehicle.locator('option')).toHaveText(['Select vehicle', ...fleetNames, 'mercedes-vito (previous category)'])
  await vehicle.selectOption('maybach')
  await expect(vehicle).toHaveValue('maybach')
})

test.describe('mobile dispatch filters', () => {
  test.use({hasTouch:true, viewport:{width:390,height:844}})
  test('touch filters apply and survive a refresh', async ({page}) => {
    await page.route('**/admin/auth-check',r=>r.fulfill({status:204}))
    const requests = []
    await page.route('**/bookings/dispatch**', route => {
      const url = new URL(route.request().url())
      requests.push(url.searchParams)
      return route.fulfill({ json: url.pathname.endsWith('/counts') ? {} : { rows: [], total: 0 } })
    })
    await page.goto('http://127.0.0.1:4173/admin/bookings')
    await page.getByRole('button',{name:'Advanced filters',exact:true}).tap()
    await page.getByLabel('Assignment',{exact:true}).selectOption('unassigned')
    const start = page.getByLabel('Pickup from', { exact: true })
    const end = page.getByLabel('Pickup through', { exact: true })
    const apply = page.getByRole('button', { name: 'Show results', exact: true })
    await start.fill('2026-12-01')
    await end.fill('2026-11-30')
    await apply.tap()
    const warning = 'Pickup through must be on or after Pickup from.'
    await expect(page.getByRole('alert').filter({ hasText: warning })).toBeVisible()
    await expect(end).toBeFocused()
    await expect(end).toHaveAccessibleDescription(warning)
    await expect(page).toHaveURL(/\/admin\/bookings$/)
    expect(requests.some(p => p.get('from') === '2026-12-01' && p.get('to') === '2026-11-30')).toBe(false)
    await end.fill('2026-12-02')
    await apply.tap()
    await expect.poll(() => requests.some(p => p.get('from') === '2026-12-01' && p.get('to') === '2026-12-02')).toBe(true)
    await expect(page).toHaveURL(/assignment=unassigned/)
    await page.reload()
    await page.getByRole('button',{name:'Advanced filters',exact:true}).tap()
    await expect(page.getByLabel('Assignment',{exact:true})).toHaveValue('unassigned')
    await expect(start).toHaveValue('2026-12-01')
    await expect(end).toHaveValue('2026-12-02')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true)
  })
})

async function savedDraftFixture(page, language = 'en') {
  await page.addInitScript(language => {
    localStorage.setItem('dalamanway-language', language)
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
  }, language)
}

for (const [language, reviewHeading, button, successHeading, message] of [
  ['en', 'Review Your Booking', 'CONFIRM BOOKING', 'Your Transfer Booking Is Confirmed!', 'Your transfer booking is confirmed. Please keep your booking reference.'],
  ['de', 'Buchung prüfen', 'BUCHUNG BESTÄTIGEN', 'Ihre Transferbuchung ist bestätigt!', 'Ihre Transferbuchung ist bestätigt. Bitte bewahren Sie Ihre Buchungsnummer auf.'],
  ['ru', 'Проверьте бронирование', 'ПОДТВЕРДИТЬ БРОНИРОВАНИЕ', 'Ваш трансфер подтверждён!', 'Ваш трансфер подтверждён. Сохраните номер бронирования.'],
  ['tr', 'Rezervasyonunuzu Kontrol Edin', 'REZERVASYONU ONAYLA', 'Transfer Rezervasyonunuz Onaylandı!', 'Transfer rezervasyonunuz onaylandı. Lütfen rezervasyon kodunuzu saklayın.'],
]) {
  test(`${language} booking is confirmed only after the successful server save`, async ({ page }) => {
    await savedDraftFixture(page, language)
    let submissions = 0
    await page.route('**/bookings', route => {
      submissions++
      const payload = route.request().postDataJSON()
      expect(payload).not.toHaveProperty('status')
      if (language === 'tr') {
        expect(payload.pickUpLocation).toBe('Dalaman Airport')
        expect(payload.dropOffLocation).toBe('Marmaris(Any Hotel)')
      }
      return route.fulfill({ json: { id: 903, reference: 'T7K2MA8', status: 'CONFIRMED' } })
    })
    await page.goto('http://127.0.0.1:4173/booking/confirmation')
    await expect(page.getByRole('heading', { name: reviewHeading, exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { name: successHeading, exact: true })).toHaveCount(0)
    await expect(page.getByRole('button', { name: button, exact: true })).toBeDisabled()
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: button, exact: true }).click()
    await expect(page.getByRole('heading', { name: successHeading, exact: true })).toBeVisible()
    await expect(page.getByText(message, { exact: true })).toBeVisible()
    expect(submissions).toBe(1)
    await expect(page.getByRole('status')).not.toContainText('reviewing your transfer')
  })
}

test('successful save with missing server status is saved but never presented as confirmed', async ({ page }) => {
  await savedDraftFixture(page)
  await page.route('**/bookings', route => route.fulfill({ json: { id: 904, reference: 'UNK0123' } }))
  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Your Booking Has Been Saved!', exact: true })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('The booking status is unspecified.')
  await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!', exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('lastBookingReceipt')).status)).toBe('UNKNOWN')
  await page.reload()
  await expect(page.getByRole('status')).toContainText('The booking status is unspecified.')
})

for (const [status, phrase] of [
  [undefined, 'The booking status is unspecified.'],
  ['PENDING', 'This legacy booking is awaiting confirmation.'],
  ['COMPLETED', 'This transfer has been completed.'],
  ['CANCELLED', 'This booking has been cancelled.'],
]) {
  test(`historical receipt ${status ?? 'without status'} does not become confirmed on reload`, async ({ page }) => {
    await page.addInitScript(status => {
      sessionStorage.setItem('lastBookingReceipt', JSON.stringify({
        id: 905, reference: 'OLD0123', status, savedAt: Date.now(), customerName: 'Legacy Passenger',
        pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris', schedule: '2035-06-10 12:00',
      }))
      window.receiptPricingRequests = []
      const originalFetch = window.fetch
      window.fetch = function (input, ...options) {
        const path = new URL(input instanceof Request ? input.url : input, location.origin).pathname
        if (/\/(?:route-prices|campaigns\/quote)$/.test(path)) window.receiptPricingRequests.push(path)
        return originalFetch.call(this, input, ...options)
      }
    }, status)
    await page.goto('http://127.0.0.1:4173/booking/confirmation')
    await expect(page.getByRole('heading', { name: 'Your Booking Has Been Saved!', exact: true })).toBeVisible()
    await expect(page.getByRole('status')).not.toContainText('Booking status when saved:')
    await expect(page.getByRole('heading', { name: 'Booking Reference', exact: true })).toHaveCount(0)
    await expect(page.getByRole('status')).toContainText(phrase)
    await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!', exact: true })).toHaveCount(0)
    expect(await page.evaluate(() => window.receiptPricingRequests)).toEqual([])
  })
}

test('a saved id without a usable reference reuses the same request key until a verified receipt', async ({ page }) => {
  await savedDraftFixture(page)
  const attempts = []
  await page.route('**/bookings', route => {
    const req = route.request()
    attempts.push({ key: req.headers()['idempotency-key'], payload: req.postData() })
    const reference = [undefined, 'invalid!', 'T7K2MA8'][attempts.length - 1]
    return route.fulfill({ json: { id: 903, reference, status: 'CONFIRMED' } })
  })
  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  const submit = page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true })
  const confirmed = page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!', exact: true })
  await page.getByRole('checkbox').check()
  for (let i = 0; i < 2; i++) {
    await submit.click()
    await expect.poll(() => attempts.length).toBe(i + 1)
    await expect(page.getByRole('alert')).toContainText('Please retry the same request')
    await expect(page.getByText(/do not submit another booking/i)).toHaveCount(0)
    await expect(confirmed).toHaveCount(0)
    expect(await page.evaluate(() => sessionStorage.getItem('lastBookingReceipt'))).toBeNull()
    await expect(submit).toBeEnabled()
    if (i === 0) {
      await page.reload()
      await page.getByRole('checkbox').check()
    }
  }
  await submit.click()
  await expect(confirmed).toBeVisible()
  expect(attempts[0].key).toBeTruthy()
  expect(attempts).toEqual([attempts[0], attempts[0], attempts[0]])
  expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('lastBookingReceipt')).reference)).toBe('T7K2MA8')
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('booking-retry:')))).toEqual([])
})

test('failed booking save retains the draft and never displays a confirmation', async ({ page }) => {
  await savedDraftFixture(page)
  await page.route('**/bookings', route => route.fulfill({ status: 503, json: { message: 'Fixture failure' } }))
  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('may have saved your request')
  await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!', exact: true })).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('lastBookingReceipt'))).toBeNull()
  expect(await page.evaluate(() => sessionStorage.getItem('bookingTransferInfo'))).not.toBeNull()
})

test('admin completed bookings can reopen only to confirmed, never pending', async ({ page }) => {
  const { booking, requests } = await adminFixture(page)
  booking.status = 'COMPLETED'
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  await expect(page.getByLabel('Booking status', { exact: true }).locator('option')).toHaveText(['Completed', 'Confirmed'])
  page.once('dialog', async dialog => {
    expect(dialog.message()).toContain('Reopen this completed booking as Confirmed?')
    await dialog.accept()
  })
  await page.getByLabel('Booking status', { exact: true }).selectOption('CONFIRMED')
  await expect(page.getByLabel('Booking status', { exact: true })).toHaveValue('CONFIRMED')
  await expect.poll(() => requests.some(r => r.path === '/bookings/901/status' && JSON.parse(r.body).status === 'CONFIRMED')).toBe(true)
})

test('admin contact editing preserves the saved booking fare', async ({ page }) => {
  const { booking, requests } = await adminFixture(page)
  await page.getByRole('region', { name: 'Latest bookings' }).getByRole('link', { name: /#901.*Menu test passenger/ }).click()
  await page.getByRole('button', { name: 'Edit booking details', exact: true }).click()
  await expect(page.getByText('£50.00', { exact: true })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Destination', exact: true })).toHaveValue('Marmaris')
  await page.getByLabel('Customer name', { exact: true }).fill('Updated Passenger')
  await page.getByRole('button', { name: 'Save booking details', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Booking details saved.')
  expect(booking.price).toBe(50)
  const write = requests.find(r => r.path === '/bookings/901' && r.method === 'PUT')
  expect(JSON.parse(write.body)).not.toHaveProperty('price')
  await expect(page.getByText('£50.00', { exact: true })).toBeVisible()
})

test('admin derived return price supports the full valid one-way input range', async ({ page }) => {
  const { requests } = await adminFixture(page)
  await page.getByRole('link', { name: 'Route Prices', exact: true }).click()
  for (const [oneWay, expectedReturn] of [['500000000', '1000000000.00'], ['999999999.99', '1999999999.98']]) {
    await page.getByRole('button', { name: 'Edit Marmaris(Any Hotel) Standard Vito', exact: true }).click()
    await page.getByLabel('One-way price (GBP)', { exact: true }).fill(oneWay)
    const returnInput = page.getByLabel('Round-trip price (GBP)', { exact: true })
    await expect(returnInput).toHaveValue(expectedReturn)
    await expect(returnInput).toHaveAttribute('max', '1999999999.98')
    await page.getByRole('button', { name: 'Save prices', exact: true }).click()
    await expect(page.getByRole('status')).toContainText('Prices saved for Marmaris')
    const update = requests.filter(request => request.path === '/route-prices' && request.method === 'PUT').at(-1)
    expect(JSON.parse(update.body).oneWay).toBe(Number(oneWay))
    expect(JSON.parse(update.body).roundTrip).toBe(Number(expectedReturn))
  }
  expect(requests.filter(request => request.path === '/route-prices' && request.method === 'PUT')).toHaveLength(2)
})


for (const language of ['en', 'de', 'ru']) {
  test('featured route cards show exact catalogue fares, durations and links in ' + language, async ({ page }) => {
    await page.addInitScript(lang => localStorage.setItem('dalamanway-language', lang), language)
    await page.setViewportSize({ width: language === 'en' ? 1280 : 390, height: 844 })
    await page.goto('http://127.0.0.1:4173/routes')
    const section = page.locator('section[aria-labelledby="popular-routes-heading"]')
    const expected = [
      ['Marmaris(Any Hotel)', 'marmaris', '90–115'],
      ['Fethiye City Center(Any Hotel)', 'fethiye', '50'],
      ['Oludeniz(Any Hotel)', 'oludeniz', '65–75'],
      ['Gocek', 'gocek', '30'],
      ['Icmeler(Any Hotel)', 'icmeler', '95–115'],
      ['Dalyan', 'dalyan', '35–45'],
      ['Sarigerme', 'sarigerme', '20–30'],
      ['Kalkan', 'kalkan', '110'],
    ]
    await expect(section.locator('article')).toHaveCount(expected.length)
    for (const [destination, slug, minutes] of expected) {
      const card = section.locator('article').filter({ has: page.getByRole('heading', { name: destination, exact: true }) })
      const publicFleetIds = ['vip-minivan', 'premium-vip-minivan', 'maybach', 'minibus', 'minibus-long', 'vip-minibus', 'vip-minibus-long']
      const rows = catalogue.filter(row => row.destination === destination && publicFleetIds.includes(row.vehicleId))
      expect(rows.length).toBeGreaterThan(0)
      const fare = Math.min(...rows.map(row => row.oneWay))
      await expect(card).toHaveCount(1)
      await expect(card).toContainText(new Intl.NumberFormat({ en: 'en-GB', de: 'de-DE', ru: 'ru-RU' }[language], { style: 'currency', currency: 'GBP' }).format(fare))
      await expect(card).toContainText(minutes + (language === 'ru' ? ' мин' : ' min'))
      await expect(card.getByRole('link')).toHaveAttribute('href', (language === 'en' ? '' : '/' + language) + '/routes/' + slug)
    }
  })
}

test('confirmation keeps campaign fare on rejected coupon and submits only the applied final price', async ({ page }) => {
  await savedDraftFixture(page)
  let submitted
  await page.route('**/campaigns/quote?*', route => {
    const params = new URL(route.request().url()).searchParams
    expect(params.get('travelAt')).toMatch(/^\d{4}-\d{2}-\d{2}T15:30:00$/)
    expect(params.get('destination')).toBe('Marmaris(Any Hotel)')
    const code = params.get('coupon')
    if (code === 'BAD_CODE') return route.fulfill({ status: 400, json: { message: 'Invalid coupon code.' } })
    if (code === 'QA_VALID') return route.fulfill({ json: { original: 44.5, discount: 7, total: 37.5 } })
    return route.fulfill({ json: { original: 44.5, discount: 2, total: 42.5 } })
  })
  await page.route('**/bookings', route => { submitted = route.request().postDataJSON(); return route.fulfill({ json: { id: 901, reference: 'QA12345', status: 'CONFIRMED' } }) })
  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  const price = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Price Details' }) })
  await expect(price).toContainText('Total to pay')
  await expect(price).toContainText('£42.50')
  await page.getByLabel('Coupon code').fill('BAD_CODE')
  await page.getByRole('button', { name: 'Apply coupon' }).click()
  await expect(price.getByRole('alert')).toHaveText('Invalid coupon code.')
  await expect(price).toContainText('£42.50')
  await page.getByRole('checkbox').check()
  await expect(page.getByRole('button', { name: 'CONFIRM BOOKING' })).toBeDisabled()
  await page.getByRole('button', { name: 'Remove coupon' }).click()
  await expect(price).toContainText('Total to pay')
  await expect(price).toContainText('£42.50')
  await page.getByLabel('Coupon code').fill('qa_valid')
  await page.getByRole('button', { name: 'Apply coupon' }).click()
  await expect(price).toContainText('Coupon applied')
  await expect(price).toContainText('Coupon discount')
  await expect(price).toContainText('£37.50')
  await expect(page.getByText("EUR cash alternative:", { exact: false })).toBeVisible()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'CONFIRM BOOKING' }).click()
  await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!' })).toBeVisible()
  expect(submitted.expectedPrice).toBe(37.5)
  expect(submitted.couponCode).toBe('QA_VALID')
})

test('a stale fare refreshes the quote and requires a fresh confirmation', async ({ page }) => {
  await savedDraftFixture(page)
  let currentFare = 42.5
  const submissions = []
  await page.route('**/campaigns/quote?*', route =>
    route.fulfill({ json: { original: 44.5, discount: 44.5 - currentFare, total: currentFare } }))
  await page.route('**/bookings', route => {
    const { expectedPrice } = route.request().postDataJSON()
    submissions.push(expectedPrice)
    if (submissions.length === 1) {
      currentFare = 44.5
      return route.fulfill({ status: 409, json: { message: 'Fare has changed. Please confirm a new quote.' } })
    }
    return route.fulfill({ json: { id: 901, reference: 'QA12345', status: 'CONFIRMED' } })
  })
  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  const price = page.getByRole('complementary').filter({ has: page.getByRole('heading', { name: 'Price Details' }) })
  const confirm = page.getByRole('button', { name: 'CONFIRM BOOKING' })
  const acknowledgement = page.getByRole('checkbox')
  await expect(price).toContainText('Total to pay')
  await expect(price).toContainText('£42.50')
  await acknowledgement.check()
  await confirm.click()
  await expect(price.getByText('£44.50', { exact: true }).last()).toBeVisible()
  await expect(price).not.toContainText('£42.50')
  await expect(acknowledgement).not.toBeChecked()
  await expect(confirm).toBeDisabled()
  await expect(page.getByRole('alert')).toHaveText('The fare has changed. Please review the updated price before confirming.')
  expect(submissions).toEqual([42.5])
  await acknowledgement.check()
  await confirm.click()
  await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!' })).toBeVisible()
  expect(submissions).toEqual([42.5, 44.5])
})

test('an unrelated booking conflict does not trigger a fare refresh or a resend', async ({ page }) => {
  await savedDraftFixture(page)
  let quotes = 0
  let submissions = 0
  let quotesAtSubmit = 0
  await page.route('**/campaigns/quote?*', route => {
    quotes++
    return route.fulfill({ json: { original: 44.5, discount: 2, total: 42.5 } })
  })
  await page.route('**/bookings', route => {
    submissions++
    quotesAtSubmit = quotes
    return route.fulfill({ status: 409, json: { message: 'Idempotency-Key already belongs to another booking request.' } })
  })
  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'CONFIRM BOOKING' }).click()
  await expect(page.getByRole('alert')).toHaveText('This booking request conflicts with an existing request. Please check your details or contact support.')
  expect(quotesAtSubmit).toBeGreaterThan(0)
  expect(quotes).toBe(quotesAtSubmit)
  expect(submissions).toBe(1)
})

const decemberStrip = {
  id: 1, name: 'Seasonal transfer offer', type: 'PERCENTAGE', value: 5, restricted: false,
  active: true, startsAt: '2026-12-01T00:00:00Z', endsAt: '2027-01-01T00:00:00Z',
  bannerEnabled: true, bannerTemplate: 'XMAS_CLASSIC',
}
// Explicit product inventory: keep a missing or newly decorated base theme visible in review.
const seasonalHomeThemes = [
  'NEW_YEAR', 'VALENTINE', 'SPRING', 'EASTER', 'EARLY_SUMMER', 'MED_TRAVEL',
  'PEAK_SUMMER', 'LUX_HOLIDAY', 'LATE_SUMMER', 'AUTUMN', 'HALLOWEEN', 'BLACK_FRIDAY',
  'WINTER', 'XMAS_CLASSIC', 'XMAS_PREMIUM', 'EARLY_BOOKING', 'LAST_MINUTE',
]
const plainHomeThemes = ['MINIMAL', 'LUXURY', 'SEASONAL', 'MODERN', 'CLEAN_TRAVEL',
  'GOLD_LINE', 'MED_BREEZE', 'SOFT_NEUTRAL', 'AIRPORT_MOTION']
const homeOffer = { ...decemberStrip, value: 12, bannerSpeed: 24 }

for (const width of [320, 390, 1440]) {
  test(`all 17 home decoration scenes preserve the strip and page at ${width}px`, async ({ page }, testInfo) => {
    test.setTimeout(180000)
    await page.clock.setFixedTime(new Date('2026-12-08T09:00:00Z'))
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(() => {
      localStorage.setItem('dalamanway-language', new URLSearchParams(location.search).get('qaLanguage') || 'en')
      localStorage.setItem('vip-analytics-consent', 'denied')
    })
    let offers = []
    await page.route('**/campaigns', route => route.fulfill({ json: offers }))
    const hero = page.locator('main > header')
    const art = page.locator('[data-home-campaign-art]')
    const strip = page.locator('.dw-campaign')
    const snapshot = () => hero.evaluate(el => {
      const root = el.getBoundingClientRect()
      const nodes = el.parentElement.querySelectorAll(':scope > *, header > div, header h1, header p, header a, article, article img, #routes h2')
      return [...nodes].map(node => {
        const css = getComputedStyle(node)
        const box = node.getBoundingClientRect()
        return [css.backgroundColor, css.backgroundImage, css.color, css.fontFamily, css.fontSize,
          box.x - root.x, box.y - root.y, box.width, box.height, node.getAttribute('src'), node.getAttribute('href')]
      })
    })
    const refresh = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    for (const language of ['en', 'de', 'ru']) {
      const signatures = new Set()
      const cardSignatures = new Set()
      let anchors, cardBox
      offers = []
      await page.goto('http://127.0.0.1:4173/?qaLanguage=' + language)
      await expect(hero.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(art).toHaveCount(0)
      await page.evaluate(() => document.fonts.ready.then(() => undefined))
      const baseline = await snapshot()
      for (const theme of seasonalHomeThemes) {
        offers = [{ ...homeOffer, bannerTemplate: theme,
          ...(theme === 'HALLOWEEN' ? { bannerBackground: '#6D3E83' } : {}) }]
        await refresh()
        await expect(strip).toHaveClass(new RegExp('dw-campaign--' + theme))
        await expect(hero.locator('[data-home-campaign-art="' + theme + '"]')).toHaveCount(3)
        await expect(page.locator('#routes [data-home-campaign-art="' + theme + '"]')).toHaveCount(1)
        const cards = page.locator('article .dw-home-art--card[data-home-campaign-art="' + theme + '"]')
        await expect(cards.first()).toBeVisible()
        const signature = (await hero.locator('[data-home-art-motif]').evaluateAll(nodes =>
          nodes.map(node => node.getAttribute('data-home-art-motif')))).join(',')
        expect(signatures.has(signature), theme).toBe(false)
        signatures.add(signature)
        const themeAnchors = await hero.locator('g[data-home-art-motif]').evaluateAll(nodes =>
          nodes.map(node => node.getAttribute('transform')))
        anchors ??= themeAnchors
        expect(themeAnchors).toEqual(anchors)
        const cardSignature = await cards.first().evaluate(node => {
          const box = node.getBoundingClientRect()
          const card = node.parentElement.getBoundingClientRect()
          if (box.width < 65 || box.height < 62 || !getComputedStyle(node).backgroundImage.startsWith('radial-gradient')
              || getComputedStyle(node).zIndex !== (node.matches('.dw-home-art--frost') ? '-1' : '0')
              || getComputedStyle(node.parentElement).isolation !== 'isolate') return null
          return {
            anchor: [box.width, box.height, box.right - card.right, box.bottom - card.bottom],
            motifs: [...node.querySelectorAll('[data-home-art-motif]')].map(m => m.getAttribute('data-home-art-motif')).join(','),
          }
        })
        expect(cardSignature, theme).not.toBeNull()
        const pendants = page.locator('article > .dw-card-bauble')
        if (theme === 'XMAS_CLASSIC') {
          await expect(pendants).toHaveCount(await cards.count())
          expect(await cards.evaluateAll(nodes => nodes.every(node => {
            const frame = node.parentElement.getBoundingClientRect()
            const frost = node.getBoundingClientRect()
            const pendant = node.parentElement.querySelector('.dw-card-bauble').getBoundingClientRect()
            return Math.abs(frost.bottom - frame.bottom) <= 2 && Math.abs(frost.right - frame.right) <= 2
              && Math.abs(pendant.top - frame.top) <= 2 && pendant.bottom < frost.top
          }))).toBe(true)
        } else {
          await expect(pendants).toHaveCount(0)
          cardBox ??= cardSignature.anchor
          expect(cardSignature.anchor).toEqual(cardBox)
        }
        expect(cardSignatures.has(cardSignature.motifs), theme).toBe(false)
        cardSignatures.add(cardSignature.motifs)
        const drawing = hero.locator('.dw-home-art--right path[fill="currentColor"]')
        await expect(drawing).toHaveCount(1)
        await expect(drawing).toHaveAttribute('data-home-art-motif', theme === 'XMAS_CLASSIC' ? 'sleigh-team' : theme)
        expect(await drawing.evaluate(el => el.getTotalLength())).toBeGreaterThan(50)
        await expect(page.locator('[data-home-art-motif="hoof"]')).toHaveCount(theme === 'XMAS_CLASSIC' ? 1 : 0)
        expect(await snapshot()).toEqual(baseline)
        expect(await art.evaluateAll(nodes => nodes.every(node =>
          node.getAttribute('aria-hidden') === 'true' && node.getAttribute('focusable') === 'false'
          && getComputedStyle(node).pointerEvents === 'none' && node.getAnimations().length === 0))).toBe(true)
        expect(await art.evaluateAll(nodes => {
          const intersects = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top
          return nodes.flatMap(node => {
            const nearby = node.matches('.dw-home-art--frost')
              ? node.parentElement.querySelectorAll('img')
              : node.matches('.dw-home-art--card,.dw-card-bauble')
              ? node.parentElement.querySelectorAll('a,button')
              : node.matches('.dw-home-art--routes')
                ? node.parentElement.querySelectorAll('h2')
                : node.parentElement.querySelectorAll('h1, p, a')
            return [...nearby].filter(item => intersects(node.getBoundingClientRect(), item.getBoundingClientRect()))
              .map(item => [node.getAttribute('class'), item.tagName, item.textContent?.trim().slice(0, 60)])
          })
        }), `${theme} ${language}`).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
        const stripBottom = await strip.first().evaluate(node => node.getBoundingClientRect().bottom)
        for (const side of ['left', 'right']) {
          const corner = await hero.locator('.dw-home-art--' + side).boundingBox()
          expect(corner.y, `${theme} ${side} is below the campaign strip`).toBeGreaterThan(stripBottom)
        }
        if (language === 'en' && theme === 'HALLOWEEN') {
          await expect(strip).toHaveCSS('background-color', 'rgb(109, 62, 131)')
          const before = await hero.locator('.dw-home-art--left').evaluate(node => getComputedStyle(node).color)
          offers[0].bannerBackground = '#A14A23'
          await refresh()
          await expect(strip).toHaveCSS('background-color', 'rgb(161, 74, 35)')
          await expect(hero.locator('.dw-home-art--left')).not.toHaveCSS('color', before)
          offers[0].bannerBackground = '#6D3E83'
          await refresh()
          await expect(strip).toHaveCSS('background-color', 'rgb(109, 62, 131)')
        }
        if (language === 'en' && width !== 320) {
          const prefix = 'home-decor-' + theme + '-' + width
          await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))
          const box = await hero.boundingBox()
          await page.screenshot({ path: testInfo.outputPath(prefix + '-hero.png'),
            clip: { x: 0, y: 0, width, height: Math.ceil(box.y + box.height) } })
          await cards.first().locator('xpath=..').screenshot({ path: testInfo.outputPath(prefix + '-card.png') })
          if (theme === 'HALLOWEEN' || theme === 'XMAS_CLASSIC') {
            await page.locator('#routes').locator('h2').scrollIntoViewIfNeeded()
            await page.locator('#routes .dw-home-art--routes').screenshot({ path: testInfo.outputPath(prefix + '-divider.png') })
          }
        }
      }
      if (language === 'en') {
        for (const theme of plainHomeThemes) {
          offers = [{ ...homeOffer, bannerTemplate: theme,
            ...(theme === 'MINIMAL' ? { bannerBackground: '#D5EEEA' } : {}) },
            { ...homeOffer, id: 2, bannerTemplate: 'XMAS_CLASSIC' }]
          await refresh()
          await expect(strip.first()).toHaveClass(new RegExp('dw-campaign--' + theme))
          await expect(art).toHaveCount(0)
          expect(await snapshot()).toEqual(baseline)
        }
      }
      offers = []
      await refresh()
      await expect(strip).toHaveCount(0)
      await expect(art).toHaveCount(0)
    }
  })
}

test('the active Gold Line is visible on TEST and the preview never changes the offer or live home', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-08T09:00:00Z'))
  await page.setViewportSize({ width: 1640, height: 900 })
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.route('**/*', route => route.abort())
  const fixture = { ...decemberStrip, bannerTemplate: 'GOLD_LINE', bannerSpeed: 0 }
  let hasOffer = true
  const site = 'https://vip-transfer-dalaman-test.onrender.com'
  await page.route(/https:\/\/(vip-transfer-dalaman-test\.onrender\.com|not-test\.invalid)\//, async route => {
    const url = new URL(route.request().url())
    if (route.request().method() !== 'GET') return route.abort()
    if (url.pathname === '/campaigns') return route.fulfill({ json: hasOffer ? [fixture] : [] })
    if (url.pathname === '/route-prices') return route.fulfill({ json: catalogue })
    if (!['document', 'script', 'stylesheet'].includes(route.request().resourceType())) return route.abort()
    const response = await route.fetch({ url: 'http://127.0.0.1:4173' + url.pathname + url.search })
    await route.fulfill({ response })
  })
  const strip = page.locator('.dw-campaign')
  const home = page.locator('main > header')
  const decoration = home.locator('[data-home-campaign-art]')
  await page.goto(site + '/')
  await expect(strip).toHaveClass(/dw-campaign--GOLD_LINE/)
  await expect(home.locator('[data-home-campaign-art="GOLD_LINE"]')).toHaveCount(3)
  await expect(strip.locator('.dw-campaign-headline')).toHaveText('Save on private transfers from Dalaman Airport')
  const normalHeading = await home.getByRole('heading', { level: 1 }).textContent()

  await page.goto(site + '/?theme-preview=XMAS_CLASSIC')
  await expect(strip).toHaveClass(/dw-campaign--XMAS_CLASSIC/)
  await expect(strip.locator('.dw-campaign-headline')).toHaveText('Christmas offer on Dalaman airport transfers')
  await expect(home.getByRole('heading', { level: 1 })).toHaveText(normalHeading)
  await expect(home.locator('[data-home-art-motif="sleigh-team"]')).toHaveCount(1)
  const cardArt = page.locator('article .dw-home-art--card')
  await expect(cardArt).toHaveCount(7)
  const checkCardPadding = async () => {
    await expect(cardArt.first()).toBeVisible()
    expect(await cardArt.evaluateAll(nodes => nodes.every(node => {
      const area = node.getBoundingClientRect()
      const styles = getComputedStyle(node)
      const vehicle = node.parentElement.matches('.dw-home-vehicle-card,.dw-fleet-vehicle-card')
      const frame = node.parentElement.getBoundingClientRect()
      if (styles.zIndex !== '-1' || styles.pointerEvents !== 'none' || getComputedStyle(node.parentElement).isolation !== 'isolate') return false
      if (Math.abs(frame.right - area.right) > 2 || Math.abs(frame.bottom - area.bottom) > 2) return false
      const pendant = node.parentElement.querySelector('.dw-card-bauble')
      if (Boolean(pendant) !== vehicle || (pendant && Math.abs(pendant.getBoundingClientRect().top - frame.top) > 2)) return false
      const protectedElements = node.parentElement.querySelectorAll('img')
      return [...protectedElements].every(element => {
        const part = element.getBoundingClientRect()
        return area.right <= part.left || area.left >= part.right || area.bottom <= part.top || area.top >= part.bottom
      })
    }))).toBe(true)
    const action = cardArt.first().locator('xpath=..').locator('a').first()
    await action.scrollIntoViewIfNeeded()
    expect(await action.evaluate(el => {
      const box = el.getBoundingClientRect()
      return el.contains(document.elementFromPoint(box.right - 8, box.bottom - 8))
    })).toBe(true)
  }
  await checkCardPadding()
  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Vehicles', exact: true }).click()
  await expect(page).toHaveURL(/vehicles\?theme-preview=XMAS_CLASSIC$/)
  await expect(cardArt.locator('[data-home-art-motif="frost"]')).toHaveCount(7)
  await checkCardPadding()

  await page.getByRole('navigation', { name: 'Main navigation' }).getByRole('link', { name: 'Routes', exact: true }).click()
  await expect(page).toHaveURL(/routes\?theme-preview=XMAS_CLASSIC$/)
  await expect(page.locator('#all-routes .dw-home-art--card').first()).toBeVisible()
  await checkCardPadding()

  await page.goto(site + '/vehicles?theme-preview=VALENTINE')
  await expect(cardArt.locator('[data-home-art-motif="VALENTINE"]')).toHaveCount(7)
  await page.goto(site + '/routes?theme-preview=HALLOWEEN')
  await expect(cardArt.locator('[data-home-art-motif="HALLOWEEN"]').first()).toBeVisible()

  await page.goto('https://not-test.invalid/?theme-preview=HALLOWEEN')
  await expect(strip).toHaveClass(/dw-campaign--GOLD_LINE/)
  await expect(decoration).toHaveCount(0)

  hasOffer = false
  await page.goto(site + '/?theme-preview=HALLOWEEN')
  await expect(strip).toHaveCount(0)
  await expect(decoration).toHaveCount(0)
})

const stripHeadlines = /Christmas offer on Dalaman airport transfers|Weihnachtsangebot für Flughafentransfers in Dalaman|Рождественское предложение на трансферы из аэропорта Даламана|Dalaman havalimanı transferlerinde Noel fırsatları/
const restrictedStripHeadlines = /Christmas offer on selected Dalaman transfers|Weihnachtsangebot für ausgewählte Dalaman-Transfers|Рождественское предложение на отдельные трансферы из Даламана|Seçili Dalaman transferlerinde Noel fırsatları/
for (const width of [390, 1440, 2048]) {
  test(`offer strip fits below navigation across public and booking pages at ${width}px`, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-08T09:00:00Z'))
    await page.setViewportSize({ width, height: 900 })
    await page.route('**/campaigns', route => route.fulfill({ json: [decemberStrip] }))
    test.setTimeout(90000)
    const routes = width === 2048 ? ['/'] : ['/', '/routes', '/guides', '/vehicles', '/services', '/partners', '/contact', '/faq', '/reviews',
      '/booking-policy', '/booking/lookup', '/booking', '/booking/passenger', '/booking/confirmation',
      ...destinationRoutes.map(({ slug }) => '/routes/' + slug),
      ...travelGuides.map(({ path }) => path),
      ...Object.keys(localizedRouteCopy).flatMap(slug => ['de', 'ru'].map(language => routeLanguagePath(slug, language))),
    ]
    for (const route of routes) {
      await page.goto('http://127.0.0.1:4173' + route)
      const strip = page.locator('.dw-campaign')
      await expect(strip).toHaveCount(1)
      const box = await strip.boundingBox()
      const nav = await page.locator('header.fixed').boundingBox()
      expect(box.y, route).toBe(nav.y + nav.height)
      expect(box.width, route).toBe(nav.width)
      expect(box.x, route).toBe(nav.x)
      expect(box.x, route).toBe(0)
      expect(box.height, route).toBe(width <= 640 ? 38 : 43)
      await expect(strip.getByRole('button')).toHaveCount(0)
      await expect(strip.locator('.dw-campaign-headline')).toHaveText(stripHeadlines)
      expect(await strip.evaluate(el => el.scrollWidth <= el.clientWidth), route).toBe(true)
      expect(await strip.evaluate(el => el.contains(document.elementFromPoint(innerWidth / 2, el.getBoundingClientRect().top + 20))), route).toBe(true)
      if (/^\/booking(?:\/|$)/.test(route)) {
        await expect(strip.getByRole('link')).toHaveCount(0)
        const first = page.locator('main :is(h1,button,input,select)').first()
        await expect(first).toBeVisible()
        expect((await first.boundingBox()).y, route).toBeGreaterThanOrEqual(box.y + box.height)
      }
    }
  })
}
for (const [width, menuId] of [[390, 'mobile-navigation'], [1440, 'explore-navigation']]) {
  test(`menus have no settings controls and the first consent choice persists at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.clock.setFixedTime(new Date('2026-12-08T09:00:00Z'))
    await page.route('**/campaigns', route => route.fulfill({ json: [decemberStrip] }))
    await page.goto('http://127.0.0.1:4173/')
    await page.getByRole('button', { name: 'Reject', exact: true }).click()
    await expect(page.locator('.dw-campaign')).toBeVisible()
    const footer = page.locator('footer')
    await expect(footer).toBeVisible()
    const checkEnd = async () => {
      await expect(page.locator('.dw-campaign-toggle')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Cookie settings' })).toHaveCount(0)
      await expect.poll(() => footer.evaluate(el =>
        document.documentElement.scrollHeight - (el.getBoundingClientRect().bottom + scrollY)
      )).toBeLessThanOrEqual(1)
    }
    await checkEnd()
    const trigger = page.locator('header button[aria-controls="' + menuId + '"]')
    const menu = page.locator('#' + menuId)
    await trigger.click()
    await expect(menu).toBeVisible()
    await checkEnd()
    await expect(page.getByRole('button', { name: /Pause offer animation|Resume offer animation/ })).toHaveCount(0)
    await trigger.click()
    await page.reload()
    await expect(page.locator('.dw-campaign')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Accept analytics' })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('vip-analytics-consent'))).toBe('denied')
    await checkEnd()
    await page.goto('http://127.0.0.1:4173/routes#analytics-choice')
    await page.getByRole('button', { name: 'Accept analytics' }).click()
    await page.reload()
    await expect(page.locator('header')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Accept analytics' })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('vip-analytics-consent'))).toBe('granted')
  })
}

for (const [language, cta] of [['en', 'See transfer prices'], ['de', 'Transferpreise ansehen'], ['ru', 'Посмотреть цены на трансфер'], ['tr', 'Transfer fiyatlarını görün']]) {
  test(`narrow offer in ${language} remains readable, links to fares, and respects motion preferences`, async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-08T09:00:00Z'))
    await page.setViewportSize({ width: 320, height: 900 })
    // Keep an English preference when arriving from another site's localised route.
    await page.addInitScript(() => {
      localStorage.setItem('dalamanway-language', 'en')
      localStorage.setItem('vip-analytics-consent', 'denied')
    })
    await page.route('**/campaigns', route => route.fulfill({ json: [{ ...decemberStrip, restricted: true }] }))
    await page.goto('http://127.0.0.1:4173' + (language === 'en' ? '/' : `/${language}/routes/marmaris`))
    const strip = page.locator('.dw-campaign')
    const headline = strip.locator('.dw-campaign-headline')
    await expect(headline).toHaveText(restrictedStripHeadlines)
    const track = strip.locator('.dw-campaign-track')
    const group = track.locator('.dw-campaign-group:not([data-copy])')
    expect(await strip.evaluate(el => el.scrollWidth === el.clientWidth)).toBe(true)
    const expected = {
      en: ['Book by 31 December', 'No deposit. Pay your driver in cash.'],
      de: ['Bis 31. Dezember buchen', 'Keine Anzahlung. Bar beim Fahrer zahlen.'],
      ru: ['Бронируйте по 31 декабря', 'Без предоплаты. Оплата водителю наличными.'],
      tr: ['Son rezervasyon: 31 Aralık', 'Ön ödeme yok. Şoförünüze nakit ödeyin.'],
    }[language]
    await expect(group.locator('[data-message]')).toHaveCount(3)
    await expect(group.locator('[data-message="1"]')).toHaveText(expected[0])
    await expect(group.locator('[data-message="2"]')).toHaveText(expected[1])
    await expect(track).toHaveCSS('animation-name', 'dw-offer-ticker')
    await expect(track).toHaveCSS('animation-timing-function', 'linear')
    await expect(strip.getByRole('button')).toHaveCount(0)
    const menuToggle = page.locator('header button[aria-controls="mobile-navigation"]')
    await menuToggle.click()
    const button = page.locator('#mobile-navigation .dw-campaign-toggle')
    await expect(button).toHaveCount(0)
    await menuToggle.click()
    await strip.getByRole('link').focus()
    await page.keyboard.press('Tab')
    await page.keyboard.press('Shift+Tab')
    await expect(track).toHaveCSS('animation-play-state', 'paused')
    const positions = await track.evaluate(el => {
      const animation = el.getAnimations()[0]
      const firstGroup = el.firstElementChild
      const targets = firstGroup.querySelectorAll('[data-message], .dw-campaign-art, .dw-campaign-cta')
      return [1000, 1300, 1600].map(time => {
        animation.currentTime = time
        return Array.from(targets, node => node.getBoundingClientRect().left)
      })
    })
    for (let i = 0; i < positions[0].length; i++) {
      const dx1 = positions[0][i] - positions[1][i]
      const dx2 = positions[1][i] - positions[2][i]
      expect(dx1).toBeGreaterThan(1)
      expect(dx2).toBeCloseTo(dx1, 0)
      expect(dx1).toBeCloseTo(positions[0][0] - positions[1][0], 0)
    }
    await page.keyboard.press('Tab')
    await expect(track).toHaveCSS('animation-play-state', 'running')
    const link = strip.getByRole('link', { name: new RegExp(cta) })
    const expectedHref = language === 'en' ? '/booking' : (language === 'tr' ? '/tr/booking' : '/booking') + '?destination=' + encodeURIComponent('Marmaris(Any Hotel)')
    await expect(link).toHaveAttribute('href', expectedHref)
    await link.click()
    await expect(page).toHaveURL(url => url.pathname === (language === 'tr' ? '/tr/booking' : '/booking') && (language === 'en' || url.searchParams.get('destination') === 'Marmaris(Any Hotel)'))
    if (language !== 'en') await expect(page.locator('#booking-destination')).toHaveValue('Marmaris(Any Hotel)')
    await expect(page.locator('html')).toHaveAttribute('lang', language)
    await expect(strip.getByRole('link')).toHaveCount(0)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await menuToggle.click()
    await expect(button).toHaveCount(0)
    await menuToggle.click()
    await expect(track).toHaveCSS('animation-name', 'none')
    await expect(track.locator('.dw-campaign-group[data-copy]').first()).toBeHidden()
  })
}

test('admin entry and refresh reject unexpected responses and show only the site sign-in form', async ({ page }) => {
  let checks = 0
  let dashboard = 0
  await page.route('**/admin/auth-check', route => {
    checks++
    return page.url().endsWith('/admin') ? route.fulfill({ status: 204 }) : route.fulfill({ json: {} })
  })
  await page.route('**/bookings/**', route => { dashboard++; return route.fulfill({ status: 401 }) })
  await page.route('**/admin/session/login', route => route.fulfill({ status: 401 }))
  await page.goto('http://127.0.0.1:4173/admin')
  const signIn = page.getByRole('heading', { name: 'Admin sign in' })
  await expect(signIn).toBeVisible()
  await page.reload()
  await expect(signIn).toBeVisible()
  expect(checks).toBe(0)
  await page.getByLabel('Username').fill('fixture-admin')
  await page.getByLabel('Password').fill('fixture-only')
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('alert')).toHaveText('Invalid admin username or password.')
  await page.goto('http://127.0.0.1:4173/admin/bookings')
  await expect(signIn).toBeVisible()
  expect(checks).toBeGreaterThan(0)
  expect(dashboard).toBe(0)
})

test('route planner contrast and card arrows use the brand palette', async ({ page }) => {
  await page.goto('http://127.0.0.1:4173/routes')
  const planner = page.locator('#all-routes')
  const arrows = page.locator('section[aria-labelledby="popular-routes-heading"] article a')
  await expect(arrows.first()).toBeVisible()
  await expect(planner).toHaveCSS('background-color', 'rgb(248, 250, 252)')
  await expect(page.locator('#all-routes-heading')).toHaveCSS('color', 'rgb(2, 36, 72)')
  for (const arrow of await arrows.all()) {
    await arrow.hover()
    await expect(arrow).toHaveCSS('background-color', 'rgb(30, 58, 95)')
    await expect(arrow).toHaveCSS('color', 'rgb(255, 255, 255)')
  }
})

test('Marmaris airport guide keeps transport advice and transfer links after React loads', async ({ page }) => {
  const title = 'Dalaman Airport to Marmaris: Bus, Taxi or Private Transfer'
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('http://127.0.0.1:4173/guides/dalaman-airport-to-marmaris')
  const article = page.locator('main:not([data-prerender-fallback]) article').filter({ has: page.locator('h1') })
  await expect(article.locator('h1')).toHaveText(title)
  await expect(page).toHaveTitle(title + ' | DalamanWay')
  await expect(article).toContainText('MUTTAŞ route 48-26')
  await expect(article).toContainText('Marmaris Otogar → Dalaman Havalimanı')
  await expect(article.locator('a[href="/guides/marmaris-beyond-the-beach"]')).toBeVisible()
  await expect(article.locator('aside a[href="/routes/marmaris"]')).toBeVisible()
  await expect(article.locator('aside a[href="/booking?destination=Marmaris"]')).toBeVisible()
})

test('Marmaris guide article metadata follows the document on client navigation and Back', async ({ page }) => {
  const guidePath = '/guides/dalaman-airport-to-marmaris'
  const guideUrl = 'http://127.0.0.1:4173' + guidePath
  const articleSchema = '<script type="application/ld+json" data-prerender-path="' + guidePath +
    '">{"@type":"Article","headline":"Dalaman Airport to Marmaris"}</script>'
  // Preview builds intentionally emit no JSON-LD. Supply the production page's
  // marked script in the initial response while keeping the real React bundle.
  await page.route(guideUrl, async route => {
    const response = await route.fetch()
    const html = await response.text()
    await route.fulfill({ response, body: html.replace('</head>', articleSchema + '</head>') })
  })

  await page.goto(guideUrl)
  const schema = page.locator('head script[data-prerender-path="' + guidePath + '"]')
  await expect(schema).toHaveCount(1)
  const openGraphType = page.locator('meta[property="og:type"]')
  await expect(openGraphType).toHaveAttribute('content', 'article')
  await page.locator('main:not([data-prerender-fallback]) aside a[href="/routes/marmaris"]').click()
  await expect(page).toHaveURL(/\/routes\/marmaris$/)
  await expect(page).toHaveTitle('Dalaman Airport to Marmaris Private Transfer | DalamanWay')
  await expect(schema).toHaveCount(0)
  await expect(openGraphType).toHaveAttribute('content', 'website')

  await page.goBack()
  await expect(page).toHaveURL(guideUrl)
  await expect(schema).toHaveCount(1)
  await expect(openGraphType).toHaveAttribute('content', 'article')
})

test('a completed booking stays out of review when its receipt reaches the expiry boundary', async ({ page }) => {
  await page.addInitScript(() => {
    const flowId = '180e9fcf-909d-440f-ba53-64f8bcd5a90b'
    const now = Date.now()
    const expired = sessionStorage.getItem('fixtureReceiptExpired') === '1'
    sessionStorage.setItem('completedBookingFlow:' + flowId, '1')
    sessionStorage.setItem('lastBookingReceipt', JSON.stringify({
      id: 905, reference: 'END0123', status: 'CONFIRMED', flowId,
      savedAt: now - 24 * 60 * 60 * 1000, customerName: 'Fixture Passenger',
      pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris', schedule: '2035-06-10 12:00',
    }))
    history.replaceState({ ...history.state, usr: { bookingFlowId: flowId } }, '')
    let receiptReads = 0
    const getItem = Storage.prototype.getItem
    Storage.prototype.getItem = function (key) {
      if (this === sessionStorage && key === 'lastBookingReceipt') receiptReads += 1
      return getItem.call(this, key)
    }
    Date.now = () => now + (receiptReads > 0 || expired ? 1 : 0)
  })

  await page.goto('http://127.0.0.1:4173/booking/confirmation')
  await expect(page.getByText('END0123', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Review Your Booking' })).toHaveCount(0)

  await page.evaluate(() => sessionStorage.setItem('fixtureReceiptExpired', '1'))
  await page.reload()
  await expect(page).toHaveURL(/\/booking\/lookup$/)
  await expect(page.getByText('END0123', { exact: true })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: 'Review Your Booking' })).toHaveCount(0)
})

test('mobile paid landing shows the selected vehicle total before dates and preserves a large party', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.goto('http://127.0.0.1:4173/booking?destination=Icmeler(Any%20Hotel)')
  const preview = page.locator('[data-transfer-preview]')
  await expect(preview).toContainText('Icmeler(Any Hotel)')
  await expect(preview).toContainText('£44.50')
  await expect(preview).toContainText('No deposit')
  await expect(preview.getByRole('link')).toHaveAttribute('href', '/booking-policy')
  await expect(page.getByLabel(/Pickup Date/)).toHaveValue('')
  await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
  await expect(preview).toContainText('£89.00')
  const vehicle = name => page.getByRole('button').filter({ has: page.getByRole('heading', { name, exact: true }) })
  await expect(vehicle('Standard Sprinter 1–9')).not.toBeVisible()
  await page.getByRole('button', { name: 'Compare vehicles' }).click()
  await vehicle('Standard Sprinter 1–9').click()
  for (let i = 0; i < 5; i++) await page.getByRole('button', { name: 'Increase Passengers' }).click()
  await vehicle('Standard Vito').click()
  const warning = page.locator('#vehicle-capacity-warning')
  await expect(warning).toBeVisible()
  await expect(page.getByLabel('Passengers', { exact: true })).toHaveValue('6')
  await page.getByRole('button', { name: 'Next: Passenger Details' }).click()
  await expect(warning).toBeFocused()
  await vehicle('Standard Sprinter 1–9').click()
  await expect(warning).toHaveCount(0)
  await expect(page.getByLabel('Passengers', { exact: true })).toHaveValue('6')
  await expect(page.locator('aside')).toContainText('Standard Sprinter 1–9')
  await expect(preview).not.toContainText('Standard Sprinter 1–9')
  await expect(preview.locator('[data-selected-fare]')).toHaveCount(1)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('current DW logo renders across public navigation and booking footers', async ({ page }) => {
  for (const [width, path] of [[320, '/'], [390, '/tr'], [1024, '/de/routes/marmaris'], [1280, '/ru/routes/marmaris'], [1440, '/booking']]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('http://127.0.0.1:4173' + path)
    const logo = page.locator('header img[src*="dalamanway-logo"]').first()
    await expect(logo).toBeVisible()
    await expect(logo).toHaveAttribute('src', '/dalamanway-logo.svg?v=dw-307c59f2')
    const bounds = await logo.evaluate(async img => {
      await img.decode()
      const box = img.getBoundingClientRect()
      const controls = img.closest('header').querySelector('select').getBoundingClientRect()
      return { width: box.width, left: box.left, right: box.right, controls: controls.left }
    })
    expect(bounds.width).toBeGreaterThan(80)
    expect(bounds.left).toBeGreaterThanOrEqual(0)
    expect(bounds.right).toBeLessThanOrEqual(bounds.controls)
    if (path === '/' || path === '/booking') {
      const footer = page.locator('footer img[src*="dalamanway-logo"]').first()
      const name = path === '/' ? 'dalamanway-logo-light' : 'dalamanway-logo'
      await expect(footer).toHaveAttribute('src', '/' + name + '.svg?v=dw-307c59f2')
      await footer.evaluate(img => img.decode())
    }
  }
})

test('only the selected partner gets a new access key and revocation hides it', async ({ page }) => {
  await adminFixture(page)
  const actions = []
  let releaseIssue
  const key = 'DW-' + 'P'.repeat(43)
  const totals = { outstanding: 0, credit: 0, bookings: 0, eligible_bookings: 0, earned: 0, pending: 0,
    bonus: 0, paid: 0, balance: 0, net_revenue: 0, contribution: 0, unknown_costs: 0 }
  await page.route(/\/admin\/(partners|partner-program)(?:\/|\?|$)/, async route => {
    const req = route.request()
    if (req.isNavigationRequest()) return route.fallback()
    const path = new URL(req.url()).pathname
    if (path === '/admin/partners') return route.fulfill({ json: [{ id: 41, name: 'Test host', active: true, archived: false, version: 0 }] })
    if (path.endsWith('/summary')) return route.fulfill({ json: { ...totals, partner_overview: [] } })
    if (path.endsWith('/access')) {
      expect(path).toBe('/admin/partner-program/41/access')
      expect(req.method()).toBe('POST')
      expect(req.headers()['x-admin-request']).toBe('1')
      const action = req.postDataJSON().action
      actions.push(action)
      if (actions.length === 3 && action === 'ISSUE') await new Promise(resolve => { releaseIssue = resolve })
      return route.fulfill({ json: { key: action === 'ISSUE' ? key : null } })
    }
    return route.fulfill({ json: { totals, bookings: [], payments: [], bonuses: [], events: [], reports: [], legacy: [] } })
  })
  await page.getByRole('navigation', { name: 'Admin navigation' }).getByRole('link', { name: 'Partners', exact: true }).click()
  await page.getByRole('button', { name: 'View partner' }).click()
  await page.getByText('Partner portal access', { exact: true }).click()
  page.once('dialog', dialog => dialog.dismiss())
  await page.getByRole('button', { name: 'Generate new key' }).click()
  expect(actions).toEqual([])
  page.on('dialog', dialog => dialog.accept())
  await page.getByRole('button', { name: 'Generate new key' }).click()
  await expect(page.getByText(key)).toBeVisible()
  expect(await page.evaluate(() => JSON.stringify([localStorage,sessionStorage]))).not.toContain(key)
  await page.getByRole('button', { name: 'Revoke access' }).click()
  await expect(page.getByText('Portal access revoked.')).toBeVisible()
  await expect(page.getByText(key)).toHaveCount(0)
  expect(actions).toEqual(['ISSUE', 'REVOKE'])
  // A response arriving after the access panel was closed must not reveal a new key.
  await page.getByRole('button', { name: 'Generate new key' }).click()
  await expect.poll(() => typeof releaseIssue).toBe('function')
  const summary = page.getByText('Partner portal access', { exact: true })
  await summary.click()
  await expect(summary.locator('..')).not.toHaveAttribute('open', '')
  await summary.click()
  await expect(summary.locator('..')).toHaveAttribute('open', '')
  releaseIssue()
  await expect(page.getByRole('button', { name: 'Generate new key' })).toBeEnabled()
  await expect(page.getByText(key)).toHaveCount(0)
  expect(actions).toEqual(['ISSUE', 'REVOKE', 'ISSUE'])
})

test('driver assignment records the agreed TL fee and displays the converted margin', async ({page}) => {
  await adminFixture(page)
  const leg = { id: 901, leg: 'outbound', local_pickup: '2027-01-05 10:30:00', stage: 'Assigned',
    status: 'CONFIRMED', driver: 'Fixture driver', phone: '123', plate: 'Test', revision: 1, cost: null }
  const writes = []
  await page.route('**/bookings/dispatch/901', route => route.fulfill({ json: [leg] }))
  await page.route('**/bookings/dispatch/901/outbound', route => {
    const body = route.request().postDataJSON()
    writes.push(body)
    leg.cost = body.cost
    leg.revision++
    return route.fulfill({json: {warning: ''}})
  })
  await page.getByRole('region', {name:'Latest bookings'}).getByRole('link', {name:/#901.*Menu test passenger/}).click()
  const fee = page.getByRole('group', {name:'Agreed driver fee'})
  await fee.getByLabel('Fee currency').selectOption('TRY')
  await fee.getByLabel('Fee for this journey').fill('2250')
  await fee.getByLabel('TL per £1').fill('60')
  await expect(fee).toContainText('£12.50')
  await fee.screenshot({path:'test-results/fixture/driver-fee.png', animations:'disabled'})
  await page.getByRole('button', {name:'Save assignment'}).click()
  await expect.poll(() => writes.length).toBe(1)
  expect(writes[0].cost).toEqual({minor:225000, currency:'TRY', tryPerGbp:'60'})
  await expect(fee.getByLabel('Fee for this journey')).toHaveValue('2250.00')
})

test('receipts remain separate for both directions and require explicit confirmation on mobile', async ({page}) => {
  await adminFixture(page)
  const rows = ['outbound','return'].map((leg,index) => ({
    bookingId:901, leg, pickup:index ? 'Marmaris' : 'Dalaman Airport', destination:index ? 'Dalaman Airport' : 'Marmaris',
    pickupTime:index ? '2026-12-08T15:00' : '2026-12-01T10:00',
    driver:index ? 'Demo B' : 'Demo A', phone:'', plate:'', farePence:5000,
    cost:index ? {minor:216000,currency:'TRY',tryPerGbp:'60'} : {minor:3750,currency:'GBP',tryPerGbp:null},
    amountPence:index ? 1400 : 1250, review:false,
    revision:0, dispatchRevision:1, receivedAt:null,
  }))
  const writes = []
  await page.route('**/bookings/dispatch/receipts', route => route.fulfill({json:rows}))
  await page.route('**/bookings/dispatch/receipts/901/outbound', route => {
    writes.push(route.request().postDataJSON())
    rows[0].receivedAt='2026-12-01T12:00:00Z'
    rows[0].revision++
    return route.fulfill({status:204})
  })
  await page.getByRole('link', { name:'Driver receipts', exact:true }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByText('£26.50', {exact:true}).first()).toBeVisible()
  await page.setViewportSize({width:1480,height:1000})
  await page.getByLabel('Admin language').selectOption('tr')
  await expect(page.getByRole('heading', {name:'Şoför tahsilatları'})).toBeVisible()
  await expect(page.getByText('Şoförden para alınmadı', {exact:true})).toHaveCount(2)
  await expect(page.getByRole('region', {name:'Gelir ve gider dağılımı'})).toContainText('Tahsil edilen')
  await page.screenshot({path:'test-results/fixture/driver-receipts-tr.png', fullPage:true, animations:'disabled'})
  await page.getByLabel('Yönetim paneli dili').selectOption('en')
  await page.setViewportSize({width:360,height:800})
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  const mark = page.getByRole('button', {name:'Mark as received'})
  page.once('dialog', d => d.dismiss())
  await mark.first().click()
  expect(writes).toHaveLength(0)
  page.once('dialog', d => d.accept())
  await mark.first().click()
  await expect(mark).toHaveCount(1)
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('article')).toContainText('Demo B')
  expect(writes).toHaveLength(1)
  expect(writes[0]).toMatchObject({received:true, revision:0, farePence:5000, dispatchRevision:1})
  await page.getByRole('button', {name:/Money received/}).click()
  await expect(page.getByRole('article')).toContainText('Demo A')
  await expect(mark).toHaveCount(0)
  const sources = page.getByRole('region', {name:'Income and costs'})
  const collected = sources.getByRole('listitem').filter({hasText:'Demo A'})
  await expect(collected).toContainText('Money received£12.50')
  await expect(collected).toContainText('Awaiting driver payment£0.00')
  await expect(sources.getByRole('listitem').filter({hasText:'Demo B'})).toContainText('Awaiting driver payment£14.00')
  await sources.getByRole('button', {name:'By route'}).click()
  const route = sources.getByRole('listitem').filter({hasText:'Dalaman Airport → Marmaris'})
  await expect(route).toContainText('Money received£12.50')
  await expect(route).toContainText('Total fares£50.00')
  await expect(route).toContainText('Driver cost£37.50')
  await expect(route).toContainText('Transfer margin£12.50')
  await page.getByPlaceholder('Driver, plate, route or booking number').fill('Demo B')
  await expect(sources.getByRole('listitem')).toHaveCount(1)
  await expect(sources).toContainText('Money received£0.00')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})
