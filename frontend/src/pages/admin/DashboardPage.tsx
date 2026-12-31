import { useAdminCopy } from '../../shared/localization/adminCopy'
import { DispatchCards, DashboardWork } from './DispatchPanel'
import { useBookingPage } from '../../features/booking/useBookingPage'
import { formatBookingReceivedAt } from '../../features/booking/formatters'
import { Link } from 'react-router-dom'

import { ProcessingButton } from '../../components/ProcessingButton'
import { bookingPickupMs, sortBookingsByPriority } from '../../features/booking/bookingPriority'
import { vehicleLabel } from '../../features/booking/bookingVehicles'
import { BookingStatusIndicators } from '../../features/booking/components/BookingStatusIndicators'
import { BookingUnreadBadge } from '../../features/booking/components/BookingUnreadBadge'
import { formatTransferDateTime } from '../../features/booking/formatters'
import { isBookingLive } from '../../features/booking/liveBooking'
import type { Booking } from '../../features/booking/types'
import { useBookingClock } from '../../features/booking/useBookingClock'
import { useDashboardSummary } from '../../features/booking/useDashboardSummary'

const pickupDate = (locale: string) => new Intl.DateTimeFormat(locale, { timeZone: 'Europe/Istanbul', weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
const pickupTime = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const fare = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })

