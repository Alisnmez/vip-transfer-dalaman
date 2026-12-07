import { useEffect, useMemo, useState } from 'react'
import { listOffers } from '../../features/booking/partnerAdminApi'
import type { PricingOffer } from '../../features/booking/partnerAdminApi'
import { useTransferPrices, updateTransferPrice, previewBulkPrices, applyBulkPrices, campaignPricingChangeEvent } from '../../features/booking/useTransferPrices'
import type { TransferPrice, BulkPricePreview, BulkAdjustment } from '../../features/booking/useTransferPrices'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { BookingApiError } from '../../features/booking/api/errors'
import { formatCurrency as formatPrice } from '../../features/booking/formatters'

import { bookingVehicles } from '../../features/booking/bookingVehicles'

const vehicleNames = new Map<string, string>(bookingVehicles.map((vehicle) => [vehicle.id, vehicle.name]))
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll('ı', 'i')
const pageSize = 25

export function RoutePricePage() {
  const { prices: publishedPrices, loading, error, refresh } = useTransferPrices()
  // The public final fare can be discounted; admin edits only the authoritative base tariff.
  const prices = useMemo(() => publishedPrices.map(item => ({
    ...item, oneWay: item.tariffOneWay ?? item.oneWay, roundTrip: item.tariffRoundTrip ?? item.roundTrip,
  })), [publishedPrices])
  const { processing, run } = useAsyncAction()
  const [editing, setEditing] = useState<TransferPrice | null>(null)
  const [oneWay, setOneWay] = useState('')
  // The return fare is derived from one way, never independently editable.
  const roundTrip = /^\d{1,9}(\.\d{1,2})?$/.test(oneWay) ? (Number(oneWay) * 2).toFixed(2) : ''
  const [percentage, setPercentage] = useState('')
  const [direction, setDirection] = useState<'increase' | 'decrease'>('increase')
  const [method, setMethod] = useState<'percentage' | 'fixedAmount'>('percentage')
  const [scope, setScope] = useState<'all' | 'destinations' | 'vehicles' | 'combinations'>('all')
  const [bulkDestinations, setBulkDestinations] = useState<string[]>([])
  const [bulkVehicles, setBulkVehicles] = useState<string[]>([])
  const [bulkOpen, setBulkOpen] = useState(false)
  const signedAmount = Number(percentage) * (direction === 'increase' ? 1 : -1)
  const validAmount = /^\d{1,9}(\.\d{1,2})?$/.test(percentage) && Number(percentage) > 0 &&
    (method === 'fixedAmount' || (signedAmount > -100 && signedAmount <= 1000))
  const validScope = (scope === 'all' || scope === 'vehicles' || bulkDestinations.length > 0) &&
    (scope === 'all' || scope === 'destinations' || bulkVehicles.length > 0)
  const adjustment: BulkAdjustment = {
    [method]: signedAmount,
    destinations: scope === 'destinations' || scope === 'combinations' ? bulkDestinations : [],
    vehicleIds: scope === 'vehicles' || scope === 'combinations' ? bulkVehicles : [],
  }
  const [bulkPreview, setBulkPreview] = useState<BulkPricePreview | null>(null)
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [page, setPage] = useState(0)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [offers, setOffers] = useState<{ rows: PricingOffer[]; checkedAt: number } | null>(null)
  const [offersFailed, setOffersFailed] = useState(false)
  const [offerRevision, setOfferRevision] = useState(0)
  useEffect(() => {
    let live = true
    listOffers().then(rows => { if (live) { setOffers({ rows, checkedAt: Date.now() }); setOffersFailed(false) } })
      .catch(() => { if (live) { setOffers(null); setOffersFailed(true) } })
    return () => { live = false }
  }, [offerRevision])
  const activeOffers = offers?.rows.filter(offer => offer.active && (!offer.startsAt || Date.parse(offer.startsAt) <= offers.checkedAt) && (!offer.endsAt || Date.parse(offer.endsAt) > offers.checkedAt)).length
  function toggleDestination(name: string) {
    setCollapsed(current => { const next = new Set(current); if (next.has(name)) next.delete(name); else next.add(name); return next })
  }
  const [search, setSearch] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [destination, setDestination] = useState('')
  const destinations = useMemo(() => [...new Set(prices.map(item => item.destination))], [prices])
  const indexedPrices = useMemo(() => prices.filter(item => vehicleNames.has(item.vehicleId)).map(item => ({ item, searchText: normalize(`${item.destination} ${vehicleNames.get(item.vehicleId) ?? item.vehicleId}`) })), [prices])

  const filteredPrices = useMemo(() => {
    const query = normalize(search.trim())
    return indexedPrices.filter(({ item, searchText }) => {
      return (
        (!destination || item.destination === destination) &&
        (!vehicleId || item.vehicleId === vehicleId) &&
        (!query || searchText.includes(query))
      )
    }).map(({ item }) => item)
  }, [search, vehicleId, destination, indexedPrices])
  const totalPages = Math.ceil(filteredPrices.length / pageSize)
  const visiblePrices = filteredPrices.slice(page * pageSize, (page + 1) * pageSize)
  const visibleGroups = [...new Set(visiblePrices.map(item => item.destination))].map(name => ({ name, rows: visiblePrices.filter(item => item.destination === name), count: filteredPrices.filter(item => item.destination === name).length }))
  const saleByRoute = useMemo(() => new Map(publishedPrices.map(item => [JSON.stringify([item.destination, item.vehicleId]), item])), [publishedPrices])
  function refreshPage() {
    setEditing(null); setBulkPreview(null); setNotice(''); setSaveError(''); setPage(0); setOffers(null); setOffersFailed(false); setOfferRevision(value => value + 1); refresh()
  }

  function previewBulk() {
    setBulkPreview(null); setSaveError(''); setNotice('')
    void run(async () => {
      try { setBulkPreview(await previewBulkPrices(adjustment)) }
      catch { setSaveError('Unable to preview tariff changes.') }
    })
  }

  function applyBulk() {
    if (!bulkPreview) return
    const revision = bulkPreview.revision
    setBulkPreview(null); setSaveError('')
    void run(async () => {
      try {
        const result = await applyBulkPrices(adjustment, revision)
        setNotice(`Updated ${result.changes.length} normal tariffs.`)
        setPercentage('')
        window.dispatchEvent(new Event(campaignPricingChangeEvent))
      } catch { setSaveError('Unable to confirm bulk update. Refresh and preview again before retrying.'); refresh() }
    })
  }

  function editPrice(item: TransferPrice) {
    setBulkPreview(null); setEditing(item); setOneWay(item.oneWay.toFixed(2)); setSaveError(''); setNotice('')
  }

  function savePrice(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editing) return
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(oneWay) || Number(oneWay) <= 0) {
      setSaveError('Enter positive GBP prices with no more than two decimal places.'); return
    }
    void run(async () => {
      setSaveError('')
      try {
        const updated = await updateTransferPrice({ ...editing, oneWay: Number(oneWay), roundTrip: Number(roundTrip) })
        window.dispatchEvent(new Event(campaignPricingChangeEvent)); setEditing(null); setNotice(`Prices saved for ${updated.destination} · ${vehicleNames.get(updated.vehicleId)}. New bookings use the updated prices.`)
      } catch (error) {
        if (error instanceof BookingApiError && error.status === 409) {
          setEditing(null); refresh(); setSaveError('This price was changed by another admin. The list is being refreshed; reopen the row before editing again.')
        } else setSaveError('Unable to confirm that prices were saved. Refresh the list before retrying.')
      }
    })
  }

  return (
    <section className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-title-lg text-title-lg text-on-surface">Pricing Management</h1>
          <p className="mt-1 text-sm font-medium text-on-surface-variant">Manage transfer rates and promotional pricing.</p>
          <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">
            Edit current normal transfer tariffs, not historical selling prices. Campaign and coupon discounts are applied separately; the same tariffs apply in the opposite direction.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={processing || loading} onClick={refreshPage} className="rounded-lg border px-4 py-2">Refresh prices</button>
          <button type="button" aria-expanded={bulkOpen} aria-controls={bulkOpen ? 'bulk-adjustment' : undefined} disabled={processing || !!editing || loading || !!error} onClick={() => { setBulkOpen(value => !value); setBulkPreview(null) }} className="rounded-lg bg-admin-primary px-4 py-2 text-white">Bulk Adjustment</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Destinations</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{destinations.length}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Vehicle Types</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{new Set(prices.map(item => item.vehicleId)).size}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Price Records</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{prices.length}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Active Campaigns</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{activeOffers ?? '—'}</p>
          <p className="mt-1 text-xs text-on-surface-variant">{offersFailed ? 'Unavailable; refresh to retry' : offers === null ? 'Loading…' : 'Enabled offers in their date window'}</p>
        </div>
      </div>

      <div className="glass-card space-y-5 rounded-xl p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="block space-y-2 text-sm font-semibold text-on-surface">
            Search route or vehicle
            <input
              className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal text-on-surface"
              onChange={(event) => { setSearch(event.target.value); setPage(0) }}
              placeholder="Search destinations..."
              type="search"
              value={search}
            />
          </label>
          <label className="block space-y-2 text-sm font-semibold text-on-surface">
            Destination
            <select aria-label="Destination" className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" onChange={(event) => { setDestination(event.target.value); setPage(0) }} value={destination}>
              <option value="">All destinations</option>
              {destinations.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block space-y-2 text-sm font-semibold text-on-surface">
            Vehicle
            <select aria-label="Vehicle" className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" onChange={(event) => { setVehicleId(event.target.value); setPage(0) }} value={vehicleId}>
              <option value="">All vehicles</option>
              {bookingVehicles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" disabled={processing || loading} onClick={() => { setSearch(''); setDestination(''); setVehicleId(''); setPage(0); setCollapsed(new Set()) }} className="rounded-lg border px-4 py-2">Clear filters</button><p className="text-sm text-on-surface-variant">Matching prices: <strong>{filteredPrices.length}</strong> · GBP per vehicle</p></div>
        {loading && !notice && <p role="status">Loading current prices...</p>}
        {error && <p role="alert">{error}</p>}
        {saveError && <p role="alert">{saveError}</p>}
        {notice && <p role="status" className="text-green-800">{notice}</p>}
        {bulkOpen && <div id="bulk-adjustment" className="space-y-4 rounded-lg border p-4">
          <h2 className="font-bold">Adjust normal tariffs</h2>
          <p className="text-sm">Choose a direction, method and scope. Active campaigns remain in effect. Prices round up to £0.50.</p>
          <div className="flex flex-wrap gap-3" role="group" aria-label="Adjustment direction">{(['increase', 'decrease'] as const).map(value => <button key={value} type="button" aria-pressed={direction === value} disabled={processing || !!editing} onClick={() => { setDirection(value); setBulkPreview(null) }} className={`rounded-lg border px-4 py-2 capitalize ${direction === value ? 'bg-admin-primary text-white' : 'bg-white'}`}>{value}</button>)}</div>
          <fieldset disabled={processing || !!editing} className="grid gap-3 sm:grid-cols-2">
            <label>Adjustment method<select value={method} onChange={event => { setMethod(event.target.value as typeof method); setBulkPreview(null) }} className="block w-full rounded-lg border p-3"><option value="percentage">Percentage (%)</option><option value="fixedAmount">Fixed amount (£)</option></select></label>
            <label>{method === 'percentage' ? 'Percentage change (%)' : 'Amount (£)'}<input type="number" step="0.01" min="0.01" max={method === 'fixedAmount' ? 999999999.99 : direction === 'increase' ? 1000 : 99.99} value={percentage} onChange={event => { setPercentage(event.target.value); setBulkPreview(null) }} className="block w-full rounded-lg border p-3" /></label>
            <label className="sm:col-span-2">Adjustment scope<select value={scope} onChange={event => { setScope(event.target.value as typeof scope); setBulkPreview(null) }} className="block w-full rounded-lg border p-3"><option value="all">All prices</option><option value="destinations">Selected destinations</option><option value="vehicles">Selected vehicle types</option><option value="combinations">Selected destination and vehicle combinations</option></select></label>
            {(scope === 'destinations' || scope === 'combinations') && <fieldset className="min-w-0 rounded-lg border p-3"><legend>Destinations</legend><div className="max-h-44 overflow-y-auto">{destinations.map(value => <label key={value} className="flex items-center gap-2 py-1"><input type="checkbox" checked={bulkDestinations.includes(value)} onChange={() => { setBulkDestinations(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]); setBulkPreview(null) }} />{value}</label>)}</div></fieldset>}
            {(scope === 'vehicles' || scope === 'combinations') && <fieldset className="min-w-0 rounded-lg border p-3"><legend>Vehicle types</legend><div className="max-h-44 overflow-y-auto">{bookingVehicles.map(value => <label key={value.id} className="flex items-center gap-2 py-1"><input type="checkbox" checked={bulkVehicles.includes(value.id)} onChange={() => { setBulkVehicles(current => current.includes(value.id) ? current.filter(item => item !== value.id) : [...current, value.id]); setBulkPreview(null) }} />{value.name}</label>)}</div></fieldset>}
          </fieldset>
          <button type="button" disabled={processing || loading || !!error || !!editing || !validAmount || !validScope} onClick={previewBulk} className="rounded-lg border px-4 py-2">Preview changes</button>
          {bulkPreview && <div className="space-y-3">
            <p>{bulkPreview.changes.length} tariffs will change. Existing bookings remain unchanged.</p>
            <div className="max-h-80 overflow-y-auto space-y-3">{bulkPreview.changes.map(item => <article key={item.destination + ':' + item.vehicleId} className="rounded-lg border p-3 text-sm">
              <h3 className="font-semibold">{item.destination} · {vehicleNames.get(item.vehicleId) ?? item.vehicleId}</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2"><p>One-way normal: {formatPrice(item.before)} → {formatPrice(item.after)}</p><p>One-way sale: {formatPrice(item.beforeSaleOneWay)} → {formatPrice(item.afterSaleOneWay)}</p><p>Round-trip normal: {formatPrice(item.beforeRoundTrip)} → {formatPrice(item.afterRoundTrip)}</p><p>Round-trip sale: {formatPrice(item.beforeSaleRoundTrip)} → {formatPrice(item.afterSaleRoundTrip)}</p></div>
              <p className="mt-1 font-medium">One-way difference: {item.after >= item.before ? '+' : '−'}{formatPrice(Math.abs(item.after - item.before))}</p>
            </article>)}</div>
            <button type="button" disabled={processing || loading || !!error} onClick={applyBulk} className="rounded-lg bg-admin-primary px-4 py-2 text-white">Confirm Changes</button>
            <button type="button" disabled={processing} onClick={() => setBulkPreview(null)} className="ml-3 rounded-lg border px-4 py-2">Cancel</button>
          </div>}
        </div>}
        {editing && <form onSubmit={savePrice} aria-label="Edit route prices" className="space-y-4 rounded-lg border p-4">
          <h2 className="font-bold">Edit {editing.destination} · {vehicleNames.get(editing.vehicleId)}</h2>
          <div className="flex flex-wrap gap-4">
            <label>One-way price (GBP)<input autoFocus required type="number" min="0.01" max="999999999.99" step="0.01" value={oneWay} disabled={processing} onChange={event => setOneWay(event.target.value)} className="block rounded-lg border p-3" /></label>
            <label>Round-trip price (GBP)<input required type="number" min="0.02" max="1999999999.98" step="0.01" value={roundTrip} readOnly aria-readonly="true" disabled={processing} className="block rounded-lg border p-3" /></label>
          </div>
          <p className="text-sm">The base round-trip tariff is always twice the one-way GBP tariff. Additional discounts and final rounding are applied by the server. Existing booking fares stay unchanged.</p>
          <button type="submit" disabled={processing || loading} className="rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">{processing ? 'Saving...' : 'Save prices'}</button>
          <button type="button" disabled={processing} onClick={() => setEditing(null)} className="ml-3 rounded-lg border px-4 py-2">Cancel editing</button>
        </form>}

        <div className="w-full overflow-x-auto rounded-lg border border-outline-variant">
          <table className="w-full min-w-[650px] border-collapse text-left text-sm">
            <thead className="bg-admin-primary text-white">
              <tr>
                <th className="px-4 py-4 font-semibold" scope="col">Destination</th>
                <th className="px-4 py-4 font-semibold" scope="col">Vehicle</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">One way</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">Round trip</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">Sale price (one way)</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">Sale price (round trip)</th>
                <th className="px-4 py-4 font-semibold" scope="col">Actions</th>
              </tr>
            </thead>
            {visibleGroups.map(group => <tbody key={group.name}>
              <tr className="border-t border-outline-variant bg-surface-container-low"><th colSpan={7} scope="rowgroup" className="p-3 text-left"><button type="button" aria-expanded={!collapsed.has(group.name)} onClick={() => toggleDestination(group.name)} className="flex w-full items-center justify-between gap-3 rounded p-1 text-left font-semibold text-admin-primary"><span>{group.name} — {group.count} prices</span><span aria-hidden="true">{collapsed.has(group.name) ? '+' : '−'}</span></button></th></tr>
              {!collapsed.has(group.name) && group.rows.map((item) => (
                <tr className="border-t border-outline-variant hover:bg-surface-container-low" key={`${item.destination}-${item.vehicleId}`}>
                  <td className="px-4 py-4 font-medium text-on-surface">{item.destination}</td>
                  <td className="px-4 py-4 text-on-surface-variant">{vehicleNames.get(item.vehicleId) ?? item.vehicleId}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums text-on-surface">{formatPrice(item.oneWay)}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums text-on-surface">{formatPrice(item.roundTrip)}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{(() => { const sale = saleByRoute.get(JSON.stringify([item.destination, item.vehicleId]))?.oneWay; return sale !== undefined && sale < item.oneWay ? formatPrice(sale) : '—' })()}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{(() => { const sale = saleByRoute.get(JSON.stringify([item.destination, item.vehicleId]))?.roundTrip; return sale !== undefined && sale < item.roundTrip ? formatPrice(sale) : '—' })()}</td>
                  <td className="px-4 py-4"><button type="button" disabled={processing || loading} onClick={() => editPrice(item)} aria-label={`Edit ${item.destination} ${vehicleNames.get(item.vehicleId)}`} className="rounded-lg border px-4 py-2">Edit</button></td>
                </tr>
              ))}
            </tbody>)}
            {filteredPrices.length === 0 && <tbody><tr><td className="px-4 py-10 text-center text-on-surface-variant" colSpan={7}>{loading ? 'Loading prices...' : error ? 'Prices are unavailable.' : 'No prices match your filters.'}</td></tr></tbody>}
          </table>
        </div>
        {totalPages > 1 && <nav aria-label="Price pages" className="flex items-center justify-center gap-4"><button type="button" disabled={page === 0 || processing} onClick={() => setPage(value => value - 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Previous</button><span>Page {page + 1} of {totalPages}</span><button type="button" disabled={page + 1 >= totalPages || processing} onClick={() => setPage(value => value + 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Next</button></nav>}
      </div>
    </section>
  )
}
