import { DispatchQueue } from './DispatchPanel'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import { ProcessingButton } from '../../components/ProcessingButton'
import { adminBookingStatusLabel, formatBookingReceivedAt, formatTransferDateTime } from '../../features/booking/formatters'
import { BookingStatusIndicators } from '../../features/booking/components/BookingStatusIndicators'
import { LiveBookingBadge } from '../../features/booking/components/LiveBookingBadge'
import { bookingPickupMs } from '../../features/booking/bookingPriority'
import { useBookingClock } from '../../features/booking/useBookingClock'
import { useBookingPage } from '../../features/booking/useBookingPage'

export function BookingListPage() {
  const [params] = useSearchParams()
  const operations = params.has('view') || params.size === 0
  const tabClass = 'inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold focus-visible:outline focus-visible:outline-admin-primary'
  return (
    <div className="flex min-w-0 flex-1 flex-col bg-surface">
      <nav aria-label="Booking views" className="flex flex-wrap gap-2 border-b border-outline-variant bg-white px-4 py-3 sm:px-6">
        <Link to="/admin/bookings?view=all" aria-current={operations ? 'page' : undefined} className={tabClass + (operations ? ' bg-admin-primary text-white' : ' border border-outline-variant text-admin-primary')}>Transfer operations</Link>
        <Link to="/admin/bookings?sort=newest" aria-current={!operations ? 'page' : undefined} className={tabClass + (!operations ? ' bg-admin-primary text-white' : ' border border-outline-variant text-admin-primary')}>Booking records</Link>
      </nav>
      <p className="px-4 pt-3 text-sm text-on-surface-variant sm:px-6">{operations ? 'Manage individual outbound and return transfers, sorted by operational priority.' : 'Find and review whole reservations, including completed and cancelled bookings.'}</p>
      {operations ? <DispatchQueue /> : <BookingRecords />}
    </div>
  )
}

