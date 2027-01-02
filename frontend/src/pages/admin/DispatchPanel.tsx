import { DriverCostFields } from './DriverCostFields'
import { legFare, readCost } from '../../features/booking/driverReceipts'
import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  dispatchQueue,
  dispatchDetails,
  dispatchHistory,
  dispatchCounts,
  updateDispatch,
  sendPickupEmail,
  type DispatchRow,
} from '../../features/booking/api'
import { bookingVehicles } from '../../features/booking/bookingVehicles'
import { adminBookingStatusLabel } from '../../features/booking/formatters'
import { turkeyToday } from '../../features/booking/turkeyTime'
import { BookingPager } from './BookingPager'
import { BookingUnreadBadge } from '../../features/booking/components/BookingUnreadBadge'

const views = {
  all: 'All transfers',
  reconfirm: '24-hour pickup confirmations',
  critical: 'Critical issues',
  urgent: 'Urgent transfers',
  unread: 'Unread notifications',
  new: 'Awaiting confirmation',
  unassigned: 'No driver assigned',
  today: 'Today’s transfers',
  next24: 'Next 24 hours',
  active: 'Transfers in progress',
}
const priorities = [
  'Critical',
  'Urgent',
  'Needs review',
  'Plan driver',
  'Scheduled',
  'Archived',
]
const field =
  'block min-h-11 w-full min-w-0 rounded-lg border bg-white px-3 py-2 text-base'
const action =
  'inline-flex min-h-11 items-center justify-center rounded-lg border bg-white px-4 py-2 font-semibold text-admin-primary'


const tones: Record<string, string> = {
  reconfirm: 'border-teal-300 bg-teal-50 text-teal-900',
  critical: 'border-red-200 bg-red-50 text-red-800',
  urgent: 'border-orange-200 bg-orange-50 text-orange-800',
  unread: 'border-violet-200 bg-violet-50 text-violet-800',
  new: 'border-blue-200 bg-blue-50 text-blue-800',
  unassigned: 'border-amber-200 bg-amber-50 text-amber-800',
  today: 'border-teal-200 bg-teal-50 text-teal-800',
  next24: 'border-cyan-200 bg-cyan-50 text-cyan-800',
  active: 'border-purple-200 bg-purple-50 text-purple-800',
  confirmed: 'border-green-200 bg-green-50 text-green-800',
  archived: 'border-slate-200 bg-slate-100 text-slate-700',
}
function StatusTag({ label, tone }: { label: string; tone: string }) {
  const t = useAdminCopy()
  return <span className={'inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ' + (tones[tone] || tones.archived)}>{t(label)}</span>
}
function TransferSummary({ row, compact = false }: { row: DispatchRow; compact?: boolean }) {
  const t = useAdminCopy()
  const status = adminBookingStatusLabel(row.status)
  const statusTone = row.status === 'PENDING' ? 'new' : row.status === 'CONFIRMED' ? 'confirmed' : row.status === 'CANCELLED' ? 'critical' : 'archived'
  const badgeList = (
    <div className="flex flex-wrap gap-1.5">
      <StatusTag label={status} tone={statusTone} />
      {row.pickup_confirmed_at && <StatusTag label="Pickup confirmed by customer" tone="confirmed" />}
      {row.needs_reconfirmation && <StatusTag label="Awaiting customer reply" tone="reconfirm" />}
      {row.priority < 5 && <StatusTag label={row.stage === 'Unassigned' ? t("Driver required") : row.stage === 'In progress' ? t("In progress") : t("Driver assigned")} tone={row.stage === 'Unassigned' ? 'unassigned' : row.stage === 'In progress' ? 'active' : 'confirmed'} />}
      {row.priority <= 2 && <StatusTag label={priorities[row.priority]} tone={['critical', 'urgent', 'unread'][row.priority]} />}
      {row.last_request && <StatusTag label={t("Customer request")} tone="unread" />}
    </div>
  )
  const leg = row.leg === 'return' ? t("Return") : t("Outbound")
  const pickup = row.local_pickup.slice(0, 16).replace('T', ' · ')
  if (compact) return (
    <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-2 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1.45fr)_minmax(0,1fr)_auto] xl:gap-x-4">
      <div className="min-w-0"><strong className="block break-words text-admin-primary">{row.customer_name}</strong><p className="text-xs text-slate-600">#{row.id} · {leg}</p></div>
      <div className="col-span-2 min-w-0 text-sm xl:col-span-1"><p className="font-semibold tabular-nums text-slate-800">{pickup}</p><p className="break-words text-slate-600">{row.origin} → {row.destination}</p></div>
      <div className="col-span-2 xl:col-span-1">{badgeList}{row.driver && <p className="mt-1 break-words text-xs text-slate-600">{t("Driver:")} {row.driver}</p>}</div>
      <div className="col-start-2 row-start-1 justify-self-end xl:col-start-4"><BookingUnreadBadge id={row.id} /></div>
    </div>
  )
  return (
    <div className="space-y-2">
      <div className="flex items-start justify-between gap-2">
        <strong className="min-w-0 break-words text-base text-admin-primary">{row.customer_name}</strong>
        <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row-reverse sm:items-center"><BookingUnreadBadge id={row.id} /><span className="text-xs text-slate-500">#{row.id} · {leg}</span></div>
      </div>
      <p className="font-semibold tabular-nums text-slate-800">{pickup}</p>
      <p className="text-sm text-slate-600">{row.origin} → {row.destination}</p>
      {badgeList}
      {row.driver && <p className="text-xs text-slate-600">{t("Driver:")} {row.driver}</p>}
    </div>
  )
}

