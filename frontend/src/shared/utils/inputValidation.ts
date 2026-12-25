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

// The UK trunk zero is for national dialling only. Do not truncate on paste.
export function ukNationalNumber(input: string): string | null {
  const compact = input.trim().replace(/[\s().\u2010-\u2015-]/g, '')
  const national = compact.replace(/^(?:\+44|0044|44(?=\d{9,10}$))/, '').replace(/^0/, '')
  return /^(?:7\d{9}|[123589]\d{8,9})$/.test(national) ? national : null
}

export function isValidEmail(value: string): boolean {
  const trimmed = value.trim()
  return trimmed.length <= 254 && /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(trimmed)
}
export function normalizeFlightNumber(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12)
}
