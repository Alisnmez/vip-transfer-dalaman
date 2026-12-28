import type { Language } from '../../shared/localization/language'

/** Shared public currency format; GBP remains the server's canonical fare currency. */
export function formatCurrency(price: number, currency: 'GBP' | 'EUR' = 'GBP', language: Language | 'tr' = 'en'): string {
  const locale = { en: 'en-GB', de: 'de-DE', ru: 'ru-RU', tr: 'tr-TR', lt: "lt-LT" }[language]
  return new Intl.NumberFormat(locale, {
    style: 'currency', currency, minimumFractionDigits: 2, maximumFractionDigits: 2,
  }).format(price)
}

// Booking timestamps from Spring LocalDateTime are local Turkey wall-clock times.
// Do not pass them to new Date(): the browser timezone would shift the display.
const turkeyClock = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Europe/Istanbul',
  year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit',
  hourCycle: 'h23',
})

export function turkeyNowLocal(): string {
  return turkeyClock.format(new Date()).replace(' ', 'T')
}

// Presentation only. Preserve local wall-clock values in the API, drafts and receipts.
export function bookingScheduleLabel(value: string, language: Language): string {
  if (language === 'lt') return value.replace('T', ' ').slice(0, 16)
  return language === 'tr'
    ? value.replace(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?$/, '$3.$2.$1 $4')
    : value
}

export function bookingTripLabel(value: string | null | undefined, language: Language) {
  if (!value || (language !== 'tr' && language !== 'lt')) return value
  switch (value.trim().toLowerCase().replace(/[_ ]/g, '-')) {
    case 'one-way': return language === 'lt' ? 'Į vieną pusę' : 'Tek Yön'
    case 'round-trip': return language === 'lt' ? 'Į abi puses' : 'Gidiş-Dönüş'
    default: return value
  }
}

export function formatTransferDateTime(value: string): string {
  return value ? value.replace('T', ' ').slice(0, 16) : 'Not provided'
}

export function bookingStatus(value?: string | null): string {
  return typeof value === 'string' && value.trim() ? value : 'UNKNOWN'
}

export function adminBookingStatusLabel(value?: string | null): string {
  const status = bookingStatus(value)
  if (status === 'PENDING') return 'Legacy pending'
  if (status === 'UNKNOWN') return 'Unspecified'
  return status.charAt(0) + status.slice(1).toLowerCase()
}

/** Describe the saved server state, never infer confirmation from successful submission. */
export function bookingStatusMessage(value?: string | null): string {
  switch (bookingStatus(value)) {
    case 'CONFIRMED': return 'Your transfer booking is confirmed. Please keep your booking reference.'
    case 'COMPLETED': return 'This transfer has been completed.'
    case 'CANCELLED': return 'This booking has been cancelled.'
    case 'PENDING': return 'This legacy booking is awaiting confirmation. Please contact us for an update.'
    default: return 'The booking status is unspecified. Please check Manage Booking or contact us for the current status.'
  }
}

const receivedTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short',
})

export function formatBookingReceivedAt(value?: string | null): string {
  if (!value) return 'Not recorded'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Not recorded' : receivedTime.format(date)
}
