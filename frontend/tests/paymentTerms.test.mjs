import assert from 'node:assert/strict'
import { test } from 'node:test'
import { convertGbpToEur, convertRoundTripGbpToEur, getRoundTripPaymentSplit, isValidCashFare } from '../src/features/booking/paymentTerms.ts'
import { transferPrices } from '../src/features/booking/pricing.ts'

const cents = (amount) => Math.round(amount * 100)

function assertHalves(split) {
  for (const currency of ['Gbp', 'Eur']) {
    const total = cents(split[`total${currency}`])
    const first = cents(split[`arrivalDay${currency}`])
    const second = cents(split[`returnDay${currency}`])
    assert.equal(first, Math.floor((total + 1) / 2))
    assert.equal(second, total - first)
    assert.equal(first + second, total)
    assert.ok(first >= second && first - second <= 1)
  }
}

test('one-way EUR tariff uses fixed 106/85 then rounds UP to €0.50', () => {
  for (const [gbp, eur] of [[42.5, 53], [85, 106], [85.5, 107], [45.5, 57], [90, 112.5], [28.5, 36], [57, 71.5]]) {
    assert.equal(convertGbpToEur(gbp), eur)
  }
  assert.equal(convertGbpToEur(52.77 * 85 / 106), 53)
  assert.equal(convertGbpToEur(52.13 * 85 / 106), 52.5)
  assert.equal(convertGbpToEur(1), 1.5)
  assert.equal(convertGbpToEur(0), 0)
  assert.equal(Object.is(convertGbpToEur(-0), -0), false)
  assert.equal(convertGbpToEur(0.01), 0.5)
})

test('exact whole/half-euro boundaries are not uplifted by floating-point errors', () => {
  assert.equal(convertGbpToEur(21.25), 26.5)
  assert.equal(convertGbpToEur(42.5), 53)
  assert.equal(convertGbpToEur(63.75), 79.5)
  assert.equal(convertGbpToEur(21.24), 26.5)
  assert.equal(convertGbpToEur(21.26), 27)
  assert.equal(convertRoundTripGbpToEur(42.5), 53)
  assert.equal(convertRoundTripGbpToEur(42.50002), 54)
})

test('invalid, nonnumeric, negative and unsafe cash amounts cannot become displayed fares', () => {
  for (const value of [-1, -0.001, NaN, Infinity, -Infinity, Number.MAX_VALUE, 1e14, '42.50', null, undefined]) {
    assert.equal(isValidCashFare(value), false)
    assert.throws(() => convertGbpToEur(value), RangeError)
    assert.throws(() => convertRoundTripGbpToEur(value), RangeError)
  }
  for (const value of [0, -0, 0.01, 42.5, 10000]) assert.equal(isValidCashFare(value), true)
})

test('£42.50 one-way means £85 return and £42.50/€53 on each service day', () => {
  assert.equal(getRoundTripPaymentSplit.length, 1)
  assert.deepEqual(getRoundTripPaymentSplit(85), {
    totalGbp: 85, arrivalDayGbp: 42.5, returnDayGbp: 42.5,
    totalEur: 106, arrivalDayEur: 53, returnDayEur: 53,
  })
})

test('EUR return price doubles the rounded one-way tariff, not a separately converted total', () => {
  assert.equal(convertGbpToEur(28.5), 36)
  assert.equal(convertRoundTripGbpToEur(57), 72)
  assert.equal(convertRoundTripGbpToEur(90), 113)
  assert.equal(convertRoundTripGbpToEur(82), 103)
  const split = getRoundTripPaymentSplit(57)
  assert.equal(split.arrivalDayEur, 36)
  assert.equal(split.returnDayEur, 36)
  assertHalves(split)
})

test('legacy quoted GBP totals keep exact halves without rewriting their stored fare', () => {
  assert.deepEqual(getRoundTripPaymentSplit(85.5), {
    totalGbp: 85.5, arrivalDayGbp: 42.75, returnDayGbp: 42.75,
    totalEur: 107, arrivalDayEur: 53.5, returnDayEur: 53.5,
  })
  for (const total of [0, -0, 0.01, 0.02, 0.03, 1, 1.01, 85.51]) assertHalves(getRoundTripPaymentSplit(total))
  const odd = getRoundTripPaymentSplit(85.51)
  assert.equal(odd.arrivalDayGbp, 42.76)
  assert.equal(odd.returnDayGbp, 42.75)
  const tiny = getRoundTripPaymentSplit(0.01)
  assert.equal(tiny.arrivalDayGbp, 0.01)
  assert.equal(tiny.returnDayGbp, 0)
  assert.equal(tiny.arrivalDayEur, 0.5)
  assert.equal(tiny.returnDayEur, 0.5)
  const decimalTie = getRoundTripPaymentSplit(1.005)
  assert.equal(decimalTie.totalGbp, 1.01)
  assert.equal(decimalTie.arrivalDayGbp, 0.51)
  assert.equal(decimalTie.returnDayGbp, 0.5)
})

test('round-trip helper rejects invalid combined totals rather than fabricating amounts', () => {
  for (const total of [-1, -0.001, NaN, Infinity, -Infinity, 1e14, Number.MAX_VALUE, '85', null, undefined]) {
    assert.throws(() => getRoundTripPaymentSplit(total), RangeError)
  }
})

test('all canonical GBP and EUR return quotes are twice one-way and each service day equals one-way', () => {
  for (const fare of transferPrices) {
    const gbpCents = BigInt(cents(fare.oneWay))
    const expectedEurCents = Number((gbpCents * 106n + 4249n) / 4250n * 50n)
    assert.equal(cents(convertGbpToEur(fare.oneWay)), expectedEurCents)
    assert.equal(cents(fare.roundTrip), cents(fare.oneWay) * 2)
    const split = getRoundTripPaymentSplit(fare.roundTrip)
    assert.equal(split.totalGbp, fare.roundTrip)
    assert.equal(cents(split.totalEur), expectedEurCents * 2)
    assert.equal(split.arrivalDayGbp, fare.oneWay)
    assert.equal(split.returnDayGbp, fare.oneWay)
    assert.equal(cents(split.arrivalDayEur), expectedEurCents)
    assert.equal(split.arrivalDayEur, split.returnDayEur)
    assertHalves(split)
    assert.doesNotMatch(Object.keys(split).join(' '), /deposit|fare/i)
  }
})

test('rational tariff calculation preserves supplied precision before dividing into legs', () => {
  assert.equal(convertGbpToEur(21.25001), 27)
  assert.equal(convertGbpToEur(21.24999), 26.5)
  assert.equal(convertGbpToEur(1e-7), 0.5)
  assert.equal(convertRoundTripGbpToEur(42.50002), 54)
  assert.equal(convertRoundTripGbpToEur(42.49998), 53)
  for (const total of [21.25001, 21.24999, 1e-7]) {
    const split = getRoundTripPaymentSplit(total)
    assert.equal(split.totalEur, convertRoundTripGbpToEur(total))
    assertHalves(split)
  }
})
