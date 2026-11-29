// GBP remains the canonical booking/API currency. EUR is a secondary cash tariff
// at the owner's fixed ratio: £42.50 = €53.00, exactly 106 / 85.
// Round each one-way EUR tariff UP to €0.50; a return fare is exactly two of them.
const maxSafeCents = BigInt(Number.MAX_SAFE_INTEGER)

function roundedRatio(value: bigint, numerator: bigint, denominator: bigint): bigint {
  return (value * numerator * 2n + denominator) / (denominator * 2n)
}

/** Exact decimal ratio in cents; do not pre-round GBP before EUR quote conversion. */
function decimalCents(amount: number): { numerator: bigint; denominator: bigint } {
  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount < 0) {
    throw new RangeError('A cash fare must be a finite, nonnegative number.')
  }
  const [decimal, exponent = '0'] = amount.toString().split('e')
  const [whole, fraction = ''] = decimal.split('.')
  const digits = BigInt(whole + fraction)
  const scale = Number(exponent) - fraction.length + 2
  return scale >= 0
    ? { numerator: digits * 10n ** BigInt(scale), denominator: 1n }
    : { numerator: digits, denominator: 10n ** BigInt(-scale) }
}

/** Round split arithmetic to cents, half up, without binary tie errors. */
function toCents(amount: number): bigint {
  const { numerator, denominator } = decimalCents(amount)
  const cents = roundedRatio(numerator, 1n, denominator)
  if (cents > maxSafeCents) throw new RangeError('A cash fare exceeds safe integer cents.')
  return cents
}

function fromCents(cents: bigint): number {
  if (cents < 0n || cents > maxSafeCents) throw new RangeError('A cash fare exceeds safe integer cents.')
  return Number(cents) / 100
}

function eurTariffCents(amountGbp: number, legs: bigint): bigint {
  const { numerator, denominator } = decimalCents(amountGbp)
  // Divide the combined GBP fare into legs using an exact rational, before rounding.
  const divisor = denominator * legs * 85n * 50n
  return ((numerator * 106n + divisor - 1n) / divisor) * 50n * legs
}

/** Fixed ratio and explicit upward €0.50 one-way tariff rounding; not live FX. */
export function convertGbpToEur(amount: number): number {
  return fromCents(eurTariffCents(amount, 1n))
}

/** A round-trip EUR quote is twice the rounded one-way EUR tariff, not a new FX quote. */
export function convertRoundTripGbpToEur(totalGbp: number): number {
  return fromCents(eurTariffCents(totalGbp, 2n))
}

/** Guard draft/catalogue amounts before rendering optional secondary cash amounts. */
export function isValidCashFare(amount: unknown): amount is number {
  if (typeof amount !== 'number') return false
  try {
    convertGbpToEur(amount)
    convertRoundTripGbpToEur(amount)
    return true
  } catch {
    return false
  }
}

/**
 * The catalogue's return fare is twice its one-way fare; each service day pays half.
 * EUR follows the same invariant after rounding the one-way tariff, without an
 * additional uplift of either payment. Keep exact remainder handling for legacy
 * odd-cent GBP totals; this display helper never changes a saved booking fare.
 */
export function getRoundTripPaymentSplit(totalGbp: number) {
  const total = toCents(totalGbp)
  const first = roundedRatio(total, 1n, 2n)
  const totalEur = toCents(convertRoundTripGbpToEur(totalGbp))
  const firstEur = totalEur / 2n
  return {
    totalGbp: fromCents(total),
    arrivalDayGbp: fromCents(first),
    returnDayGbp: fromCents(total - first),
    totalEur: fromCents(totalEur),
    arrivalDayEur: fromCents(firstEur),
    returnDayEur: fromCents(totalEur - firstEur),
  }
}
