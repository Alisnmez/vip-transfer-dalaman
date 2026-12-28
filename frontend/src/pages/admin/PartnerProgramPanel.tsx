import { PartnerAccess } from './PartnerAccess'
import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { request } from '../../features/booking/api'
import { createRetryKeyStore } from '../../features/booking/retryKeys'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { Partner2027PreviewPanel } from './Partner2027PreviewPanel'
import type { Partner } from '../../features/booking/partnerAdminApi'

type Totals = { outstanding: number; credit: number; bookings: number; eligible_bookings: number; earned: number; pending: number; bonus: number; paid: number; balance: number; net_revenue: number; contribution: number | null; unknown_costs: number }
type Booking = { booking_id: number; reference: string; status: string; trip_type: string; fare: number; discount: number; commission: number; received: number; refunded: number; refund_review: string; supplier_cost: number | null; revision: number; earned_at: string | null; reversed_at: string | null }
type Payment = { id: number; amount: number; payment_month: string; paid_at: string; note: string }
type Bonus = { campaign_id: number; name: string; threshold: number; amount: number; reversed_at: string | null }
type Audit = { id: number; event_type: string; details: string; created_at: string }
type Report = { id: string; week_start: string; status: string }
type Dashboard = { programme2027Preview?: boolean; totals: Totals; bookings: Booking[]; payments: Payment[]; bonuses: Bonus[]; events: Audit[]; reports: Report[]; legacy: { id: number; reference: string; commission_per_leg: number | null }[] }
export const programUrl = `${import.meta.env.VITE_API_BASE_URL || ''}/admin/partner-program`
const gbp = (n: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(n)
let storage: Storage | null = null
try { storage = window.localStorage } catch { /* Memory fallback retains retry keys during this session. */ }
const retryKeys = createRetryKeyStore(storage, () => crypto.randomUUID())
const field = 'mt-1 w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-on-surface'
export function PartnerTotals({ totals }: { totals: Totals }) {
  const t = useAdminCopy()
  return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[
    ['Commission earned', gbp(totals.earned)], ['Commission not yet earned', gbp(totals.pending)], ['Bonuses', gbp(totals.bonus)], ['Paid to partner', gbp(totals.paid)],
    ['Still to pay', gbp(totals.outstanding)], ['Overpayment', gbp(totals.credit)], ['Bookings that earned commission', `${totals.eligible_bookings} / ${totals.bookings}`],
    ['Income after direct costs', totals.contribution === null ? t("Incomplete: [0] costs missing", totals.unknown_costs) : gbp(totals.contribution)],
  ].map(([label, value]) => <div key={label} className="rounded-xl border border-outline-variant bg-white p-4"><p className="text-sm text-on-surface-variant">{t(label)}</p><p className="mt-2 text-lg font-bold">{value}</p></div>)}</div>
}
export type PartnerOverviewFigures = {
  bookings: number
  cash_waiting: number | null
  commission_waiting_for_cash: number | null
}

const pages = [
  { id: 'overview', label: 'Overview' },
  { id: 'bookings', label: 'Bookings & cash' },
  { id: 'payments', label: 'Partner payments' },
  { id: 'reports', label: 'Weekly reports' },
] as const
type Page = typeof pages[number]['id']
const action = 'min-h-11 rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50'
const quiet = 'min-h-11 rounded-lg border border-outline-variant bg-white px-4 py-2 text-sm font-semibold text-admin-primary focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50'
const surface = 'min-w-0 rounded-2xl border border-outline-variant bg-white p-4 sm:p-5'
const moneyOrUnknown = (value: number | null | undefined) => value == null ? 'Not recorded' : gbp(value)
const recordedDate = (value: string) => new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return <div className="space-y-1">
    <h3 className="text-lg font-bold text-admin-primary">{title}</h3>
    <p className="max-w-3xl text-sm text-slate-600">{children}</p>
  </div>
}

function Figures({ entries }: { entries: { label: string; value: string; help?: string; highlight?: boolean }[] }) {
  const t = useAdminCopy()
  return <dl className={'grid gap-3 sm:grid-cols-2' + (entries.length > 2 ? ' lg:grid-cols-4' : '')}>
    {entries.map(({ label, value, help, highlight }) => <div key={label} className={
      'min-w-0 rounded-xl border p-4 ' + (highlight ? 'border-teal-200 bg-teal-50' : 'border-slate-200 bg-white')
    }>
      <dt className="text-sm font-semibold text-slate-700">{t(label)}</dt>
      <dd className="mt-1 break-words text-xl font-bold tabular-nums text-admin-primary sm:text-2xl">{t(value)}</dd>
      {help && <dd className="mt-1 text-sm leading-snug text-slate-600">{t(help)}</dd>}
    </div>)}
  </dl>
}

