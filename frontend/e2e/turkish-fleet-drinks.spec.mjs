import { test, expect } from '@playwright/test'

test.use({ baseURL: 'http://127.0.0.1:4173' })

const labels = {
  en: 'Complimentary water and soft drinks',
  tr: 'Ücretsiz su ve alkolsüz içecekler',
  de: 'Kostenloses Wasser und Softdrinks',
  ru: 'Бесплатная вода и безалкогольные напитки',
  lt: 'Nemokamas vanduo ir gaivieji gėrimai',
}

for (const [locale, label] of Object.entries(labels)) {
  test('drinks appear on the four VIP cards only in ' + locale, async ({ page }) => {
    await page.route('**/campaigns', route => route.fulfill({ json: [] }))
    await page.addInitScript(lang => localStorage.setItem('dalamanway-language', lang), locale)
    for (const [path, selector] of [['/', '.dw-home-vehicle-card'], ['/vehicles', '.dw-fleet-vehicle-card']]) {
      await page.goto(locale === 'tr' ? '/tr' + (path === '/' ? '' : path) : path, { waitUntil: 'domcontentloaded' })
      const cards = page.locator(selector)
      await expect(cards).toHaveCount(7)
      const standard = cards.filter({ has: page.getByRole('heading', { name: /^Standard / }) })
      const vip = cards.filter({ has: page.getByRole('heading', { name: /^VIP / }) })
      await expect(standard).toHaveCount(3)
      await expect(vip).toHaveCount(4)
      await expect(standard.filter({ hasText: /water_drop|water|drinks|wasser|getränke|içecek|gėrim|вода|напитки/i })).toHaveCount(0)
      await expect(vip.filter({ hasText: label })).toHaveCount(4)
      await expect(vip.filter({ hasText: 'water_drop' })).toHaveCount(4)
    }
  })
}
