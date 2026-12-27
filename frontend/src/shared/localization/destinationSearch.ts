// Used only for display search; never change server catalogue keys or reservation payloads.
export function normalizeDestinationSearch(value: string, language: string) {
  if (language !== 'tr') return value.trim().toLocaleLowerCase('en')
  return value.trim().toLocaleLowerCase('tr-TR').normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
}
