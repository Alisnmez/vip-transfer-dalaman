import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'

const site = 'https://dw-test-web-test.up.railway.app'
const api = site + '/api'
const destination = 'Marmaris(Any Hotel)'
const fleetIds = ['vip-minivan', 'premium-vip-minivan', 'maybach', 'minibus', 'minibus-long', 'vip-minibus', 'vip-minibus-long']
const money = value => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value)

test.skip(process.env.DW_REAL_STAGING !== '1', 'Explicit TEST-only deployed read-only check')
test('Railway TEST keeps all three catalogues isolated and rejects unknown or duplicate airport codes', async ({ request }) => {
  const robots = await request.get(site + '/robots.txt')
  expect(robots.status()).toBe(200)
  expect(await robots.text()).toMatch(/^Disallow: \/$/m)
  const prices = await request.get(api + '/route-prices?origin=DLM', { timeout: 60000 })
  expect(prices.status()).toBe(200)
  expect(await prices.json()).toHaveLength(531)
  for (const code of ['AYT', 'BJV']) {
    const response = await request.get(api + '/route-prices?origin=' + code)
    expect(response.status()).toBe(200)
    const rows = await response.json()
    expect(rows).toHaveLength(16 * fleetIds.length)
    for (const town of new Set(rows.map(r => r.destination))) {
      const fares = Object.fromEntries(rows.filter(r => r.destination === town).map(r => [r.vehicleId, r.tariffOneWay]))
      expect(Object.keys(fares).sort()).toEqual([...fleetIds].sort())
      for (const [lower, higher] of [
        ['vip-minivan', 'premium-vip-minivan'], ['premium-vip-minivan', 'maybach'],
        ['vip-minivan', 'minibus'], ['minibus', 'minibus-long'], ['minibus', 'vip-minibus'],
        ['minibus-long', 'vip-minibus-long'], ['vip-minibus', 'vip-minibus-long'],
      ]) {
        expect(fares[higher], code + ' / ' + town + ' / ' + higher).toBeGreaterThan(fares[lower])
      }
    }
    expect(rows.every(p => p.origin === code && p.oneWay > 0 && p.roundTrip > 0)).toBe(true)
    expect(new Set(rows.map(p => p.destination)).size).toBe(16)
    const fixture = JSON.parse(await readFile(new URL('../../src/main/resources/regional-test-prices.json', import.meta.url), 'utf8'))
    for (const row of rows) {
      const source = fixture[code][row.destination][row.vehicleId]
      expect(row.tariffOneWay).toBe(Math.ceil(source * 2) / 2)
      expect(row.tariffRoundTrip).toBe(row.tariffOneWay * 2)
      for (const amount of [row.oneWay, row.roundTrip]) expect(Number.isInteger(amount * 2)).toBe(true)
    }
  }
  for (const query of ['origin=XYZ', 'origin=', 'origin=AYT&origin=BJV', 'origin=DLM&origin=AYT', 'origin=BJV&origin=DLM']) {
    const unsupported = await request.get(api + '/route-prices?' + query)
    expect(unsupported.status()).toBe(400)
  }
})

