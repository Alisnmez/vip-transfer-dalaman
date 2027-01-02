import { useAdminCopy } from '../../shared/localization/adminCopy'
import { DispatchQueue } from './DispatchPanel'
import { BookingPager } from './BookingPager'
import { BookingUnreadBadge } from '../../features/booking/components/BookingUnreadBadge'
import { isOperationsView, updateRecordFilter } from '../../features/booking/adminBookingView'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { ProcessingButton } from '../../components/ProcessingButton'
import { adminBookingStatusLabel, formatBookingReceivedAt, formatTransferDateTime } from '../../features/booking/formatters'
import { BookingStatusIndicators } from '../../features/booking/components/BookingStatusIndicators'
import { bookingPickupMs } from '../../features/booking/bookingPriority'
import { useBookingClock } from '../../features/booking/useBookingClock'
import { useBookingPage } from '../../features/booking/useBookingPage'

export function BookingListPage() {
  const t = useAdminCopy()
  const [params] = useSearchParams()
  const operations = isOperationsView(params)
  const tabClass = 'inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-admin-primary'
  return (
    <div className="flex min-w-0 flex-1 flex-col bg-surface">
      <nav aria-label={t("Booking views")} className="flex flex-wrap gap-2 border-b border-outline-variant bg-white px-4 py-3 sm:px-6">
        <Link to="/admin/bookings?view=all" aria-current={operations ? 'page' : undefined} className={tabClass + (operations ? ' bg-admin-primary text-white' : ' border border-outline-variant text-admin-primary')}>{t("Transfer operations")}</Link>
        <Link to="/admin/bookings?sort=newest" aria-current={!operations ? 'page' : undefined} className={tabClass + (!operations ? ' bg-admin-primary text-white' : ' border border-outline-variant text-admin-primary')}>{t("Booking records")}</Link>
      </nav>
      <p className="px-4 pt-3 text-sm text-on-surface-variant sm:px-6">{operations ? t("Manage individual outbound and return transfers, sorted by operational priority.") : t("Find and review whole reservations, including completed and cancelled bookings.")}</p>
      {operations ? <DispatchQueue /> : <BookingRecords />}
    </div>
  )
}

