import { useAdminCopy } from '../../shared/localization/adminCopy'
export function BookingPager({ label, top = false, page, totalPages, disabled = false, onPage }: {
  label: string
  top?: boolean
  page: number
  totalPages: number
  disabled?: boolean
  onPage: (page: number) => void
}) {
  const t = useAdminCopy()
  const control = 'min-h-11 rounded-lg border border-outline-variant bg-white px-3 text-sm font-semibold text-admin-primary disabled:opacity-40'
  return (
    <nav aria-label={t("[0] pages[1]", label, top ? ' ' + t('(top)') : '')} className="flex flex-wrap items-center gap-2">
      <button type="button" className={control} disabled={disabled || page < 1} aria-label={top ? t("Previous [0] page", label.toLocaleLowerCase(t('en-GB'))) : undefined} onClick={() => onPage(page - 1)}>{t("Previous")}</button>
      <span className="whitespace-nowrap px-1 text-sm tabular-nums text-on-surface-variant">{t("Page")} {page + 1} {t("of")} {totalPages}</span>
      <button type="button" className={control} disabled={disabled || page + 1 >= totalPages} aria-label={top ? t("Next [0] page", label.toLocaleLowerCase(t('en-GB'))) : undefined} onClick={() => onPage(page + 1)}>{t("Next")}</button>
    </nav>
  )
}
