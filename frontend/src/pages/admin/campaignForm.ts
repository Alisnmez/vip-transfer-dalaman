import { londonInput, londonInstant } from '../../features/booking/londonTime.ts'

export function campaignDates(start: string, end: string, required = false, original?: { startsAt: string | null; endsAt: string | null }) {
  const invalid = (error: string) => ({ startsAt: null, endsAt: null, error })
  if (required && (!start || !end)) return invalid('Choose both a booking start and an end time.')
  let startsAt: string | null
  let endsAt: string | null
  try {
    // Editing a name or status must not silently truncate a saved instant to minutes.
    startsAt = start ? (original?.startsAt && londonInput(original.startsAt) === start ? original.startsAt : londonInstant(start)) : null
    endsAt = end ? (original?.endsAt && londonInput(original.endsAt) === end ? original.endsAt : londonInstant(end)) : null
  } catch {
    return invalid('Choose valid UK dates and times outside the ambiguous or missing clock-change hour.')
  }
  if (startsAt && endsAt && Date.parse(startsAt) >= Date.parse(endsAt)) {
    return invalid('The end time must be later than the start time.')
  }
  return { startsAt, endsAt, error: null }
}

type BookingPeriod = { id: number; name: string; active: boolean; starts_at: string; ends_at: string }
export function campaignOverlap(
  startsAt: string | null,
  endsAt: string | null,
  active: boolean,
  rows: BookingPeriod[],
  editingId?: number,
) {
  if (!active || !startsAt || !endsAt) return null
  const overlap = rows.find(row => row.active && row.id !== editingId
    && Date.parse(row.starts_at) < Date.parse(endsAt)
    && Date.parse(row.ends_at) > Date.parse(startsAt))
  return overlap ? `This overlaps the active period “${overlap.name}”. Change the dates or save it as inactive.` : null
}

export function offerValueError(discountType: 'PERCENTAGE' | 'FIXED', value: number, usageLimit: number | null, usedCount = 0) {
  if (!Number.isFinite(value) || value <= 0 || value >= 100000000) return 'Enter a discount greater than zero and below 100,000,000.'
  if (discountType === 'PERCENTAGE' && value >= 100) return 'The percentage discount must be less than 100%.'
  if (usageLimit !== null && (!Number.isSafeInteger(usageLimit) || usageLimit < 1)) return 'Use a whole-number usage limit of at least 1, or leave it blank for unlimited use.'
  if (usageLimit !== null && usageLimit < usedCount) return `The usage limit cannot be below the ${usedCount} uses already recorded.`
  return null
}

export function toggleCampaignSelection(selected: string[], value: string) {
  return selected.includes(value) ? selected.filter(item => item !== value) : [...selected, value]
}

export function matchesCampaignSearch(label: string, query: string) {
  return label.toLocaleLowerCase('en-GB').includes(query.trim().toLocaleLowerCase('en-GB'))
}
