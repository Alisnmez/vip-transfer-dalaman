import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { routeDestinationName, routeJourneyContent } from '../src/features/route-price/routeJourney.ts'
import { formatCurrency } from '../src/features/booking/formatters.ts'
import { londonCampaignEndDate } from '../src/features/booking/londonTime.ts'
import { normalizeDestinationSearch } from '../src/shared/localization/destinationSearch.ts'
import { whatsappLink, whatsappCopy } from '../src/features/booking/whatsapp.ts'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'

test('all nine Turkish route journeys preserve travel times, payment terms and applicable route guidance', () => {
  const notes = JSON.parse(readFileSync(new URL('../src/features/route-price/airport-arrival-notes.json', import.meta.url), 'utf8'))
  for (const slug of Object.keys(notes)) {
    const en = routeJourneyContent(slug, 'en')
    const tr = routeJourneyContent(slug, 'tr')
    assert.ok(tr.about?.trim(), slug)
    assert.ok(routeDestinationName(slug, 'tr'))
    assert.equal(tr.minutes, en.minutes)
    assert.match(tr.driveTime, /dakika/)
    assert.match(tr.included.join(' '), /60 dakika ücretsiz/)
    const terms = paymentCopy.tr
    assert.ok(tr.included.includes(terms.changeDeadline), slug)
    const changes = tr.faqs.find(([question]) => question === terms.changeQuestion)
    assert.equal(changes?.[1], terms.refundHandling, slug)
    assert.match(terms.changeDeadline, /24 saat.*Türkiye yerel saatiyle.*ek hizmet bedeli alınmaz/)
    assert.match(changes[1], /onaylayana kadar rezervasyonunuz değişmez/)
    assert.match(changes[1], /zorunlu tüketici hakları saklıdır/)
    assert.ok(tr.faqs.some(([q,a]) => q === paymentCopy.tr.paymentQuestion && a.includes(paymentCopy.tr.cashSummary)))
    assert.ok(notes[slug].tr.trim())
  }
  assert.match(routeJourneyContent('fethiye', 'tr').about, /Çalış.*varsaymayın/)
  assert.ok(routeJourneyContent('oludeniz', 'tr').faqs.some(([q,a]) => q.includes('taksi') && a.includes('Havaş')))
})

test('Turkish fare display does not change the currency or calculation', () => {
  for (const currency of ['GBP','EUR']) {
    assert.equal(formatCurrency(1234.5, currency, 'tr'), new Intl.NumberFormat('tr-TR',{style:'currency',currency,minimumFractionDigits:2,maximumFractionDigits:2}).format(1234.5))
  }
  assert.equal(formatCurrency(50, 'GBP', 'en'), '£50.00')
})

test('Turkish campaign deadline remains London exclusive midnight, not a local-time conversion', () => {
  assert.equal(londonCampaignEndDate('2027-01-01T00:00:00Z','tr'), '31 Aralık 2026')
  assert.equal(londonCampaignEndDate('2027-07-01T23:00:00Z','tr'), '1 Temmuz 2027')
  assert.equal(londonCampaignEndDate('invalid', 'tr'), '')
})

test('Turkish destination search tolerates dotted and dotless I and Turkish accents', () => {
  for (const [a,b] of [['İçmeler','ICMELER'],['Ölüdeniz','oludeniz'],['Kaş','KAS'],['Göcek','GOCEK'],['Sarıgerme','SARIGERME']]) assert.equal(normalizeDestinationSearch(a,'tr'), normalizeDestinationSearch(b,'tr'))
  assert.equal(normalizeDestinationSearch('  Marmaris  ','en'), 'marmaris')
})

test('Turkish WhatsApp draft text has complete keys and retains a valid encoded destination; no send', () => {
  assert.deepEqual(Object.keys(whatsappCopy.tr), Object.keys(whatsappCopy.en))
  const link = whatsappLink('447700900982', '/routes/oludeniz','tr')
  assert.match(new URL(link).searchParams.get('text'), /Ölüdeniz/)
  assert.equal(whatsappLink('invalid','/routes/oludeniz','tr'), null)
})
