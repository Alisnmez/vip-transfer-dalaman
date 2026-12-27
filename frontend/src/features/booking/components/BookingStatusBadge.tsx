import { useAdminCopy } from '../../../shared/localization/adminCopy'
import { adminBookingStatusLabel } from '../formatters'

const colors: Record<string, string> = {
  'Legacy pending': 'bg-amber-100 text-amber-950',
  'Confirmed': 'bg-emerald-100 text-emerald-900',
  Completed: 'bg-slate-200 text-slate-700',
  Cancelled: 'bg-rose-100 text-rose-900',
}

export function BookingStatusBadge({ status }: { status?: string | null }) {
  const t = useAdminCopy()
  const label = adminBookingStatusLabel(status)
  return <span className={`inline-flex shrink-0 rounded-full px-3 py-1 text-xs font-bold ${colors[label] ?? 'bg-slate-100 text-slate-800'}`}>{t(label)}</span>
}
