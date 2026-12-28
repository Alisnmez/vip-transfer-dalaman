import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import { siteFaq } from '../src/features/info/siteFaq.ts'

const source = (path) => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const obsolete = /20\s*%|deposit|Anzahlung|депозит|full combined fare or|Option 1|Option 2|published one-way|Indicative split|Vorläufige Aufteilung|Предварительный расчёт|WhatsApp.*(?:2 days|two days|48 hours)/i

test('EN/DE/RU dictionaries use twice-one-way total 50/50 without unnecessary first-payment refund claims', () => {
  for (const locale of ['en', 'de', 'ru']) {
    const text = paymentCopy[locale]
    assert.deepEqual(Object.keys(text).sort(), Object.keys(paymentCopy.en).sort())
    for (const value of Object.values(text)) assert.ok(typeof value === 'string' && value.trim())
    assert.equal((text.roundTripTerms.match(/50%/g) || []).length, 2)
    assert.equal((text.reverseTerms.match(/50%/g) || []).length, 2)
    assert.match(text.eurTerms, /106\/85/)
    assert.match(text.eurTerms, /0[.,]50/)
    assert.match(text.earlyCancellation, /24/)
    assert.doesNotMatch(Object.values(text).join(' '), obsolete)
  }
  assert.match(paymentCopy.en.cashSummary, /No online payment/)
  assert.match(paymentCopy.en.roundTripTerms, /50% of the combined quoted total/)
  assert.match(paymentCopy.en.roundTripTerms, /arrival transfer service day.*remaining 50%.*return transfer service day/)
  assert.match(paymentCopy.en.roundTripTerms, /exactly twice the one-way fare/)
  assert.doesNotMatch(paymentCopy.en.refundHandling, /first payment|before you accept|automatic refund/)
  assert.match(paymentCopy.en.refundHandling, /mandatory consumer rights/)
  assert.match(paymentCopy.en.refundHandling, /booking remains unchanged/)
  assert.match(paymentCopy.en.bookingRequest, /confirmed after it has been successfully saved/)
  assert.match(paymentCopy.en.earlyCancellation, /no additional DalamanWay service charge/)
  assert.match(paymentCopy.en.earlyCancellation, /does not change or cancel/)
  const policy = source('pages/public/BookingPolicyPage.tsx')
  assert.match(policy, /payment\.refundHandling/)
  assert.match(policy, /payment\.roundTripTerms/)
  assert.match(policy, /payment\.reverseTerms/)
  assert.doesNotMatch(policy, obsolete)
})

test('all pre-submit booking steps use the shared total-only cash summary and keep GBP display-only', () => {
  for (const file of ['BookingFormPage.tsx', 'BookingPassengerPage.tsx', 'BookingConfirmationPage.tsx']) {
    const page = source(`pages/public/${file}`)
    assert.match(page, /<CashPaymentSummary/)
    assert.doesNotMatch(page, /arrivalFareGbp|returnFareGbp|cash to the driver at the end of the journey/)
    assert.doesNotMatch(page, /currency: 'EUR'/)
  }
  const passenger = source('pages/public/BookingPassengerPage.tsx')
  assert.match(passenger, /useTransferPrices/)
  assert.match(passenger, /findPriceDisplay\(destination, transfer\.vehicleId, tripType\)/)
  assert.match(passenger, /<PriceDisplay/)
})

test('homepage shows a concise payment summary and links to full payment policy', () => {
  const home = source('pages/public/HomePage.tsx')
  assert.match(home, /copy\.paymentHighlight/)
  assert.match(home, /copy\.returnHighlight/)
  assert.match(home, /to=\{href\('\/booking-policy'\)\}>\{paymentCopy\[language\]\.policyLink\}/)
  assert.doesNotMatch(home, /paymentCopy\[language\]\.(roundTripTerms|reverseTerms)/)
  const summaries = [...home.matchAll(/paymentHighlight: "([^"]+)",\s*returnHighlight: "([^"]+)"/g)]
  assert.equal(summaries.length, 5)
  for (const [, cash, split] of summaries) {
    assert.match(cash, /GBP.*EUR/)
    assert.match(split, /50\s?%|%50/)
    assert.ok(cash.length + split.length < 180)
  }
  assert.match(summaries[0][1], /No online payment.*cash/)
  assert.match(summaries[0][2], /50% on each transfer day/)
})