// Share concurrent counter requests across the dashboard and both navigation layouts.
let countRequest: ReturnType<typeof dispatchCounts> | undefined
function sharedDispatchCounts() {
  if (!countRequest) {
    countRequest = dispatchCounts().finally(() => { countRequest = undefined })
  }
  return countRequest
}

function useDispatchData<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let active = true
    let busy = false
    async function refresh() {
      if (busy || document.hidden) return
      busy = true
      try {
        const value = await load()
        if (active) {
          setData(value)
          setError('')
        }
      } catch (err) {
        if (active)
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load dispatch information.',
          )
      } finally {
        busy = false
      }
    }
    void refresh()
    const timer = window.setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('dispatch-updated', refresh)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('dispatch-updated', refresh)
    }
  }, [load, revision])
  return { data, error, reload: () => setRevision((n) => n + 1) }
}

const loadAttention = () => dispatchQueue('view=all')
const loadToday = () => dispatchQueue('view=today')

export function DispatchNotices() {
  const t = useAdminCopy()
  const { data, error } = useDispatchData(sharedDispatchCounts)
  const count = data?.unread ?? 0
  return (
    <Link
      to="/admin/bookings?view=unread"
      className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white hover:bg-white/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      aria-label={error ? t("Unread transfer notices, count unavailable") : t("Unread transfer notices:") + ' ' + count}
      title={t("Notifications")}
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
        <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
      </svg>
      {count > 0 && <span aria-hidden="true" className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-admin-primary">{count > 99 ? '99+' : count}</span>}
      {error && <span aria-hidden="true" className="absolute right-0 top-0 rounded-full bg-amber-300 px-1 text-xs font-bold text-slate-900">!</span>}
    </Link>
  )
}

export function DashboardWork() {
  const t = useAdminCopy()
  const attention = useDispatchData(loadAttention)
  const today = useDispatchData(loadToday)
  return (
    <>
      {[
        [attention, 'Requires attention', 'all'],
        [today, 'Today’s schedule', 'today'],
      ].map((group) => {
        const [result, title, view] = group as [
          typeof attention,
          string,
          string,
        ]
        const rows = (result.data?.rows || [])
          .filter((row) => view === 'today' || row.priority <= 3)
          .slice(0, 8)
        return (
          <section key={view} className="min-w-0 rounded-xl border border-outline-variant bg-white p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-admin-primary">{t(title)}</h2>
              {result.data && <span className="text-xs font-medium text-on-surface-variant">{rows.length} {t("shown")}</span>}
            </div>
            {result.error && <p role="alert">{t(result.error)}</p>}
            {result.data && !rows.length && <p>{t("No transfers in this list.")}</p>}
            {rows.map((row) => (
              <Link
                key={row.id + row.leg}
                className="block min-h-11 border-b py-3"
                to={`/admin/bookings/${row.id}`}
              >
                <TransferSummary row={row} />
              </Link>
            ))}
            <Link className={action} to={`/admin/bookings?view=${view}`}>{t("View transfers")} </Link>
          </section>
        )
      })}
    </>
  )
}

export function DispatchCards() {
  const t = useAdminCopy()
  const { data, error } = useDispatchData(sharedDispatchCounts)
  return (
    <section
      aria-label={t("Transfer operations")}
      className="grid grid-cols-2 gap-3 lg:grid-cols-4"
    >
      {error && <p role="alert">{t(error)}</p>}
      {Object.entries(views)
        .filter(([key]) => key !== 'all')
        .map(([key, label]) => (
          <Link
            key={key}
            className={'group flex min-w-0 justify-between gap-3 rounded-xl border p-4 transition-shadow hover:shadow-sm focus-visible:outline focus-visible:outline-admin-primary ' +
              (key === 'reconfirm' ? 'col-span-full items-center ' + tones.reconfirm : 'flex-col border-outline-variant bg-white text-admin-primary')}
            to={`/admin/bookings?view=${key}`}
          >
            <span className="text-sm font-medium leading-snug">
              {t(label)}
              {key === 'reconfirm' && <span className="mt-1 block text-xs font-normal">{t("Pickups still awaiting a customer reply")}</span>}
            </span>
            <span className="flex items-center justify-between gap-2">
              <strong className="text-2xl tabular-nums">{error ? '—' : data?.[key] ?? '…'}</strong>
              <span aria-hidden="true" className={'h-2.5 w-2.5 shrink-0 rounded-full border ' + tones[key]} />
            </span>
          </Link>
        ))}
    </section>
  )
}

type ConfirmedPickup = Pick<DispatchRow, 'id' | 'leg' | 'revision' | 'local_pickup'>

function PickupEmail({ row, disabled, details = false, dirty = false }: {
  row: DispatchRow
  disabled: boolean
  details?: boolean
  dirty?: boolean
}) {
  const t = useAdminCopy()
  const [open, setOpen] = useState(false)
  const [point, setPoint] = useState('')
  const [submission, setSubmission] = useState<'idle' | 'posting' | 'queued' | 'unknown'>('idle')
  const locked = useRef(false)
  if (!row.can_reconfirm || !row.pickup_confirmed_at) return null
  const phone = row.phone?.trim() || ''
  const hasDriver = ['Assigned', 'Notified'].includes(row.stage) && !!row.driver?.trim()
    && /^\+?[0-9 ().-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/\D/g, ''))
  const problem = dirty ? t("Save the driver changes before sending.")
    : !hasDriver ? t("Save an assigned driver’s name and phone number before sending.")
      : !row.pickup_email_available ? t("Check the customer’s email address and email settings.") : ''
  const status = row.pickup_email_status ?? (submission === 'queued' ? 'PENDING' : null)
  const statusText = status === 'ACCEPTED' ? t("Pickup email accepted by the email provider.")
    : status === 'FAILED' ? t("Pickup email failed. Check the email history.")
      : status === 'PENDING' ? t("Pickup email queued.")
        : status === 'SENDING' || submission === 'posting' ? t("Sending pickup email…")
          : submission === 'unknown' ? t("Sending could not be verified. Check the email history before trying again.") : ''
  const validPoint = point.trim().length >= 2 && point.length <= 180 && !/[\r\n]/.test(point)
  async function send() {
    if (!open || disabled || locked.current || status || problem || !validPoint) return
    locked.current = true
    setSubmission('posting')
    try {
      await sendPickupEmail(row, point)
      setSubmission('queued')
    } catch {
      // The write may have succeeded despite a lost response. Never replay it automatically.
      setSubmission('unknown')
    } finally {
      window.dispatchEvent(new Event('dispatch-updated'))
    }
  }
  return (
    <section aria-label={t("Pickup email")} className="min-w-0 space-y-3 break-words rounded-xl border border-teal-200 bg-teal-50/60 p-4 text-sm text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <strong className="text-admin-primary">#{row.id} · {row.customer_name} · {row.leg === 'return' ? t("Return") : t("Outbound")}</strong>
          <p className="tabular-nums">{t("Turkey time (UTC+3) ·")} {row.local_pickup.slice(0, 16).replace('T', ' ')}</p>
        </div>
        {!open && !statusText && <button type="button" className={action + ' disabled:opacity-50'}
          disabled={disabled || !!problem} onClick={() => setOpen(true)}>{t("Send email")}</button>}
      </div>
      {statusText ? (
        <p role="status" className={status === 'FAILED' || submission === 'unknown' ? 'text-red-800' : 'font-medium text-teal-900'}>{statusText}</p>
      ) : problem ? (
        <p>{problem}{!details && <> <Link className="font-semibold underline" to={`/admin/bookings/${row.id}`}>{t("View details")}</Link></>}</p>
      ) : open ? (
        <>
          <div className="space-y-1">
            <p className="font-medium">{row.origin} → {row.destination}</p>
            <p>{t("Driver:")} {row.driver} · {row.phone}</p>
            {row.plate?.trim() && <p>{t("Vehicle plate")} · {row.plate}</p>}
          </div>
          <label className="block font-medium">{t("Meeting point")}
            <input className={field + ' mt-1 font-normal'} type="text" required minLength={2} maxLength={180}
              value={point} onChange={event => setPoint(event.target.value)} placeholder={t("e.g. Main entrance of the hotel")} />
          </label>
          <p className="text-slate-700">{t("Write the meeting point in English. The customer will receive it with the pickup reminder and driver details in one email.")}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="min-h-11 rounded-lg bg-admin-primary px-4 py-2 font-semibold text-white disabled:opacity-50"
              onClick={() => void send()} disabled={disabled || !validPoint}>{t("Send to customer")}</button>
            <button type="button" className={action} onClick={() => { setOpen(false); setPoint('') }}>{t("Cancel")}</button>
          </div>
        </>
      ) : null}
    </section>
  )
}

