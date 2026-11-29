import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bookingPdfBytes } from '../src/features/booking/bookingPdf.ts'

const booking = {
  reference: 'T7K2MA8', status: 'CONFIRMED', customerName: 'Test Passenger',
  passengerCount: 2, pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris',
  transferDateTime: '2027-06-10T12:00:00', vehicleId: 'vip-minivan', price: 85,
}
const render = value => new TextDecoder().decode(bookingPdfBytes(value))

test('booking PDF is valid-shaped, downloadable, and accurately confirmed', () => {
  const pdf = render(booking)
  assert.ok(pdf.startsWith('%PDF-1.4'))
  assert.ok(pdf.includes('T7K2MA8'))
  assert.ok(pdf.includes('Status: Confirmed'))
  assert.ok(pdf.includes('Your transfer booking is confirmed'))
  assert.ok(pdf.includes('Vehicle: Standard Vito'))
  assert.ok(!pdf.includes('vip-minivan'))
  assert.ok(pdf.includes('GBP 85.00'))
  assert.ok(pdf.includes('xref'))
  assert.ok(pdf.endsWith('%%EOF\n'))
  assert.doesNotMatch(pdf, /operator approval|not confirmed/)
})

test('confirmed bookings have correct status and escaped PDF text', () => {
  const pdf = render({ ...booking, reference: 'VJXJ756', customerName: 'Test (Passenger)', price: null, vehicleId: null })
  assert.ok(pdf.includes('Your transfer booking is confirmed'))
  assert.ok(pdf.includes('Test \\(Passenger\\)'))
  assert.ok(pdf.includes('To be confirmed'))
  assert.ok(pdf.includes('Vehicle: To be assigned'))
})

test('historical pending PDFs retain their true status with an explicit legacy label', () => {
  const pdf = render({ ...booking, status: 'PENDING' })
  assert.match(pdf, /Status: Legacy pending/)
  assert.match(pdf, /legacy booking is awaiting confirmation/)
  assert.doesNotMatch(pdf, /booking is confirmed/)
})

for (const [status, label, phrase] of [
  ['COMPLETED', 'Completed', 'has been completed'],
  ['CANCELLED', 'Cancelled', 'has been cancelled'],
]) {
  test(`${status} PDFs do not inaccurately describe an unconfirmed booking`, () => {
    const pdf = render({ ...booking, status })
    assert.ok(pdf.includes(`Status: ${label}`))
    assert.ok(pdf.includes(phrase))
    assert.doesNotMatch(pdf, /operator approval|not confirmed|booking is confirmed/)
  })
}

test('missing and unknown PDF statuses never fabricate confirmed or pending', () => {
  for (const status of [undefined, null, '', 'UNKNOWN', 'FUTURE_STATUS']) {
    const pdf = render({ ...booking, status })
    assert.match(pdf, /status is unspecified/)
    assert.doesNotMatch(pdf, /Status: Confirmed|Status: Legacy pending|booking is confirmed/)
  }
})

test('PDF preserves the saved fare rather than replacing it with the current catalog price', () => {
  const pdf = render({ ...booking, price: 47.35, tripType: 'round-trip', returnDateTime: '2027-06-20T09:00:00' })
  assert.match(pdf, /GBP 47.35/)
  assert.match(pdf, /Return date\/time/)
  assert.match(pdf, /Changes and cancellations require written confirmation/)
  assert.match(pdf, /NOT A PAYMENT RECEIPT/)
})