test('shared site FAQ covers cash, combined 50/50, reverse starts and neutral cancellation in all locales', () => {
  for (const locale of ['en', 'de', 'ru']) {
    const answers = siteFaq[locale].map(([, answer]) => answer).join(' ')
    for (const key of ['cashSummary', 'roundTripTerms', 'reverseTerms', 'changeDeadline', 'refundHandling']) {
      assert.ok(answers.includes(paymentCopy[locale][key]), `${locale}:${key}`)
    }
    assert.doesNotMatch(answers, obsolete)
  }
})

test('receipt privacy, honest email delivery and cancellation request-vs-confirmation remain in place', () => {
  const confirmation = source('pages/public/BookingConfirmationPage.tsx')
  assert.match(confirmation, /try \{ storages.push\(sessionStorage\) \}/)
  assert.doesNotMatch(confirmation, /storages.push\(localStorage\)/)
  assert.match(confirmation, /Email delivery is separate from booking status/)
  assert.match(confirmation, /receipt.status === 'CONFIRMED'/)
  assert.doesNotMatch(confirmation, /We will email you once everything is confirmed/)
  assert.match(confirmation, /Your booking remains unchanged until the operator confirms/)
  const lookup = source('pages/public/BookingLookupPage.tsx')
  assert.match(lookup, /does not change or cancel the booking/)
})

test('shared route first-HTML FAQs use cash 50/50 and neutral refund handling without obsolete deposits', async () => {
  const { routeJourneyContent } = await import('../src/features/route-price/routeJourney.ts')
  for (const locale of ['en', 'de', 'ru']) {
    const route = routeJourneyContent('fethiye', locale)
    assert.ok(route.included.includes(paymentCopy[locale].changeDeadline))
    const answers = route.faqs.map(([, answer]) => answer).join(' ')
    for (const key of ['cashSummary', 'roundTripTerms', 'reverseTerms', 'refundHandling']) {
      assert.ok(answers.includes(paymentCopy[locale][key]), `${locale}:${key}`)
    }
    assert.doesNotMatch(answers, obsolete)
  }
  const about = routeJourneyContent('fethiye', 'en').about
  assert.doesNotMatch(about, /for Çalış or Ölüdeniz choose that resort/)
  assert.match(about, /not listed.*contact.*route and fare/i)
})

test('fixed fare depends on unchanged journey details in each customer language', () => {
  const conditions = {
    en: 'Your fare is fixed once you book, provided your journey details stay the same.',
    de: 'solange sich Ihre Reisedaten nicht ändern',
    ru: 'если условия поездки останутся прежними',
    tr: 'Yolculuk bilgileriniz değişmediği sürece',
  }
  for (const [locale, condition] of Object.entries(conditions)) {
    const message = paymentCopy[locale].fixedFare
    assert.ok(message.includes(condition), locale)
    assert.equal(siteFaq[locale].filter(([, answer]) => answer === message).length, 1)
  }
})

test('routes and general FAQs show the full deadline and consumer rights once, with standalone notices intact', async () => {
  const { routeJourneyContent } = await import('../src/features/route-price/routeJourney.ts')
  const { destinationRoutes } = await import('../scripts/destination-routes.mjs')
  for (const [locale, text] of Object.entries(paymentCopy)) {
    assert.ok(text.earlyCancellation.startsWith(text.changeDeadline + ' '))
    const rights = text.earlyCancellation.slice(0, -1).split('. ').at(-1) + '.'
    assert.ok(text.changeDeadline.includes('24'))
    assert.ok(rights.length > 10 && text.refundHandling.endsWith(rights))
    const check = (body, key) => {
      assert.equal(body.split(text.changeDeadline).length, 2, key)
      assert.equal(body.split(rights).length, 2, key)
      assert.ok(body.includes(text.refundHandling), key)
    }
    check(siteFaq[locale].map(([, answer]) => answer).join(' '), locale)
    for (const { slug } of destinationRoutes) {
      const route = routeJourneyContent(slug, locale)
      check([...route.included, ...route.faqs.map(([, answer]) => answer)].join(' '), locale + '/' + slug)
    }
  }
})
