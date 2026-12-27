import { useAdminCopy } from '../../../shared/localization/adminCopy'
import { useBookingViewed } from '../bookingReadState'

export function BookingUnreadBadge({ id }: { id: number }) {
  const t = useAdminCopy()
  const viewed = useBookingViewed(id)
  if (viewed) return null
  return (
    <span className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold leading-none text-blue-800 ring-1 ring-inset ring-blue-200">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-blue-600" />{t("Unread")} </span>
  )
}
