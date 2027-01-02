import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { bookingStatusMessage } from '../src/features/booking/formatters.ts'

const read = path => readFileSync(new URL(`../src/${path}`, import.meta.url), 'utf8')
const confirmation = read('pages/public/BookingConfirmationPage.tsx')
const admin = read('pages/admin/BookingDetailPage.tsx')
const priceEditor = read('pages/admin/RoutePricePage.tsx')
const copySource = read('shared/localization/bookingCopy.ts')
const translations = Object.fromEntries(['de', 'ru'].map(language => {
  const section = copySource.match(new RegExp(`${language}: new Map\\(\\[([\\s\\S]*?)\\]\\)`))[1]
  const entries = section.split('\n').map(line => line.trim()).filter(Boolean).map(line => JSON.parse(line.replace(/,$/, '')))
  return [language, new Map(entries)]
}))

test('confirmation screen records server status only after the create call succeeds', () => {
  assert.match(confirmation, /const booking = await createBooking/)
  assert.match(confirmation, /status: bookingStatus\(booking\.status\)/)
  assert.ok(confirmation.indexOf('const booking = await createBooking') < confirmation.indexOf('setReceipt(savedReceipt)'))
  assert.match(confirmation, /receipt\.status === 'CONFIRMED' \? "Your Transfer Booking Is Confirmed!" : "Your Booking Has Been Saved!"/)
  assert.match(confirmation, /bookingStatusMessage\(receipt\.status\)/)
  assert.match(confirmation, /booking is confirmed only after it is successfully saved/)
  assert.match(confirmation, /detailsAccepted/)
  assert.doesNotMatch(confirmation, /team is reviewing|once everything is confirmed|Submitting a booking request does not mean/)
})

test('booking analytics keep the existing submission event and never imply a purchase', () => {
  const submissions = [...confirmation.matchAll(/trackBookingStage\('booking_request_submitted',\s*flow\b/g)]
  assert.equal(submissions.length, 1)
  assert.ok(confirmation.indexOf('setReceipt(savedReceipt)') < submissions[0].index)
  assert.match(confirmation, /trackBookingStage\('booking_request_submitted', flow, booking\.price === quote\.total \? booking\.price : undefined\)/)
  assert.doesNotMatch(confirmation, /track(?:AnalyticsEvent|BookingStage)\('(?:purchase|booking_confirmed)'/)
})

test('email copy does not imply delivery determines booking confirmation', () => {
  assert.match(confirmation, /Email delivery is separate from booking status/)
  assert.doesNotMatch(confirmation, /We will email you once everything is confirmed|Automatic confirmation emails are not available yet/)
})

test('admin lifecycle permits no new pending transition while retaining legacy recovery', () => {
  const lifecycle = admin.match(/const nextStatuses:[^=]+ = \{([\s\S]*?)\n\}/)[1]
  const states = Object.fromEntries([...lifecycle.matchAll(/(PENDING|CONFIRMED|COMPLETED|CANCELLED): \[([^\]]*)\]/g)]
    .map(([, key, values]) => [key, [...values.matchAll(/'([A-Z]+)'/g)].map(match => match[1])]))
  assert.deepEqual(states, {
    PENDING: ['CONFIRMED', 'CANCELLED'],
    CONFIRMED: ['COMPLETED', 'CANCELLED'],
    COMPLETED: ['CONFIRMED'],
    CANCELLED: [],
  })
  assert.match(admin, /includes\(status\)\) return/)
  assert.doesNotMatch(admin, /back to New Request|operator has accepted/)
})

test('admin return-price input is readonly and derived from the one-way price', () => {
  assert.match(priceEditor, /Number\(oneWay\) \* 2/)
  assert.match(priceEditor, /value=\{roundTrip\} readOnly aria-readonly="true"/)
  assert.doesNotMatch(priceEditor, /setRoundTrip/)
  assert.match(priceEditor, /roundTrip: Number\(roundTrip\)/)
  assert.match(priceEditor, /Existing booking fares stay unchanged/)
})

test('saved booking fare is preserved unless the existing fare-changing edit path is used', () => {
  assert.match(admin, /if \(fareChanged && !window\.confirm/)
  assert.match(admin, /updateBooking\(booking\.id, draft\)/)
  assert.doesNotMatch(admin, /booking\.price\s*=|price:\s*previewFare/)
})

for (const language of ['de', 'ru']) {
  test(`${language} status and confirmation translations cover all success, legacy and unknown states`, () => {
    const copy = translations[language]
    for (const key of [
      'Your Transfer Booking Is Confirmed!', 'Your Booking Has Been Saved!', 'Review Your Booking',
      'CONFIRM BOOKING', 'Booking status when saved', 'Confirmed', 'Completed', 'Cancelled', 'Legacy pending', 'Unspecified',
      ...['CONFIRMED', 'COMPLETED', 'CANCELLED', 'PENDING', undefined].map(bookingStatusMessage),
      'Your booking will be confirmed after a successful save. No separate operator approval is required.',
      'Please review your details before submitting. Your booking will be confirmed once it is successfully saved.',
      'Email delivery is separate from booking status. Please check your inbox and spam folder, and contact us if your booking email does not arrive.',
    ]) {
      assert.ok(copy.has(key), `Missing ${language} translation: ${key}`)
      assert.notEqual(copy.get(key), key)
      assert.ok(copy.get(key).length > 0)
    }
  })
}

test('management request approvals and honest failure uncertainty copy remain intact', () => {
  for (const language of ['de', 'ru']) {
    const copy = translations[language]
    assert.ok(copy.has('Changes and cancellations are requests only. Your booking remains unchanged until the operator confirms.'))
    assert.ok(copy.has('The booking request may have been saved. Please retry the same request or contact support before starting a new booking.'))
    assert.ok(copy.has('The request may have reached us. Keep this page open. You can retry using the same button; the booking reference key is reused for this request. If you remain unsure, contact support before starting a new booking.'))
  }
})

test('public FAQ and journey guide no longer require operator acceptance for a new booking', () => {
  const faq = read('features/info/siteFaq.ts')
  const journey = read('pages/public/TransferJourneyGuide.tsx')
  assert.match(faq, /Your booking is confirmed once it is successfully saved/)
  assert.match(journey, /Your booking is confirmed once it is successfully saved/)
  assert.doesNotMatch(faq, /operator will confirm the booking details separately/i)
  assert.doesNotMatch(journey, /not confirmed until our team accepts|после ответа нашей команды/)
})

test('historical saved locations remain selectable during non-fare-changing admin edits', () => {
  assert.match(admin, /new Set\(\[airport, \.\.\.pricedDestinations, \.\.\.\(booking \? \[booking\.pickUpLocation, booking\.dropOffLocation\]/)
  assert.match(admin, /other edits keep the saved fare/)
})
