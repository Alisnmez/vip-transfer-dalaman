export function BookingPager({ label, top = false, page, totalPages, disabled = false, onPage }: {
  label: string
  top?: boolean
  page: number
  totalPages: number
  disabled?: boolean
  onPage: (page: number) => void
}) {
  const control = 'min-h-11 rounded-lg border border-outline-variant bg-white px-3 text-sm font-semibold text-admin-primary disabled:opacity-40'
  return (
    <nav aria-label={`${label} pages${top ? ' (top)' : ''}`} className="flex flex-wrap items-center gap-2">
      <button type="button" className={control} disabled={disabled || page < 1} aria-label={top ? `Previous ${label.toLowerCase()} page` : undefined} onClick={() => onPage(page - 1)}>Previous</button>
      <span className="whitespace-nowrap px-1 text-sm tabular-nums text-on-surface-variant">Page {page + 1} of {totalPages}</span>
      <button type="button" className={control} disabled={disabled || page + 1 >= totalPages} aria-label={top ? `Next ${label.toLowerCase()} page` : undefined} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  )
}