for (const width of [1280, 390]) {
  test('real TEST fares, review quote and admin access boundary at ' + width, async ({ page, request }, info) => {
    test.setTimeout(120000)
    await page.setViewportSize({ width, height: 900 })
    // No fixture responses, no admin writes, no real reservation submission.
    const catalogue = await request.get(api + '/route-prices', { timeout: 60000 })
    expect(catalogue.ok()).toBeTruthy()
    const rows = await catalogue.json()
    expect(rows).toHaveLength(531)
    const selected = rows.find(row => row.destination === destination && row.vehicleId === 'vip-minivan')
    expect(selected).toBeTruthy()
    expect(selected.tariffRoundTrip).toBeCloseTo(selected.tariffOneWay * 2, 2)
    const minimum = Math.min(...rows.filter(row => row.destination === destination && fleetIds.includes(row.vehicleId)).map(row => row.oneWay))
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    await page.addInitScript(() => localStorage.setItem('dalamanway-language', 'en'))
    const shot = async name => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
      await page.screenshot({ path: info.outputPath(name + '-' + width + '.png'), fullPage: true })
    }
    await page.goto(site + '/')
    const reject = page.getByRole('button', { name: 'Reject', exact: true })
    if (await reject.isVisible()) await reject.click()
    await shot('home')
    await page.goto(site + '/routes/marmaris')
    await expect(page.locator('#route-starting-fare')).toContainText(money(minimum), { timeout: 30000 })
    await shot('marmaris')
    await page.goto(site + '/routes')
    await page.getByLabel('Vehicle', { exact: true }).selectOption('vip-minivan')
    await page.getByPlaceholder('Search destinations', { exact: true }).fill('Marmaris(Any Hotel)')
    await expect(page.getByText('Current price: ' + money(selected.oneWay), { exact: true }).last()).toBeVisible({ timeout: 30000 })
    await page.getByLabel('Journey type', { exact: true }).selectOption('round-trip')
    await expect(page.getByText('Current price: ' + money(selected.roundTrip), { exact: true }).last()).toBeVisible()
    await shot('route-prices')
    await page.goto(site + '/booking')
    await page.getByLabel('Destination', { exact: true }).selectOption(destination)
    const card = page.getByRole('button').filter({ has: page.getByRole('heading', { name: 'Standard Vito', exact: true }) })
    await card.click()
    await expect(card.getByText('Current price: ' + money(selected.oneWay), { exact: true })).toBeVisible({ timeout: 30000 })
    await expect(card.locator('[data-vehicle-feature]')).toHaveCount(6)
    await expect(card.locator('[data-booking-amenities]')).toContainText('Free Wi-Fi')
    const exterior = card.locator('.h-56 > img[src$="-exterior.webp"]')
    await expect(exterior).toHaveCSS('object-fit', 'cover')
    await page.mouse.move(1, 1)
    expect(await exterior.evaluate(img => {
      const button = img.closest('button')
      return Math.abs(img.clientWidth - button.clientWidth) <= 1
        && Math.abs(img.clientHeight - 14 * parseFloat(getComputedStyle(document.documentElement).fontSize)) <= 1
    })).toBe(true)
    await expect(page.locator('[data-vehicle-views]')).toHaveCount(0)
    await expect(page.locator('[data-transfer-preview] button, [data-quick-fares], [data-quick-vehicle]')).toHaveCount(0)
    const tomorrow = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + 86400000))
    await page.getByLabel(/Pickup Date/).fill(tomorrow)
    await page.getByLabel(/Pickup Time/).fill('15:30')
    await shot('booking')
    // The deployed site can still be on the previous build while this job starts.
    await page.getByRole('button', { name: 'Next: Passenger Details' })
      .or(page.getByRole('link', { name: 'Next: Passenger Details' })).click()
    await page.getByLabel(/First Name/).fill('Test')
    await page.getByLabel(/Last Name/).fill('Passenger')
    await page.getByLabel('Country dialing code').selectOption('+44')
    await page.getByPlaceholder('Phone number', { exact: true }).fill('07700 900123')
    await page.getByLabel(/Email Address/).fill('qa@example.invalid')
    await page.getByLabel(/Country of Residence/).selectOption('United Kingdom')
    await page.getByPlaceholder('e.g. Green Nature Diamond Hotel, Siteler, Marmaris', { exact: true }).fill('Example Hotel, Marmaris')
    const quotePromise = page.waitForResponse(res => res.url().startsWith(api + '/campaigns/quote?') && res.ok(), { timeout: 30000 })
    await page.getByRole('button', { name: 'Continue to Confirmation' }).click()
    await expect(page.getByRole('heading', { name: 'Review Your Booking' })).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('bookingPassengerInfo')).phoneNumber)).toBe('+447700900123')
    const quote = await (await quotePromise).json()
    expect(quote.total).toBeGreaterThan(0)
    await expect(page.getByText('Current price: ' + money(quote.total), { exact: true }).last()).toBeVisible()
    await expect(page.getByText('Total to pay', { exact: true })).toBeVisible()
    await shot('review-before-submit')
    // Use a deliberately nonexistent QA code; this is a GET-only check and never consumes coupons.
    await page.getByLabel('Coupon code').fill('DW_QA_NONEXISTENT_7F91C6E2')
    const rejectedQuote = page.waitForResponse(res => res.url().startsWith(api + '/campaigns/quote?') && new URL(res.url()).searchParams.get('coupon') === 'DW_QA_NONEXISTENT_7F91C6E2', { timeout: 30000 })
    await page.getByRole('button', { name: 'Apply coupon' }).click()
    expect((await rejectedQuote).status()).toBe(400)
    await expect(page.getByRole('alert').filter({ hasText: 'Invalid coupon code.' })).toBeVisible()
    await expect(page.getByText('Current fare without coupon', { exact: true })).toBeVisible()
    await expect(page.getByText('Current price: ' + money(quote.total), { exact: true }).last()).toBeVisible()
    await page.getByRole('checkbox').check()
    await expect(page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true })).toBeDisabled()
    await shot('invalid-coupon')
    await page.getByRole('button', { name: 'Remove coupon' }).click()
    await expect(page.getByText('Total to pay', { exact: true })).toBeVisible()
    await expect(page.getByText('Current price: ' + money(quote.total), { exact: true }).last()).toBeVisible()
    await shot('coupon-removed')
    await page.goto(site + '/admin/route-prices')
    await expect(page.getByRole('heading', { name: 'Admin sign in' })).toBeVisible({ timeout: 30000 })
    for (const endpoint of ['/route-prices/history', '/admin/pricing-offers']) {
      const denied = await request.get(api + endpoint)
      expect([401, 403]).toContain(denied.status())
    }
    expect(errors).toEqual([])
  })
}

test('deployed Dalaman SEO pages stay outside the index on TEST', async ({ request, page }) => {
  test.setTimeout(210000)
  const guidePath = '/guides/dalaman-airport-to-marmaris'
  const title = 'Dalaman Airport to Marmaris: Bus, Taxi or Private Transfer'
  const testHost = site
  await expect.poll(async () => {
    const response = await request.get(testHost + '/routes/kas', { timeout: 15000 })
    return response.ok() && (await response.text()).includes('destination=Kas"')
  }, { intervals: [3000, 5000, 10000], timeout: 120000 }).toBe(true)
  for (const host of [testHost, 'https://vip-transfer-dalaman-test.onrender.com']) {
    const map = await request.get(host + '/sitemap.xml')
    expect(map.status()).toBe(200)
    expect(await map.text()).toContain('<urlset')
    expect(await map.text()).not.toContain('<loc>')
    const robots = await request.get(host + '/robots.txt')
    expect(await robots.text()).toMatch(/^Disallow: \/$/m)
  }
  for (const path of [guidePath, '/routes/marmaris', '/routes/fethiye', '/routes/oludeniz', '/routes/kalkan', '/routes/kas', '/de/routes/kas', '/ru/routes/kas']) {
    const response = await request.get(testHost + path)
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toContain('name="robots" content="noindex,nofollow"')
    expect(html).not.toContain('rel="canonical"')
    expect(html).not.toContain('rel="alternate"')
    expect(html.match(/<h1(?:\s|>)/g)).toHaveLength(1)
    const type = path === guidePath ? 'article' : 'website'
    expect(html).toContain('<meta property="og:type" content="' + type + '"')
    if (path === guidePath) expect(html).toContain('MUTTAŞ route 48-26')
  }
  await page.goto(testHost + guidePath, { waitUntil: 'domcontentloaded' })
  await expect(page.locator('main:not([data-prerender-fallback]) article h1')).toHaveText(title)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0)
  await expect(page.locator('link[rel="icon"]')).toHaveAttribute('href', '/favicon.png')
  const openGraphType = page.locator('meta[property="og:type"]')
  await expect(openGraphType).toHaveAttribute('content', 'article')
  await page.locator('main:not([data-prerender-fallback]) article aside a[href="/routes/marmaris"]').click()
  await expect(page).toHaveURL(/\/routes\/marmaris$/)
  await expect(openGraphType).toHaveAttribute('content', 'website')
  await page.goBack()
  await expect(page).toHaveURL(testHost + guidePath)
  await expect(openGraphType).toHaveAttribute('content', 'article')
})