function TransferList({ bookings, nowMs }: { bookings: Booking[]; nowMs: number }) {
  const t = useAdminCopy()
  return (
    <ul className="divide-y divide-outline-variant">
      {bookings.map(booking => {
        const pickup = bookingPickupMs(booking.transferDateTime)
        const details = [
          ['Vehicle', vehicleLabel(booking.vehicleId)],
          ['Passengers', booking.passengerCount],
          ['Bags', booking.luggageCount ?? '—'],
          ['Flight', booking.flightNumber || '—'],
        ]
        return (
          <li key={booking.id}>
            <Link
              to={`/admin/bookings/${booking.id}`}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] gap-3 px-4 py-5 hover:bg-surface-container-low focus-visible:outline focus-visible:-outline-offset-2 focus-visible:outline-admin-primary sm:px-6 lg:grid-cols-[9rem_minmax(0,1fr)_auto] lg:gap-4"
            >
              <time dateTime={booking.transferDateTime} className="flex flex-wrap items-baseline gap-x-2 lg:block">
                <span className="text-xl font-bold tabular-nums text-admin-primary">{pickupTime.format(pickup)}</span>
                <span className="text-sm text-on-surface-variant lg:block">{pickupDate(t('en-GB')).format(pickup)}</span>
              </time>
              <div className="col-span-2 row-start-2 min-w-0 lg:col-start-2 lg:col-span-1 lg:row-start-1">
                <p className="break-words font-semibold text-admin-primary">#{booking.id} · {booking.customerName}</p>
                <p className="mt-1 break-words text-sm">{booking.pickUpLocation} <span aria-label={t("to")}>→</span> {booking.dropOffLocation}</p>
                <dl className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                  {details.map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs text-on-surface-variant">{t(label)}</dt>
                      <dd className="font-medium">{value}</dd>
                    </div>
                  ))}
                  {booking.returnDateTime && (
                    <div>
                      <dt className="text-xs text-on-surface-variant">{t("Return")}</dt>
                      <dd className="font-medium"><time dateTime={booking.returnDateTime}>{formatTransferDateTime(booking.returnDateTime)}</time></dd>
                    </div>
                  )}
                </dl>
              </div>
              <div className="col-start-2 row-start-1 flex flex-col items-end gap-2 lg:col-start-3">
                <BookingUnreadBadge id={booking.id} />
                <BookingStatusIndicators status={booking.status} transferDateTime={booking.transferDateTime} nowMs={nowMs} />
                <span className="text-sm font-semibold tabular-nums">{fare.format(booking.price)}</span>
              </div>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

export function DashboardPage() {
  const t = useAdminCopy()
  const recent = useBookingPage({ sort: 'newest' })
  const nowMs = useBookingClock()
  const { summary, loading, refreshing, error, refresh } = useDashboardSummary()

  // Older responses include started transfers in upcoming until the API is updated.
  const upcoming = sortBookingsByPriority((summary?.upcoming ?? []).filter(booking => {
    const pickup = bookingPickupMs(booking.transferDateTime)
    return Number.isFinite(pickup) && pickup > nowMs
  }), nowMs)
  const started = [...new Map([...(summary?.upcoming ?? []), ...(summary?.started ?? [])].map(booking => [booking.id, booking])).values()]
    .filter(booking => isBookingLive(booking.status, booking.transferDateTime, nowMs))
    .sort((a, b) => bookingPickupMs(b.transferDateTime) - bookingPickupMs(a.transferDateTime) || a.id - b.id)

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-admin-primary sm:text-3xl">{t("Booking overview")}</h1>
          <p className="mt-1 text-sm text-on-surface-variant">{t("Pickup and return times are shown in Turkey time.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/bookings?status=PENDING" className="rounded-lg border border-outline-variant bg-white px-4 py-2 text-sm font-semibold text-admin-primary">{t("Legacy pending")}{summary && ` (${summary.pending})`}</Link>
          <Link to="/admin/bookings?sort=upcoming" className="rounded-lg border border-outline-variant bg-white px-4 py-2 text-sm font-semibold text-admin-primary">{t("Upcoming transfers")}</Link>
          <Link to="/admin/calendar" className="rounded-lg border border-outline-variant bg-white px-4 py-2 text-sm font-semibold text-admin-primary">{t("Open calendar")}</Link>
          <Link to="/admin/bookings?sort=newest" className="rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-white">{t("All bookings")}</Link>
          <ProcessingButton type="button" onClick={() => { void refresh(true); recent.refresh() }} processing={loading || refreshing} processingLabel={t("Refreshing...")} className="rounded-lg border border-outline-variant bg-white px-4 py-2 text-sm font-semibold text-admin-primary disabled:opacity-50">{t("Refresh")}</ProcessingButton>
        </div>
      </header>
      <section aria-labelledby="operations-heading" className="space-y-3">
        <div>
          <h2 id="operations-heading" className="text-xl font-bold text-admin-primary">{t("Transfer operations")}</h2>
          <p className="text-sm text-on-surface-variant">{t("Select a card to open the matching transfer list.")}</p>
        </div>
        <DispatchCards />
      </section>
      <div className="grid items-start gap-4 xl:grid-cols-2">
        <DashboardWork />
      </div>
      {error && <p role="alert" className="rounded-lg border border-error p-4 text-error">{t("Could not load booking data:")} {t(error)}</p>}
      {loading && <p role="status" className="text-on-surface-variant">{t("Loading bookings…")}</p>}
      {summary && (
        <>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
            {[
              ['Open pickups today', summary.today],
              ['Legacy pending', summary.pending],
              ['Total bookings', summary.total],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-outline-variant bg-white p-4">
                <dt className="text-sm font-medium text-on-surface-variant">{t(label)}</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums text-admin-primary">{value}</dd>
              </div>
            ))}
          </dl>
          <section aria-labelledby="upcoming-pickups" className="overflow-hidden rounded-xl border border-outline-variant bg-white">
            <header className="border-b border-outline-variant px-4 py-4 sm:px-6">
              <h2 id="upcoming-pickups" className="text-lg font-bold text-admin-primary">{t("Upcoming pickups")}</h2>
              <p className="text-sm text-on-surface-variant">{upcoming.length} {t("shown · Earliest pickup first")}</p>
            </header>
            {upcoming.length > 0 ? <TransferList bookings={upcoming} nowMs={nowMs} /> : (
              <p className="p-4 text-sm text-on-surface-variant sm:px-6">{t("No upcoming pickups.")}</p>
            )}
          </section>
          {started.length > 0 && (
            <section aria-labelledby="started-pickups" className="overflow-hidden rounded-xl border border-outline-variant bg-white">
              <header className="border-b border-outline-variant px-4 py-4 sm:px-6">
                <h2 id="started-pickups" className="text-lg font-bold text-admin-primary">{t("Confirmed pickups past their scheduled time")}</h2>
                <p className="text-sm text-on-surface-variant">{t("Complete a booking in its details only after all transfers, including any return, have finished.")}</p>
              </header>
              <TransferList bookings={started} nowMs={nowMs} />
            </section>
          )}
        </>
      )}
      <section aria-labelledby="latest-bookings" className="rounded-xl border border-outline-variant bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 id="latest-bookings" className="text-xl font-bold text-admin-primary">{t("Latest bookings")}</h2><p className="text-sm text-on-surface-variant">{t("Newest received first · Turkey time")}</p></div>
          <Link className="font-semibold text-admin-primary underline" to="/admin/bookings?sort=newest">{t("View all bookings")}</Link>
        </div>
        {recent.loading && <p role="status">{t("Loading latest bookings…")}</p>}
        {recent.error && <p role="alert">{t(recent.error)}</p>}
        {!recent.loading && !recent.error && recent.bookings.length === 0 && <p>{t("No bookings yet.")}</p>}
        {!recent.loading && !recent.error && <ul className="mt-3 divide-y divide-outline-variant">
          {recent.bookings.slice(0, 8).map(booking => <li key={booking.id}>
            <Link to={`/admin/bookings/${booking.id}`} className="block rounded-lg px-2 py-3 hover:bg-surface-container-low">
              <div className="flex items-start justify-between gap-2"><strong className="min-w-0 break-words">#{booking.id} · {booking.customerName}</strong><div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row-reverse sm:items-center"><BookingUnreadBadge id={booking.id} /><BookingStatusIndicators status={booking.status} transferDateTime={undefined} nowMs={nowMs} /></div></div>
              <p className="text-sm">{booking.pickUpLocation} → {booking.dropOffLocation}</p>
              <p className="text-sm text-on-surface-variant">{t("Received:")} {t(formatBookingReceivedAt(booking.createdAt))} {t("· Pickup:")} {formatTransferDateTime(booking.transferDateTime)}</p>
            </Link>
          </li>)}
        </ul>}
      </section>
    </div>
  )
}
