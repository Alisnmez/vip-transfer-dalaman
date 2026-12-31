import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calendarLegsByDay } from '../src/features/booking/calendarLegs.ts'

const fixture = { id: 901, customerName: 'Calendar fixture', transferDateTime: '2027-06-17T14:10:00',
  returnDateTime: '2027-07-04T15:25:00', pickUpLocation: 'Airport', dropOffLocation: 'Marina',
  passengerCount: 2, price: 90, status: 'CONFIRMED' }

test('round trip in separate months keeps its own local date, time, direction and booking ID', () => {
  const june = calendarLegsByDay([fixture], new Set(['2027-06-17']))
  const july = calendarLegsByDay([fixture], new Set(['2027-07-04']))
  assert.deepEqual([...june.keys()], ['2027-06-17'])
  assert.deepEqual([...july.keys()], ['2027-07-04'])
  assert.deepEqual(june.get('2027-06-17'), [{ key: '901:Outbound', booking: fixture, direction: 'Outbound',
    pickupTime: fixture.transferDateTime, origin: 'Airport', destination: 'Marina' }])
  assert.deepEqual(july.get('2027-07-04'), [{ key: '901:Return', booking: fixture, direction: 'Return',
    pickupTime: fixture.returnDateTime, origin: 'Marina', destination: 'Airport' }])
})

test('overlapping month responses do not duplicate legs and both legs on a single day are sorted', () => {
  const sameDay = { ...fixture, transferDateTime: '2027-07-04T00:01:00' }
  const earlier = { ...fixture, id: 902, transferDateTime: '2027-07-04T00:00:00', returnDateTime: null }
  const day = '2027-07-04'
  const byDay = calendarLegsByDay([sameDay, earlier, sameDay], new Set([day]))
  assert.deepEqual(byDay.get(day).map(r => r.key), ['902:Outbound', '901:Outbound', '901:Return'])
  assert.equal(byDay.get(day).at(-1).booking.price, 90)
})

test('cross-month week includes each leg once and excludes pickups outside its visible days', () => {
  const spanning = { ...fixture, transferDateTime: '2027-06-30T23:59:00', returnDateTime: '2027-07-01T00:00:00' }
  const byDay = calendarLegsByDay([spanning, spanning], new Set(['2027-06-30', '2027-07-01']))
  assert.equal(byDay.get('2027-06-30').length, 1)
  assert.equal(byDay.get('2027-07-01').length, 1)
  assert.equal(calendarLegsByDay([spanning], new Set(['2027-07-02'])).size, 0)
})

test('one-way and legacy missing return dates do not produce phantom legs', () => {
  for (const returnDateTime of [undefined, null, '']) {
    const byDay = calendarLegsByDay([{ ...fixture, returnDateTime }], new Set(['2027-06-17', '2027-07-04']))
    assert.equal(byDay.size, 1)
    assert.equal(byDay.get('2027-06-17').length, 1)
  }
})
