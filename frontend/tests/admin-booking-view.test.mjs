import test from 'node:test'
import assert from 'node:assert/strict'
import { isOperationsView, updateRecordFilter } from '../src/features/booking/adminBookingView.ts'

test('booking modes distinguish operational transfer legs from reservation records', () => {
  assert.equal(isOperationsView(new URLSearchParams()), true)
  assert.equal(isOperationsView(new URLSearchParams('view=unread')), true)
  assert.equal(isOperationsView(new URLSearchParams('sort=newest')), false)
  assert.equal(isOperationsView(new URLSearchParams('status=CONFIRMED')), false)
})

test('clearing the last record filter keeps the reservation list open', () => {
  const current = new URLSearchParams('status=CONFIRMED')
  const next = updateRecordFilter(current, 'status', 'all')
  assert.equal(next.toString(), 'sort=newest')
  assert.equal(isOperationsView(next), false)
  assert.equal(current.get('status'), 'CONFIRMED')
})

test('record filters preserve other criteria and sorting', () => {
  const current = new URLSearchParams('sort=upcoming&status=CONFIRMED&from=2027-01-02')
  const next = updateRecordFilter(current, 'to', '2027-01-05')
  assert.equal(next.get('sort'), 'upcoming')
  assert.equal(next.get('status'), 'CONFIRMED')
  assert.equal(next.get('from'), '2027-01-02')
  assert.equal(next.get('to'), '2027-01-05')
  assert.equal(updateRecordFilter(next, 'from', '').has('from'), false)
})

test('changing a date bound clears only the incompatible opposite bound', () => {
  const current = new URLSearchParams('sort=upcoming&status=CONFIRMED&from=2027-01-02&to=2027-01-05')
  const later = updateRecordFilter(current, 'from', '2027-01-06')
  assert.equal(later.get('from'), '2027-01-06')
  assert.equal(later.get('to'), null)
  assert.equal(later.get('status'), 'CONFIRMED')
  assert.equal(later.get('sort'), 'upcoming')
  const earlier = updateRecordFilter(current, 'to', '2027-01-01')
  assert.equal(earlier.get('from'), null)
  assert.equal(earlier.get('to'), '2027-01-01')
  assert.equal(updateRecordFilter(current, 'from', '2027-01-05').get('to'), '2027-01-05')
  assert.equal(current.get('to'), '2027-01-05')
})
