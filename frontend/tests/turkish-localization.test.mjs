import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { turkishBookingCopy } from '../src/shared/localization/turkishBookingCopy.ts'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import { siteFaq } from '../src/features/info/siteFaq.ts'
import { validationMessage } from '../src/shared/validation/messages.ts'
import { publicNavItems } from '../src/pages/public/publicNavigation.ts'
import { localizedRouteCopy, routeLanguageLabels, routeLanguages, routeAlternates, matchLocalizedRoute } from '../src/shared/localization/route-locales.ts'

const source = path => readFileSync(new URL('../src/' + path, import.meta.url), 'utf8')

test('TR booking dictionary has exactly the same unique keys as DE and RU', () => {
  const copy = source('shared/localization/bookingCopy.ts')
  for (const language of ['de', 'ru']) {
    const section = copy.match(new RegExp(language + ': new Map\\(\\[([\\s\\S]*?)\\]\\)'))[1]
    const entries = section.trim().split('\n').map(line => JSON.parse(line.trim().replace(/,$/, '')))
    const keys = new Set(entries.map(([key]) => key))
    assert.deepEqual([...turkishBookingCopy.keys()].sort(), [...keys].sort())
  }
  for (const [key, value] of turkishBookingCopy) assert.ok(value.trim(), key)
  assert.match(copy, /tr: turkishBookingCopy/)
})

test('TR booking copy preserves status, no deposit and retry uncertainty', () => {
  assert.match(turkishBookingCopy.get('No deposit. Pay your driver in cash in GBP or the quoted EUR amount.'), /Ön ödeme yok.*GBP.*EUR.*nakit/)
  assert.match(turkishBookingCopy.get('The booking request may have been saved. Please retry the same request or contact support before starting a new booking.'), /kaydedilmiş olabilir.*aynı talebi/i)
  assert.match(turkishBookingCopy.get('Changes and cancellations are requests only. Your booking remains unchanged until the operator confirms.'), /yalnızca taleptir.*onaylayana kadar.*değişmez/)
  assert.equal(turkishBookingCopy.get('Confirmed'), 'Onaylandı')
  assert.equal(turkishBookingCopy.get('Completed'), 'Tamamlandı')
  assert.equal(turkishBookingCopy.get('Cancelled'), 'İptal edildi')
})

test('TR cash policy has full key parity, original rate, return split and cancellation terms', () => {
  const tr = paymentCopy.tr
  assert.deepEqual(Object.keys(tr).sort(), Object.keys(paymentCopy.en).sort())
  assert.ok(Object.values(tr).every(s => s.trim()))
  assert.match(tr.cashSummary, /Çevrim içi ödeme yoktur.*GBP.*EUR/)
  for (const s of [tr.roundTripTerms, tr.reverseTerms]) assert.equal((s.match(/%50/g) || []).length, 2)
  assert.match(tr.roundTripTerms, /tek yön ücretinin tam iki katıdır/)
  assert.match(tr.eurTerms, /106\/85.*£42,50 → €53,00.*€0,50/)
  assert.match(tr.earlyCancellation, /24 saat.*Türkiye yerel saatiyle.*onaylar/)
  assert.match(tr.refundHandling, /onaylayana kadar rezervasyonunuz değişmez/)
})

test('TR FAQ matches EN coverage and separates payment from booking changes', () => {
  assert.equal(siteFaq.tr.length, siteFaq.en.length)
  const answers = siteFaq.tr.map(([, answer]) => answer).join(' ')
  for (const key of ['cashSummary', 'roundTripTerms', 'reverseTerms', 'changeDeadline', 'eurTerms', 'refundHandling']) {
    assert.ok(answers.includes(paymentCopy.tr[key]), key)
  }
  const changes = siteFaq.tr.find(([question]) => question === paymentCopy.tr.changeQuestion)?.[1]
  assert.ok(changes?.includes(paymentCopy.tr.changeDeadline))
  assert.ok(changes.includes(paymentCopy.tr.refundHandling))
  assert.match(changes, /24 saatten az.*ücreti.*yazılı onay/i)
  assert.equal(answers.split('Geçerli zorunlu tüketici hakları saklıdır.').length, 2)
  assert.match(answers, /60 dakika ücretsiz/)
})

test('all existing validation errors have a Turkish message', () => {
  const keys = ['required', 'invalid_name', 'invalid_email', 'invalid_phone', 'invalid_flight', 'invalid_reference', 'too_long', 'invalid_integer', 'below_minimum', 'above_maximum']
  for (const key of keys) {
    assert.ok(validationMessage(key, 'tr').trim())
    assert.notEqual(validationMessage(key, 'tr'), validationMessage(key, 'en'))
  }
})

test('all public navigation and nine pilot route entries have Turkish copy', () => {
  for (const item of publicNavItems) assert.ok(item.translations.tr.trim(), item.label)
  assert.equal(Object.keys(localizedRouteCopy).length, 9)
  for (const [slug, entry] of Object.entries(localizedRouteCopy)) {
    assert.match(entry.tr.heading, /Dalaman Havalimanı/, slug)
    assert.ok(entry.tr.intro.trim(), slug)
  }
  assert.deepEqual(Object.keys(routeLanguageLabels.tr).sort(), Object.keys(routeLanguageLabels.en).sort())
})

test('Turkish is selectable independently from the legacy campaign input languages', () => {
  assert.deepEqual([...routeLanguages], ['en', 'de', 'ru', 'tr'])
  assert.deepEqual(routeAlternates('marmaris').map(x => x.language), ['en', 'de', 'ru', 'tr', 'x-default'])
  assert.equal(matchLocalizedRoute('/tr/routes/marmaris')?.language, 'tr')
  assert.doesNotMatch(source('shared/localization/language.ts').match(/export const languages =[^\n]*/)[0], /tr:/)
  assert.match(source('shared/localization/language.ts'), /tr: 'Türkçe'/)
})

test('Lithuanian supports every checkout message and keeps route prices keyed by the original destination', async () => {
  const { lithuanianBookingCopy } = await import('../src/shared/localization/lithuanianBookingCopy.ts')
  const { destinationLabel } = await import('../src/shared/localization/destinationLabels.ts')
  assert.deepEqual([...lithuanianBookingCopy.keys()].sort(), [...turkishBookingCopy.keys()].sort())
  for (const [key, value] of lithuanianBookingCopy) assert.ok(value.trim(), key)
  assert.equal(destinationLabel('Marmaris(Any Hotel)', 'lt'), 'Marmaris (bet kuris viešbutis)')
  assert.equal(destinationLabel('Marmaris(Any Hotel)', 'en'), 'Marmaris(Any Hotel)')
})
