import { useEffect, useState } from 'react'
import { request } from '../../features/booking/api'
import { programUrl } from './PartnerProgramPanel'
import { londonInput } from '../../features/booking/londonTime'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'
import { campaignDates, campaignOverlap } from './campaignForm'

type Campaign = { id: number; name: string; starts_at: string; ends_at: string; active: boolean; revision: number }
type Application = { id: number; name: string; email: string; business: string; message: string; status: string }
const field = 'mt-1 w-full rounded-lg border border-outline-variant bg-white px-3 py-2 text-base font-normal focus:border-secondary focus:ring-secondary'
const secondaryButton = 'rounded-lg border border-outline-variant px-4 py-2 text-sm font-medium text-admin-primary disabled:opacity-50'

export function PartnerCampaigns() {
  const [rows, setRows] = useState<Campaign[]>([])
  const [applications, setApplications] = useState<Application[]>([])
  const [name, setName] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [active, setActive] = useState(true)
  const [editing, setEditing] = useState<Campaign | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [showDateErrors, setShowDateErrors] = useState(false)
  const { processing: busy, run } = useAsyncAction()
  useEffect(() => {
    let live = true
    Promise.all([request<Campaign[]>(programUrl + '/campaigns', {}, true), request<Application[]>(programUrl + '/applications', {}, true)]).then(([campaigns, pending]) => {
      if (live) { setRows(campaigns); setApplications(pending) }
    }).catch(() => { if (live) setLoadError('Unable to load program campaigns. Refresh before creating or editing a period.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])
  function reset() {
    setEditing(null); setName(''); setStart(''); setEnd(''); setActive(true); setError(''); setNotice(''); setShowDateErrors(false)
  }
  function edit(campaign: Campaign) {
    setEditing(campaign); setName(campaign.name); setStart(londonInput(campaign.starts_at)); setEnd(londonInput(campaign.ends_at)); setActive(campaign.active); setError(''); setNotice(''); setShowDateErrors(false)
    document.getElementById('period-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    document.getElementById('period-name')?.focus({ preventScroll: true })
  }
  const dates = campaignDates(start, end, true, editing ? { startsAt: editing.starts_at, endsAt: editing.ends_at } : undefined)
  const dateError = dates.error || campaignOverlap(dates.startsAt, dates.endsAt, active, rows, editing?.id)
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading || loadError) return
    setShowDateErrors(true)
    if (dateError) return
    if (!name.trim()) { setError('Enter a name for this booking period.'); return }
    void run(async () => {
      setError(''); setNotice('')
      try {
        await request(programUrl + '/campaigns', { method: 'POST', body: JSON.stringify({ id: editing?.id, name, startsAt: dates.startsAt, endsAt: dates.endsAt, active, revision: editing?.revision }) }, true)
        setRows(await request<Campaign[]>(programUrl + '/campaigns', {}, true))
        reset(); setNotice('Booking campaign period saved.')
      } catch { setError('Unable to confirm save. Refresh before retrying to check for overlapping periods or changes made by another administrator.') }
    })
  }
  function status(id: number, value: string) {
    void run(async () => {
      setError(''); setNotice('')
      try {
        await request(`${programUrl}/applications/${id}`, { method: 'POST', body: JSON.stringify({ status: value }) }, true)
        setApplications(await request<Application[]>(programUrl + '/applications', {}, true))
        setNotice('Application status saved.')
      } catch { setError('Unable to save application status. Refresh before retrying.') }
    })
  }
  return <section className="space-y-4 rounded-xl border border-outline-variant border-t-4 border-t-admin-primary bg-white p-4 sm:p-6">
    <div>
      <p className="text-xs font-bold uppercase tracking-wider text-secondary">Booking seasons · no extra discount</p>
      <h2 className="mt-1 text-xl font-bold text-admin-primary">Booking campaign periods &amp; seasonal bonuses</h2>
      <p className="mt-2 text-sm text-on-surface-variant">Mark when reservations belong to a campaign / bonus season. These periods use the prices already displayed on the site — <strong className="text-admin-primary">they do not apply a second discount.</strong> Configure extra discounts or partner coupons separately below.</p>
    </div>
    <form id="period-editor" onSubmit={save} className="scroll-mt-6 space-y-3">
      <h3 className="text-sm font-bold text-admin-primary">{editing ? `Edit booking period: ${editing.name}` : 'Create a booking period'}</h3>
      <fieldset disabled={busy || loading || !!loadError} className="grid min-w-0 gap-3 disabled:opacity-60 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="text-sm font-medium"><span>Campaign name</span><input id="period-name" className={field} required maxLength={255} placeholder="e.g. Summer booking season 2027" value={name} onChange={event => { setName(event.target.value); setError(''); setNotice('') }} /></label><p className="mt-1 text-xs text-on-surface-variant">A short, recognisable internal name for this reservation season.</p></div>
        <label className="text-sm font-medium"><span>Booking starts (UK time)</span><input type="datetime-local" className={field} required value={start} aria-describedby="period-time-help period-date-error" aria-invalid={showDateErrors && !!dateError} onChange={event => { setStart(event.target.value); setShowDateErrors(true); setError(''); setNotice('') }} /></label>
        <label className="text-sm font-medium"><span>Booking ends, exclusive (UK time)</span><input type="datetime-local" className={field} required value={end} aria-describedby="period-time-help period-date-error" aria-invalid={showDateErrors && !!dateError} onChange={event => { setEnd(event.target.value); setShowDateErrors(true); setError(''); setNotice('') }} /></label>
        <p id="period-time-help" className="text-xs text-on-surface-variant sm:col-span-2">UK time (GMT/BST), based on when the reservation is made, not the travel date. The start is included; the end is excluded. To include the whole last day, end at 00:00 the following day. Active periods cannot overlap, but one can start exactly when another ends.</p>
        <p id="period-date-error" role={showDateErrors && dateError ? 'alert' : undefined} className="text-sm text-error sm:col-span-2">{showDateErrors ? dateError : ''}</p>
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-admin-primary"><input type="checkbox" role="switch" className="rounded border-outline-variant text-secondary focus:ring-secondary" checked={active} onChange={event => { setActive(event.target.checked); setShowDateErrors(true); setError(''); setNotice('') }} />Active</label>
          <span className="text-xs text-on-surface-variant">{active ? 'Reservations made within this period can be attributed to it.' : 'Save an inactive draft without assigning new reservations to it.'}</span>
        </div>
      </fieldset>
      <aside aria-label="Current booking period draft" className="rounded-lg border border-secondary/20 bg-secondary/5 p-3 text-sm">
        <h4 className="font-semibold text-admin-primary">Current draft</h4>
        <p className="mt-1 break-words">{name || 'Unnamed booking period'} · {active ? 'Active' : 'Inactive'} · No extra discount</p>
        <p className="mt-1 text-xs text-on-surface-variant">Bookings made: {start.replace('T', ' ') || 'Choose start'} → {end.replace('T', ' ') || 'Choose end'} (UK; end excluded). Changing dates never reassigns historical bookings.</p>
      </aside>
      {loadError && <p role="alert" className="text-sm text-error">{loadError}</p>}
      {error && <p role="alert" className="text-sm text-error">{error}</p>}{notice && <p role="status" className="text-sm text-secondary">{notice}</p>}
      <div className="flex flex-wrap gap-3"><ProcessingButton type="submit" processing={busy} disabled={loading || !!loadError} processingLabel="Saving..." className="rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">{editing ? 'Save campaign period' : 'Create campaign period'}</ProcessingButton><button type="button" disabled={busy} onClick={reset} className={secondaryButton}>Clear</button></div>
    </form>
    {loading && <p role="status" className="text-sm">Loading booking periods...</p>}
    <div className="border-t border-outline-variant pt-4">
      <h3 className="mb-3 text-sm font-bold text-admin-primary">Saved booking periods</h3>
      {!loading && !rows.length && <p className="text-sm text-on-surface-variant">No booking periods yet. Add a season above when needed.</p>}
      <ul className="space-y-2">{rows.map(campaign => <li key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
        <div className="min-w-0"><p className="break-words text-sm font-semibold text-admin-primary">{campaign.name} · {campaign.active ? 'Active' : 'Inactive'}</p><p className="mt-1 text-xs text-on-surface-variant">{londonInput(campaign.starts_at).replace('T', ' ')} → {londonInput(campaign.ends_at).replace('T', ' ')} (UK; end excluded)</p></div>
        <button type="button" disabled={busy} onClick={() => edit(campaign)} className={secondaryButton}>Edit period</button>
      </li>)}</ul>
    </div>
    <div className="border-t border-outline-variant pt-4">
      <h3 className="mb-3 font-bold text-admin-primary">Partner applications</h3>
      {!loading && !applications.length && <p className="text-sm text-on-surface-variant">No applications yet.</p>}
      <div className="grid gap-3 sm:grid-cols-2">{applications.map(application => <article key={application.id} className="min-w-0 rounded-lg border border-outline-variant p-3 text-sm">
        <h4 className="break-words font-bold">{application.business} · {application.name}</h4><p className="break-words">{application.email}</p><p className="break-words">{application.message}</p>
        <label>Application status<select className={field} disabled={busy || loading} value={application.status} onChange={event => status(application.id, event.target.value)}>{['NEW', 'CONTACTED', 'APPROVED', 'DECLINED'].map(value => <option key={value}>{value}</option>)}</select></label>
      </article>)}</div>
    </div>
  </section>
}
