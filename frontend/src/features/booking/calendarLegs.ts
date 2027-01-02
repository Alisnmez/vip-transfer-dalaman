import type { Booking } from './types'

export type CalendarLeg = {
  key: string
  booking: Booking
  direction: 'Outbound' | 'Return'
  pickupTime: string
  origin: string
  destination: string
}

/** Project each scheduled local pickup into a separate card. Monthly responses can overlap. */
export function calendarLegsByDay(bookings: readonly Booking[], visibleDays: ReadonlySet<string>) {
  const byDay = new Map<string, CalendarLeg[]>()
  const seen = new Set<string>()
  for (const booking of bookings) {
    for (const direction of ['Outbound', 'Return'] as const) {
      const returning = direction === 'Return'
      const pickupTime = returning ? booking.returnDateTime : booking.transferDateTime
      if (!pickupTime) continue
      // API dates are local Turkey wall-clock times. Do not shift them through browser time zones.
      const day = pickupTime.slice(0, 10)
      if (!visibleDays.has(day)) continue
      const key = `${booking.id}:${direction}`
      if (seen.has(key)) continue
      seen.add(key)
      const leg: CalendarLeg = {
        key, booking, direction, pickupTime,
        origin: returning ? booking.dropOffLocation : booking.pickUpLocation,
        destination: returning ? booking.pickUpLocation : booking.dropOffLocation,
      }
      const entries = byDay.get(day) ?? []
      entries.push(leg)
      byDay.set(day, entries)
    }
  }
  for (const entries of byDay.values()) {
    entries.sort((a, b) => a.pickupTime.localeCompare(b.pickupTime) || a.booking.id - b.booking.id || a.key.localeCompare(b.key))
  }
  return byDay
}
