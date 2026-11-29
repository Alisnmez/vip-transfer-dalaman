// GBP remains the canonical booking/API currency. EUR is a secondary cash-settlement
// alternative at the owner's fixed ratio: £42.50 = €53.00, exactly 106 / 85.
// Latest owner override: quoted EUR fares round UP to €0.50, not nearest cents.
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

/** Fixed ratio and explicit upward €0.50 quoted-fare rounding; not live FX. */
export function convertGbpToEur(amount: number): number {
  const { numerator, denominator } = decimalCents(amount)
  const divisor = denominator * 85n * 50n
  return fromCents(((numerator * 106n + divisor - 1n) / divisor) * 50n)
}

/** Guard draft/catalogue amounts before rendering optional secondary cash amounts. */
export function isValidCashFare(amount: unknown): amount is number {
  if (typeof amount !== 'number') return false
  try {
    convertGbpToEur(amount)
    return true
  } catch {
    return false
  }
}

/**
 * Split the combined quoted total 50/50 in each currency, not individual leg fares.
 * The first payment rounds half up to cents; the second is the exact remainder.
 * Only the combined EUR quote is uplifted to €0.50, never the split payments.
 * Arrival/return keys mean first/second service day for reverse-start journeys too.
 * Display only; this does not establish any cancellation or refund entitlement.
 */
export function getRoundTripPaymentSplit(totalGbp: number) {
  const total = toCents(totalGbp)
  const first = roundedRatio(total, 1n, 2n)
  const totalEur = toCents(convertGbpToEur(totalGbp))
  const firstEur = roundedRatio(totalEur, 1n, 2n)
  return {
    totalGbp: fromCents(total),
    arrivalDayGbp: fromCents(first),
    returnDayGbp: fromCents(total - first),
    totalEur: fromCents(totalEur),
    arrivalDayEur: fromCents(firstEur),
    returnDayEur: fromCents(totalEur - firstEur),
  }
}