test('Railway mobile route details, contextual links and actual per-vehicle fare', async ({ request, page }) => {
  test.setTimeout(120000)
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.setViewportSize({ width: 390, height: 844 })
  const response = await request.get(api + '/route-prices?origin=DLM')
  expect(response.status()).toBe(200)
  const rows = await response.json()
  for (const [slug, key] of [['kalkan', 'Kalkan'], ['kas', 'Kas'], ['marmaris', destination], ['fethiye', 'Fethiye City Center(Any Hotel)'], ['oludeniz', 'Oludeniz(Any Hotel)']]) {
    const row = rows.find(item => item.destination === key && item.vehicleId === 'vip-minivan')
    expect(row.oneWay).toBeGreaterThan(0)
    await page.goto(site + '/routes/' + slug, { waitUntil: 'domcontentloaded' })
    await expect(page.locator('[data-fare-example]')).toContainText(money(row.oneWay / 4), { timeout: 20000 })
    await expect(page.locator('main h1')).toHaveCount(1)
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
    await expect(page.locator('link[rel="canonical"],link[rel="alternate"][hreflang]')).toHaveCount(0)
    await expect(page.locator('[data-route-landing-hero] a')).toHaveAttribute('href', '/booking?destination=' + encodeURIComponent(key))
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true)
    if (slug === 'kas' || slug === 'kalkan') {
      await page.locator('[data-route-landing-hero] a').click()
      await expect(page.getByLabel('Destination', { exact: true })).toHaveValue(key)
    }
  }
  for (const [source, links] of [['faq', ['booking-policy', 'services']], ['contact', ['partners']], ['services', ['faq', 'reviews']], ['routes', ['routes/kas']]]) {
    const raw = await request.get(site + '/' + source)
    const html = await raw.text()
    await page.goto(site + '/' + source, { waitUntil: 'domcontentloaded' })
    for (const path of links) {
      expect(html).toContain('href="/' + path + '"')
      await expect(page.locator('main:not([data-prerender-fallback]) a[href="/' + path + '"]').first()).toBeVisible()
    }
  }
})

test('Railway TEST shows a saved receipt without consulting current fares', async ({ page }) => {
  const calls = []
  page.on('request', request => {
    const url = new URL(request.url())
    if (url.origin === site && /\/(?:route-prices|campaigns\/quote|bookings)$/.test(url.pathname)) {
      calls.push(request.method() + ' ' + url.pathname)
    }
  })
  // Browser-only fixture. No booking is created or fetched from the API.
  await page.addInitScript(() => {
    sessionStorage.setItem('lastBookingReceipt', JSON.stringify({
      id: 905, reference: 'OLD0123', status: 'CONFIRMED', savedAt: Date.now(),
      customerName: 'Fixture Passenger', pickUpLocation: 'Dalaman Airport',
      dropOffLocation: 'Marmaris', schedule: '2035-06-10 12:00',
    }))
  })
  await page.goto(site + '/booking/confirmation')
  await expect(page.getByRole('heading', { name: 'Your Transfer Booking Is Confirmed!', exact: true })).toBeVisible()
  await expect(page.getByText('OLD0123', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'CONFIRM BOOKING', exact: true })).toHaveCount(0)
  expect(calls).toEqual([])
})

