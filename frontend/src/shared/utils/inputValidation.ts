// Shared public-form input rules. Validate again on submit and on the server.
const nameCharacters = /^[\p{L}\p{M}][\p{L}\p{M} '\u2019-]*$/u
export function sanitizePersonName(value: string): string {
  return value.normalize('NFC').replace(/[^\p{L}\p{M} '\u2019-]/gu, '').slice(0, 80)
}
export function isValidPersonName(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length >= 2 && trimmed.length <= 80 && nameCharacters.test(trimmed) && /\p{L}/u.test(trimmed)
}
export function sanitizePhoneDigits(value: string, limit = 15): string {
  return value.replace(/\D/g, '').slice(0, limit)
}

function compactPhone(input: string): string {
  return input.trim().replace(/[\s().\u2010-\u2015-]/g, '')
}

// The UK trunk zero is for national dialling only. Do not truncate on paste.
export function ukNationalNumber(input: string): string | null {
  const compact = compactPhone(input)
  const national = compact.replace(/^(?:\+44|0044|44(?=\d{9,10}$))/, '').replace(/^0/, '')
  return /^(?:7\d{9}|[123589]\d{8,9})$/.test(national) ? national : null
}

// A local number is ambiguous. Only an explicit international prefix can switch the default.
export function passengerDiallingCode(input: string, current: string, manuallySelected: boolean): string {
  if (manuallySelected) return current
  const prefix = compactPhone(input).replace(/^00/, '+')
  if (prefix.startsWith('+49')) return '+49'
  if (prefix.startsWith('+44')) return '+44'
  return current
}

// Keep the full input during editing. Only remove known formatting and prefixes on submit.
export function passengerNationalNumber(input: string, countryCode: string): string | null {
  if (countryCode === '+44') return ukNationalNumber(input)
  const compact = compactPhone(input).replace(/^00/, '+')
  if (compact.startsWith('+') && !compact.startsWith(countryCode)) return null
  let national = compact.startsWith('+') ? compact.slice(countryCode.length) : compact
  if (countryCode === '+49') {
    national = national.replace(/^0/, '')
    if (national.startsWith('0')) return null
  }
  if (countryCode === '+90' && /^05\d{9}$/.test(national)) national = national.slice(1)
  if (countryCode === '+7' && /^8\d{10}$/.test(compact)) national = compact.slice(1)
  if (!/^\d{7,14}$/.test(national) || countryCode.length - 1 + national.length > 15) return null
  if (countryCode === '+90' && !/^5\d{9}$/.test(national)) return null
  if ((countryCode === '+1' || countryCode === '+7') && national.length !== 10) return null
  return national
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(trimmed)
}
export function normalizeFlightNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
}
