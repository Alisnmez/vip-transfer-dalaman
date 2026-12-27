import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useMemo, useState } from 'react'
import { listOffers } from '../../features/booking/partnerAdminApi'
import type { PricingOffer } from '../../features/booking/partnerAdminApi'
import { useTransferPrices, updateTransferPrice, previewBulkPrices, applyBulkPrices, campaignPricingChangeEvent, listPriceHistory, getPriceHistory, previewPriceRestore, restorePriceHistory } from '../../features/booking/useTransferPrices'
import type { TransferPrice, BulkPricePreview, BulkAdjustment, PriceHistoryPage, PriceHistoryDetail, PriceRestorePreview, PriceHistoryChange } from '../../features/booking/useTransferPrices'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { BookingApiError } from '../../features/booking/api/errors'
import { formatCurrency as formatPrice } from '../../features/booking/formatters'

import { bookingVehicles } from '../../features/booking/bookingVehicles'

const vehicleNames = new Map<string, string>(bookingVehicles.map((vehicle) => [vehicle.id, vehicle.name]))
const normalize = (value: string) => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().replaceAll('ı', 'i')
const pageSize = 25

export function RoutePricePage() {
  const t = useAdminCopy()
  const { prices: publishedPrices, loading, error, refresh } = useTransferPrices()
  // The public final fare can be discounted; admin edits only the authoritative base tariff.
  const prices = useMemo(() => publishedPrices.filter(item => vehicleNames.has(item.vehicleId)).map(item => ({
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
  const [scope, setScope] = useState<'' | 'all' | 'destinations' | 'vehicles' | 'combinations'>('')
  const [bulkDestinations, setBulkDestinations] = useState<string[]>([])
  const [bulkVehicles, setBulkVehicles] = useState<string[]>([])
  const [bulkOpen, setBulkOpen] = useState(false)
  const signedAmount = Number(percentage) * (direction === 'increase' ? 1 : -1)
  const validAmount = /^\d{1,9}(\.\d{1,2})?$/.test(percentage) && Number(percentage) > 0 &&
    (method === 'fixedAmount' || (signedAmount > -100 && signedAmount <= 1000))
  const validScope = scope !== '' && (scope === 'all' || scope === 'vehicles' || bulkDestinations.length > 0) &&
    (scope === 'all' || scope === 'destinations' || bulkVehicles.length > 0)
  const adjustment: BulkAdjustment = {
    [method]: signedAmount,
    destinations: scope === 'destinations' || scope === 'combinations' ? bulkDestinations : [],
    vehicleIds: scope === 'vehicles' || scope === 'combinations' ? bulkVehicles : bookingVehicles.map(vehicle => vehicle.id),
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
  const indexedPrices = useMemo(() => prices.map(item => ({ item, searchText: normalize(`${item.destination} ${vehicleNames.get(item.vehicleId) ?? item.vehicleId}`) })), [prices])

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
  const listFiltered = !!(search.trim() || destination || vehicleId)
  const canUseListFilters = !search.trim() && !!(destination || vehicleId) && filteredPrices.length > 0
  const scopeCount = validScope ? prices.filter(item =>
    (!adjustment.destinations?.length || adjustment.destinations.includes(item.destination)) &&
    (!adjustment.vehicleIds?.length || adjustment.vehicleIds.includes(item.vehicleId)),
  ).length : 0
  function resetBulkScope() {
    setScope(''); setBulkDestinations([]); setBulkVehicles([]); setBulkPreview(null)
  }
  function useListFilters() {
    if (!canUseListFilters) return
    setScope(destination && vehicleId ? 'combinations' : destination ? 'destinations' : 'vehicles')
    setBulkDestinations(destination ? [destination] : [])
    setBulkVehicles(vehicleId ? [vehicleId] : [])
    setBulkPreview(null)
  }
  const totalPages = Math.ceil(filteredPrices.length / pageSize)
  const visiblePrices = filteredPrices.slice(page * pageSize, (page + 1) * pageSize)
  const visibleGroups = [...new Set(visiblePrices.map(item => item.destination))].map(name => ({ name, rows: visiblePrices.filter(item => item.destination === name), count: filteredPrices.filter(item => item.destination === name).length }))
  const saleByRoute = useMemo(() => new Map(publishedPrices.map(item => [JSON.stringify([item.destination, item.vehicleId]), item])), [publishedPrices])
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState<PriceHistoryPage | null>(null)
  const [historyDetail, setHistoryDetail] = useState<PriceHistoryDetail | null>(null)
  const [restorePreview, setRestorePreview] = useState<PriceRestorePreview | null>(null)
  const [historyError, setHistoryError] = useState('')
  const [historyNotice, setHistoryNotice] = useState('')
  function loadHistory(page = 0) {
    setHistoryOpen(true); setBulkOpen(false); setBulkPreview(null); setHistoryError(''); setHistoryNotice(''); setHistoryDetail(null); setRestorePreview(null)
    void run(async () => {
      try { setHistoryPage(await listPriceHistory(page)) }
      catch { setHistoryPage(null); setHistoryError('Unable to load price history. Refresh history to retry.') }
    })
  }
  function openHistoryEntry(id: number) {
    setHistoryError(''); setHistoryNotice(''); setHistoryDetail(null); setRestorePreview(null)
    void run(async () => {
      try { setHistoryDetail(await getPriceHistory(id)) }
      catch { setHistoryError('Unable to load this history entry.') }
    })
  }
  function requestRestore(id: number) {
    setHistoryError(''); setHistoryNotice(''); setRestorePreview(null)
    void run(async () => {
      try { setRestorePreview(await previewPriceRestore(id)) }
      catch (error) { setHistoryError(error instanceof BookingApiError && error.status === 409 ? 'A tariff has changed since this operation. Restore is no longer safe.' : 'Unable to preview the restore. No tariffs have been changed.') }
    })
  }
  function confirmRestore() {
    if (!restorePreview) return
    const { eventId, revision } = restorePreview
    setRestorePreview(null); setHistoryError(''); setHistoryNotice('')
    void run(async () => {
      try {
        const result = await restorePriceHistory(eventId, revision)
        setHistoryNotice(t("Restored [0] normal tariffs. Historical bookings are unchanged.", result.event.rowCount))
        setHistoryDetail(result)
        window.dispatchEvent(new Event(campaignPricingChangeEvent))
        try { setHistoryPage(await listPriceHistory(0)) }
        catch { setHistoryPage(null); setHistoryError('Restore succeeded, but history could not be refreshed.') }
      } catch (error) {
        setHistoryError(error instanceof BookingApiError && error.status === 409 ? 'A tariff changed. Restore was rejected; no tariffs were restored.' : 'Unable to confirm restore. Refresh history and prices before retrying.')
        refresh()
      }
    })
  }
  function historyChanges(changes: PriceHistoryChange[]) {
    return <div className="max-h-80 space-y-2 overflow-y-auto">{changes.map(item => <article key={item.rowId} className="min-w-0 rounded-lg border p-3 text-sm">
      <h4 className="break-words font-semibold">{item.destination} · {vehicleNames.get(item.vehicleId) ?? item.vehicleId}</h4>
      <p className="mt-1 break-words">{t("One-way normal:")} {formatPrice(item.before)} → {formatPrice(item.after)}</p>
      <p className="break-words">{t("Round-trip normal:")} {formatPrice(item.beforeRoundTrip)} → {formatPrice(item.afterRoundTrip)}</p>
    </article>)}</div>
  }
  function refreshPage() {
    setRestorePreview(null); setHistoryOpen(false); setEditing(null); setBulkPreview(null); setNotice(''); setSaveError(''); setPage(0); setOffers(null); setOffersFailed(false); setOfferRevision(value => value + 1); refresh()
  }

  function previewBulk() {
    if (!validScope || !validAmount || !scopeCount || processing || loading || error || editing) return
    setBulkPreview(null); setSaveError(''); setNotice('')
    void run(async () => {
      try { setBulkPreview(await previewBulkPrices(adjustment)) }
      catch { setSaveError('Unable to preview tariff changes.') }
    })
  }

  function applyBulk() {
    if (!bulkPreview || !validScope || !validAmount || !scopeCount || processing || loading || error || editing) return
    const revision = bulkPreview.revision
    setBulkPreview(null); setSaveError('')
    void run(async () => {
      try {
        const result = await applyBulkPrices(adjustment, revision)
        setNotice(t("Updated [0] normal tariffs.", result.changes.length))
        setPercentage('')
        window.dispatchEvent(new Event(campaignPricingChangeEvent))
      } catch { setSaveError('Unable to confirm bulk update. Refresh and preview again before retrying.'); refresh() }
    })
  }

  function editPrice(item: TransferPrice) {
    setRestorePreview(null); setHistoryOpen(false); setBulkPreview(null); setEditing(item); setOneWay(item.oneWay.toFixed(2)); setSaveError(''); setNotice('')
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
        window.dispatchEvent(new Event(campaignPricingChangeEvent)); setEditing(null); setNotice(t("Prices saved for [0] · [1]. New bookings use the updated prices.", updated.destination, vehicleNames.get(updated.vehicleId)))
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
          <h1 className="font-title-lg text-title-lg text-on-surface">{t("Pricing Management")}</h1>
          <p className="mt-1 text-sm font-medium text-on-surface-variant">{t("Manage transfer rates and promotional pricing.")}</p>
          <p className="mt-2 max-w-2xl text-sm text-on-surface-variant">{t("Edit current normal transfer tariffs, not historical selling prices. Campaign and coupon discounts are applied separately; the same tariffs apply in the opposite direction.")} </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={processing || loading} onClick={refreshPage} className="rounded-lg border px-4 py-2">{t("Refresh prices")}</button>
          <button type="button" aria-expanded={bulkOpen} aria-controls={bulkOpen ? 'bulk-adjustment' : undefined} disabled={processing || !!editing || loading || !!error} onClick={() => { setHistoryOpen(false); setRestorePreview(null); setBulkOpen(value => !value); resetBulkScope() }} className="rounded-lg bg-admin-primary px-4 py-2 text-white">{t("Bulk Adjustment")}</button>
          <button type="button" disabled={processing || !!editing} aria-expanded={historyOpen} aria-controls={historyOpen ? 'price-history' : undefined} onClick={() => { if (historyOpen) { setHistoryOpen(false); setRestorePreview(null) } else loadHistory() }} className="rounded-lg border px-4 py-2">{t("Price History")}</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">{t("Destinations")}</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{destinations.length}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">{t("Vehicle Types")}</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{new Set(prices.map(item => item.vehicleId)).size}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">{t("Price Records")}</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{prices.length}</p>
        </div>
        <div className="glass-card rounded-xl p-5">
          <p className="text-sm text-on-surface-variant">{t("Active Campaigns")}</p>
          <p className="mt-2 text-3xl font-bold text-admin-primary">{activeOffers ?? '—'}</p>
          <p className="mt-1 text-xs text-on-surface-variant">{offersFailed ? t("Unavailable; refresh to retry") : offers === null ? t("Loading…") : t("Enabled offers in their date window")}</p>
        </div>
      </div>

      {historyOpen && <section id="price-history" aria-label={t("Price history")} className="glass-card min-w-0 space-y-4 rounded-xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">{t("Price History")}</h2><button type="button" disabled={processing} onClick={() => loadHistory(historyPage?.page ?? 0)} className="rounded-lg border px-4 py-2">{t("Refresh history")}</button></div>
        <p className="text-sm">{t("Only successfully saved normal tariff changes appear here. Restore uses the exact saved tariffs and is rejected if any affected row has changed.")}</p>
        {historyError && <p role="alert" className="text-error">{t(historyError)}</p>}{historyNotice && <p role="status" className="text-green-800">{t(historyNotice)}</p>}
        {processing && <p role="status">{t("Processing history…")}</p>}
        {historyPage && !historyPage.entries.length && <p>{t("No price changes recorded yet.")}</p>}
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">{historyPage?.entries.map(entry => <article key={entry.id} className="min-w-0 rounded-lg border p-3 text-sm">
          <h3 className="font-semibold">#{entry.id} · {t({ SINGLE: 'Single edit', BULK_FIXED: 'Bulk fixed adjustment', BULK_PERCENT: 'Bulk percentage adjustment', RESTORE: 'Restore' }[entry.changeType])}</h3>
          <p className="break-words">{new Date(entry.createdAt).toLocaleString(t("en-GB"), { timeZone: 'Europe/London' })} {t("UK ·")} {entry.actor}</p>
          <p>{entry.rowCount} {t(entry.rowCount === 1 ? 'tariff' : 'tariffs')}{entry.amount === null ? '' : entry.changeType === 'BULK_PERCENT' ? ` · ${entry.amount}%` : ` · ${formatPrice(entry.amount)}`}{entry.restoredFrom === null ? '' : ' ' + t("· restored from #[0]", entry.restoredFrom)}</p>
          <button type="button" disabled={processing} onClick={() => openHistoryEntry(entry.id)} className="mt-2 rounded-lg border px-3 py-2" aria-label={t("View price change [0]", entry.id)}>{t("View changes")}</button>
        </article>)}</div>
        {historyPage && historyPage.totalEntries > 20 && <nav aria-label={t("History pages")} className="flex flex-wrap items-center justify-center gap-3">
          <button type="button" disabled={processing || historyPage.page === 0} onClick={() => loadHistory(historyPage.page - 1)} className="rounded-lg border px-3 py-2">{t("Previous")}</button>
          <span>{t("Page")} {historyPage.page + 1} {t("of")} {Math.ceil(historyPage.totalEntries / 20)}</span>
          <button type="button" disabled={processing || (historyPage.page + 1) * 20 >= historyPage.totalEntries} onClick={() => loadHistory(historyPage.page + 1)} className="rounded-lg border px-3 py-2">{t("Next")}</button>
        </nav>}
        {historyDetail && <div className="space-y-3 rounded-lg border p-3">
          <h3 className="font-bold">{t("Changes in #")}{historyDetail.event.id}</h3>{historyChanges(historyDetail.changes)}
          <button type="button" disabled={processing} onClick={() => requestRestore(historyDetail.event.id)} className="rounded-lg border px-3 py-2">{t("Preview Restore")}</button>
        </div>}
        {restorePreview && <div aria-label={t("Restore confirmation")} className="space-y-3 rounded-lg border border-secondary p-3">
          <h3 className="font-bold">{t("Confirm restore of")} {restorePreview.changes.length} {t("tariffs")}</h3>
          <p className="text-sm">{t("These are the exact normal tariffs to restore. New bookings use the restored tariffs with applicable campaign rules; previous reservations, commissions and payments are unchanged.")}</p>
          {historyChanges(restorePreview.changes)}
          <div className="flex flex-wrap gap-2"><button type="button" disabled={processing} onClick={confirmRestore} className="rounded-lg bg-admin-primary px-4 py-2 text-white">{t("Confirm Restore")}</button><button type="button" disabled={processing} onClick={() => setRestorePreview(null)} className="rounded-lg border px-4 py-2">{t("Cancel restore")}</button></div>
        </div>}
      </section>}
      <div className="glass-card space-y-5 rounded-xl p-4 sm:p-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <label className="block space-y-2 text-sm font-semibold text-on-surface">{t("Search route or vehicle")} <input
              className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal text-on-surface"
              disabled={processing}
              onChange={(event) => { setSearch(event.target.value); setPage(0); resetBulkScope() }}
              placeholder={t("Search destinations...")}
              type="search"
              value={search}
            />
          </label>
          <label className="block space-y-2 text-sm font-semibold text-on-surface">{t("Destination")} <select aria-label={t("Destination")} className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" disabled={processing} onChange={(event) => { setDestination(event.target.value); setPage(0); resetBulkScope() }} value={destination}>
              <option value="">{t("All destinations")}</option>
              {destinations.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="block space-y-2 text-sm font-semibold text-on-surface">{t("Vehicle")} <select aria-label={t("Vehicle")} className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" disabled={processing} onChange={(event) => { setVehicleId(event.target.value); setPage(0); resetBulkScope() }} value={vehicleId}>
              <option value="">{t("All vehicles")}</option>
              {bookingVehicles.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" disabled={processing || loading} onClick={() => { setSearch(''); setDestination(''); setVehicleId(''); setPage(0); setCollapsed(new Set()); resetBulkScope() }} className="rounded-lg border px-4 py-2">{t("Clear filters")}</button><p className="text-sm text-on-surface-variant">{t("Matching prices:")} <strong>{filteredPrices.length}</strong> {t("· GBP per vehicle")}</p></div>
        {loading && !notice && <p role="status">{t("Loading current prices...")}</p>}
        {error && <p role="alert">{t(error)}</p>}
        {saveError && <p role="alert">{t(saveError)}</p>}
        {notice && <p role="status" className="text-green-800">{t(notice)}</p>}
        {bulkOpen && <div id="bulk-adjustment" className="space-y-4 rounded-lg border p-4">
          <h2 className="font-bold">{t("Adjust normal tariffs")}</h2>
          <p className="text-sm">{t("Choose a direction, method and explicit scope. Active campaigns remain in effect. Prices round up to £0.50.")}</p>
          <div className="flex flex-wrap gap-3" role="group" aria-label={t("Adjustment direction")}>{(['increase', 'decrease'] as const).map(value => <button key={value} type="button" aria-pressed={direction === value} disabled={processing || !!editing} onClick={() => { setDirection(value); setBulkPreview(null) }} className={`rounded-lg border px-4 py-2 capitalize ${direction === value ? 'bg-admin-primary text-white' : 'bg-white'}`}>{t(value)}</button>)}</div>
          <fieldset disabled={processing || !!editing} className="grid gap-3 sm:grid-cols-2">
            <label>{t("Adjustment method")}<select value={method} onChange={event => { setMethod(event.target.value as typeof method); setBulkPreview(null) }} className="block w-full rounded-lg border p-3"><option value="percentage">{t("Percentage (%)")}</option><option value="fixedAmount">{t("Fixed amount (£)")}</option></select></label>
            <label>{method === 'percentage' ? t("Percentage change (%)") : t("Amount (£)")}<input type="number" step="0.01" min="0.01" max={method === 'fixedAmount' ? 999999999.99 : direction === 'increase' ? 1000 : 99.99} value={percentage} onChange={event => { setPercentage(event.target.value); setBulkPreview(null) }} className="block w-full rounded-lg border p-3" /></label>
            <div className="sm:col-span-2 space-y-2 rounded-lg border border-outline-variant p-3">
              <label className="block font-semibold">{t("Adjustment scope")}<select value={scope} onChange={event => { setScope(event.target.value as typeof scope); setBulkPreview(null) }} className="block w-full rounded-lg border p-3"><option value="" disabled>{t("Choose scope…")}</option><option value="all">{t("All prices")}</option><option value="destinations">{t("Selected destinations")}</option><option value="vehicles">{t("Selected vehicle types")}</option><option value="combinations">{t("Selected destination and vehicle combinations")}</option></select></label>
              {listFiltered && <p className="text-sm text-on-surface-variant">{t("The list shows")} {filteredPrices.length} {t("matching tariffs. The adjustment scope is separate; selecting All prices affects every tariff, not just this list.")}</p>}
              {canUseListFilters && <button type="button" onClick={useListFilters} className="rounded-lg border px-3 py-2 text-sm font-semibold">{t("Use list filters")}</button>}
              {!!search.trim() && <p className="text-sm text-on-surface-variant">{t("Clear the text search and use destination or vehicle filters to copy the list scope.")}</p>}
              {scope === 'all' && <p className="rounded-lg border border-amber-500 bg-amber-50 p-2 text-sm font-semibold text-amber-900">{t("All")} {prices.length} {t("active vehicle tariffs are in scope, including those outside the list filters.")}</p>}
            </div>
            {(scope === 'destinations' || scope === 'combinations') && <fieldset className="min-w-0 rounded-lg border p-3"><legend>{t("Destinations")}</legend><div className="max-h-44 overflow-y-auto">{destinations.map(value => <label key={value} className="flex items-center gap-2 py-1"><input type="checkbox" checked={bulkDestinations.includes(value)} onChange={() => { setBulkDestinations(current => current.includes(value) ? current.filter(item => item !== value) : [...current, value]); setBulkPreview(null) }} />{value}</label>)}</div></fieldset>}
            {(scope === 'vehicles' || scope === 'combinations') && <fieldset className="min-w-0 rounded-lg border p-3"><legend>{t("Vehicle types")}</legend><div className="max-h-44 overflow-y-auto">{bookingVehicles.map(value => <label key={value.id} className="flex items-center gap-2 py-1"><input type="checkbox" checked={bulkVehicles.includes(value.id)} onChange={() => { setBulkVehicles(current => current.includes(value.id) ? current.filter(item => item !== value.id) : [...current, value.id]); setBulkPreview(null) }} />{value.name}</label>)}</div></fieldset>}
          </fieldset>
          <p className="text-sm font-medium">{validScope ? t("[0] tariffs in scope (before preview).", scopeCount) : t("Select a scope to continue.")}</p>
          <button type="button" disabled={processing || loading || !!error || !!editing || !validAmount || !validScope || !scopeCount} onClick={previewBulk} className="rounded-lg border px-4 py-2">{t("Preview changes")}</button>
          {bulkPreview && <div className="space-y-3">
            <p className="rounded-lg border border-outline-variant bg-surface-container-low p-3 font-semibold">{bulkPreview.changes.length} {t("tariffs will change. Existing bookings remain unchanged.")}</p>
            <div className="max-h-80 overflow-y-auto space-y-3">{bulkPreview.changes.map(item => <article key={item.destination + ':' + item.vehicleId} className="rounded-lg border p-3 text-sm">
              <h3 className="font-semibold">{item.destination} · {vehicleNames.get(item.vehicleId) ?? item.vehicleId}</h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2"><p>{t("One-way normal:")} {formatPrice(item.before)} → {formatPrice(item.after)}</p><p>{t("One-way sale:")} {formatPrice(item.beforeSaleOneWay)} → {formatPrice(item.afterSaleOneWay)}</p><p>{t("Round-trip normal:")} {formatPrice(item.beforeRoundTrip)} → {formatPrice(item.afterRoundTrip)}</p><p>{t("Round-trip sale:")} {formatPrice(item.beforeSaleRoundTrip)} → {formatPrice(item.afterSaleRoundTrip)}</p></div>
              <p className="mt-1 font-medium">{t("One-way difference:")} {item.after >= item.before ? '+' : '−'}{formatPrice(Math.abs(item.after - item.before))}</p>
            </article>)}</div>
            <button type="button" disabled={processing || loading || !!error || !validScope || !validAmount || !scopeCount || !bulkPreview.changes.length} onClick={applyBulk} className="rounded-lg bg-admin-primary px-4 py-2 text-white">{t("Confirm Changes")}</button>
            <button type="button" disabled={processing} onClick={() => setBulkPreview(null)} className="ml-3 rounded-lg border px-4 py-2">{t("Cancel")}</button>
          </div>}
        </div>}
        {editing && <form onSubmit={savePrice} aria-label={t("Edit route prices")} className="space-y-4 rounded-lg border p-4">
          <h2 className="font-bold">{t("Edit")} {editing.destination} · {vehicleNames.get(editing.vehicleId)}</h2>
          <div className="flex flex-wrap gap-4">
            <label>{t("One-way price (GBP)")}<input autoFocus required type="number" min="0.01" max="999999999.99" step="0.01" value={oneWay} disabled={processing} onChange={event => setOneWay(event.target.value)} className="block rounded-lg border p-3" /></label>
            <label>{t("Round-trip price (GBP)")}<input required type="number" min="0.02" max="1999999999.98" step="0.01" value={roundTrip} readOnly aria-readonly="true" disabled={processing} className="block rounded-lg border p-3" /></label>
          </div>
          <p className="text-sm">{t("The base round-trip tariff is always twice the one-way GBP tariff. Additional discounts and final rounding are applied by the server. Existing booking fares stay unchanged.")}</p>
          <button type="submit" disabled={processing || loading} className="rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">{processing ? t("Saving...") : t("Save prices")}</button>
          <button type="button" disabled={processing} onClick={() => setEditing(null)} className="ml-3 rounded-lg border px-4 py-2">{t("Cancel editing")}</button>
        </form>}

        <div className="w-full overflow-x-auto rounded-lg border border-outline-variant">
          <table className="w-full min-w-[650px] border-collapse text-left text-sm">
            <thead className="bg-admin-primary text-white">
              <tr>
                <th className="px-4 py-4 font-semibold" scope="col">{t("Destination")}</th>
                <th className="px-4 py-4 font-semibold" scope="col">{t("Vehicle")}</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">{t("Normal (one way)")}</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">{t("Normal (round trip)")}</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">{t("Sale price (one way)")}</th>
                <th className="px-4 py-4 text-right font-semibold" scope="col">{t("Sale price (round trip)")}</th>
                <th className="px-4 py-4 font-semibold" scope="col">{t("Actions")}</th>
              </tr>
            </thead>
            {visibleGroups.map(group => <tbody key={group.name}>
              <tr className="border-t border-outline-variant bg-surface-container-low"><th colSpan={7} scope="rowgroup" className="p-3 text-left"><button type="button" aria-expanded={!collapsed.has(group.name)} onClick={() => toggleDestination(group.name)} className="flex w-full items-center justify-between gap-3 rounded p-1 text-left font-semibold text-admin-primary"><span>{group.name} — {group.count} {t("prices")}</span><span aria-hidden="true">{collapsed.has(group.name) ? '+' : '−'}</span></button></th></tr>
              {!collapsed.has(group.name) && group.rows.map((item) => (
                <tr className="border-t border-outline-variant hover:bg-surface-container-low" key={`${item.destination}-${item.vehicleId}`}>
                  <td className="px-4 py-4 font-medium text-on-surface">{item.destination}</td>
                  <td className="px-4 py-4 text-on-surface-variant">{vehicleNames.get(item.vehicleId) ?? item.vehicleId}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums text-on-surface">{formatPrice(item.oneWay)}</td>
                  <td className="px-4 py-4 text-right font-semibold tabular-nums text-on-surface">{formatPrice(item.roundTrip)}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{(() => { const sale = saleByRoute.get(JSON.stringify([item.destination, item.vehicleId]))?.oneWay; return sale !== undefined && sale < item.oneWay ? formatPrice(sale) : '—' })()}</td>
                  <td className="px-4 py-4 text-right tabular-nums">{(() => { const sale = saleByRoute.get(JSON.stringify([item.destination, item.vehicleId]))?.roundTrip; return sale !== undefined && sale < item.roundTrip ? formatPrice(sale) : '—' })()}</td>
                  <td className="px-4 py-4"><button type="button" disabled={processing || loading} onClick={() => editPrice(item)} aria-label={t("Edit [0] [1]", item.destination, vehicleNames.get(item.vehicleId))} className="rounded-lg border px-4 py-2">{t("Edit")}</button></td>
                </tr>
              ))}
            </tbody>)}
            {filteredPrices.length === 0 && <tbody><tr><td className="px-4 py-10 text-center text-on-surface-variant" colSpan={7}>{loading ? t("Loading prices...") : error ? t("Prices are unavailable.") : t("No prices match your filters.")}</td></tr></tbody>}
          </table>
        </div>
        {totalPages > 1 && <nav aria-label={t("Price pages")} className="flex items-center justify-center gap-4"><button type="button" disabled={page === 0 || processing} onClick={() => setPage(value => value - 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">{t("Previous")}</button><span>{t("Page")} {page + 1} {t("of")} {totalPages}</span><button type="button" disabled={page + 1 >= totalPages || processing} onClick={() => setPage(value => value + 1)} className="rounded-lg border px-4 py-2 disabled:opacity-40">{t("Next")}</button></nav>}
      </div>
    </section>
  )
}