test('UK landing journey links the right resort and carries a live fare into the first step', async ({ request, page }) => {
  test.setTimeout(180000)
  await expect.poll(async () => {
    const response = await request.get(site + '/routes/marmaris', { timeout: 20000 })
    return response.ok() && (await response.text()).includes('href="/routes/icmeler"')
  }, { intervals: [3000, 8000, 12000], timeout: 110000 }).toBe(true)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => {
    localStorage.setItem('vip-analytics-consent', 'denied')
    localStorage.setItem('dalamanway-language', 'en')
  })
  const catalogue = await request.get(api + '/route-prices')
  const rows = await catalogue.json()
  for (const [slug, name] of [['icmeler', 'Icmeler(Any Hotel)'], ['marmaris', destination], ['fethiye', 'Fethiye City Center(Any Hotel)'], ['oludeniz', 'Oludeniz(Any Hotel)']]) {
    const price = rows.find(row => row.destination === name && row.vehicleId === 'vip-minivan')
    expect(price.oneWay).toBeGreaterThan(0)
    await page.goto(site + '/routes/' + slug)
    await expect(page.locator('main table').first()).toContainText(money(price.roundTrip), { timeout: 20000 })
    await page.locator('[data-route-landing-hero] a').first().click()
    await expect(page.locator('#booking-destination')).toHaveValue(name)
    const preview = page.locator('[data-transfer-preview]')
    await expect(preview).toContainText(money(price.oneWay), { timeout: 20000 })
    await expect(preview).toContainText('No deposit')
    await expect(page.getByLabel(/Pickup Date/)).toHaveValue('')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('Railway serves the original DW search mark at small circular sizes', async ({ page, request }) => {
  test.setTimeout(150000)
  const expected = await readFile(new URL('../public/favicon.png', import.meta.url))
  // The TEST deployment and browser suite start in parallel.
  await expect.poll(async () => {
    const response = await request.get(site + '/favicon.png')
    return response.ok() && response.headers()['content-type']?.startsWith('image/png') &&
      (await response.body()).equals(expected)
  }, { timeout: 100000, intervals: [3000, 6000] }).toBe(true)
  await page.goto(site + '/')
  const icon = page.locator('link[rel~="icon"]')
  await expect(icon).toHaveCount(1)
  await expect(icon).toHaveAttribute('href', '/favicon.png')
  await expect(icon).toHaveAttribute('sizes', '1024x1024')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  const results = await page.evaluate(async () => {
    const img = new Image()
    img.src = document.querySelector('link[rel~="icon"]').href
    await img.decode()
    const samples = [16, 20, 24, 32, 48, 64, 96].map(size => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = size
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, size, size)
      const data = ctx.getImageData(0, 0, size, size).data
      let clipped = 0, white = 0, teal = 0
      for (let i = 0; i < size * size; i++) {
        const [r, g, b] = data.subarray(i * 4, i * 4 + 3)
        if (g < 130) continue
        if (r > 170 && b > 170) white++
        if (g - r > 65 && b > 125) teal++
        const x = i % size + 0.5 - size / 2
        const y = Math.floor(i / size) + 0.5 - size / 2
        if (Math.hypot(x, y) > size / 2) clipped++
      }
      return { size, white, teal, clipped }
    })
    return { width: img.naturalWidth, height: img.naturalHeight, samples }
  })
  console.log('DW icon samples', JSON.stringify(results))
  expect([results.width, results.height]).toEqual([1024, 1024])
  for (const sample of results.samples) {
    expect(sample.clipped).toBe(0)
    expect(sample.white).toBeGreaterThan(0)
    expect(sample.teal).toBeGreaterThan(0)
  }
})

for (const width of [390,1280]) {
  test('Railway Turkish preview is read-only, persists and preserves current GBP fare at '+width, async ({page,request}) => {
    test.setTimeout(150000)
    await page.setViewportSize({width,height:900})
    await page.addInitScript(() => localStorage.setItem('vip-analytics-consent','denied'))
    const errors = [], writes = []
    page.on('pageerror', err => errors.push(err.message))
    // Never submit an application, a review or a booking in this deployed check.
    await page.route('**/api/**', route => ['GET','HEAD','OPTIONS'].includes(route.request().method()) ? route.continue() : (writes.push(route.request().method()),route.abort()))
    const result = await request.get(api + '/route-prices?origin=DLM',{timeout:60000})
    expect(result.ok()).toBeTruthy()
    const rows = await result.json()
    expect(rows).toHaveLength(531)
    const minimum = Math.min(...rows.filter(row => row.destination===destination && fleetIds.includes(row.vehicleId)).map(row=>row.oneWay))
    await page.goto(site + '/')
    await page.locator('header').getByRole('combobox').selectOption('tr')
    await expect(page.locator('html')).toHaveAttribute('lang','tr')
    await expect(page.getByRole('heading',{name:'Dalaman Havalimanı Özel Transferleri'})).toBeVisible()
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang','tr')
    const htmlResponse = await request.get(site + '/tr/routes/marmaris', {timeout:60000})
    expect(htmlResponse.ok()).toBeTruthy()
    const firstHtml = await htmlResponse.text()
    expect(firstHtml).toContain('<html lang="tr">')
    expect(firstHtml).toContain('<h1>Dalaman Havalimanı – Marmaris Özel Transfer</h1>')
    expect(firstHtml).toContain('noindex,nofollow')
    expect(firstHtml).not.toMatch(/rel="canonical"|<link rel="alternate"|property="og:url"/)
    await page.goto(site + '/tr/routes/marmaris')
    await expect(page.locator('main h1')).toHaveText('Dalaman Havalimanı – Marmaris Özel Transfer')
    await expect(page.locator('#route-starting-fare')).toContainText(new Intl.NumberFormat('tr-TR',{style:'currency',currency:'GBP'}).format(minimum), {timeout:30000})
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content',/noindex/)
    await expect(page.locator('link[rel=canonical]')).toHaveCount(0)
    await expect(page.locator('link[rel=alternate][hreflang]')).toHaveCount(0)
    await page.locator('[data-route-landing-hero]').getByRole('link',{name:'Transfer rezervasyonu yap'}).click()
    await expect(page.getByRole('combobox',{name:'Varış Noktası',exact:true})).toHaveValue(destination)
    await expect(page.getByRole('combobox',{name:'Varış Noktası',exact:true}).locator('option[value="Marmaris(Any Hotel)"]')).toHaveText('Marmaris (Herhangi bir otel)')
    await page.goto(site + '/guides/dalaman-airport-to-marmaris')
    await expect(page.getByText('Ek kaynaklar',{exact:true})).toBeVisible()
    await page.goto(site + '/vehicles')
    await expect(page.getByText('Talep üzerine çocuk koltuğu',{exact:true}).first()).toBeVisible()
    await page.goto(site + '/booking/lookup')
    await expect(page.locator('main h1')).toHaveText('Rezervasyonumu Yönet')
    expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
    await page.locator('header').getByRole('combobox').selectOption('en')
    await expect(page.locator('html')).toHaveAttribute('lang','en')
    expect(writes).toEqual([])
    expect(errors).toEqual([])
  })
}

