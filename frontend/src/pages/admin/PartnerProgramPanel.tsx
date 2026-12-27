import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useState } from 'react'
import { request } from '../../features/booking/api'
import { createRetryKeyStore } from '../../features/booking/retryKeys'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import type { Partner } from '../../features/booking/partnerAdminApi'

type Totals = { outstanding: number; credit: number; bookings: number; eligible_bookings: number; earned: number; pending: number; bonus: number; paid: number; balance: number; net_revenue: number; contribution: number | null; unknown_costs: number }
type Booking = { booking_id: number; reference: string; status: string; trip_type: string; fare: number; discount: number; commission: number; received: number; refunded: number; refund_review: string; supplier_cost: number | null; revision: number; earned_at: string | null; reversed_at: string | null }
type Payment = { id: number; amount: number; payment_month: string; paid_at: string; note: string }
type Bonus = { campaign_id: number; name: string; threshold: number; amount: number; reversed_at: string | null }
type Audit = { id: number; event_type: string; details: string; created_at: string }
type Report = { id: string; week_start: string; status: string }
type Dashboard = { totals: Totals; bookings: Booking[]; payments: Payment[]; bonuses: Bonus[]; events: Audit[]; reports: Report[]; legacy: { id: number; reference: string; commission_per_leg: number | null }[] }
export const programUrl = `${import.meta.env.VITE_API_BASE_URL || ''}/admin/partner-program`
const gbp = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n)
let storage: Storage | null = null
try { storage = window.localStorage } catch { /* Memory fallback retains retry keys during this session. */ }
const retryKeys = createRetryKeyStore(storage, () => crypto.randomUUID())
const field = 'mt-1 w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-on-surface'
export function PartnerTotals({ totals }: { totals: Totals }) {
  const t = useAdminCopy()
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
    ['Earned commission', gbp(totals.earned)], ['Pending / held commission', gbp(totals.pending)], ['Cumulative bonuses', gbp(totals.bonus)], ['Paid to partner', gbp(totals.paid)],
    ['Available balance', gbp(totals.outstanding)], ['Partner credit / recovery', gbp(totals.credit)], ['Eligible bookings', `${totals.eligible_bookings} / ${totals.bookings}`],
    ['Contribution after supplier costs', totals.contribution === null ? t("Incomplete: [0] costs missing", totals.unknown_costs) : gbp(totals.contribution)],
  ].map(([label, value]) => <div key={label} className="rounded-xl border border-outline-variant bg-white p-4"><p className="text-sm text-on-surface-variant">{t(label)}</p><p className="mt-2 text-lg font-bold">{value}</p></div>)}</div>
}
export function PartnerProgramPanel({ partner, onChange }: { partner: Partner; onChange: () => void }) {
  const t = useAdminCopy()
  const [data, setData] = useState<Dashboard | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [amount, setAmount] = useState('')
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const [note, setNote] = useState('')
  const [email, setEmail] = useState((partner as Partner & { reportEmail?: string }).reportEmail || '')
  const [reports, setReports] = useState(!!(partner as Partner & { weeklyReports?: boolean }).weeklyReports)
  const { processing, run } = useAsyncAction()
  useEffect(() => { let live = true; request<Dashboard>(`${programUrl}/${partner.id}`, {}, true).then(d => { if (live) setData(d) }).catch(() => { if (live) setError('Unable to load partner accounting.') }); return () => { live = false } }, [partner.id])
  function change(path: string, payload: unknown, retrySlot?: string) {
    void run(async () => { setError(''); setNotice(''); try {
      await request(`${programUrl}/${partner.id}/${path}`, { method: 'POST', body: JSON.stringify(payload) }, true)
      if (retrySlot) retryKeys.clear(retrySlot)
      setData(await request<Dashboard>(`${programUrl}/${partner.id}`, {}, true)); onChange(); setNotice('Saved.'); if (path === 'payments') { setAmount(''); setNote('') }
    } catch { setError('Unable to confirm this change. Refresh and check the ledger before retrying. Payment retries retain their request key.') } })
  }
  function payment(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) { setError('Enter a positive GBP payment with up to two decimals.'); return }
    if (!window.confirm(t("Record a payment already made to this partner? This does not transfer money."))) return
    const normalized = Number(amount).toFixed(2)
    const slot = `partner-payment:${partner.id}:${month}:${normalized}:${note.trim()}`
    change('payments', { amount: normalized, month, note: note.trim(), requestKey: retryKeys.getOrCreate(slot) }, slot)
  }
  return <section className="space-y-5 rounded-xl border border-outline-variant p-4 sm:p-6">
    <h2 className="text-xl font-bold">{t("Partner accounting ·")} {partner.name}</h2>
    <p className="text-sm">{t("One commission per reservation: £1.50 up to £70, otherwise £2, using the saved final fare. Both transfers of a return booking must be completed and the full customer payment received.")}</p>
    {error && <p role="alert" className="text-error">{t(error)}</p>}{notice && <p role="status">{t(notice)}</p>}
    <button disabled={processing} onClick={() => { void run(async () => { try { setData(await request<Dashboard>(`${programUrl}/${partner.id}`, {}, true)); setError('') } catch { setError('Unable to refresh accounting.') } }) }}>{t("Refresh accounting")}</button>
    {!data ? <p role="status">{t("Loading accounting...")}</p> : <>
      <PartnerTotals totals={data.totals} />
      <p className="text-xs">{t("Contribution excludes overheads and taxes. Missing supplier costs are never treated as zero.")}</p>
      <h3 className="font-bold">{t("Booking evidence and refund review")}</h3>
      <div className="grid gap-4 lg:grid-cols-2">{data.bookings.map(b => <BookingEvidence key={`${b.booking_id}:${b.revision}`} booking={b} disabled={processing} save={values => change(`bookings/${b.booking_id}`, values)} />)}</div>
      {!data.bookings.length && <p>{t("No reservations under the new partner policy yet.")}</p>}
      {!!data.legacy.length && <details><summary>{t("Historical bookings — original terms retained (")}{data.legacy.length})</summary><p>{t("These are not silently repriced under the new policy. Existing historical commission snapshots remain unchanged.")}</p><ul>{data.legacy.map(b => <li key={b.id}>{b.reference} {t("· original commission per leg:")} {b.commission_per_leg === null ? t("not recorded") : gbp(b.commission_per_leg)}</li>)}</ul></details>}
      <h3 className="font-bold">{t("Seasonal bonuses")}</h3><p className="text-sm">{t("Each milestone is added once per campaign: 25 → £5; 50 → £15; 100 → £40; 250 → £125; 500 → £300; 1,000 → £750. Only earned reservations count, grouped by their saved booking-date campaign.")}</p>
      <ul>{data.bonuses.map(b => <li key={`${b.campaign_id}:${b.threshold}`}>{b.name} · {b.threshold} {t("bookings ·")} {gbp(b.amount)} · {b.reversed_at ? t("Reversed / held") : t("Earned")}</li>)}</ul>
      <form onSubmit={payment} className="grid gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3"><h3 className="font-bold sm:col-span-3">{t("Record monthly commission payment")}</h3><label>{t("Amount (GBP)")}<input className={field} required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} /></label><label>{t("Accounting month")}<input className={field} required type="month" value={month} onChange={e => setMonth(e.target.value)} /></label><label>{t("Payment reference")}<input className={field} required maxLength={255} value={note} onChange={e => setNote(e.target.value)} /></label><button disabled={processing} className="rounded-lg bg-admin-primary px-4 py-3 text-white">{t("Record payment")}</button></form>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><caption className="text-left font-bold">{t("Payment history")}</caption><thead><tr>{['Month', 'Amount', 'Reference', 'Recorded'].map(h => <th className="p-3" key={h}>{t(h)}</th>)}</tr></thead><tbody>{data.payments.map(p => <tr key={p.id}><td className="p-3">{p.payment_month}</td><td className="p-3">{gbp(p.amount)}</td><td className="p-3">{p.note}</td><td className="p-3">{new Date(p.paid_at).toLocaleString(t("en-GB"))}</td></tr>)}</tbody></table></div>
      <form onSubmit={e => { e.preventDefault(); change('reports', { email, enabled: reports }) }} className="space-y-3 rounded-xl bg-slate-50 p-4"><h3 className="font-bold">{t("Weekly partner performance reports")}</h3><label className="block">{t("Partner report email")}<input type="email" className={field} maxLength={254} value={email} onChange={e => setEmail(e.target.value)} /></label><label className="flex gap-2"><input type="checkbox" checked={reports} onChange={e => setReports(e.target.checked)} />{t("Prepare weekly reports")}</label><p className="text-sm">{t("TEST prepares reports without emailing real recipients. No per-booking partner emails are sent.")}</p><button disabled={processing}>{t("Save report settings")}</button></form>
      <ul>{data.reports.map(r => <li key={r.id}>{t("Week")} {r.week_start} · {r.status}</li>)}</ul>
      <details><summary>{t("Audit history")}</summary><ul className="space-y-2">{data.events.map(e => <li key={e.id}>{new Date(e.created_at).toLocaleString(t("en-GB"))} · {e.event_type} · {e.details}</li>)}</ul></details>
    </>}
  </section>
}
function BookingEvidence({ booking: b, disabled, save }: { booking: Booking; disabled: boolean; save: (v: unknown) => void }) {
  const t = useAdminCopy()
  const [received, setReceived] = useState(String(b.received))
  const [refunded, setRefunded] = useState(String(b.refunded))
  const [cost, setCost] = useState(b.supplier_cost === null ? '' : String(b.supplier_cost))
  const [review, setReview] = useState(b.refund_review)
  return <form className="space-y-3 rounded-xl border border-outline-variant p-4" onSubmit={e => { e.preventDefault(); if (!window.confirm(t("Save verified customer receipt, refund and cost amounts?"))) return; save({ received, refunded, supplierCost: cost || null, refundReview: review, revision: b.revision }) }}>
    <h4 className="font-bold">{b.reference} · {t(b.status)}</h4><p>{t("Saved fare")} {gbp(b.fare)} {t("· Commission")} {gbp(b.commission)} · {b.earned_at && !b.reversed_at ? t("Earned") : t("Pending / held")}</p>
    <div className="grid gap-3 sm:grid-cols-3"><label>{t("Customer received (GBP)")}<input className={field} required type="number" min="0" max={b.fare} step="0.01" value={received} onChange={e => setReceived(e.target.value)} /></label><label>{t("Customer refunded (GBP)")}<input className={field} required type="number" min="0" max={received} step="0.01" value={refunded} onChange={e => setRefunded(e.target.value)} /></label><label>{t("Supplier cost (GBP)")}<input className={field} type="number" min="0" step="0.01" value={cost} onChange={e => setCost(e.target.value)} /></label></div>
    <label className="block">{t("Partial-refund decision")}<select className={field} value={review} onChange={e => setReview(e.target.value)}><option value="NONE">{t("No refund")}</option><option value="PENDING">{t("Pending manual review")}</option><option value="APPROVED">{t("Approve retained commission and bonus count")}</option><option value="REJECTED">{t("Reverse commission and bonus count")}</option></select></label><p className="text-xs">{t("A changed refund amount first enters review. Confirm the review in a separate save.")}</p><button disabled={disabled}>{t("Save accounting evidence")}</button>
  </form>
}