// The confirmed leg leaves the queue. Read its new revision before offering the separate send action.
function RecentPickupEmail({ pickup }: { pickup: ConfirmedPickup }) {
  const t = useAdminCopy()
  const [loader] = useState(() => () => dispatchDetails(pickup.id))
  const { data, error } = useDispatchData(loader)
  const row = Array.isArray(data) && data.find(item => item.id === pickup.id && item.leg === pickup.leg)
  if (error) return <p role="alert">{t("Check the saved pickup in Next 24 hours before sending an email.")}</p>
  if (!row || row.local_pickup !== pickup.local_pickup || row.revision <= pickup.revision) return null
  return <PickupEmail key={row.revision} row={row} disabled={false} />
}

export function DispatchQueue() {
  const [params, setParams] = useSearchParams()
  const [recent, setRecent] = useState<ConfirmedPickup>()
  const query = params.toString()
  return (
    <QueueResults key={query} query={query} recent={recent} onConfirmed={setRecent} apply={(next) => {
      if (next.get('view') !== 'reconfirm') setRecent(undefined)
      setParams(next)
    }} />
  )
}

function QueueResults({
  query,
  apply,
  recent,
  onConfirmed,
}: {
  query: string
  apply: (params: URLSearchParams) => void
  recent: ConfirmedPickup | undefined
  onConfirmed: (value: ConfirmedPickup | undefined) => void
}) {
  const t = useAdminCopy()
  const [loader] = useState(() => () => dispatchQueue(query))
  const { data, error, reload } = useDispatchData(loader)
  const params = new URLSearchParams(query)
  const confirmationQueue = params.get('view') === 'reconfirm'
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const requestedPage = Number(params.get('page') || 0)
  const page = Number.isSafeInteger(requestedPage) && requestedPage >= 0 ? requestedPage : 0
  const pageSize = 25
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize))
  useEffect(() => {
    if (confirmationQueue && data && page >= totalPages) {
      const next = new URLSearchParams(query)
      next.set('page', String(totalPages - 1))
      apply(next)
    }
  }, [apply, confirmationQueue, data, page, query, totalPages])
  async function recordReply(row: DispatchRow) {
    if (savingRef.current || !row.can_reconfirm) return
    const confirmed = !row.pickup_confirmed_at
    const leg = row.leg === 'return' ? t("Return") : t("Outbound")
    const summary = '#' + row.id + ' · ' + row.customer_name + ' · ' + leg + ' · ' + row.local_pickup.slice(0, 16).replace('T', ' ')
    const prompt = confirmed ? t("Has the customer confirmed this pickup?") : t("Put this pickup back on the confirmation list?")
    if (!window.confirm(prompt + '\n' + summary + '\n' + row.origin + ' → ' + row.destination)) return
    savingRef.current = true
    setSaving(true)
    setNotice('')
    onConfirmed(undefined)
    try {
      await updateDispatch(row, {
        pickupConfirmed: confirmed,
        expectedPickup: row.local_pickup.replace(' ', 'T'),
      })
      setNotice(confirmed ? t("Pickup confirmation saved for [0].", summary) : t("Confirmation removed for [0].", summary))
      if (confirmationQueue && confirmed) {
        onConfirmed({ id: row.id, leg: row.leg, revision: row.revision, local_pickup: row.local_pickup })
      }
      window.dispatchEvent(new Event('dispatch-updated'))
    } catch {
      setNotice(t("Could not save your change. Check the latest pickup details before trying again."))
    } finally {
      reload()
      savingRef.current = false
      setSaving(false)
    }
  }
  const results = useRef<HTMLDivElement>(null)
  const filterLabels: Record<string, string> = {
    status: 'Status', assignment: 'Assignment', reviewed: 'Review', direction: 'Direction',
    trip: 'Journey', vehicle: 'Vehicle', need: 'Special needs', requestType: 'Customer request',
    horizon: 'Pickup window', received: 'Received', driver: 'Driver', route: 'Route',
    from: 'From', to: 'To',
  }
  const activeFilters = [...params.entries()].filter(([key, value]) => key in filterLabels && value)
  function paginate(page: number) {
    if (!params.has('view')) params.set('view', 'all')
    params.set('page', String(page))
    results.current?.scrollIntoView({ block: 'start' })
    apply(params)
  }
  const [open, setOpen] = useState(false)
  const [dateRangeError, setDateRangeError] = useState(false)
  function select(
    name: string,
    label: string,
    options: Record<string, string>,
  ) {
    return (
      <label>
        {t(label)}
        <select
          aria-label={t(label)}
          name={name}
          defaultValue={params.get(name) || ''}
          className={field}
        >
          <option value="">{t("Any")}</option>
          {Object.entries(options).map(([k, v]) => (
            <option key={k} value={k}>
              {t(v)}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <section className="min-w-0 space-y-4 p-4 sm:p-6">
      <h1 className="text-2xl font-bold">{t("Booking operations")}</h1>
      <div className="flex flex-wrap gap-2">
        <button
          className={action}
          aria-expanded={open}
          onClick={() => {
            setDateRangeError(false)
            setOpen(!open)
          }}
        >
          {open ? t("Hide advanced filters") : t("Advanced filters")}
        </button>
        <Link className={action} to="/admin/management-requests">{t("Customer requests")} </Link>
      </div>
      <nav aria-label={t("Transfer queues")} className="space-y-3">
        {[
          { title: "Transfer overview", keys: ["all", "today", "next24", "active"] },
          { title: "Needs your attention", keys: ["reconfirm", "critical", "urgent", "unread", "new", "unassigned"] },
        ].map(group => <div key={group.title}><h2 className="mb-2 text-sm font-semibold text-slate-700">{t(group.title)}</h2><div className="flex flex-wrap gap-2">{group.keys.map(k => {
          const v = views[k as keyof typeof views]
          return (
          <button
            key={k}
            aria-pressed={(params.get('view') || 'all') === k}
            className={
              action + ' shrink-0 whitespace-nowrap ' + (tones[k] || '') + ' aria-pressed:ring-2 aria-pressed:ring-admin-primary'
            }
            onClick={() => {
              apply(new URLSearchParams({ view: k }))
            }}
          >
            {t(v)}
          </button>
        )})}</div></div>)}
      </nav>
      {confirmationQueue && (
        <section className="space-y-1 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-950">
          <h2 className="text-base font-bold">{t("24-hour pickup confirmations")}</h2>
          <p>{t("Contact the customer for each pickup due in the next 24 hours (Turkey time). Only mark a pickup after they confirm it.")}</p>
          <p>{t("Confirmation does not send anything or complete the booking. You can send the pickup email separately.")}</p>
          <Link className="inline-block py-2 font-semibold underline" to="/admin/bookings?view=next24">{t("View all pickups and undo a confirmation")}</Link>
        </section>
      )}
      {activeFilters.length > 0 && (
        <div aria-label={t("Active transfer filters")} className="flex flex-wrap items-center gap-2 rounded-xl border border-outline-variant bg-white p-3 text-sm">
          <span className="font-semibold text-admin-primary">{t("Active filters:")}</span>
          {activeFilters.map(([key, value]) => (
            <span key={key} className="break-all rounded-md bg-surface-container-low px-2 py-1">
              {t(filterLabels[key])}: {key === 'status' ? t(adminBookingStatusLabel(value)) : key === 'vehicle' ? bookingVehicles.find(vehicle => vehicle.id === value)?.name || value : value}
            </span>
          ))}
        </div>
      )}
      {open && (
        <form
          className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-3"
          onSubmit={(e) => {
            e.preventDefault()
            const next = new URLSearchParams({
              view: params.get('view') || 'all',
            })
            for (const [k, v] of new FormData(e.currentTarget))
              if (typeof v === 'string' && v.trim()) next.set(k, v.trim())
            const from = next.get('from')
            const to = next.get('to')
            if (from && to && from > to) {
              setDateRangeError(true)
              const endDate = e.currentTarget.elements.namedItem('to')
              if (endDate instanceof HTMLInputElement) endDate.focus()
              return
            }
            apply(next)
            setOpen(false)
          }}
        >
          {select('status', 'Booking status', {
            PENDING: 'Legacy pending',
            CONFIRMED: 'Confirmed',
            COMPLETED: 'Completed',
            CANCELLED: 'Cancelled',
          })}
          {select('assignment', 'Assignment', {
            assigned: 'Assigned',
            unassigned: 'Unassigned',
          })}
          {select('reviewed', 'Review', {
            unread: 'Unread',
            reviewed: 'Reviewed',
          })}
          {select('direction', 'Direction', {
            arrival: 'Arrival',
            departure: 'Departure',
          })}
          {select('trip', 'Journey', {
            'one-way': 'One way',
            'round-trip': 'Round trip',
          })}
          {select(
            'vehicle',
            'Vehicle',
            Object.fromEntries(bookingVehicles.map((v) => [v.id, v.name])),
          )}
          {select('need', 'Special needs', {
            seat: 'Child seat',
            request: 'Special request',
          })}
          {select('requestType', 'Customer request', {
            CHANGE: 'Change',
            CANCEL: 'Cancellation',
          })}
          {select('horizon', 'Pickup window', {
            '24': 'Next 24 hours',
            '48': 'Next 48 hours',
            '168': 'Next 7 days',
          })}
          {select('received', 'Received', {
            today: 'Today',
            day: 'Last 24 hours',
            week: 'Last 7 days',
          })}
          {[
            ['driver', 'Driver name'],
            ['route', 'Route or destination'],
            ['from', 'Pickup from'],
            ['to', 'Pickup through'],
          ].map(([k, label]) => (
            <label key={k}>
              {t(label)}
              <input
                name={k}
                defaultValue={params.get(k) || ''}
                className={field}
                type={k === 'from' || k === 'to' ? 'date' : 'text'}
                aria-invalid={k === 'to' && dateRangeError ? true : undefined}
                aria-describedby={k === 'to' && dateRangeError ? 'dispatch-date-range-error' : undefined}
                onChange={k === 'from' || k === 'to' ? () => setDateRangeError(false) : undefined}
              />
            </label>
          ))}
          {dateRangeError && (
            <p id="dispatch-date-range-error" role="alert" className="text-sm text-error sm:col-span-3">{t("Pickup through must be on or after Pickup from.")} </p>
          )}
          <button type="submit" className={action}>{t("Show results")} </button>
          <Link to="/admin/bookings?view=all" className={action}>{t("Reset")} </Link>
        </form>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-semibold">{t("Pickup date (Turkey)")}</span>
        <Link className={action} to="/admin/bookings?view=all">{t("Clear filters")}</Link>
        {['Today', 'Tomorrow', 'Next 7 days'].map((label, i) => (
          <button
            key={label}
            className={action}
            onClick={() => {
              params.set('view', 'all')
              params.delete('horizon')
              const now = Date.now(),
                day = 86400000
              params.set(
                'from',
                turkeyToday(new Date(now + (i === 1 ? day : 0))),
              )
              params.set('to', turkeyToday(new Date(now + [0, 1, 6][i] * day)))
              params.delete('page')
              apply(params)
            }}
          >
            {t(label)}
          </button>
        ))}
      </div>
      {notice && <p role="status" className="break-words rounded-lg border bg-white p-3 text-sm font-medium">{notice}</p>}
      {confirmationQueue && recent && <RecentPickupEmail key={recent.id + recent.leg + recent.revision} pickup={recent} />}
      {error && <p role="alert">{t(error)}</p>}
      {data ? (
        <>
          <div ref={results} className="flex scroll-mt-20 flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-admin-primary">{data.rows.length ? t("[0]–[1] of [2] transfer legs", page * pageSize + 1, page * pageSize + data.rows.length, data.total) : t("0 transfer legs shown")}<span className="mt-0.5 block text-xs font-normal text-slate-600">{confirmationQueue ? t("Earliest pickup first") : t("Sorted by operational priority")}</span></p>
            {totalPages > 1 && <BookingPager label={t("Transfer")} top page={page} totalPages={totalPages} onPage={paginate} />}
          </div>
          {!error && data.rows.length === 0 && <p className="rounded-xl border border-outline-variant bg-white p-5 text-sm text-on-surface-variant">{confirmationQueue && !activeFilters.length ? t("No pickups are awaiting confirmation in the next 24 hours.") : t("No transfers match these filters. Try clearing filters or choosing another view.")}</p>}
          {data.rows.length > 0 && <ul aria-label={t("Transfer results")} className="divide-y divide-outline-variant rounded-xl border border-outline-variant bg-white">
            {data.rows.map((row) => (
              <li key={row.id + row.leg}>
                <Link
                  state={{ dispatchQuery: query, readNoticeLeg: params.get('view') === 'unread' ? row.leg : undefined }}
                  className={'block border-l-4 px-3 py-3 hover:bg-slate-50 focus-visible:outline focus-visible:outline-admin-primary sm:px-4 ' + (['border-l-red-500', 'border-l-orange-500', 'border-l-violet-500', 'border-l-amber-500', 'border-l-green-500', 'border-l-slate-300'][row.priority] || 'border-l-transparent')}
                  to={`/admin/bookings/${row.id}`}
                >
                  <TransferSummary row={row} compact />
                </Link>
                {(confirmationQueue || params.get('view') === 'next24') && row.can_reconfirm && (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 pb-4">
                    <Link state={{ dispatchQuery: query }} to={`/admin/bookings/${row.id}`} className="py-2 text-sm font-semibold text-admin-primary underline">{t("Customer contact details")}</Link>
                    <button type="button" disabled={saving || !!error} onClick={() => void recordReply(row)}
                      className={'min-h-11 rounded-lg border px-4 py-2 text-sm font-semibold disabled:opacity-50 ' + (row.pickup_confirmed_at ? 'border-outline-variant text-admin-primary' : 'bg-admin-primary text-white')}>
                      {row.pickup_confirmed_at ? t("Undo confirmation") : t("Customer confirmed")}
                    </button>
                    {params.get('view') === 'next24' && row.pickup_confirmed_at && <div className="w-full min-w-0">
                      <PickupEmail key={row.revision} row={row} disabled={saving || !!error} />
                    </div>}
                  </div>
                )}
              </li>
            ))}
          </ul>}
          <div className="flex justify-end"><BookingPager label={t("Transfer")} page={page} totalPages={totalPages} onPage={paginate} /></div>
        </>
      ) : (
        !error && <p>{t("Loading transfers…")}</p>
      )}
    </section>
  )
}

export function DispatchDetails({ id, readNoticeLeg, price, returning = false, completed = false }: {
  id: number; readNoticeLeg?: string; price?: number; returning?: boolean; completed?: boolean
}) {
  const t = useAdminCopy()
  const [loader] = useState(() => () => dispatchDetails(id))
  const { data, error, reload } = useDispatchData(loader)
  const [loadHistory] = useState(() => () => dispatchHistory(id))
  const history = useDispatchData(loadHistory)
  const [notice, setNotice] = useState('')
  const readAttempt = useRef(false)
  useEffect(() => {
    const row = data?.find(item => item.leg === readNoticeLeg)
    if (!row || readAttempt.current) return
    readAttempt.current = true
    void updateDispatch(row, { reviewOnly: true, verifyCustomer: false }).then(() => {
      reload()
      window.dispatchEvent(new Event('dispatch-updated'))
    }).catch(() => { setNotice('Could not mark notice as read. Please use Mark notice as read.') })
  }, [data, readNoticeLeg, reload])
  const [busy, setBusy] = useState(false)
  const [edited, setEdited] = useState<Record<string, number>>({})
  return (
    <section className="mb-5 space-y-3">
      <h2 className="text-xl font-bold">{t("Driver assignment")}</h2>
      <p className="text-sm text-slate-600">{t("Choose a status and save. Driver details are optional.")}</p>
      {error && <p role="alert">{t(error)}</p>}
      {notice && <p role="status">{t(notice)}</p>}
      {data?.map((row) => (
        <div key={row.leg + row.revision} className="min-w-0 space-y-2">
        <form
          onChange={() => setEdited(current => ({ ...current, [row.leg]: row.revision }))}
          className="grid gap-3 rounded-xl border bg-white p-4 sm:grid-cols-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (busy) return
            const form = new FormData(e.currentTarget)
            const command = (
              e.nativeEvent as SubmitEvent
            ).submitter?.getAttribute('value')
            const reviewOnly = command === 'review'
            const verifyCustomer = command === 'verify'
            const amount = String(form.get('driverFee') ?? '').trim()
            const currency = String(form.get('driverCurrency') ?? '')
            const exchange = String(form.get('driverRate') ?? '').trim()
            const cost = readCost(amount, currency, exchange)
            const savingCost = form.has('driverFee') && !reviewOnly && !verifyCustomer && form.get('stage') !== 'Unassigned'
            const driver = String(form.get('driver') ?? '').trim()
            if (!reviewOnly && !verifyCustomer && amount && !savingCost && !row.cost) {
              setNotice('Choose an assigned driver status before saving the fee.')
              return
            }
            if (savingCost && (amount || exchange || row.cost) && (!cost || !driver)) {
              setNotice('Check the driver name, fee and exchange rate.')
              return
            }
            if (savingCost && row.cost && cost && row.driver !== driver
              && !window.confirm(t("Use this fee for the new driver?"))) return
            for (const key of ['driverFee', 'driverCurrency', 'driverRate']) form.delete(key)
            setBusy(true)
            try {
              const result = await updateDispatch(row, {
                ...Object.fromEntries(form),
                ...(savingCost && cost ? { cost } : {}),
                availableAfter: form.get('availableAfter') || null,
                capacity: form.get('capacity')
                  ? Number(form.get('capacity'))
                  : null,
                reviewOnly,
                verifyCustomer,
              })
              setNotice(
                result.warning ||
                  (verifyCustomer
                    ? 'Customer information verified.'
                    : reviewOnly
                      ? 'Marked as reviewed.'
                      : 'Driver assignment saved.'),
              )
              reload()
              history.reload()
              window.dispatchEvent(new Event('dispatch-updated'))
            } catch (err) {
              setNotice(err instanceof Error ? err.message : 'Update failed.')
              reload()
            } finally {
              setBusy(false)
            }
          }}
        >
          <strong className="sm:col-span-2">
            {row.leg === 'return' ? t("Return") : t("Outbound")} ·{' '}
            {row.local_pickup.slice(0, 16)} · {t(row.stage)}
          </strong>
          {row.can_reconfirm && <Link to={'/admin/bookings?view=' + (row.pickup_confirmed_at ? 'next24' : 'reconfirm')} className="text-sm font-semibold text-admin-primary underline sm:col-span-2">
            {row.pickup_confirmed_at ? t("Pickup confirmed by customer") : t("Awaiting customer reply")} · {t("24-hour pickup confirmations")}
          </Link>}
          {[
            ['driver', 'Driver name'],
            ['phone', 'Driver phone'],
            ['plate', 'Vehicle plate'],
            ['capacity', 'Vehicle seats'],
          ].map(([k, label]) => (
            <label key={k}>
              {t(label)}
              <input
                name={k}
                type={
                  k === 'capacity' ? 'number' : k === 'phone' ? 'tel' : 'text'
                }
                defaultValue={String(row[k as keyof DispatchRow] ?? '')}
                className={field}
              />
            </label>
          ))}
          <label>{t("Driver available after (Turkey)")} <input name="availableAfter" type="datetime-local" className={field} defaultValue={row.available_local?.slice(0,16).replace(' ','T') || ''} />
            <small>{t("Leave empty to reserve one hour from pickup.")}</small>
          </label>
          <label>{t("Driver status")} <select name="stage" className={field} defaultValue={row.stage}>
              {[
                'Unassigned',
                'Assigned',
                'Notified',
                'In progress',
                'Finished',
              ].map((v) => (
                <option key={v} value={v}>{t(v)}</option>
              ))}
            </select>
          </label>
          {row.status !== 'CANCELLED' && (completed || row.status === 'COMPLETED' || row.stage === 'Finished'
            ? <Link className="sm:col-span-2 rounded-xl bg-teal-50 p-4 font-semibold text-teal-900 underline" to={'/admin/driver-receipts?booking=' + row.id}>
                {t("View driver receipts for this booking")}
              </Link>
            : <DriverCostFields cost={row.cost} fare={legFare(price, returning, row.leg)} returning={returning} />)}
          <button
            className={action}
            disabled={busy || completed || ['COMPLETED', 'CANCELLED'].includes(row.status)}
          >{t("Save assignment")} </button>
          <p className="text-sm">
            {row.verified_at
              ? t("Customer information verified")
              : t("Customer information awaits verification")}{' '}
            · {row.assigned_at ? t("Driver assigned") : t("No driver assigned")}
          </p>
          {!row.verified_at && (
            <button
              className={action}
              disabled={busy}
              value="verify"
              formNoValidate
            >{t("Verify customer information")} </button>
          )}
          {(!row.reviewed_at ||
            (row.reviewed_priority !== null &&
              row.priority < row.reviewed_priority) ||
            (row.last_request &&
              new Date(row.last_request) > new Date(row.reviewed_at))) && (
            <button
              className={action}
              disabled={busy}
              value="review"
              formNoValidate
            >{t("Mark notice as read")} </button>
          )}
        </form>
        <PickupEmail row={row} details dirty={edited[row.leg] === row.revision} disabled={busy || !!error} />
        </div>
      ))}
      <h3 className="font-bold">{t("Activity history")}</h3>
      {history.error && <p role="alert">{t(history.error)}</p>}
      <ol>
        {history.data?.map((event, i) => (
          <li key={i}>
            {new Date(event.occurred_at).toLocaleString(t("en-GB"), {
              timeZone: 'Europe/Istanbul',
            })}{' '}
            · {event.leg === 'return' ? t("Return") : t("Outbound")} · {t(event.description)}
          </li>
        ))}
      </ol>
    </section>
  )
}