test('public support address and cancellation terms match before and after JavaScript on TEST', async ({ request, page }) => {
  test.setTimeout(120000)
  let support = ''
  for (const path of ['/contact', '/booking-policy', '/tr/contact', '/tr/booking-policy']) {
    const lookup = path.startsWith('/tr/') ? '/tr/booking/lookup' : '/booking/lookup'
    const response = await request.get(site + path)
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toContain('name="robots" content="noindex,nofollow"')
    expect(html).toContain(`href="${lookup}"`)
    const email = html.match(/href="mailto:([^"]+)"/)?.[1]
    expect(email).toBeTruthy()
    if (!support) support = email
    expect(email).toBe(support)
    if (path === '/booking-policy') {
      expect(html).toContain('at least 24 hours before the affected pickup')
      expect(html).toContain('No online payment. Pay the driver in cash')
    }
    if (path === '/tr/booking-policy') {
      expect(html).toContain('24 saat')
      expect(html).toMatch(/nakit/i)
    }
    await page.goto(site + path)
    await expect(page.locator('[data-prerender-fallback]')).toHaveCount(0)
    await expect(page.locator('main a[href="mailto:' + support + '"]').first()).toBeVisible()
    await expect(page.locator(`main a[href="${lookup}"]`).first()).toBeVisible()
  }
})


test('Railway homepage keeps one branded title, description and visible contact on return', async ({ request, page }) => {
  const response = await request.get(site + '/')
  expect(response.status()).toBe(200)
  const html = await response.text()
  const title = 'Private Dalaman Airport Transfers | DalamanWay'
  const description = html.match(/<meta name="description" content="([^"]+)"/)?.[1]
  expect(description).toContain('GBP')
  expect(html).toContain(`<title>${title}</title>`)
  expect(html).toContain(`property="og:title" content="${title}"`)
  expect(html).toContain(`property="og:description" content="${description}"`)
  expect(html).toContain('noindex,nofollow')
  const email = html.match(/href="mailto:([^"]+)"/)?.[1]
  expect(email).toBeTruthy()
  const verify = async () => {
    await expect(page.locator('[data-prerender-fallback]')).toHaveCount(0)
    await expect(page).toHaveTitle(title)
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', description)
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', title)
    await expect(page.locator('meta[property="og:description"]')).toHaveAttribute('content', description)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    await expect(page.locator(`a[href="mailto:${email}"]`).first()).toBeVisible()
  }
  await page.goto(site + '/')
  await verify()
  await page.locator('a[href="/routes/marmaris"]:visible').first().click()
  await expect(page).toHaveURL(/\/routes\/marmaris$/)
  await page.goBack()
  await verify()
})

