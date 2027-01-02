import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ProcessingButton } from '../../components/ProcessingButton'
import { getDriverReceipts, saveDriverReceipt } from '../../features/booking/api'
import { asPence, readCost, receiptGroup, receiptSources, receiptTotals, type DriverReceipt } from '../../features/booking/driverReceipts'
import { bookingScheduleLabel, formatCurrency } from '../../features/booking/formatters'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useLanguage } from '../../shared/localization/language'
import { DriverCostFields } from './DriverCostFields'

const groups = {
  waiting: 'Awaiting driver payment', received: 'Money received', noDue: 'Nothing due', review: 'Needs review',
} as const
const tones = {
  waiting: 'bg-amber-50 text-amber-900', received: 'bg-teal-50 text-teal-800',
  noDue: 'bg-slate-100 text-slate-700', review: 'bg-rose-50 text-rose-900',
}
const button = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-admin-primary hover:bg-slate-50 disabled:opacity-60'
const primary = 'min-h-11 rounded-xl bg-admin-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-60'
const input = 'min-h-11 min-w-0 max-w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-base font-normal text-slate-900'

function useMoney() {
  const { language } = useLanguage()
  return (value: number | null) => value == null ? '—' : formatCurrency(value / 100, 'GBP', language === 'tr' ? 'tr' : 'en')
}

function Journey({ row, onSaved }: { row: DriverReceipt; onSaved: (received: boolean) => void }) {
  const t = useAdminCopy()
  const { language } = useLanguage()
  const money = useMoney()
  const { processing, run } = useAsyncAction()
  const [editing, setEditing] = useState(false)
  const [error, setError] = useState('')
  const group = receiptGroup(row)
  const canEdit = !row.review && !row.receivedAt && row.farePence != null
  const canReceive = canEdit && !!row.driver && !!row.cost && (row.amountPence ?? 0) > 0
  const locale = language === 'tr' ? 'tr-TR' : 'en-GB'
  const direction = row.leg === 'return' ? t("Return") : t("Outbound")
  const cost = row.cost
  const fee = cost ? new Intl.NumberFormat(locale, { style: 'currency', currency: cost.currency }).format(cost.minor / 100) : '—'

  function save(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault()
    const form = event ? new FormData(event.currentTarget) : null
    const entered = form ? readCost(String(form.get('driverFee')), String(form.get('driverCurrency')), String(form.get('driverRate') ?? '')) : row.cost
    const driver = String(form?.get('driver') ?? row.driver).trim()
    const receiving = !form
    if (!entered || !driver) { setError('Check the driver name, fee and exchange rate.'); return }
    if (receiving && (!canReceive || !window.confirm(t("Confirm you received [0] from [1] for #[2] ([3])?", money(row.amountPence), driver, row.bookingId, direction)))) return
    void run(async () => {
      setError('')
      try {
        await saveDriverReceipt(row, entered, driver, receiving)
        onSaved(receiving)
      } catch {
        setError('Save not confirmed. Refresh and check this journey before trying again.')
      }
    })
  }

  return (
    <article className="min-w-0 space-y-3 border-t border-slate-100 p-4 sm:p-5">
      <div className="grid min-w-0 gap-4 xl:grid-cols-[1.4fr_1fr_1fr_auto] xl:items-center">
        <div className="min-w-0 break-words">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-600">
            <Link to={'/admin/bookings/' + row.bookingId} className="text-admin-primary underline">#{row.bookingId}</Link>
            {direction} · {bookingScheduleLabel(row.pickupTime.slice(0, 16).replace('T', ' '), language)}
          </div>
          <h3 className="mt-1.5 font-bold text-admin-primary">{row.pickup} → {row.destination}</h3>
          <span className={'mt-2 inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ' + tones[group]}>{group === 'waiting' ? t("Payment not yet received from driver") : group === 'received' ? t("Payment received from driver") : t(groups[group])}</span>
        </div>
        <div className="min-w-0 break-words text-sm">
          <div className="font-semibold">{row.driver || t("No driver assigned")}</div>
          <div className="mt-1 text-slate-600">{[row.phone, row.plate].filter(Boolean).join(' · ')}</div>
          {row.receivedAt && <p className="mt-1 text-xs text-teal-800">{t("Money received")} · {new Date(row.receivedAt).toLocaleString(locale, { timeZone: 'Europe/Istanbul', dateStyle: 'medium', timeStyle: 'short' })}</p>}
        </div>
        <dl className="min-w-0 space-y-1 text-sm tabular-nums">
          <div className="flex flex-wrap justify-between gap-1"><dt>{t("Journey fare")}</dt><dd>{money(row.farePence)}</dd></div>
          <div className="flex flex-wrap justify-between gap-1"><dt>{t("Driver cost")}</dt><dd>{fee}</dd></div>
          {cost?.currency === 'TRY' && <div className="flex flex-wrap justify-between gap-1 text-xs text-slate-500"><dt>£1 = ₺{cost.tryPerGbp}</dt><dd>{money(asPence(cost))}</dd></div>}
          <div className={'flex flex-wrap justify-between gap-1 font-bold ' + ((row.amountPence ?? 0) < 0 ? 'text-rose-800' : 'text-admin-primary')}><dt>{t("Transfer margin")}</dt><dd>{money(row.amountPence)}</dd></div>
        </dl>
        <div className="flex flex-wrap gap-2 xl:w-44 xl:flex-col">
          {canReceive && !editing && <ProcessingButton className={primary} processing={processing} processingLabel={t("Saving…")} onClick={() => save()}>{t("Mark as received")}</ProcessingButton>}
          {canEdit && !editing && <button type="button" className={button} disabled={processing} onClick={() => { setEditing(true); setError('') }}>
            {cost ? t("Edit fee") : t("Enter driver fee")}</button>}
          {row.farePence == null && <span className="text-sm text-amber-900">{t("Check the booking fare")}</span>}
        </div>
      </div>
      {row.review && <p className="text-sm text-rose-900">{t("Booking details changed. This record is excluded from totals until reviewed.")}</p>}
      {editing && <form onSubmit={save} className="space-y-3 rounded-xl bg-slate-50 p-3">
        {!row.driver && <label className="flex flex-col gap-1 text-sm">{t("Driver name")}<input name="driver" required maxLength={100} className={input} /></label>}
        <DriverCostFields cost={cost} fare={row.farePence} />
        <div className="flex flex-wrap gap-2">
          <ProcessingButton className={primary} type="submit" processing={processing} processingLabel={t("Saving…")}>{t("Save fee")}</ProcessingButton>
          <button type="button" disabled={processing} className={button} onClick={() => { setEditing(false); setError('') }}>{t("Cancel")}</button>
        </div>
      </form>}
      {error && <p role="alert" className="text-sm text-rose-800">{t(error)}</p>}
    </article>
  )
}