function BookingRecords() {
  const t = useAdminCopy()
  const nowMs = useBookingClock()
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchTerm(search.trim()), 350)
    return () => window.clearTimeout(timeout)
  }, [search])
  const [params, setParams] = useSearchParams()
  // Keep the latest intended URL available before the router finishes an in-flight navigation.
  const intendedParams = useRef(params)
  useLayoutEffect(() => { intendedParams.current = params }, [params])
  function applyFilters(next: URLSearchParams) {
    intendedParams.current = next
    setParams(next, { replace: true })
    resetPage()
  }
  const sort = params.get('sort') || 'newest'
  const statusFilter = params.get('status') || 'all'
  const dateFrom = params.get('from') || ''
  const dateTo = params.get('to') || ''
  const [moreFilters, setMoreFilters] = useState(Boolean(dateFrom || dateTo || sort !== 'newest'))
  const results = useRef<HTMLDivElement>(null)
  function updateFilter(key: string, value: string) {
    applyFilters(updateRecordFilter(intendedParams.current, key, value))
  }
  const { bookings, totalPages, totalElements, page, pageSize, loading, refreshing, error, lastUpdatedAt, refresh, changePage, resetPage } = useBookingPage({ sort, status: statusFilter === 'all' ? undefined : statusFilter, from: dateFrom, to: dateTo, search: searchTerm })

  function goToPage(next: number) {
    changePage(next)
    results.current?.scrollIntoView({ block: 'start' })
  }

  const visibleBookings = loading || error ? [] : bookings.map(booking => {
    const showReturn = sort === 'upcoming' && booking.returnDateTime && bookingPickupMs(booking.transferDateTime) < nowMs
    return {
      ...booking,
      displayedTime: showReturn ? booking.returnDateTime! : booking.transferDateTime,
      route: showReturn
        ? t("Return · [0] → [1]", booking.dropOffLocation, booking.pickUpLocation)
        : `${booking.pickUpLocation} → ${booking.dropOffLocation}`,
    }
  })

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-surface">
      <header className="border-b border-outline-variant bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-admin-primary">{t("Booking management")}</h1>
          </div>
          {lastUpdatedAt !== null && <span className="text-xs text-on-surface-variant">{t("Last updated:")} {new Date(lastUpdatedAt).toLocaleTimeString()}</span>}
          <Link to="/admin/calendar" className="rounded-lg bg-admin-primary px-4 py-2 font-semibold text-white">{t("Calendar")}</Link>
          <ProcessingButton type="button" onClick={() => { void refresh() }} processing={loading || refreshing} processingLabel={t("Refreshing...")}
            className="rounded-lg border border-outline-variant bg-white px-4 py-2 font-semibold disabled:opacity-50">{t("Refresh bookings")} </ProcessingButton>
        </div>
      </header>

      <section aria-label={t("Booking filters")} className="border-b border-outline-variant bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-end gap-3">
        <label className="block min-w-0 flex-[1_1_16rem] text-sm font-semibold sm:max-w-lg">{t("Search all bookings")} <input type="search" value={search} onChange={event => { setSearch(event.target.value); resetPage() }}
            placeholder={t("Customer, route or booking ID")}
            className="mt-2 w-full rounded-lg border border-outline-variant px-4 py-3" />
        </label>
          <label className="block flex-[1_1_9rem] text-sm font-semibold sm:max-w-44">{t("Status")} <select aria-label={t("Status")} value={statusFilter} onChange={event => updateFilter('status', event.target.value)} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-3 py-3">
              <option value="all">{t("All statuses")}</option>
              {["CONFIRMED", "COMPLETED", "CANCELLED", "PENDING"].map(status => <option key={status} value={status}>{t(adminBookingStatusLabel(status))}</option>)}
            </select>
          </label>
          <button type="button" aria-expanded={moreFilters} aria-controls="booking-record-extra-filters" onClick={() => setMoreFilters(open => !open)} className="min-h-11 rounded-lg border border-outline-variant px-3 py-2 text-sm font-semibold">{moreFilters ? t("Hide date and sort") : t("Date and sort")}</button>
          <button type="button" onClick={() => { setSearch(""); applyFilters(new URLSearchParams({ sort: "newest" })) }} className="min-h-11 px-2 py-2 text-sm font-semibold text-admin-primary underline underline-offset-2">{t("Clear filters")}</button>
        </div>
        <div id="booking-record-extra-filters" hidden={!moreFilters} className={moreFilters ? 'mt-4 grid gap-3 sm:grid-cols-3' : undefined}>
          <label className="text-sm font-semibold">{t("View")} <select value={sort} onChange={event => updateFilter('sort', event.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-outline-variant bg-white px-3 py-3">
              <option value="newest">{t("Newest bookings first")}</option>
              <option value="upcoming">{t("Upcoming pickups · nearest first")}</option>
            </select>
          </label>
          <label className="text-sm font-semibold">{t("Transfer date from (Turkey)")} <input type="date" value={dateFrom} onChange={event => { updateFilter('from', event.target.value) }} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-outline-variant px-3 py-3" />
          </label>
          <label className="text-sm font-semibold">{t("Transfer date to (Turkey)")} <input type="date" value={dateTo} min={dateFrom || undefined} onChange={event => { updateFilter('to', event.target.value) }} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-outline-variant px-3 py-3" />
          </label>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-on-surface-variant" aria-label={t("Active booking filters")}>
          <span className="font-semibold">{t("Active filters:")}</span>
          {search.trim() && <span className="break-all rounded-md bg-surface-container-low px-2 py-1">{t("Search:")} {search.trim()}</span>}
          {statusFilter !== 'all' && <span className="rounded-md bg-surface-container-low px-2 py-1">{t(adminBookingStatusLabel(statusFilter))}</span>}
          {dateFrom && <span className="rounded-md bg-surface-container-low px-2 py-1">{t("From:")} {dateFrom}</span>}
          {dateTo && <span className="rounded-md bg-surface-container-low px-2 py-1">{t("To:")} {dateTo}</span>}
          {sort === 'upcoming' && <span className="rounded-md bg-surface-container-low px-2 py-1">{t("Upcoming pickups first")}</span>}
          {!search.trim() && statusFilter === 'all' && !dateFrom && !dateTo && sort !== 'upcoming' && <span>{t("None")}</span>}
        </div>
        <p className="mt-2 text-xs text-on-surface-variant">{t("Search, status and transfer date filters apply across all bookings.")}</p>
      </section>
      <section aria-label={t("Booking results")} className="min-w-0 flex-1 px-4 py-5 sm:px-6">
        <div ref={results} className="mb-3 flex scroll-mt-20 flex-wrap items-center justify-between gap-2">
          <p aria-live="polite" className="text-sm font-semibold text-admin-primary">{loading ? t("Loading bookings…") : visibleBookings.length ? t("[0]–[1] of [2] bookings", page * pageSize + 1, page * pageSize + visibleBookings.length, totalElements) : error ? t("Results unavailable") : t("0 bookings")}</p>
          {totalPages > 1 && <BookingPager label={t("Booking")} top page={page} totalPages={totalPages} disabled={loading} onPage={goToPage} />}
        </div>
        {loading && <p>{t("Loading bookings...")}</p>}
        {error && <div role="alert" className="space-y-3 text-error"><p>{t("Unable to load bookings:")} {t(error)}</p><ProcessingButton type="button" onClick={refresh} processing={loading} processingLabel={t("Retrying...")} className="rounded-lg border px-4 py-2 font-semibold disabled:opacity-50">{t("Try again")}</ProcessingButton></div>}
        {!loading && !error && visibleBookings.length === 0 && <p>{t("No bookings found.")}</p>}
        {!loading && !error && visibleBookings.length > 0 && (
          <><div className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-white lg:hidden">{visibleBookings.map(booking => (
            <article key={booking.id} className="min-w-0 px-3 py-3 sm:px-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h2 className="break-words font-bold text-admin-primary">{booking.customerName}</h2><p className="text-xs text-on-surface-variant">#{booking.id} · {booking.passengerCount} {t("passengers")}</p></div><div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row-reverse sm:items-center"><BookingUnreadBadge id={booking.id} /><BookingStatusIndicators status={booking.status} transferDateTime={booking.displayedTime} nowMs={nowMs} /></div></div>
              <p className="mt-2 break-words text-sm">{booking.route}</p>
              <p className="mt-1 text-sm font-medium text-on-surface-variant">{formatTransferDateTime(booking.displayedTime)}</p>
              {booking.createdAt && <p className="mt-1 text-xs text-on-surface-variant">{t("Received:")} {t(formatBookingReceivedAt(booking.createdAt))}</p>}
              <div className="mt-1 flex items-center justify-between gap-2"><strong className="tabular-nums">£{Number(booking.price).toFixed(2)}</strong><Link className="inline-flex min-h-11 items-center rounded-lg px-2 text-sm font-semibold text-admin-primary underline underline-offset-2" state={{ dispatchQuery:params.toString() }} to={`/admin/bookings/${booking.id}`}>{t("View details")}</Link></div>
            </article>
          ))}</div><div className="hidden max-w-full overflow-x-auto rounded-xl border border-outline-variant lg:block"><table className="w-full min-w-[630px] border-collapse bg-white text-left">
            <thead>
              <tr className="border-b border-outline-variant bg-surface-container-low">
                {['Booking', 'Route', 'Pickup (Turkey)', 'Status', 'Fare (GBP)'].map(header =>
                  <th key={header} scope="col" className={`px-3 py-2 text-sm font-semibold text-admin-primary${header === 'Fare (GBP)' ? ' text-right' : ''}`}>{t(header)}</th>,
                )}
              </tr>
            </thead>
            <tbody>
              {visibleBookings.map(booking => (
                <tr key={booking.id} className="group border-b border-outline-variant align-top last:border-b-0 even:bg-slate-50 hover:bg-slate-100">
                  <td className="px-3 py-3">
                    <span className="block break-words font-semibold text-admin-primary">{booking.customerName}</span>
                    <span className="block text-xs text-on-surface-variant group-hover:text-on-surface group-focus-within:text-on-surface">#{booking.id} · {booking.passengerCount} {t("passengers")}</span>
                    {booking.createdAt && <span className="block text-xs text-on-surface-variant group-hover:text-on-surface group-focus-within:text-on-surface">{t("Received:")} {t(formatBookingReceivedAt(booking.createdAt))}</span>}
                  </td>
                  <td className="break-words px-3 py-3 text-sm">{booking.route}</td>
                  <td className="px-3 py-3 text-sm font-medium tabular-nums">{formatTransferDateTime(booking.displayedTime)}</td>
                  <td className="px-3 py-3"><BookingStatusIndicators status={booking.status} transferDateTime={booking.displayedTime} nowMs={nowMs} /></td>
                  <td className="whitespace-nowrap px-3 py-2 text-right">
                    <BookingUnreadBadge id={booking.id} />
                    <strong className="block tabular-nums">£{Number(booking.price).toFixed(2)}</strong>
                    <Link className="inline-flex min-h-8 items-center text-sm font-semibold text-admin-primary underline underline-offset-2" state={{ dispatchQuery:params.toString() }} to={`/admin/bookings/${booking.id}`}>{t("View details")}</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div></>
        )}
      </section>
      <div className="flex justify-end border-t border-outline-variant bg-white p-4 sm:px-6">
        <BookingPager label={t("Booking")} disabled={loading} page={page} totalPages={Math.max(1, totalPages)} onPage={goToPage} />
      </div>
    </main>
  )
}