function Field({ label, help, children }: { label: string; help: string; children: (id: string, helpId: string) => ReactNode }) {
  const t = useAdminCopy()
  const id = useId()
  const helpId = id + '-help'
  return <div className="min-w-0">
    <label htmlFor={id} className="block text-sm font-semibold text-admin-primary">{t(label)}</label>
    {children(id, helpId)}
    <p id={helpId} className="mt-1 text-sm leading-snug text-slate-600">{t(help)}</p>
  </div>
}

export function PartnerProgramPanel({ partner, figures, onChange, onBack }: {
  partner: Partner; figures?: PartnerOverviewFigures; onChange: () => void; onBack: () => void
}) {
  const t = useAdminCopy()
  const [data, setData] = useState<Dashboard | null>(null)
  const [page, setPage] = useState<Page>('overview')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [amount, setAmount] = useState('')
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7))
  const [note, setNote] = useState('')
  const [email, setEmail] = useState((partner as Partner & { reportEmail?: string }).reportEmail || '')
  const [reports, setReports] = useState(!!(partner as Partner & { weeklyReports?: boolean }).weeklyReports)
  const { processing, run } = useAsyncAction()
  const baseId = useId()
  const titleRef = useRef<HTMLHeadingElement>(null)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const endpoint = programUrl + '/' + partner.id
  useEffect(() => {
    titleRef.current?.focus()
    let live = true
    request<Dashboard>(endpoint, { cache: 'no-store' }, true)
      .then(d => { if (live) setData(d) })
      .catch(() => { if (live) setError('Could not load these figures. Use Refresh figures to try again.') })
    return () => { live = false }
  }, [endpoint])

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % pages.length
      : event.key === 'ArrowLeft' ? (index + pages.length - 1) % pages.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? pages.length - 1 : -1
    if (next < 0) return
    event.preventDefault()
    setPage(pages[next].id)
    tabRefs.current[next]?.focus()
  }

  function refresh() {
    void run(async () => {
      try {
        setData(await request<Dashboard>(endpoint, { cache: 'no-store' }, true))
        setError('')
        onChange()
      } catch {
        setError('Could not refresh these figures. Try again.')
      }
    })
  }
  function change(path: string, payload: unknown, retrySlot?: string) {
    void run(async () => {
      setError('')
      setNotice('')
      try {
        await request(endpoint + '/' + path, { method: 'POST', body: JSON.stringify(payload) }, true)
        if (retrySlot) retryKeys.clear(retrySlot)
        setData(await request<Dashboard>(endpoint, { cache: 'no-store' }, true))
        onChange()
        setNotice('Changes saved.')
        if (path === 'payments') { setAmount(''); setNote('') }
      } catch {
        setError(path === 'payments' ? 'Could not confirm the save. Check the payment history before trying again.'
          : 'Could not confirm the save. Refresh and check your changes before trying again.')
      }
    })
  }
  function payment(e: React.FormEvent) {
    e.preventDefault()
    if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
      setError('Enter a GBP amount above zero, such as 25.00.')
      return
    }
    if (!window.confirm(t("Record a payment already made to this partner? This does not transfer money."))) return
    const normalized = Number(amount).toFixed(2)
    const slot = ['partner-payment', partner.id, month, normalized, note.trim()].join(':')
    change('payments', { amount: normalized, month, note: note.trim(), requestKey: retryKeys.getOrCreate(slot) }, slot)
  }
  function section(id: Page) {
    return { id: baseId + '-' + id, role: 'tabpanel', 'aria-labelledby': baseId + '-tab-' + id, hidden: page !== id, tabIndex: 0 }
  }

  return <section aria-labelledby={baseId + '-title'} className="min-w-0 space-y-5 p-4 sm:p-6 lg:p-8">
    <button type="button" className={quiet} onClick={onBack} disabled={processing}>{t("← Back to partners")}</button>
    <header className="min-w-0 rounded-2xl bg-admin-primary p-5 text-white sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium text-white/85">{t("Partner account")}</p>
          <h1 ref={titleRef} tabIndex={-1} id={baseId + '-title'} className="break-words text-2xl font-bold leading-tight focus-visible:outline focus-visible:outline-offset-4 sm:text-3xl">
            {partner.name}
          </h1>
          <p className="text-sm text-white/90">{t("Check bookings, customer cash and payments to this partner.")}</p>
        </div>
        <span className="rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
          {partner.archived ? t("Archived") : partner.active ? t("Active") : t("Inactive")}
        </span>
      </div>
    </header>
    {partner.active && !partner.archived && <PartnerAccess key={partner.id} partner={partner} />}
    <div role="tablist" aria-label={t("Partner sections")} className="grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1 sm:grid-cols-4">
      {pages.map(({ id, label }, index) => <button key={id} type="button" role="tab" id={baseId + '-tab-' + id}
        aria-controls={baseId + '-' + id} aria-selected={page === id} tabIndex={page === id ? 0 : -1}
        ref={element => { tabRefs.current[index] = element }}
        onKeyDown={event => navigate(event, index)} onClick={() => setPage(id)}
        className={'min-h-11 rounded-lg px-2 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 ' +
          (page === id ? 'bg-white text-admin-primary shadow-sm' : 'text-slate-700 hover:bg-white/70')}>
        {t(label)}
      </button>)}
    </div>
    {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{t(error)}</p>}
    {notice && <p role="status" className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-900">{t(notice)}</p>}
    {!data && <div className={surface}>{error ? <button type="button" className={quiet} onClick={refresh} disabled={processing}>{t("Refresh figures")}</button>
      : <p role="status">{t("Loading partner figures…")}</p>}</div>}
    <div {...section('overview')}>
      {data && <div className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <Heading title={t("At a glance")}>{t("All recorded figures for this partner. The 2027 TEST report is not included in these amounts.")}</Heading>
          <button type="button" className={quiet} onClick={refresh} disabled={processing}>{t("Refresh figures")}</button>
        </div>
        <Figures entries={[
          { label: 'Bookings brought in', value: figures ? figures.bookings.toLocaleString('en-GB') : 'Not loaded', help: 'Includes cancellations. A return booking counts once.' },
          { label: 'Earned', value: gbp(data.totals.earned + data.totals.bonus), help: 'Commission and bonuses earned.' },
          { label: 'Paid to partner', value: gbp(data.totals.paid), help: 'Payments already recorded.' },
          { label: 'Still to pay', value: gbp(data.totals.outstanding), help: 'Earned money not yet paid. This is not a payment date.', highlight: true },
        ]} />
        <div className={surface + ' space-y-3'}>
          <Heading title={t("Customer cash and pending commission")}>{t("Customer cash is money from the booking. It is not a payment to the partner.")}</Heading>
          <Figures entries={[
            { label: 'Customer cash not yet received', value: moneyOrUnknown(figures?.cash_waiting), help: 'Fare money not yet recorded as received.' },
            { label: 'Commission waiting for cash', value: moneyOrUnknown(figures?.commission_waiting_for_cash), help: 'Not earned yet and not included in Still to pay.' },
          ]} />
        </div>
        <details className={surface + ' space-y-3'}>
          <summary className="cursor-pointer font-semibold text-admin-primary">{t("More figures and old rates")}</summary>
          <PartnerTotals totals={data.totals} />
          <p className="text-sm text-slate-600">{t("These accounts use the old rates. A booking of £70 or less earns £1.50. Above £70 it earns £2. Both journeys of a return booking must be complete and the full fare received.")}</p>
          <p className="text-sm text-slate-600">{t("Income after direct costs does not include taxes or overheads. If a cost is missing, we cannot show that figure.")}</p>
          <h4 className="font-semibold">{t("Seasonal bonus history")}</h4>
          <p className="text-sm text-slate-600">{t("The old bonus levels are 25, 50, 100, 250, 500 and 1,000 bookings that earned commission. A level counts once per campaign.")}</p>
          {data.bonuses.length ? <ul className="space-y-1 text-sm">{data.bonuses.map(b => <li key={b.campaign_id + ':' + b.threshold}>{b.name} · {b.threshold} {t("bookings ·")} {gbp(b.amount)} · {b.reversed_at ? t("On hold or reversed") : t("Earned")}</li>)}</ul> : <p className="text-sm">{t("No bonuses recorded.")}</p>}
        </details>
      </div>}
    </div>
    <div {...section('bookings')}>
      {data && <div className="space-y-4">
        <Heading title={t("Booking payments and refunds")}>{t("Open a booking to record customer cash, a refund or a supplier cost. This does not pay the partner.")}</Heading>
        <div className="grid gap-3">{data.bookings.map(b => <BookingEvidence key={b.booking_id + ':' + b.revision} booking={b} disabled={processing} save={values => change('bookings/' + b.booking_id, values)} />)}</div>
        {!data.bookings.length && <p className={surface + ' text-sm'}>{t("No bookings in these accounts yet.")}</p>}
        {!!data.legacy.length && <details className={surface + ' space-y-3'}>
          <summary className="cursor-pointer font-semibold text-admin-primary">{t("Older bookings (")}{data.legacy.length})</summary>
          <p className="text-sm">{t("Older bookings keep their original rates.")}</p>
          <ul className="text-sm">{data.legacy.map(b => <li key={b.id}>{b.reference} {t("· original commission per journey:")} {moneyOrUnknown(b.commission_per_leg)}</li>)}</ul>
        </details>}
      </div>}
    </div>
    <div {...section('payments')}>
      {data && <div className="space-y-4">
        <Heading title={t("Partner payments")}>{t("These are payments to the partner, not customer fares.")}</Heading>
        <div className={surface}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <caption className="mb-2 text-left font-semibold">{t("Payment history")}</caption>
              <thead className="bg-slate-50"><tr>{['Month', 'Paid', 'Reference', 'Date recorded'].map(h => <th scope="col" className="p-3" key={h}>{t(h)}</th>)}</tr></thead>
              <tbody>{data.payments.map(p => <tr key={p.id} className="border-t border-slate-100"><td className="p-3">{p.payment_month}</td><td className="p-3">{gbp(p.amount)}</td><td className="break-all p-3">{p.note}</td><td className="p-3">{recordedDate(p.paid_at)}</td></tr>)}</tbody>
            </table>
          </div>
          {!data.payments.length && <p className="mt-3 text-sm text-slate-600">{t("No partner payments recorded.")}</p>}
        </div>
        <details className={surface}>
          <summary className="cursor-pointer font-semibold text-admin-primary">{t("Record a payment already made")}</summary>
          <form onSubmit={payment} className="mt-3 space-y-4">
            <p className="text-sm text-slate-600">{t("Only use this after you have paid the partner. Saving here does not send money.")}</p>
            <div className="grid gap-4 lg:grid-cols-3">
              <Field label={t("Amount paid (GBP)")} help={t("The amount you already paid the partner, for example 25.00.")}>{(id, helpId) =>
                <input id={id} aria-describedby={helpId} className={field} required inputMode="decimal" value={amount} onChange={e => setAmount(e.target.value)} />
              }</Field>
              <Field label={t("Month this payment is for")} help={t("Choose the month covered by this payment.")}>{(id, helpId) =>
                <input id={id} aria-describedby={helpId} className={field} required type="month" value={month} onChange={e => setMonth(e.target.value)} />
              }</Field>
              <Field label={t("Payment reference")} help={t("Use a bank reference or a short note that helps you find the payment.")}>{(id, helpId) =>
                <input id={id} aria-describedby={helpId} className={field} required maxLength={255} value={note} onChange={e => setNote(e.target.value)} />
              }</Field>
            </div>
            <button type="submit" disabled={processing} className={action}>{t("Save payment record")}</button>
          </form>
        </details>
        {!!data.events.length && <details className={surface}>
          <summary className="cursor-pointer font-semibold text-admin-primary">{t("Change history")}</summary>
          <ul className="mt-3 space-y-2 text-sm">{data.events.map(e => <li className="break-words" key={e.id}>{new Date(e.created_at).toLocaleString(t("en-GB"))} · {e.event_type} · {e.details}</li>)}</ul>
        </details>}
      </div>}
    </div>
    <div {...section('reports')}>
      {data && <div className="space-y-4">
        <Heading title={t("Weekly reports")}>{t("The report week runs from Monday to Sunday. These settings do not record a partner payment.")}</Heading>
        {data.programme2027Preview && <Partner2027PreviewPanel previewUrl={endpoint + '/programme-2027/weekly-preview'} />}
        <div className={surface + ' space-y-4'}>
          <Heading title={t("Current report settings")}>{t("These settings are for the existing reports. The separate 2027 TEST draft does not send email.")}</Heading>
          <form onSubmit={e => { e.preventDefault(); change('reports', { email, enabled: reports }) }} className="max-w-xl space-y-4">
            <Field label={t("Email to receive reports")} help={t("Use the address the partner wants us to send reports to.")}>{(id, helpId) =>
              <input id={id} aria-describedby={helpId} type="email" required={reports} className={field} maxLength={254} value={email} onChange={e => setEmail(e.target.value)} />
            }</Field>
            <label className="flex min-h-11 items-center gap-2 text-sm font-medium"><input type="checkbox" checked={reports} onChange={e => setReports(e.target.checked)} />{t("Prepare a report each week")}</label>
            <button type="submit" disabled={processing} className={action}>{t("Save report settings")}</button>
          </form>
          <h4 className="font-semibold">{t("Report history")}</h4>
          {data.reports.length ? <ul className="space-y-1 text-sm">{data.reports.map(r => <li key={r.id}>{t("Week of")} {r.week_start} · {t(reportStatus(r.status))}</li>)}</ul> : <p className="text-sm text-slate-600">{t("No reports recorded.")}</p>}
        </div>
      </div>}
    </div>
  </section>
}

