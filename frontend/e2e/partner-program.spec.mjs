import { test, expect } from '@playwright/test'
const base=process.env.PLAYWRIGHT_BASE_URL || 'http://127.0.0.1:4173'
for(const viewport of [{width:1280,height:900},{width:390,height:844}]){
 test(`partner application and safe retry ${viewport.width}`,async({page})=>{
  await page.setViewportSize(viewport)
  const errors=[];page.on('pageerror',e=>errors.push(e.message))
  let requests=[]
  await page.route('**/partner-applications',async route=>{requests.push(route.request().postDataJSON());if(requests.length===1)await route.fulfill({status:503,body:'Unavailable'});else await route.fulfill({status:200,contentType:'application/json',body:'{"status":"received"}'})})
  await page.goto(base+'/partners')
  await page.getByRole('button',{name:'Reject',exact:true}).click()
  await expect(page.getByRole('heading',{name:/A better arrival/})).toBeVisible()
  await expect(page.getByText('£1.50 on reservations',{exact:false})).toBeVisible()
  await page.getByLabel('Your name',{exact:true}).fill('QA browser partner')
  await page.getByLabel('Business email',{exact:true}).fill('qa@example.invalid')
  await page.getByLabel('Business or property name',{exact:true}).fill('QA villa')
  await page.getByLabel('How would you refer guests?').fill('Synthetic test; no email')
  await page.getByRole('button',{name:'Send partner application'}).click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByRole('button',{name:'Send partner application'}).click()
  await expect(page.getByRole('heading',{name:'Application received'})).toBeVisible()
  expect(requests).toHaveLength(2);expect(requests[0].requestKey).toBe(requests[1].requestKey)
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
  expect(errors).toEqual([])
 })
}

for (const [width, language, login, keyLabel, show, exit, passengerLabel] of [
  [390, 'tr', 'İş ortağı girişi', 'Giriş anahtarı', 'Hesabımı görüntüle', 'Çıkış yap', 'Yolcu sayısı'],
  [1280, 'en', 'Partner sign in', 'Access key', 'View my statement', 'Sign out', 'Passengers'],
  [320, 'de', 'Partner-Login', 'Zugangsschlüssel', 'Abrechnung anzeigen', 'Abmelden', 'Fahrgäste'],
  [390, 'ru', 'Вход для партнёров', 'Ключ доступа', 'Открыть выписку', 'Выйти', 'Пассажиры'],
  [390, 'lt', 'Partnerių prisijungimas', 'Prieigos raktas', 'Peržiūrėti suvestinę', 'Atsijungti', 'Keleiviai'],
]) {
  test('partner statement protects keys and counts completed passengers once in ' + language, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    await page.addInitScript(lang => {
      localStorage.setItem('vip-analytics-consent', 'denied')
      localStorage.setItem('dalamanway-language', lang)
    }, language)
    const secret = 'DW-' + 'F'.repeat(43)
    await page.route('**/campaigns', route => route.fulfill({ json: [] }))
    await page.route('**/partner-portal/statement', route => {
      expect(route.request().method()).toBe('POST')
      if (route.request().postDataJSON().key !== secret) return route.fulfill({ status: 401 })
      return route.fulfill({ json: {
        name: 'Test guesthouse', totals: { outstanding: 1.5, earned: 2, paid: 0.5, pending: 0, bonus: 0, credit: 0 },
        codes: [{ code: 'QA-HOST', active: true }], bonuses: [],
        payments: [{ payment_month: '2026-12-01', paid_at: '2026-12-27T23:00:00Z', amount: 0.5 }],
        referrals: [
          { code: 'QA-HOST', booked_at: '2026-12-10', state: 'EARNED', amount: 2, status: 'COMPLETED', passenger_count: 3 },
          { code: 'QA-HOST', booked_at: '2026-12-11', state: 'INELIGIBLE', amount: 0, status: 'CANCELLED', passenger_count: 7 },
        ],
      } })
    })
    await page.goto(base + (language === 'tr' ? '/tr/partners' : '/partners'))
    await page.getByRole('link', { name: login }).click()
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /noindex/)
    const key = page.getByLabel(keyLabel, { exact: true })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await key.fill('QA-HOST')
    await page.getByRole('button', { name: show }).click()
    await expect(page.getByRole('alert')).toBeVisible()
    await expect(key).toHaveValue('')
    await key.fill(secret)
    await key.press('Enter')
    await expect(page.getByRole('heading', { name: 'Test guesthouse' })).toBeVisible()
    await expect(page.getByTestId('partner-balance').locator('dt')).toHaveCount(4)
    await expect(page.getByTestId('partner-balance').locator('dd').first()).toHaveText(/1[,.]50/)
    await expect(page.getByTestId('partner-details').locator('dt')).toHaveCount(6)
    await expect(page.locator('main dt').filter({ hasText: passengerLabel }).first().locator('..').locator('dd')).toHaveText('3')
    await expect(page.locator('main')).toContainText('QA-HOST')
    await expect(page.locator('main')).toContainText(/1[,.]50/)
    await expect(page.locator('main')).toContainText(/0[,.]50/)
    await expect(page.locator('main')).toContainText('27')
    expect(page.url()).not.toContain(secret)
    expect(await page.evaluate(() => JSON.stringify([localStorage,sessionStorage]))).not.toContain(secret)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    await page.getByRole('button', { name: exit }).focus()
    await expect(page.getByRole('button', { name: exit })).toBeFocused()
    await page.getByRole('button', { name: exit }).click()
    await expect(key).toHaveValue('')
    await expect(page.getByText('Test guesthouse')).toHaveCount(0)
  })
}
