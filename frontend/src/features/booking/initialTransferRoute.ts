import { normalizeDestinationSearch } from '../../shared/localization/destinationSearch.ts'
import { transferPrices } from './pricing.ts'

const airport = 'Dalaman Airport'
const destinations = [...new Set(transferPrices.map(price => price.destination))]

export function initialTransferRoute(
  requestedDestination: string | null,
  draft: { pickUpLocation?: string; dropOffLocation?: string },
) {
  const query = normalizeDestinationSearch(requestedDestination ?? '', 'en')
  // An area is not a precise destination. Never reuse a previous hotel's fare.
  if (/^bodrum\b/.test(query)) return { pickUpLocation: airport, dropOffLocation: '' }
  const destination = query
    ? destinations.find(name => normalizeDestinationSearch(name, 'en') === query)
      ?? destinations.find(name => normalizeDestinationSearch(name, 'en').includes(query))
    : undefined

  return destination
    ? { pickUpLocation: airport, dropOffLocation: destination }
    : { pickUpLocation: draft.pickUpLocation || airport, dropOffLocation: draft.dropOffLocation ?? '' }
}
