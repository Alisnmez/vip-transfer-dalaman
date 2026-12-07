import { useMemo, useState } from 'react'
import { useTransferPrices, updateTransferPrice, previewBulkPrices, applyBulkPrices } from '../../features/booking/useTransferPrices'
import type { TransferPrice, BulkPricePreview } from '../../features/booking/useTransferPrices'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { BookingApiError } from '../../features/booking/api/errors'
import { formatCurrency as formatPrice } from '../../features/booking/formatters'

import { bookingVehicles } from '../../features/booking/bookingVehicles'

const vehicleNames = new Map<string, string>(bookingVehicles.map((vehicle) => [vehicle.id, vehicle.name]))
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll('ı', 'i')
const pageSize = 25

export function RoutePricePage() {
  const { prices: publishedPrices, loading, error, refresh, replacePrice } = useTransferPrices()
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
  const signedPercentage = Number(percentage) * (direction === 'increase' ? 1 : -1)
  const validPercentage = /^\d{1,4}(\.\d{1,2})?$/.test(percentage) && Number(percentage) > 0 && signedPercentage > -100 && signedPercentage <= 1000
  const [bulkPreview, setBulkPreview] = useState<BulkPricePreview | null>(null)
  const [notice, setNotice] = useState('')
  const [saveError, setSaveError] = useState('')
  const [page, setPage] = useState(0)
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

  function previewBulk() {
    setBulkPreview(null); setSaveError(''); setNotice('')
    void run(async () => {
      try { setBulkPreview(await previewBulkPrices(signedPercentage)) }
      catch { setSaveError('Unable to preview tariff changes.') }
    })
  }

  function applyBulk() {
    if (!bulkPreview) return
    const revision = bulkPreview.revision
    setBulkPreview(null); setSaveError('')
    void run(async () => {
      try {
        const result = await applyBulkPrices(signedPercentage, revision)
        setNotice(`Updated ${result.changes.length} normal tariffs.`)
        setPercentage('')
      } catch { setSaveError('Unable to confirm bulk update. Refresh and preview again before retrying.') }
      finally { refresh() }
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
        replacePrice(updated); setEditing(null); setNotice(`Prices saved for ${updated.destination} · ${vehicleNames.get(updated.vehicleId)}. New bookings use the updated prices.`)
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
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">Pricing management</p>
          <h1 className="font-title-lg text-title-lg text-on-surface">Route Prices</h1>
          <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">
            Edit current normal transfer tariffs, not historical selling prices. Campaign and coupon discounts are applied separately; the same tariffs apply in the opposite direction.
          </p>
        </div>
        <span className="rounded-full border border-outline-variant bg-white px-4 py-2 text-sm font-semibold text-admin-primary">
          GBP · Per vehicle
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Destinations</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{destinations.length}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Vehicle types</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{bookingVehicles.length}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">Matching prices</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{filteredPrices.length}</p>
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

        <div className="flex flex-wrap gap-3"><button type="button" disabled={processing || loading} onClick={() => { setSearch(''); setDestination(''); setVehicleId(''); setPage(0) }} className="rounded-lg border px-4 py-2">Clear filters</button><button type="button" disabled={processing || loading} onClick={() => { setEditing(null); setBulkPreview(null); setNotice(''); setSaveError(''); setPage(0); refresh() }} className="rounded-lg border px-4 py-2">Refresh prices</button></div>
        {loading && <p role="status">Loading current prices...</p>}
        {error && <p role="alert">{error}</p>}
        {saveError && <p role="alert">{saveError}</p>}
        {notice && <p role="status" className="text-green-800">{notice}</p>}
        <div className="space-y-4 rounded-lg border p-4">
          <h2 className="font-bold">Adjust all normal tariffs</h2>
          <p className="text-sm">Choose an increase or decrease. This operation affects all routes and vehicles, regardless of table filters. Active campaigns remain in effect. Prices round up to £0.50.</p>
          <div className="flex flex-wrap gap-3" role="group" aria-label="Adjustment direction">{(['increase', 'decrease'] as const).map(value => <button key={value} type="button" aria-pressed={direction === value} disabled={processing || !!editing} onClick={() => { setDirection(value); setBulkPreview(null) }} className={`rounded-lg border px-4 py-2 capitalize ${direction === value ? 'bg-admin-primary text-white' : 'bg-white'}`}>{value}</button>)}</div>
          <label>Percentage change (%)<input type="number" step="0.01" min="0.01" max={direction === 'increase' ? 1000 : 99.99} value={percentage} disabled={processing || !!editing} onChange={event => { setPercentage(event.target.value); setBulkPreview(null) }} className="block rounded-lg border p-3" /></label>
          <button type="button" disabled={processing || loading || !!error || !!editing || !validPercentage} onClick={previewBulk} className="rounded-lg border px-4 py-2">Preview changes</button>
          {bulkPreview && <div className="space-y-3">
            <p>{bulkPreview.changes.length} tariffs will be processed. Existing bookings remain unchanged.</p>
            <div className="max-h-64 overflow-auto"><table className="w-full text-sm"><thead><tr><th>Destination</th><th>Vehicle</th><th>Current</th><th>New</th></tr></thead><tbody>
              {bulkPreview.changes.map(item => <tr key={item.destination + ':' + item.vehicleId}><td>{item.destination}</td><td>{vehicleNames.get(item.vehicleId) ?? item.vehicleId}</td><td>{formatPrice(item.before)}</td><td>{formatPrice(item.after)}</td></tr>)}
            </tbody></table></div>
            <button type="button" disabled={processing || loading || !!error} onClick={applyBulk} className="rounded-lg bg-admin-primary px-4 py-2 text-white">Confirm all tariff changes</button>
            <button type="button" disabled={processing} onClick={() => setBulkPreview(null)} className="ml-3 rounded-lg border px-4 py-2">Cancel</button>
          </div>}
        </div>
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
                <th className="px-4 py-4 text-right font-semibold" scope="col">Current sale price (one way)</th>
                <th className="px-4 py-4 font-semibold" scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {visiblePrices.map((item) => (
                <tr className="border-t border-outline-variant hover:bg-surface-container-low" key={`${item.destination}-${item.vehicleId}`}>
                  <td className="px-4 py-4 font-medium text-on-surface">{item.destination}</td>
                  <td className="px-4 py-4 text-on-surface-variant">{vehicleNames.get(item.vehicleId) ?? item.vehicleId}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums text-on-surface">{formatPrice(item.oneWay)}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums text-on-surface">{formatPrice(item.roundTrip)}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{formatPrice(publishedPrices.find(row => row.destination === item.destination && row.vehicleId === item.vehicleId)?.oneWay ?? item.oneWay)}</td>
                  <td className="px-4 py-4"><button type="button" disabled={processing || loading} onClick={() => editPrice(item)} aria-label={`Edit ${item.destination} ${vehicleNames.get(item.vehicleId)}`} className="rounded-lg border px-4 py-2">Edit</button></td>
                </tr>
              ))}
              {filteredPrices.length === 0 && (
                <tr><td className="px-4 py-10 text-center text-on-surface-variant" colSpan={6}>{loading ? 'Loading prices...' : error ? 'Prices are unavailable.' : 'No prices match your filters.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        {totalPages > 1 && <nav aria-label="Price pages" className="flex items-center justify-center gap-4"><button type="button" disabled={page === 0 || processing} onClick={() => setPage(value => value - 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Previous</button><span>Page {page + 1} of {totalPages}</span><button type="button" disabled={page + 1 >= totalPages || processing} onClick={() => setPage(value => value + 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">Next</button></nav>}
      </div>
    </section>
  )
}