function BookingRecords() {
  const nowMs = useBookingClock()
  const [search, setSearch] = useState('')
  const [searchTerm, setSearchTerm] = useState('')
  useEffect(() => {
    const timeout = window.setTimeout(() => setSearchTerm(search.trim()), 350)
    return () => window.clearTimeout(timeout)
  }, [search])
  const [params, setParams] = useSearchParams()
  const sort = params.get('sort') || 'newest'
  const statusFilter = params.get('status') || 'all'
  const dateFrom = params.get('from') || ''
  const dateTo = params.get('to') || ''
  function updateFilter(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value && value !== 'all') next.set(key, value)
    else next.delete(key)
    // Keep the records view even when its last filter is cleared.
    if (!next.has('sort')) next.set('sort', 'newest')
    setParams(next, { replace: true })
    resetPage()
  }
  const { bookings, totalPages, totalElements, page, loading, refreshing, error, lastUpdatedAt, refresh, changePage, resetPage } = useBookingPage({ sort, status: statusFilter === 'all' ? undefined : statusFilter, from: dateFrom, to: dateTo, search: searchTerm })

  const visibleBookings = loading || error ? [] : bookings.map(booking => {
    const showReturn = sort === 'upcoming' && booking.returnDateTime && bookingPickupMs(booking.transferDateTime) < nowMs
    return {
      ...booking,
      displayedTime: showReturn ? booking.returnDateTime! : booking.transferDateTime,
      route: showReturn
        ? `Return · ${booking.dropOffLocation} → ${booking.pickUpLocation}`
        : `${booking.pickUpLocation} → ${booking.dropOffLocation}`,
    }
  })

  return (
    <main className="flex min-h-0 flex-1 flex-col bg-surface">
      <header className="border-b border-outline-variant bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-admin-primary">Booking management</h1>
            <p className="text-on-surface-variant">{loading ? "Loading matching bookings…" : error ? "Results unavailable" : `${visibleBookings.length} shown · ${totalElements} matching bookings`}</p>
          </div>
          {lastUpdatedAt !== null && <span className="text-xs text-on-surface-variant">Last updated: {new Date(lastUpdatedAt).toLocaleTimeString()}</span>}
          <Link to="/admin/calendar" className="rounded-lg bg-admin-primary px-4 py-2 font-semibold text-white">Calendar</Link>
          <ProcessingButton type="button" onClick={() => { void refresh() }} processing={loading || refreshing} processingLabel="Refreshing..."
            className="rounded-lg border border-outline-variant bg-white px-4 py-2 font-semibold disabled:opacity-50">
            Refresh bookings
          </ProcessingButton>
        </div>
      </header>

      <section className="border-b border-outline-variant bg-white p-4 sm:p-6">
        <label className="block max-w-lg text-sm font-semibold">
          Search all bookings
          <input type="search" value={search} onChange={event => { setSearch(event.target.value); resetPage() }}
            placeholder="Customer, route or booking ID"
            className="mt-2 w-full rounded-lg border border-outline-variant px-4 py-3" />
        </label>
        <div className="mt-4 grid gap-4 sm:flex sm:flex-wrap sm:items-end">
          <label className="text-sm font-semibold">View
            <select value={sort} onChange={event => updateFilter('sort', event.target.value)} className="mt-2 block min-h-11 w-full rounded-lg border border-outline-variant bg-white px-3 py-3">
              <option value="newest">Newest bookings first</option>
              <option value="upcoming">Upcoming pickups · nearest first</option>
            </select>
          </label>
          <label className="text-sm font-semibold">Status
            <select aria-label="Status" value={statusFilter} onChange={event => { updateFilter('status', event.target.value) }} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-3 py-3">
              <option value="all">All statuses</option>
              {["CONFIRMED", "COMPLETED", "CANCELLED", "PENDING"].map(status => <option key={status} value={status}>{adminBookingStatusLabel(status)}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Transfer date from (Turkey)
            <input type="date" value={dateFrom} onChange={event => { updateFilter('from', event.target.value) }} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-outline-variant px-3 py-3" />
          </label>
          <label className="text-sm font-semibold">Transfer date to (Turkey)
            <input type="date" value={dateTo} min={dateFrom || undefined} onChange={event => { updateFilter('to', event.target.value) }} className="mt-2 block min-h-11 w-full min-w-0 rounded-lg border border-outline-variant px-3 py-3" />
          </label>
          <button type="button" onClick={() => { setSearch(""); setParams({sort: "newest"}, { replace: true }); resetPage() }} className="rounded-lg border border-outline-variant px-4 py-3 text-sm font-semibold">Clear filters</button>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-on-surface-variant" aria-label="Active booking filters">
          <span className="font-semibold">Active filters:</span>
          {search.trim() && <span className="break-all rounded-md bg-surface-container-low px-2 py-1">Search: {search.trim()}</span>}
          {statusFilter !== 'all' && <span className="rounded-md bg-surface-container-low px-2 py-1">{adminBookingStatusLabel(statusFilter)}</span>}
          {dateFrom && <span className="rounded-md bg-surface-container-low px-2 py-1">From: {dateFrom}</span>}
          {dateTo && <span className="rounded-md bg-surface-container-low px-2 py-1">To: {dateTo}</span>}
          {!search.trim() && statusFilter === 'all' && !dateFrom && !dateTo && <span>None</span>}
        </div>
        <p className="mt-2 text-xs text-on-surface-variant">Search, status and transfer date filters apply across all bookings.</p>
      </section>
      <section className="min-w-0 flex-1 p-4 sm:overflow-auto sm:p-6">
        {loading && <p>Loading bookings...</p>}
        {error && <div role="alert" className="space-y-3 text-error"><p>Unable to load bookings: {error}</p><ProcessingButton type="button" onClick={refresh} processing={loading} processingLabel="Retrying..." className="rounded-lg border px-4 py-2 font-semibold disabled:opacity-50">Try again</ProcessingButton></div>}
        {!loading && !error && visibleBookings.length === 0 && <p>No bookings found.</p>}
        {!loading && !error && visibleBookings.length > 0 && (
          <><div className="space-y-3 md:hidden">{visibleBookings.map(booking => (
            <article key={booking.id} className="min-w-0 rounded-xl border border-outline-variant bg-white p-4 shadow-sm">
              <div className="flex items-start justify-between gap-3"><div className="min-w-0"><LiveBookingBadge status={booking.status} transferDateTime={booking.displayedTime} nowMs={nowMs} /><p className="text-xs text-on-surface-variant">Booking #{booking.id}</p><h2 className="break-words font-bold">{booking.customerName}</h2></div><BookingStatusIndicators status={booking.status} transferDateTime={undefined} nowMs={nowMs} /></div>
              <p className="mt-3 break-words text-sm">{booking.route}</p>
              <p className="mt-2 text-sm text-on-surface-variant">{formatTransferDateTime(booking.displayedTime)} · {booking.passengerCount} passengers</p>
              <p className="mt-1 text-xs text-on-surface-variant">Received: {formatBookingReceivedAt(booking.createdAt)}</p>
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-outline-variant pt-3"><strong>£{Number(booking.price).toFixed(2)}</strong><Link className="rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-white" state={{ dispatchQuery:params.toString() }} to={`/admin/bookings/${booking.id}`}>View details</Link></div>
            </article>
          ))}</div><div className="hidden max-w-full overflow-x-auto md:block"><table className="w-full min-w-[760px] border-collapse bg-white text-left">
            <thead>
              <tr className="border-b border-outline-variant">
                {['ID', 'Customer', 'Route', 'Transfer time (Turkey)', 'Price (GBP)', 'Status', 'Details'].map(header =>
                  <th key={header} scope="col" className="p-4 text-sm font-semibold">{header}</th>,
                )}
              </tr>
            </thead>
            <tbody>
              {visibleBookings.map(booking => (
                <tr key={booking.id} className="border-b border-outline-variant">
                  <td className="p-4 font-semibold"><div className="flex items-center gap-2"><LiveBookingBadge status={booking.status} transferDateTime={booking.displayedTime} nowMs={nowMs} />#{booking.id}</div></td>
                  <td className="p-4">
                    <span className="block font-semibold">{booking.customerName}</span>
                    <span className="text-sm text-on-surface-variant">{booking.passengerCount} passengers</span>
                  </td>
                  <td className="p-4">{booking.route}</td>
                  <td className="p-4">{formatTransferDateTime(booking.displayedTime)}</td>
                  <td className="p-4 font-semibold">£{Number(booking.price).toFixed(2)}</td>
                  <td className="p-4"><BookingStatusIndicators status={booking.status} transferDateTime={undefined} nowMs={nowMs} /></td>
                  <td className="p-4">
                    <Link className="text-admin-primary underline" state={{ dispatchQuery:params.toString() }} to={`/admin/bookings/${booking.id}`}>View details</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table></div></>
        )}
      </section>
      <nav aria-label="Booking pages" className="flex items-center justify-between gap-4 border-t border-outline-variant bg-white p-4">
        <button type="button" disabled={loading || page === 0} onClick={() => changePage(page - 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Previous</button>
        <span className="text-sm">Page {page + 1} of {Math.max(1, totalPages)}</span>
        <button type="button" disabled={loading || page + 1 >= totalPages} onClick={() => changePage(page + 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Next</button>
      </nav>
    </main>
  )
}