test('all Turkish pages serve Turkish HTML and React without indexing or writes on Railway', async ({ request, page }) => {
  test.setTimeout(180000)
  const { turkishPublicPaths } = await import('../src/shared/localization/turkishPages.ts')
  const { turkishPath } = await import('../src/shared/localization/turkishPreview.ts')
  const { localizedRouteCopy } = await import('../src/shared/localization/route-locales.ts')
  const paths = [...turkishPublicPaths.map(turkishPath), ...Object.keys(localizedRouteCopy).map(slug => '/tr/routes/' + slug), '/tr/booking/lookup']
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.route('**/*', route => ['GET','HEAD','OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort())
  for (const path of paths) {
    const response = await request.get(site + path, {timeout: 30000})
    expect(response.status(),path).toBe(200)
    const body = await response.text()
    expect(body,path).toContain('<html lang="tr">')
    expect(body,path).toContain('noindex,nofollow')
    expect(body,path).not.toMatch(/rel="canonical"|<link rel="alternate"|property="og:url"/)
    await page.goto(site + path, {waitUntil:'domcontentloaded'})
    await expect(page.locator('header select'),path).toHaveValue('tr')
    await expect(page.locator('main h1').first(),path).toBeVisible()
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  }
  expect(errors).toEqual([])
  console.log('Turkish staging pages checked:', paths.length)
})

test('Railway shows the same conditional fare wording before and after React in all four languages', async ({ page }) => {
  const { paymentCopy } = await import('../src/shared/localization/paymentCopy.ts')
  await page.setViewportSize({ width: 320, height: 900 })
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.route('**/*', route => {
    const req = route.request()
    return new URL(req.url()).origin === site && ['GET', 'HEAD'].includes(req.method()) ? route.continue() : route.abort()
  })
  for (const locale of ['en', 'de', 'ru', 'tr']) {
    const path = (locale === 'en' ? '' : '/' + locale) + '/routes/marmaris'
    const response = await page.goto(site + path, { waitUntil: 'domcontentloaded' })
    expect(response.status(), path).toBe(200)
    const html = await response.text()
    expect(html, path).toContain(paymentCopy[locale].fixedFare)
    expect(html, path).toContain('noindex,nofollow')
    await expect(page.locator('header select')).toHaveValue(locale)
    await expect(page.locator('#route-payment-terms strong')).toHaveText(paymentCopy[locale].fixedFare)
    await expect(page.locator('#route-starting-fare')).toContainText('£')
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  }
})

test('Railway never initializes analytics even when a visitor grants consent on a campaign landing', async ({ page }) => {
  const unexpected = []
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/*', route => {
    const req = route.request()
    const host = new URL(req.url()).hostname
    if (/googletagmanager|google-analytics|doubleclick/.test(host)) unexpected.push(host)
    return new URL(req.url()).origin === site && ['GET', 'HEAD'].includes(req.method()) ? route.continue() : route.abort()
  })
  const response = await page.goto(site + '/booking?destination=Marmaris&utm_source=google&utm_medium=cpc&gclid=SYNTHETIC_CLICK', { waitUntil: 'domcontentloaded' })
  expect(response.status()).toBe(200)
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/)
  await expect(page.locator('#booking-destination')).toHaveValue(destination)
  await page.getByRole('button', { name: 'Accept analytics', exact: true }).click()
  expect(await page.evaluate(() => localStorage.getItem('vip-analytics-consent'))).toBe('granted')
  await page.reload()
  await expect(page.locator('#booking-destination')).toHaveValue(destination)
  expect(await page.evaluate(() => (window.dataLayer ?? []).length)).toBe(0)
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter(key => key.startsWith('vip-analytics-')))).toEqual([])
  expect(unexpected).toEqual([])
})

test('Railway displays the approved DW assets on small and desktop layouts', async ({ page, request }) => {
  test.setTimeout(120000)
  for (const name of ['dalamanway-logo', 'dalamanway-logo-light', 'dalamanway-mark', 'vip-transfer-logo']) {
    const expected = await readFile(new URL('../public/' + name + '.svg', import.meta.url))
    await expect.poll(async () => {
      const response = await request.get(site + '/' + name + '.svg?v=dw-307c59f2')
      return response.ok() && response.headers()['content-type']?.startsWith('image/svg+xml') &&
        (await response.body()).equals(expected)
    }, { timeout: 90000, intervals: [3000, 6000] }).toBe(true)
  }
  for (const [width, path] of [[320, '/'], [1280, '/tr']]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(site + path)
    for (const [tag, name] of [['header', 'dalamanway-logo'], ['footer', 'dalamanway-logo-light']]) {
      const logo = page.locator(tag + ' img[src="/' + name + '.svg?v=dw-307c59f2"]')
      await expect(logo).toBeVisible()
      await logo.evaluate(img => img.decode())
    }
  }
})

for (const [width, menu] of [[390, 'mobile-navigation'], [1440, 'explore-navigation']]) {
  test('Railway TEST keeps the initial analytics choice out of navigation at ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(site + '/tr')
    await page.getByRole('button', { name: 'Reddet', exact: true }).click()
    await page.reload()
    await page.locator('header button[aria-controls="' + menu + '"]').click()
    await expect(page.locator('#' + menu)).toBeVisible()
    await expect(page.getByRole('button', { name: /Çerez ayarları|Fırsat animasyonunu|Analitiğe izin ver|Reddet/ })).toHaveCount(0)
    expect(await page.evaluate(() => localStorage.getItem('vip-analytics-consent'))).toBe('denied')
  })
}

test('Railway exposes the partner entry page without financial data or a session', async ({ page }) => {
  await page.goto(site + '/tr/partners')
  await page.getByRole('button', { name: 'Reddet', exact: true }).click()
  await page.getByRole('link', { name: 'İş ortağı girişi' }).click()
  await expect(page.getByLabel('Giriş anahtarı')).toHaveAttribute('type', 'password')
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
  await expect(page.getByText('Ödeme geçmişi')).toHaveCount(0)
})

test('TEST partner preview has sample data only and returns to a blank login', async ({ page }) => {
  const calls = []
  page.on('request', req => { if (req.url().includes('/partner-portal/')) calls.push(req.method()) })
  await page.setViewportSize({ width: 390, height: 900 })
  await page.goto(site + '/tr/partners/account?preview=demo')
  await page.getByRole('button', { name: 'Reddet', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'DEMO · Villa Mavi' })).toBeVisible()
  await expect(page.getByText('Ödeme geçmişi', { exact: true })).toBeVisible()
  await expect(page.locator('main')).toContainText('DEMO-MAVI')
  await expect(page.locator('main dt').filter({ hasText: 'Yolcu sayısı' }).first().locator('..').locator('dd')).toHaveText('10')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  await page.getByRole('button', { name: 'Çıkış yap' }).click()
  await expect(page.getByLabel('Giriş anahtarı')).toHaveValue('')
  await expect(page.getByText('DEMO · Villa Mavi')).toHaveCount(0)
  expect(calls).toEqual([])
})

for (const [slug, value] of [['marmaris', destination], ['fethiye', 'Fethiye City Center(Any Hotel)']]) {
  test('mobile German booking, route preselection and language switch ' + slug, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 900 })
    await page.goto(site + '/de/routes/' + slug)
    await page.getByRole('button', { name: 'Ablehnen', exact: true }).click()
    await page.locator('[data-route-landing-hero] a[href*="booking?"]').first().click()
    await expect(page).toHaveURL(url => url.pathname === '/de/booking' && url.searchParams.get('destination') === value)
    await page.reload()
    await expect(page.getByLabel('Ziel', { exact: true })).toHaveValue(value)
    const day = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10)
    await page.getByLabel(/Abholdatum/).first().fill(day)
    await page.getByLabel(/Abholzeit/).first().fill('15:30')
    const card = page.getByRole('button').filter({ has: page.getByRole('heading', { name: 'Standard Vito', exact: true }) })
    await expect(card).toContainText(/£|GBP/, { timeout: 30000 })
    await card.click()
    for (const [lang, path] of [['en','/booking'], ['tr','/tr/booking'], ['de','/de/booking']]) {
      await page.locator('header select').first().selectOption(lang)
      await expect(page).toHaveURL(url => url.pathname === path)
      await expect(page.locator('html')).toHaveAttribute('lang', lang)
      await expect(page.locator('#booking-destination')).toHaveValue(value)
      await expect(page.locator('input[type=date]').first()).toHaveValue(day)
      await expect(page.locator('input[type=time]').first()).toHaveValue('15:30')
    }
    await page.getByRole('button', { name: 'Weiter zu den Fahrgastdaten' }).click()
    await expect(page.getByLabel(/Vorname/).first()).toBeVisible()
    expect(await page.evaluate(() => JSON.parse(sessionStorage.getItem('bookingTransferInfo')).dropOffLocation)).toBe(value)
    const phone = page.locator('#passenger-phone')
    const code = phone.locator('..').locator('select')
    await phone.fill(slug === 'marmaris' ? '+49 (0)151 00000000' : '004915100000000')
    await expect(code).toHaveValue('+49')
    await phone.fill('00447700900982')
    await expect(code).toHaveValue('+44')
    await code.selectOption('+90')
    await phone.fill('+49 151 00000000')
    await expect(code).toHaveValue('+90')
    expect(await page.evaluate(() => (window.dataLayer ?? []).length)).toBe(0)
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

test('Railway mobile Lithuanian and Turkish preserve the route and dates', async ({ page }) => {
  await verifyLithuanianBooking(page, site, 390)
})

test('Torba uses the published half-pound fare in the form, vehicle card, subtotal, total and quote', async ({ page, request }) => {
  test.setTimeout(90000)
  const airport = 'Milas-Bodrum Airport'
  const vehicle = 'vip-minivan'
  const response = await request.get(api + '/route-prices?origin=BJV', { timeout: 60000 })
  expect(response.ok()).toBeTruthy()
  const row = (await response.json()).find(r => r.destination === 'Torba' && r.vehicleId === vehicle)
  expect(row.tariffOneWay).toBe(24.50)
  expect(row.tariffRoundTrip).toBe(49)
  await page.addInitScript(() => {
    localStorage.setItem('vip-analytics-consent', 'denied')
    localStorage.setItem('dalamanway-language', 'en')
  })
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(site + '/booking?origin=BJV&destination=Torba&tripType=one-way&vehicle=' + vehicle)
    await expect(page.locator('#booking-destination')).toHaveValue('Torba')
    for (const [trip, amount] of [['one-way', row.oneWay], ['round-trip', row.roundTrip]]) {
      if (trip === 'round-trip') await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
      await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toHaveText(money(amount))
      await expect(page.locator('#booking-vehicles [data-selected-fare]')).toContainText(money(amount))
      await expect(page.locator('aside').getByText('Subtotal', { exact: true }).locator('..')).toContainText(money(amount))
      await expect(page.locator('aside [data-selected-fare]')).toContainText(money(amount))
      for (const [pickup, destination] of [[airport, 'Torba'], ['Torba', airport]]) {
        const offer = await request.get(api + '/campaigns/quote', { params: { pickup, destination, vehicle, trip, passengers: 1 } })
        expect(offer.ok()).toBeTruthy()
        expect((await offer.json()).total).toBe(amount)
      }
    }
  }
})

test('Railway TEST shows regional prices and keeps route and booking offers consistent', async ({ page, request }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(site + '/tr/routes')
  const search = page.locator('#all-routes input[type=search]')
  await search.fill('Ölü Deniz')
  await expect(page.locator('#all-routes article a[href*="destination=Oludeniz"]')).toHaveCount(1, { timeout: 30000 })
  await search.fill('Bodrum')
  await expect(page.locator('#all-routes article')).toHaveCount(14)
  for (const [code, town, airport, vehicle] of [
    ['AYT', 'Side', 'Antalya Airport', 'premium-vip-minivan'],
    ['BJV', 'Bodrum Town Centre', 'Milas-Bodrum Airport', 'vip-minivan'],
    ['AYT', 'Kalkan', 'Antalya Airport', 'vip-minibus-long'],
    ['BJV', 'Torba', 'Milas-Bodrum Airport', 'minibus'],
    ['BJV', 'Güvercinlik', 'Milas-Bodrum Airport', 'minibus-long'],
  ]) {
    await page.goto(site + '/tr/routes?origin=' + code)
    const preview = page.locator('[data-airport-preview="' + code + '"]')
    await expect(preview.locator('li')).toHaveCount(16, {timeout: 30000})
    await expect(preview).toContainText(code === 'AYT' ? 'Kaş' : 'Bodrum Merkez')
    await expect(preview.locator('[data-vehicle]')).toHaveCount(16 * fleetIds.length)
    const entry = preview.locator('[data-town="' + town + '"] [data-vehicle="' + vehicle + '"]')
    const catalog = await request.get(api + '/route-prices?origin=' + code)
    const row = (await catalog.json()).find(r => r.destination === town && r.vehicleId === vehicle)
    for (const [pickup, destination] of [[airport, town], [town, airport]]) {
      const offer = await request.get(api + '/campaigns/quote', {params: {pickup, destination, vehicle, trip: 'one-way', passengers: 2}})
      expect(offer.status()).toBe(200)
      expect((await offer.json()).total).toBe(row.oneWay)
    }
    await expect(entry).toContainText(/£|GBP/)
    await entry.locator('a').click()
    await expect(page.locator('#booking-pickup')).toHaveValue(airport)
    await expect(page.locator('#booking-destination')).toHaveValue(town)
    await expect(page.locator('#booking-vehicles > button[aria-pressed]')).toHaveCount(fleetIds.length, { timeout: 30000 })
    await expect(page.locator('[data-transfer-preview] [data-selected-fare]')).toContainText(/£|GBP/, {timeout: 30000})
    const amount = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(row.oneWay)
    await expect(page.locator('#booking-vehicles > button[aria-pressed="true"]')).toContainText(amount)
  }
})

test('Railway shows one fare above the form and keeps vehicle selection in the full cards', async ({ page, request }, info) => {
  test.setTimeout(150000)
  const response = await request.get(api + '/route-prices', { timeout: 60000 })
  expect(response.ok()).toBeTruthy()
  const catalogue = await response.json()
  await page.addInitScript(() => localStorage.setItem('dalamanway-language', 'en'))
  await page.route('**/*', route => {
    const req = route.request()
    return new URL(req.url()).origin === site && ['GET', 'HEAD'].includes(req.method()) ? route.continue() : route.abort()
  })
  for (const [width, height] of [[360, 640], [390, 844]]) {
    await page.setViewportSize({ width, height })
    for (const name of [destination, 'Icmeler(Any Hotel)', '']) {
      const slug = name.split('(')[0] || 'empty'
      await page.goto(site + '/booking' + (name ? '?destination=' + encodeURIComponent(name) : ''))
      const preview = page.locator('[data-transfer-preview]')
      await expect(page.locator('#booking-destination')).toHaveValue(name)
      if (name) {
        const standard = catalogue.find(row => row.vehicleId === 'vip-minivan' && row.destination === name)
        await expect(preview.locator('[data-selected-fare]')).toHaveText(money(standard.oneWay), { timeout: 20000 })
        await expect(preview.locator('[data-selected-fare]')).toBeInViewport({ ratio: 1 })
        await expect(preview.locator('button, [data-quick-vehicle], [data-quick-fares]')).toHaveCount(0)
        await expect(preview).not.toContainText(/Vito|Maybach|Sprinter/)
        const note = await preview.locator('[data-fixed-fare]').boundingBox()
        const action = await page.locator('.transfer-actions').boundingBox()
        expect(note.y + note.height).toBeLessThanOrEqual(action.y)
      } else {
        await expect(preview).toContainText('Choose a destination', { timeout: 20000 })
        await expect(preview).not.toContainText('£')
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && scrollY === 0)).toBe(true)
      await page.screenshot({ path: info.outputPath('railway-opening-' + slug + '-' + width + '.png') })
      if (name) {
        await page.getByRole('button', { name: 'Compare vehicles' }).click()
        const cards = page.locator('#booking-vehicles > button')
        const names = ['Standard Vito', 'VIP Vito', 'VIP Maybach']
        for (const [i, id] of fleetIds.slice(0, 3).entries()) {
          const fare = catalogue.find(row => row.vehicleId === id && row.destination === name)
          const item = cards.filter({ has: page.getByRole('heading', { name: names[i], exact: true }) })
          await expect(item).toContainText(money(fare.oneWay))
          await expect(item).toHaveAttribute('aria-pressed', String(id === 'vip-minivan'))
        }
        await cards.filter({ has: page.getByRole('heading', { name: 'VIP Vito', exact: true }) }).click()
        await page.getByRole('button', { name: 'Round Trip', exact: true }).click()
        const vip = catalogue.find(row => row.vehicleId === 'premium-vip-minivan' && row.destination === name)
        await expect(preview.locator('[data-selected-fare]')).toHaveText(money(vip.roundTrip))
        await expect(page.locator('aside [data-selected-fare]')).toContainText(money(vip.roundTrip))
      }
      expect(await page.evaluate(() => (window.dataLayer ?? []).length)).toBe(0)
    }
  }
})

