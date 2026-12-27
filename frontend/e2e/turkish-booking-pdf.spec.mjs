import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'

test('Turkish booking lookup downloads a Turkish PDF with the saved fare', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.addInitScript(() => localStorage.setItem('dalamanway-language', 'tr'))
  await page.route('**/*', route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/bookings/public-lookup')) {
      return route.fulfill({ json: {
        reference: 'QA12345', status: 'CONFIRMED', customerName: 'Işıl Öğüt', passengerCount: 2,
        pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Icmeler(Any Hotel)',
        transferDateTime: '2027-06-01T12:00:00', price: 47.35,
      } })
    }
    if (url.pathname.endsWith('/campaigns')) return route.fulfill({ json: [] })
    if (url.hostname !== '127.0.0.1' || route.request().method() !== 'GET') return route.abort()
    return route.continue()
  })
  await page.goto('http://127.0.0.1:4173/booking/lookup')
  const view = page.getByRole('region', { name: 'Rezervasyonu görüntüle' })
  await view.getByLabel('Rezervasyon kodu').fill('QA12345')
  await view.getByLabel('Rezervasyon e-posta adresi').fill('fixture@example.invalid')
  await view.getByRole('button', { name: 'Rezervasyonumu Bul' }).click()
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    view.getByRole('button', { name: /PDF/ }).click(),
  ])
  expect(download.suggestedFilename()).toBe('DalamanWay-Booking-QA12345.pdf')
  const pdf = readFileSync(await download.path(), 'ascii')
  expect(pdf).toContain('/Lang (tr-TR)')
  expect(pdf).toContain('Rezervasyon kodu: QA12345')
  expect(pdf).toContain('47,35 GBP')
  expect(pdf).not.toContain('BOOKING SUMMARY')
})
