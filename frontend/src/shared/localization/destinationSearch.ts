import { destinationGroups } from '../../features/booking/destinationGroups.ts'

// Display search only. Return the original catalogue key when a suggestion is selected.
export function normalizeDestinationSearch(value: string, language: string) {
  return value.trim().toLocaleLowerCase(language === 'tr' ? 'tr-TR' : 'en')
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
    .replace(/\bolu[\s-]+deniz\b/g, 'oludeniz')
}

const bodrumArea = new Set(destinationGroups.find(group => group.label === 'BODRUM & MILAS DESTINATIONS')?.names)

export function matchesDestination(key: string, label: string, query: string, language: string) {
  const name = normalizeDestinationSearch(key, language)
  if (name.includes(query) || normalizeDestinationSearch(label, language).includes(query)) return true
  return bodrumArea.has(key) && (query === 'bodrum' || (query.startsWith('bodrum ') && name.includes(query.slice(7))))
}
