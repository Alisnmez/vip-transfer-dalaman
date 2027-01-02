export type DriverCost = { minor: number; currency: 'GBP' | 'TRY'; tryPerGbp: string | null }

export type DriverReceipt = {
  bookingId: number
  leg: 'outbound' | 'return'
  pickup: string
  destination: string
  pickupTime: string
  driver: string
  phone: string
  plate: string
  farePence: number | null
  cost: DriverCost | null
  amountPence: number | null
  receivedAt: string | null
  review: boolean
  revision: number
  dispatchRevision: number
}

// An empty cost is unknown. A deliberately entered zero is a valid, distinct value.
export function readCost(amount: string, currency: string, fx: string): DriverCost | null {
  const match = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(amount.trim())
  if (!match) return null
  const minor = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
  if (currency === 'GBP') return { minor, currency, tryPerGbp: null }
  const rate = fx.trim().replace(',', '.')
  if (currency !== 'TRY' || !/^\d{1,6}(?:\.\d{1,6})?$/.test(rate) || Number(rate) <= 0) return null
  return { minor, currency, tryPerGbp: rate }
}

export function asPence(cost: DriverCost) {
  if (cost.currency === 'GBP') return cost.minor
  // Six decimal places, integer division with half-up rounding, as on the server.
  const [whole, fraction = ''] = (cost.tryPerGbp ?? '').split('.')
  const rate = BigInt(whole + fraction.padEnd(6, '0'))
  if (rate <= 0n) throw new RangeError('Missing exchange rate')
  return Number((BigInt(cost.minor) * 1000000n + rate / 2n) / rate)
}

export function legFare(price: number | null | undefined, returning: boolean, leg: string) {
  if (price == null || !Number.isFinite(price) || price < 0) return null
  const total = Math.round(price * 100)
  if (!returning) return total
  return leg === 'return' ? Math.floor(total / 2) : Math.ceil(total / 2)
}

export function receiptGroup(row: DriverReceipt) {
  if (row.review) return 'review'
  if (row.receivedAt) return 'received'
  if (row.amountPence != null && row.amountPence <= 0) return 'noDue'
  return 'waiting'
}

function emptyAmounts() {
  return { fares: 0, cost: 0, margin: 0, waiting: 0, received: 0 }
}

// Only count priced journeys. A loss reduces the margin, never the money already collected.
function includeJourney(amounts: ReturnType<typeof emptyAmounts>, row: DriverReceipt) {
  if (row.review || row.amountPence == null || row.farePence == null) return false
  amounts.fares += row.farePence
  amounts.cost += row.farePence - row.amountPence
  amounts.margin += row.amountPence
  if (row.receivedAt) amounts.received += row.amountPence
  else if (row.amountPence > 0) amounts.waiting += row.amountPence
  return true
}

export function receiptTotals(rows: DriverReceipt[]) {
  const totals = { ...emptyAmounts(), missing: 0, review: 0 }
  for (const row of rows) {
    if (row.review) totals.review++
    else if (!includeJourney(totals, row)) totals.missing++
  }
  return totals
}

export function receiptSources(rows: DriverReceipt[], byDriver: boolean) {
  const groups = new Map<string, ReturnType<typeof emptyAmounts> & { label: string; count: number }>()
  for (const row of rows) {
    const label = byDriver ? [row.driver, row.phone || row.plate].filter(Boolean).join(' · ')
      : row.pickup + ' → ' + row.destination
    const group = groups.get(label) ?? { label, count: 0, ...emptyAmounts() }
    if (!includeJourney(group, row)) continue
    group.count++
    groups.set(label, group)
  }
  return Array.from(groups.values()).sort((a, b) => b.waiting - a.waiting || b.received - a.received || b.margin - a.margin)
}
