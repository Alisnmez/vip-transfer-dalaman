// Destinations are allowlisted for links and saved drafts. Amounts come only from the scoped API.
export const regionalStops: Record<'AYT' | 'BJV', readonly string[]> = {
  AYT: ["Side","Belek","Lara","Kundu","Kaş","Kalkan","Antalya City Center","Konyaaltı","Kadriye","Boğazkent","Manavgat","Kemer","Tekirova","Alanya","Mahmutlar","Olimpos"],
  BJV: ["Bodrum Town Centre","Torba","Gümbet","Bitez","Yalıkavak","Turgutreis","Güllük","Güvercinlik","Ortakent","Akyarlar","Gümüşlük","Göltürkbükü","Gündoğan","İçmeler (Bodrum)","Yalıçiftlik","Türkbükü"],
}

export const airportNames = { DLM: 'Dalaman Airport', AYT: 'Antalya Airport', BJV: 'Milas-Bodrum Airport' } as const
export type AirportCode = keyof typeof airportNames
export type AirportChoice = AirportCode | 'invalid'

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

export function catalogueHost(hostname: string) {
  return hostname === 'dalamanway.com' || hostname === 'www.dalamanway.com' || previewHost(hostname)
}

export function regionalBookingHost(hostname: string) {
  // The Railway proxy intentionally supports catalogue and quote reads only.
  return catalogueHost(hostname) && hostname !== 'dw-test-web-test.up.railway.app'
}

export function airportCode(location: unknown): AirportCode | undefined {
  return (Object.keys(airportNames) as AirportCode[]).find(code => airportNames[code] === location)
}

export function airportQuery(code: AirportCode) {
  return code === 'DLM' ? '' : '?origin=' + code
}

export function savedAirport() {
  try {
    const saved = JSON.parse(sessionStorage.getItem('bookingTransferInfo') || '{}')
    return airportCode(saved?.pickUpLocation) ?? airportCode(saved?.dropOffLocation)
  } catch { return undefined }
}

export function regionalRoute(code: 'AYT' | 'BJV', requested: string | null, draft: { pickUpLocation?: string; dropOffLocation?: string }) {
  const airport = airportNames[code]
  const stops = regionalStops[code]
  if (!requested) {
    if (draft.dropOffLocation === airport && draft.pickUpLocation && stops.includes(draft.pickUpLocation)) {
      return { pickUpLocation: draft.pickUpLocation, dropOffLocation: airport }
    }
    if (draft.pickUpLocation === airport && draft.dropOffLocation && stops.includes(draft.dropOffLocation)) {
      return { pickUpLocation: airport, dropOffLocation: draft.dropOffLocation }
    }
  }
  const name = requested === 'Bodrum' ? 'Bodrum Town Centre' : requested
  return { pickUpLocation: airport, dropOffLocation: name && stops.includes(name) ? name : '' }
}