test('Railway TEST shows the same DalamanWay profiles on mobile and desktop without indexing', async ({ request, page }) => {
  test.setTimeout(90000)
  const { brandProfiles } = await import('../src/shared/seo/brandProfiles.ts')
  await page.addInitScript(() => localStorage.setItem('vip-analytics-consent', 'denied'))
  await page.route('**/*', route => ['GET', 'HEAD', 'OPTIONS'].includes(route.request().method()) ? route.continue() : route.abort())
  for (const [width, prefix] of [[390, ''], [1280, '/tr']]) {
    await page.setViewportSize({ width, height: 844 })
    const response = await request.get(site + prefix + '/about')
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toContain('noindex,nofollow')
    expect(html).not.toContain('application/ld+json')
    await page.goto(site + prefix + '/', { waitUntil: 'domcontentloaded' })
    const about = page.locator('footer a[href="' + prefix + '/about"]')
    await expect(about).toBeVisible()
    for (const { url } of brandProfiles) {
      expect(html).toContain('href="' + url + '"')
      await expect(page.locator('footer a[href="' + url + '"]')).toHaveCount(1)
    }
    await about.click()
    await expect(page.locator('main h1')).toHaveText(prefix ? 'DalamanWay hakkında' : 'About DalamanWay')
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'DalamanWay')
    const email = html.match(/href="mailto:([^"]+)"/)?.[1]
    expect(email).toBeTruthy()
    await expect(page.locator('main a[href="mailto:' + email + '"]')).toBeVisible()
    await expect(page.locator('main a[rel~="me"]')).toHaveCount(3)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  }
})