function reportStatus(status: string) {
  switch (status) {
    case 'PENDING': return 'Waiting to send'
    case 'SENDING': return 'Sending'
    case 'SENT': return 'Sent'
    case 'REVIEW': return 'Needs a check'
    default: return status
  }
}

function BookingEvidence({ booking: b, disabled, save }: { booking: Booking; disabled: boolean; save: (v: unknown) => void }) {
  const t = useAdminCopy()
  const [received, setReceived] = useState(String(b.received))
  const [refunded, setRefunded] = useState(String(b.refunded))
  const [cost, setCost] = useState(b.supplier_cost === null ? '' : String(b.supplier_cost))
  const [review, setReview] = useState(b.refund_review)
  const state = b.earned_at && !b.reversed_at ? 'Commission earned' : b.reversed_at ? 'Commission on hold or reversed' : 'Commission not yet earned'
  const bookingStatus = b.status ? b.status.charAt(0) + b.status.slice(1).toLowerCase().replaceAll('_', ' ') : 'Status not recorded'
  return <details className={surface}>
    <summary className="cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2">
      <span className="font-semibold text-admin-primary">{b.reference || t("Booking") + ' ' + b.booking_id}</span>
      <span className="ml-2 text-sm text-slate-600">{bookingStatus} · {state}</span>
      <span className="mt-1 block pl-4 text-sm text-slate-600">{t("Fare")} {gbp(b.fare)} {t("· Cash received")} {gbp(b.received)} {t("· Edit cash or refund")}</span>
    </summary>
    <form className="mt-4 space-y-4 border-t border-slate-100 pt-4" onSubmit={e => {
      e.preventDefault()
      if (!window.confirm(t("Save these cash, refund and cost figures for this booking?"))) return
      save({ received, refunded, supplierCost: cost || null, refundReview: review, revision: b.revision })
    }}>
      <p className="text-sm text-slate-600">{t("Saved commission rate for this booking:")} {gbp(b.commission)}. {state}.</p>
      <div className="grid gap-4 lg:grid-cols-3">
        <Field label={t("Cash we received (GBP)")} help={t("Enter the total DalamanWay has received, not cash still with the driver.")}>{(id, helpId) =>
          <input id={id} aria-describedby={helpId} className={field} required type="number" min="0" max={b.fare} step="0.01" value={received} onChange={e => setReceived(e.target.value)} />
        }</Field>
        <Field label={t("Cash returned to customer (GBP)")} help={t("Enter the total already refunded. Use 0 if you gave no refund.")}>{(id, helpId) =>
          <input id={id} aria-describedby={helpId} className={field} required type="number" min="0" max={received} step="0.01" value={refunded} onChange={e => setRefunded(e.target.value)} />
        }</Field>
        <Field label={t("Supplier cost (GBP, optional)")} help={t("Our cost for this booking. Leave blank if unknown. The partner does not see it.")}>{(id, helpId) =>
          <input id={id} aria-describedby={helpId} className={field} type="number" min="0" step="0.01" value={cost} onChange={e => setCost(e.target.value)} />
        }</Field>
      </div>
      <Field label={t("Commission after a partial refund")} help={t("When you change the refund amount, save it first. Then review whether the partner keeps the commission.")}>{(id, helpId) =>
        <select id={id} aria-describedby={helpId} className={field + ' max-w-md'} value={review} onChange={e => setReview(e.target.value)}>
          <option value="NONE">{t("No refund")}</option>
          <option value="PENDING">{t("Needs a check")}</option>
          <option value="APPROVED">{t("Keep commission and bonus count")}</option>
          <option value="REJECTED">{t("Remove commission and bonus count")}</option>
        </select>
      }</Field>
      <button type="submit" className={action} disabled={disabled}>{t("Save booking figures")}</button>
    </form>
  </details>
}
