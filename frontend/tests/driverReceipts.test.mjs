import test from 'node:test'
import assert from 'node:assert/strict'
import { asPence, readCost, legFare, receiptGroup, receiptTotals, receiptSources } from '../src/features/booking/driverReceipts.ts'

test('agreed cost accepts GBP and TRY with a fixed manual rate and exact rounding', () => {
  assert.equal(asPence(readCost('37.50', 'GBP', '')), 3750)
  assert.equal(asPence(readCost('2250,00', 'TRY', '60,000000')), 3750)
  assert.equal(asPence(readCost('0.01', 'TRY', '2')), 1)
  assert.equal(asPence(readCost('0', 'GBP', '')), 0)
  for (const amount of ['', 'NaN', '1e3', '-1', '1.001', '1,200.20', '1000000']) {
    assert.equal(readCost(amount, 'GBP', ''), null)
  }
  for (const rate of ['', '-2', '0', '1.0000001', '1e3']) assert.equal(readCost('100', 'TRY', rate), null)
  assert.equal(readCost('20', 'EUR', ''), null)
})

test('two directions never duplicate the fare, including the odd penny', () => {
  assert.equal(legFare(89.50, true, 'outbound'), 4475)
  assert.equal(legFare(89.51, true, 'outbound'), 4476)
  assert.equal(legFare(89.51, true, 'return'), 4475)
  assert.equal(legFare(89.51, false, 'outbound'), 8951)
  assert.equal(legFare(null, false, 'outbound'), null)
})

test('completed trips remain outstanding until receipt, and adjustments never inflate income', () => {
  const row = { driver: 'A', pickup: 'DLM', destination: 'Dalyan', amountPence: 1250, farePence: 5000 }
  const rows = [row, {...row, receivedAt: '2026-12-30T16:30:00Z'}, {...row, amountPence: null},
    {...row, review: true}, {...row, driver: 'B', amountPence: -200}, {...row, amountPence: 0}]
  assert.deepEqual(rows.map(receiptGroup), ['waiting', 'received', 'waiting', 'review', 'noDue', 'noDue'])
  assert.deepEqual(receiptTotals(rows), {waiting:1250, received:1250, margin:2300, cost:17700, missing:1, review:1})
  assert.equal(receiptSources(rows, true).length, 2)
  assert.equal(receiptSources(rows, false)[0].margin, 2300)
})
