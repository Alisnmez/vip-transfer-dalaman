// Preview names never enter the tariff catalogue or a booking payload.
export const previewStops = {
  AYT: ['Side', 'Belek', 'Lara', 'Kundu', 'Kaş', 'Kalkan'],
  BJV: ['Bodrum', 'Torba', 'Gümbet', 'Bitez', 'Yalıkavak', 'Turgutreis'],
} as const

export type AirportChoice = 'DLM' | keyof typeof previewStops | 'invalid'

export function requestedAirport(search: string): AirportChoice {
  const values = new URLSearchParams(search).getAll('origin')
  if (values.length === 0) return 'DLM'
  if (values.length !== 1) return 'invalid'
  switch (values[0].trim().toUpperCase()) {
    case 'DLM': case 'DALAMAN AIRPORT': return 'DLM'
    case 'AYT': case 'ANTALYA AIRPORT': return 'AYT'
    case 'BJV': case 'BODRUM AIRPORT': case 'MILAS-BODRUM AIRPORT': return 'BJV'
    default: return 'invalid'
  }
}

export function previewHost(hostname: string) {
  return ['dw-test-web-test.up.railway.app', 'localhost', '127.0.0.1'].includes(hostname)
}