export function DriverReceiptsPage() {
  const t = useAdminCopy()
  const money = useMoney()
  const [params, setParams] = useSearchParams()
  const booking = params.get('booking')
  const [data, setData] = useState<DriverReceipt[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [version, setVersion] = useState(0)
  const [notice, setNotice] = useState('')
  const [search, setSearch] = useState('')
  const [month, setMonth] = useState('')
  const [filter, setFilter] = useState<keyof typeof groups | 'all'>(booking ? 'all' : 'waiting')
  const [byDriver, setByDriver] = useState(true)
  const [limit, setLimit] = useState(20)
  function refresh(message = '') {
    setFailed(false)
    setNotice(message)
    setData(null)
    setVersion(old => old + 1)
  }
  useEffect(() => {
    let active = true
    getDriverReceipts().then(result => { if (active) setData(result) })
      .catch(() => { if (active) setFailed(true) })
    return () => { active = false }
  }, [version])

  const needle = search.toLocaleLowerCase().trim()
  const rows = (data ?? []).filter(row =>
    (!booking || String(row.bookingId) === booking) && row.pickupTime.startsWith(month)
    && [row.driver, row.plate, row.pickup, row.destination, '#' + row.bookingId].join(' ').toLocaleLowerCase().includes(needle))
  const totals = receiptTotals(rows)
  const sources = receiptSources(rows, byDriver)
  const shown = rows.filter(row => filter === 'all' || receiptGroup(row) === filter)
  const cards = [
    ['Total fares', totals.fares, 'receipt_long', 'bg-sky-50 text-sky-800'],
    ['Awaiting driver payment', totals.waiting, 'schedule', 'bg-amber-50 text-amber-900'],
    ['Money received', totals.received, 'task_alt', 'bg-teal-50 text-teal-800'],
    ['Driver cost', totals.cost, 'directions_car', 'bg-slate-100 text-slate-700'],
    ['Transfer margin', totals.margin, 'account_balance_wallet', 'bg-indigo-50 text-indigo-900'],
  ] as const
  return (
    <section className="min-w-0 space-y-5 bg-slate-50/80 p-4 text-slate-800 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-admin-primary">{t("Driver receipts")}</h1>
          <p className="mt-1 max-w-3xl text-sm text-slate-600">{t("Completed journeys by pickup date in Turkey. Margin is the fare less the driver fee, before other costs.")}</p>
        </div>
        <button type="button" className={button} onClick={() => refresh()}>{t("Refresh")}</button>
      </header>
      {notice && <p role="status" className="rounded-xl bg-teal-50 p-3 text-teal-900">{t(notice)}</p>}
      {failed ? <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4">{t("Driver receipts could not be loaded. Refresh before recording a payment.")}</p>
        : !data ? <p role="status">{t("Loading journeys…")}</p> : <>
        <div className="flex min-w-0 flex-wrap items-end gap-3">
          <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">{t("Search completed journeys")}
            <input type="search" className={input} value={search} placeholder={t("Driver, plate, route or booking number")} onChange={event => { setSearch(event.target.value); setLimit(20) }} />
          </label>
          <label className="flex min-w-0 flex-col gap-1 text-sm font-medium">{t("Pickup month")}
            <select className={input} value={month} onChange={event => { setMonth(event.target.value); setLimit(20) }}>
              <option value="">{t("All months")}</option>
              {Array.from(new Set(data.map(row => row.pickupTime.slice(0, 7)))).sort().reverse().map(key => <option key={key} value={key}>{key}</option>)}
            </select>
          </label>
          {(booking || month || search) && <button className={button} type="button" onClick={() => { setParams({}); setMonth(''); setSearch(''); setLimit(20) }}>{t("Clear filters")} {booking && '#' + booking}</button>}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {cards.map(([label, total, icon, tone]) => <div key={label} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 text-sm font-medium text-slate-600">{t(label)}
              <span aria-hidden="true" className={'material-symbols-outlined rounded-xl p-2 text-xl ' + tone}>{icon}</span>
            </div>
            <p className={'mt-2 break-words text-2xl font-semibold tabular-nums ' + (total < 0 ? 'text-rose-800' : 'text-admin-primary')}>{money(total)}</p>
          </div>)}
        </div>
        {!!(totals.missing || totals.review) && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-950">
          {t("Excluded from totals · missing fee or fare [0] · needs review [1]", totals.missing, totals.review)}
        </p>}
        <section className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap gap-1 p-3">
            {(['waiting', 'received', 'noDue', 'review', 'all'] as const).map(key => (
              <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); setLimit(20) }}
                className={'min-h-11 rounded-xl px-3 py-2 text-sm font-semibold ' + (filter === key ? 'bg-admin-primary text-white' : 'text-slate-600 hover:bg-slate-50')}>
                {key === 'all' ? t("All journeys") : t(groups[key])} · {key === 'all' ? rows.length : rows.filter(row => receiptGroup(row) === key).length}
              </button>
            ))}
          </div>
          {!shown.length && <p className="border-t py-10 text-center text-sm text-slate-600">{t("No journeys in this view.")}</p>}
          {shown.slice(0, limit).map(row => <Journey key={row.bookingId + '-' + row.leg} row={row}
            onSaved={received => refresh(received ? 'Payment recorded.' : 'Driver fee saved.')} />)}
          {shown.length > limit && <button type="button" className={button + ' m-4'} onClick={() => setLimit(limit + 20)}>{t("Show more journeys")}</button>}
        </section>
        {sources.length > 0 && <section aria-labelledby="receipt-sources" className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="receipt-sources" className="text-lg font-bold text-admin-primary">{t("Income and costs")}</h2>
            <div className="inline-flex max-w-full flex-wrap rounded-xl bg-slate-100 p-1">
              {[true, false].map(driver => <button key={String(driver)} type="button" aria-pressed={driver === byDriver}
                onClick={() => setByDriver(driver)} className={'min-h-10 rounded-lg px-3 text-sm font-medium ' + (driver === byDriver ? 'bg-white shadow-sm' : '')}>
                {driver ? t("By driver") : t("By route")}</button>)}
            </div>
          </div>
          <ul className="mt-3 max-h-96 divide-y divide-slate-200 overflow-auto">
            {sources.map(source => <li key={source.label} className="grid min-w-0 items-center gap-3 py-4 text-sm xl:grid-cols-[minmax(0,1fr)_minmax(0,4fr)]">
              <div className="min-w-0 break-words">
                <span className="font-semibold text-admin-primary">{source.label || t("No driver assigned")}</span>
                <p className="mt-1 text-xs text-slate-600">{t("Journeys [0]", source.count)}</p>
              </div>
              <dl className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-5">
                {([
                  ['Total fares', source.fares, 'text-admin-primary'],
                  ['Awaiting driver payment', source.waiting, 'text-amber-800'],
                  ['Money received', source.received, 'text-teal-800'],
                  ['Driver cost', source.cost, 'text-slate-800'],
                  ['Transfer margin', source.margin, source.margin < 0 ? 'text-rose-800' : 'text-admin-primary'],
                ] as const).map(([label, amount, tone]) =>
                  <div key={label} className="flex min-w-0 flex-col justify-between break-words">
                    <dt className="text-xs text-slate-600">{t(label)}</dt>
                    <dd className={'mt-1 font-semibold tabular-nums ' + tone}>{money(amount)}</dd>
                  </div>)}
              </dl>
            </li>)}
          </ul>
        </section>}
      </>}
    </section>
  )
}
