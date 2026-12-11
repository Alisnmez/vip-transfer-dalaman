import { useCallback, useEffect, useState } from 'react'
import { request } from './api'

export type TransferPrice = {
  destination: string
  vehicleId: string
  oneWay: number
  roundTrip: number
  version: number
  originalOneWay?: number | null
  tariffOneWay?: number | null
  tariffRoundTrip?: number | null
  originalRoundTrip?: number | null
  savingOneWay?: number | null
  savingRoundTrip?: number | null
}
export type TransferPriceDisplay = { amount: number; original: number | null; saving: number | null }
const url = `${import.meta.env.VITE_API_BASE_URL || ''}/route-prices`
export const campaignPricingChangeEvent = 'dw:campaign-pricing-change'

export function updateTransferPrice(price: TransferPrice) {
  return request<TransferPrice>(url, { method: 'PUT', body: JSON.stringify(price) }, true)
}

export type BulkAdjustment = { percentage?: number; fixedAmount?: number; destinations?: string[]; vehicleIds?: string[] }
export type BulkPricePreview = { revision: string; changes: {
  destination: string; vehicleId: string; before: number; after: number;
  beforeRoundTrip: number; afterRoundTrip: number; beforeSaleOneWay: number; afterSaleOneWay: number;
  beforeSaleRoundTrip: number; afterSaleRoundTrip: number;
}[] }
export function previewBulkPrices(adjustment: BulkAdjustment | number) {
  const payload = typeof adjustment === 'number' ? { percentage: adjustment } : adjustment
  return request<BulkPricePreview>(url + '/bulk/preview', { method: 'POST', body: JSON.stringify(payload) }, true)
}
export function applyBulkPrices(adjustment: BulkAdjustment | number, revision: string) {
  const payload = typeof adjustment === 'number' ? { percentage: adjustment } : adjustment
  return request<BulkPricePreview>(url + '/bulk', { method: 'PUT', body: JSON.stringify({ ...payload, revision }) }, true)
}

export type PriceHistoryEntry = {
  id: number; createdAt: string; actor: string; changeType: 'SINGLE' | 'BULK_FIXED' | 'BULK_PERCENT' | 'RESTORE';
  amount: number | null; restoredFrom: number | null; rowCount: number;
}
export type PriceHistoryChange = {
  destination: string; vehicleId: string; rowId: number; version: number;
  before: number; after: number; beforeRoundTrip: number; afterRoundTrip: number;
}
export type PriceHistoryPage = { entries: PriceHistoryEntry[]; page: number; totalEntries: number }
export type PriceHistoryDetail = { event: PriceHistoryEntry; changes: PriceHistoryChange[] }
export type PriceRestorePreview = { eventId: number; revision: string; changes: PriceHistoryChange[] }
export const listPriceHistory = (page = 0) => request<PriceHistoryPage>(url + '/history?page=' + page, undefined, true)
export const getPriceHistory = (id: number) => request<PriceHistoryDetail>(url + '/history/' + id, undefined, true)
export const previewPriceRestore = (id: number) => request<PriceRestorePreview>(url + '/history/' + id + '/restore-preview', undefined, true)
export const restorePriceHistory = (id: number, revision: string) => request<PriceHistoryDetail>(url + '/history/' + id + '/restore', { method: 'PUT', body: JSON.stringify({ revision }) }, true)

/** Fetch once per page visit or explicit refresh; searches stay entirely local. */
export function useTransferPrices(enabled = true) {
  const [prices, setPrices] = useState<TransferPrice[]>([])
  const [revision, setRevision] = useState(0)
  const [loadedRevision, setLoadedRevision] = useState(-1)
  const [error, setError] = useState('')
  const refresh = useCallback(() => setRevision(value => value + 1), [])
  useEffect(() => {
    if (!enabled) return
    let active = true
    request<TransferPrice[]>(url).then(data => {
      if (active) { setPrices(data); setError('') }
    }).catch(() => {
      if (active) { setPrices([]); setError('Unable to load current prices. Please refresh and try again.') }
    }).finally(() => { if (active) setLoadedRevision(revision) })
    return () => { active = false }
  }, [enabled, revision])
  useEffect(() => {
    if (!enabled) return
    window.addEventListener(campaignPricingChangeEvent, refresh)
    return () => window.removeEventListener(campaignPricingChangeEvent, refresh)
  }, [enabled, refresh])
  const loading = enabled && loadedRevision !== revision
  function findPrice(destination: string, vehicleId: string, tripType: 'one-way' | 'round-trip') {
    if (loading || error) return null
    const entry = prices.find(item => item.destination === destination && item.vehicleId === vehicleId)
    return entry ? (tripType === 'round-trip' ? entry.roundTrip : entry.oneWay) : null
  }
  function findPriceDisplay(destination: string, vehicleId: string, tripType: 'one-way' | 'round-trip'): TransferPriceDisplay | null {
    if (loading || error) return null
    const entry = prices.find(item => item.destination === destination && item.vehicleId === vehicleId)
    if (!entry) return null
    return tripType === 'round-trip'
      ? { amount: entry.roundTrip, original: entry.originalRoundTrip ?? null, saving: entry.savingRoundTrip ?? null }
      : { amount: entry.oneWay, original: entry.originalOneWay ?? null, saving: entry.savingOneWay ?? null }
  }
  function replacePrice(updated: TransferPrice) {
    setPrices(current => current.map(item => item.destination === updated.destination && item.vehicleId === updated.vehicleId ? updated : item))
  }
  return { prices: loading ? [] : prices, loading, error, refresh, findPrice, findPriceDisplay, replacePrice }
}
