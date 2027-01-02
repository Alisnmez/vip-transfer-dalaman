import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ts from 'typescript'
import * as paymentTerms from '../src/features/booking/paymentTerms.ts'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'

const require = createRequire(import.meta.url)
const source = readFileSync(new URL('../src/features/booking/CashPaymentSummary.tsx', import.meta.url), 'utf8')
const compiled = ts.transpileModule(source, {
  fileName: 'CashPaymentSummary.tsx',
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX },
}).outputText

function renderSummary(props, language = 'en') {
  const imports = {
    'react-router-dom': { Link: ({ to, children, ...rest }) => createElement('a', { ...rest, href: to }, children) },
    '../../shared/localization/language': { useLanguage: () => ({ language }) },
    '../../shared/localization/paymentCopy': { paymentCopy },
    './paymentTerms': paymentTerms,
  }
  const module = { exports: {} }
  new Function('require', 'module', 'exports', compiled)(
    name => Object.hasOwn(imports, name) ? imports[name] : require(name), module, module.exports,
  )
  return renderToStaticMarkup(createElement(module.exports.CashPaymentSummary, props))
}

const plain = html => html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'")

test('round-trip summary shows only combined total and two exact 50/50 cash payments before submission', () => {
  const html = renderSummary({ amountGbp: 85.5, tripType: 'round-trip' })
  const text = plain(html)
  assert.ok(text.includes('£85.50 or €107.00'))
  assert.equal(text.split('£42.75 or €53.50').length - 1, 2)
  assert.equal((html.match(/<dt>/g) || []).length, 2)
  for (const key of ['roundTripTerms', 'arrivalPayment', 'returnBalance', 'eurQuoteTerms', 'splitRounding']) {
    assert.ok(text.includes(paymentCopy.en[key]), key)
  }
  assert.ok(!text.includes(paymentCopy.en.refundHandling))
  assert.doesNotMatch(text, /20%|deposit|Option 1|Option 2|arrival-leg fare|published one-way|indicative|provisional/i)
  assert.match(html, /href="\/booking-policy"/)
  assert.doesNotMatch(html, /<button|<input|<select|checkout|purchase/i)
})

test('cash summary and 50/50 schedule render in EN/DE/RU without English fallback', () => {
  for (const locale of ['en', 'de', 'ru']) {
    const text = plain(renderSummary({ amountGbp: 85, tripType: 'round-trip' }, locale))
    for (const key of ['cashSummary', 'roundTripTerms', 'arrivalPayment', 'returnBalance', 'eurQuoteTerms']) {
      assert.ok(text.includes(paymentCopy[locale][key]), `${locale}:${key}`)
    }
    assert.equal(text.split(`£42.50 ${paymentCopy[locale].or} €53.00`).length - 1, 2)
    if (locale !== 'en') assert.ok(!text.includes(paymentCopy.en.cashSummary))
  }
})

test('zero is a valid quote and invalid totals show policy without fabricated amounts or splits', () => {
  assert.ok(plain(renderSummary({ amountGbp: 0, tripType: 'one-way' })).includes('€0.00'))
  assert.equal((renderSummary({ amountGbp: 0, tripType: 'round-trip' }).match(/<dt>/g) || []).length, 2)
  for (const amountGbp of [null, NaN, Infinity, -1, '85']) {
    for (const tripType of ['one-way', 'round-trip']) {
      const html = renderSummary({ amountGbp, tripType })
      assert.doesNotMatch(html, /€\d|NaN|Infinity|£-|<dl/)
      assert.ok(plain(html).includes(paymentCopy.en.cashSummary))
      if (tripType === 'round-trip') assert.ok(plain(html).includes(paymentCopy.en.roundTripTerms))
    }
  }
  const hiddenTotal = plain(renderSummary({ amountGbp: 85.5, tripType: 'round-trip', showEurTotal: false }))
  assert.ok(!hiddenTotal.includes(`${paymentCopy.en.eurAlternative}:`))
  assert.ok(hiddenTotal.includes('£85.50 or €107.00'))
})

test('reverse-start round trips keep total 50/50 amounts and first/second labels without arrival allocation', () => {
  for (const locale of ['en', 'de', 'ru']) {
    const html = renderSummary({ amountGbp: 85.51, tripType: 'round-trip', startsAtAirport: false }, locale)
    const text = plain(html)
    assert.ok(text.includes(paymentCopy[locale].reverseTerms))
    assert.ok(text.includes(paymentCopy[locale].firstPayment))
    assert.ok(text.includes(paymentCopy[locale].secondPayment))
    assert.ok(!text.includes(paymentCopy[locale].arrivalPayment))
    assert.ok(!text.includes(paymentCopy[locale].roundTripTerms))
    assert.ok(text.includes(`£42.76 ${paymentCopy[locale].or} €53.50`))
    assert.ok(text.includes(`£42.75 ${paymentCopy[locale].or} €53.50`))
    assert.equal((html.match(/<dt>/g) || []).length, 2)
    assert.doesNotMatch(text, /20%|deposit|published one-way|indicative|provisional/i)
  }
})

test('top EUR quote equals the doubled one-way total and both service-day payments', () => {
  const text = plain(renderSummary({ amountGbp: 57, tripType: 'round-trip' }))
  assert.ok(text.includes('EUR cash alternative: €72.00'))
  assert.ok(text.includes('£57.00 or €72.00'))
  assert.equal(text.split('£28.50 or €36.00').length - 1, 2)
  assert.ok(!text.includes('€71.50'))
})

test('only show the fixed fare condition alongside a valid positive booking quote', () => {
  for (const language of ['en', 'de', 'ru', 'tr']) {
    for (const tripType of ['one-way', 'round-trip']) {
      for (const amountGbp of [null, 0, -1, 50]) {
        const text = plain(renderSummary({ amountGbp, tripType }, language))
        assert.equal(text.includes(paymentCopy[language].fixedFare), amountGbp === 50)
      }
    }
  }
})
