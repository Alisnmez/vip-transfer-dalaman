import { useAdminCopy } from '../../shared/localization/adminCopy'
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
  const t = useAdminCopy()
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
  const [editorOpen, setEditorOpen] = useState(false)
  const [checkedAt, setCheckedAt] = useState(() => Date.now())
  const [showDateErrors, setShowDateErrors] = useState(false)
  const { processing: busy, run } = useAsyncAction()
  useEffect(() => {
    let live = true
    Promise.all([request<Campaign[]>(programUrl + '/campaigns', {}, true), request<Application[]>(programUrl + '/applications', {}, true)]).then(([campaigns, pending]) => {
      if (live) { setRows(campaigns); setApplications(pending); setCheckedAt(Date.now()) }
    }).catch(() => { if (live) setLoadError('Unable to load program campaigns. Refresh before creating or editing a period.') })
      .finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])
  function reset() {
    setEditing(null); setName(''); setStart(''); setEnd(''); setActive(true); setError(''); setNotice(''); setShowDateErrors(false)
  }
  function edit(campaign: Campaign) {
    setEditorOpen(true)
    setEditing(campaign); setName(campaign.name); setStart(londonInput(campaign.starts_at)); setEnd(londonInput(campaign.ends_at)); setActive(campaign.active); setError(''); setNotice(''); setShowDateErrors(false)
    requestAnimationFrame(() => { document.getElementById('period-editor')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); document.getElementById('period-name')?.focus({ preventScroll: true }) })
  }
  function duplicate(campaign: Campaign) {
    reset(); setName(campaign.name.slice(0, 248) + ' (copy)'); setStart(londonInput(campaign.starts_at)); setEnd(londonInput(campaign.ends_at)); setActive(false); setEditorOpen(true)
  }
  function togglePeriod(campaign: Campaign) {
    void run(async () => {
      setError(''); setNotice('')
      const conflict = campaignOverlap(campaign.starts_at, campaign.ends_at, !campaign.active, rows, campaign.id)
      if (conflict) { setError(conflict); return }
      try {
        await request(programUrl + '/campaigns', { method: 'POST', body: JSON.stringify({ id: campaign.id, name: campaign.name, startsAt: campaign.starts_at, endsAt: campaign.ends_at, active: !campaign.active, revision: campaign.revision }) }, true)
        setRows(await request<Campaign[]>(programUrl + '/campaigns', {}, true)); setCheckedAt(Date.now()); setNotice('Booking period status saved.')
      } catch { setError('Unable to confirm booking period status. Refresh before retrying.') }
    })
  }
  function periodStatus(campaign: Campaign) {
    if (!campaign.active) return 'Inactive'
    if (Date.parse(campaign.ends_at) <= checkedAt) return 'Expired'
    if (Date.parse(campaign.starts_at) > checkedAt) return 'Scheduled'
    return 'Active'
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
        reset(); setEditorOpen(false); setCheckedAt(Date.now()); setNotice('Booking campaign period saved.')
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
      <p className="text-xs font-bold uppercase tracking-wider text-secondary">{t("Booking seasons · no extra discount")}</p>
      <h2 className="mt-1 text-xl font-bold text-admin-primary">{t("Booking campaign periods & seasonal bonuses")}</h2>
      <p className="mt-2 text-sm text-on-surface-variant">{t("Mark when reservations belong to a campaign / bonus season. These periods use the prices already displayed on the site —")} <strong className="text-admin-primary">{t("they do not apply a second discount.")}</strong> {t("Configure extra discounts or partner coupons separately above.")}</p>
    </div>
    <button type="button" disabled={busy || loading || !!loadError || editorOpen} onClick={() => { reset(); setActive(false); setEditorOpen(true) }} className={secondaryButton}>{t("+ Create booking period")}</button>
    {!editorOpen && loadError && <p role="alert" className="text-error">{t(loadError)}</p>}
    {!editorOpen && error && <p role="alert" className="text-error">{t(error)}</p>}
    {!editorOpen && notice && <p role="status" className="text-secondary">{t(notice)}</p>}
    {loading && <p role="status" className="text-sm">{t("Loading booking periods...")}</p>}
    <div className="border-t border-outline-variant pt-4">
      <h3 className="mb-3 text-sm font-bold text-admin-primary">{t("Saved booking periods")}</h3>
      {!loading && !rows.length && <p className="text-sm text-on-surface-variant">{t("No booking periods yet. Create one when needed.")}</p>}
      <ul className="space-y-2">{rows.map(campaign => <li key={campaign.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-3">
        <div className="min-w-0"><p className="break-words text-sm font-semibold text-admin-primary">{campaign.name} · {periodStatus(campaign)}</p><p className="mt-1 text-xs text-on-surface-variant">{londonInput(campaign.starts_at).replace('T', ' ')} → {londonInput(campaign.ends_at).replace('T', ' ')} {t("(UK; end excluded)")}</p></div>
        <div className="flex flex-wrap items-center gap-2"><button type="button" role="switch" aria-label={t("Enable [0]", campaign.name)} aria-checked={campaign.active} disabled={busy || loading || !!loadError || editorOpen} onClick={() => togglePeriod(campaign)} className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 ${campaign.active ? 'bg-green-700' : 'bg-slate-400'}`}><span aria-hidden="true" className={`absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition-transform ${campaign.active ? 'translate-x-5' : ''}`} /></button><button type="button" disabled={busy || editorOpen} onClick={() => edit(campaign)} className={secondaryButton}>{t("Edit period")}</button><button type="button" disabled={busy || editorOpen} onClick={() => duplicate(campaign)} className={secondaryButton}>{t("Duplicate")}</button></div>
      </li>)}</ul>
    </div>
    {editorOpen && <form id="period-editor" onSubmit={save} className="scroll-mt-6 space-y-3">
      <h3 className="text-sm font-bold text-admin-primary">{editing ? t("Edit booking period: [0]", editing.name) : t("Create a booking period")}</h3>
      <fieldset disabled={busy || loading || !!loadError} className="grid min-w-0 gap-3 disabled:opacity-60 sm:grid-cols-2">
        <div className="sm:col-span-2"><label className="text-sm font-medium"><span>{t("Campaign name")}</span><input id="period-name" className={field} required maxLength={255} placeholder={t("e.g. Summer booking season 2027")} value={name} onChange={event => { setName(event.target.value); setError(''); setNotice('') }} /></label><p className="mt-1 text-xs text-on-surface-variant">{t("A short, recognisable internal name for this reservation season.")}</p></div>
        <label className="text-sm font-medium"><span>{t("Booking starts (UK time)")}</span><input type="datetime-local" className={field} required value={start} aria-describedby="period-time-help period-date-error" aria-invalid={showDateErrors && !!dateError} onChange={event => { setStart(event.target.value); setShowDateErrors(true); setError(''); setNotice('') }} /></label>
        <label className="text-sm font-medium"><span>{t("Booking ends, exclusive (UK time)")}</span><input type="datetime-local" className={field} required value={end} aria-describedby="period-time-help period-date-error" aria-invalid={showDateErrors && !!dateError} onChange={event => { setEnd(event.target.value); setShowDateErrors(true); setError(''); setNotice('') }} /></label>
        <p id="period-time-help" className="text-xs text-on-surface-variant sm:col-span-2">{t("UK time (GMT/BST), based on when the reservation is made, not the travel date. The start is included; the end is excluded. To include the whole last day, end at 00:00 the following day. Active periods cannot overlap, but one can start exactly when another ends.")}</p>
        <p id="period-date-error" role={showDateErrors && dateError ? 'alert' : undefined} className="text-sm text-error sm:col-span-2">{showDateErrors ? t(dateError) : ''}</p>
        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 p-3 sm:col-span-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-admin-primary"><input type="checkbox" role="switch" className="rounded border-outline-variant text-secondary focus:ring-secondary" checked={active} onChange={event => { setActive(event.target.checked); setShowDateErrors(true); setError(''); setNotice('') }} />{t("Active")}</label>
          <span className="text-xs text-on-surface-variant">{active ? t("Reservations made within this period can be attributed to it.") : t("Save an inactive draft without assigning new reservations to it.")}</span>
        </div>
      </fieldset>
      <aside aria-label={t("Current booking period draft")} className="rounded-lg border border-secondary/20 bg-secondary/5 p-3 text-sm">
        <h4 className="font-semibold text-admin-primary">{t("Current draft")}</h4>
        <p className="mt-1 break-words">{name || t("Unnamed booking period")} · {active ? t("Active") : t("Inactive")} {t("· No extra discount")}</p>
        <p className="mt-1 text-xs text-on-surface-variant">{t("Bookings made:")} {start.replace('T', ' ') || t("Choose start")} → {end.replace('T', ' ') || t("Choose end")} {t("(UK; end excluded). Changing dates never reassigns historical bookings.")}</p>
      </aside>
      {loadError && <p role="alert" className="text-sm text-error">{t(loadError)}</p>}
      {error && <p role="alert" className="text-sm text-error">{t(error)}</p>}{notice && <p role="status" className="text-sm text-secondary">{t(notice)}</p>}
      <div className="flex flex-wrap gap-3"><ProcessingButton type="submit" processing={busy} disabled={loading || !!loadError} processingLabel={t("Saving...")} className="rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">{editing ? t("Save campaign period") : t("Create campaign period")}</ProcessingButton><button type="button" disabled={busy} onClick={() => { reset(); setEditorOpen(false) }} className={secondaryButton}>{t("Cancel")}</button></div>
    </form>}
    <div className="border-t border-outline-variant pt-4">
      <h3 className="mb-3 font-bold text-admin-primary">{t("Partner applications")}</h3>
      {!loading && !applications.length && <p className="text-sm text-on-surface-variant">{t("No applications yet.")}</p>}
      <div className="grid gap-3 sm:grid-cols-2">{applications.map(application => <article key={application.id} className="min-w-0 rounded-lg border border-outline-variant p-3 text-sm">
        <h4 className="break-words font-bold">{application.business} · {application.name}</h4><p className="break-words">{application.email}</p><p className="break-words">{application.message}</p>
        <label>{t("Application status")}<select className={field} disabled={busy || loading} value={application.status} onChange={event => status(application.id, event.target.value)}>{['NEW', 'CONTACTED', 'APPROVED', 'DECLINED'].map(value => <option key={value} value={value}>{t(value)}</option>)}</select></label>
      </article>)}</div>
    </div>
  </section>
}
