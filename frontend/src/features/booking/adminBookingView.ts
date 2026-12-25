/** The unfiltered operations route is distinct from the reservation record list. */
export function isOperationsView(params: URLSearchParams): boolean {
  return params.has('view') || params.size === 0
}

export function updateRecordFilter(params: URLSearchParams, key: string, value: string): URLSearchParams {
  const next = new URLSearchParams(params)
  if (value && value !== 'all') next.set(key, value)
  else next.delete(key)
  const from = next.get('from')
  const to = next.get('to')
  if (from && to && from > to) {
    // Keep the bound the operator just changed; the other no longer fits.
    if (key === 'from') next.delete('to')
    if (key === 'to') next.delete('from')
  }
  if (!next.has('sort')) next.set('sort', 'newest')
  return next
}
