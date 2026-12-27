import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bookingPdfBytes } from '../src/features/booking/bookingPdf.ts'

const booking = {
  reference: 'QA12345', status: 'CONFIRMED', customerName: 'İıĞğŞşÜüÖöÇç (Işıl Öğüt)',
  passengerCount: 2, pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Icmeler(Any Hotel)',
  transferDateTime: '2027-06-01T12:00:00', price: 47.35, tripType: 'round-trip',
  returnDateTime: '2027-06-15T10:00:00', flightNumber: 'QA123', hotelName: 'Örnek Otel',
}
const render = (overrides = {}) => new TextDecoder().decode(bookingPdfBytes({ ...booking, ...overrides }, 'tr'))

function readText(pdf) {
  const decoder = new TextDecoder('windows-1254')
  return Array.from(pdf.matchAll(/Td \((.*)\) Tj ET/g), match =>
    match[1].replace(/\\([0-7]{3}|[()\\])/g, (_, value) =>
      value.length === 1 ? value : decoder.decode(Uint8Array.of(parseInt(value, 8))))
  ).join('\n')
}

test('Turkish PDF keeps Turkish glyphs, local times, saved GBP fare and booking details', () => {
  const pdf = render()
  assert.match(pdf, /\/Lang \(tr-TR\)/)
  assert.ok(pdf.includes('/Differences [208 /Gbreve 221 /Idotaccent /Scedilla 240 /gbreve 253 /dotlessi /scedilla]'))
  const text = readText(pdf)
  for (const expected of [
    'REZERVASYON ÖZETİ - ÖDEME MAKBUZU DEĞİLDİR', 'Rezervasyon kodu: QA12345', 'Durum: Onaylandı',
    'Yolcu: İıĞğŞşÜüÖöÇç (Işıl Öğüt)', 'Alış noktası: Dalaman Havalimanı', 'Varış noktası: İçmeler (Herhangi bir otel)',
    'Türkiye saati): 01.06.2027 12:00:00', 'Türkiye saati): 15.06.2027 10:00:00', 'Yolculuk türü: Gidiş dönüş',
    'Ücret: 47,35 GBP', 'Uçuş numarası: QA123', 'Otel: Örnek Otel', 'Transfer rezervasyonunuz onaylandı.',
    'Değişiklik ve iptal talepleri yazılı onay gerektirir.',
  ]) assert.ok(text.includes(expected), expected)
  assert.doesNotMatch(text, /Booking|Confirmed|Airport|Any Hotel|round-trip|\?/)
})

test('Turkish PDF never assumes confirmation or a missing price', () => {
  for (const [status, label, detail] of [
    ['PENDING', 'Eski rezervasyon: onay bekliyor', 'Bu eski rezervasyon onay bekliyor.'],
    ['COMPLETED', 'Tamamlandı', 'Bu transfer tamamlandı.'],
    ['CANCELLED', 'İptal edildi', 'Bu rezervasyon iptal edildi.'],
    ['FUTURE_STATUS', 'Belirtilmedi', 'Rezervasyonun durumu belirtilmemiş.'],
    [null, 'Belirtilmedi', 'Rezervasyonun durumu belirtilmemiş.'],
  ]) {
    const text = readText(render({ status, price: null, tripType: 'one-way', returnDateTime: null }))
    assert.ok(text.includes('Durum: ' + label))
    assert.ok(text.includes(detail))
    assert.ok(text.includes('Ücret: Henüz kesinleşmedi'))
    assert.ok(text.includes('Yolculuk türü: Tek yön'))
    assert.doesNotMatch(text, /onaylandı|Dönüş tarihi|GBP/i)
  }
})

test('Turkish PDF wraps long addresses before escaping and preserves each PDF offset', () => {
  const pdf = render({ transferAddress: 'Şile (B) ' + 'Ğ'.repeat(2100) + ' Muğla' })
  const text = readText(pdf)
  assert.ok(text.replaceAll('\n', '').includes('Ğ'.repeat(2100)))
  assert.ok(text.includes('Muğla'))
  assert.match(pdf, /\/Count [2-9]/)
  const [offsets] = pdf.split('trailer')
  const entries = Array.from(offsets.matchAll(/^(\d{10}) 00000 n /gm))
  entries.forEach(([, offset], i) => assert.ok(pdf.startsWith(`${i + 1} 0 obj`, Number(offset))))
  assert.equal(Number(pdf.match(/startxref\n(\d+)/)[1]), pdf.indexOf('xref\n'))
})
