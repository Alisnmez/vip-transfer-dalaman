import assert from 'node:assert/strict'
import { test } from 'node:test'
import { adminBookingStatusLabel, bookingStatus, bookingStatusMessage, formatBookingReceivedAt, formatTransferDateTime } from '../src/features/booking/formatters.ts'

test('booking status retains server values without inferring confirmation', () => {
  for (const status of ['CONFIRMED', 'COMPLETED', 'CANCELLED', 'PENDING', 'FUTURE_STATUS']) {
    assert.equal(bookingStatus(status), status)
  }
})

test('missing or blank booking status is unknown, not pending or confirmed', () => {
  for (const status of [undefined, null, '', '   ']) {
    assert.equal(bookingStatus(status), 'UNKNOWN')
    assert.equal(adminBookingStatusLabel(status), 'Unspecified')
    assert.match(bookingStatusMessage(status), /unspecified/)
    assert.doesNotMatch(bookingStatusMessage(status), /booking is confirmed/)
  }
})

test('legacy pending is labeled explicitly and never presented as a new request', () => {
  assert.equal(adminBookingStatusLabel('PENDING'), 'Legacy pending')
  assert.match(bookingStatusMessage('PENDING'), /legacy booking is awaiting confirmation/)
  assert.doesNotMatch(adminBookingStatusLabel('PENDING'), /New/)
})

test('confirmed server state has immediate confirmation copy without operator review', () => {
  assert.equal(adminBookingStatusLabel('CONFIRMED'), 'Confirmed')
  assert.match(bookingStatusMessage('CONFIRMED'), /booking is confirmed/)
  assert.doesNotMatch(bookingStatusMessage('CONFIRMED'), /operator|review|awaiting/)
})

test('completed and cancelled bookings have their own status descriptions', () => {
  assert.equal(adminBookingStatusLabel('COMPLETED'), 'Completed')
  assert.equal(adminBookingStatusLabel('CANCELLED'), 'Cancelled')
  assert.match(bookingStatusMessage('COMPLETED'), /has been completed/)
  assert.match(bookingStatusMessage('CANCELLED'), /has been cancelled/)
  assert.doesNotMatch(bookingStatusMessage('COMPLETED'), /not confirmed|approval/)
  assert.doesNotMatch(bookingStatusMessage('CANCELLED'), /not confirmed|approval/)
})

test('unrecognized future status preserves its label but never fabricates confirmation', () => {
  assert.equal(adminBookingStatusLabel('FUTURE_STATUS'), 'Future_status')
  assert.match(bookingStatusMessage('FUTURE_STATUS'), /current status/)
  assert.doesNotMatch(bookingStatusMessage('FUTURE_STATUS'), /booking is confirmed/)
})

test('transfer wall-clock time is not shifted by browser timezone', () => {
  assert.equal(formatTransferDateTime('2035-01-02T09:30:00'), '2035-01-02 09:30')
  assert.equal(formatTransferDateTime(''), 'Not provided')
})

test('received-at timestamp uses Istanbul timezone and handles legacy missing values', () => {
  assert.equal(formatBookingReceivedAt('2035-01-02T00:30:00Z').includes('03:30'), true)
  assert.equal(formatBookingReceivedAt(null), 'Not recorded')
  assert.equal(formatBookingReceivedAt('invalid-date'), 'Not recorded')
})
