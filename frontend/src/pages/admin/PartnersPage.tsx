import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useRef, useState } from 'react'
import { request } from '../../features/booking/api'
import { listPartners, savePartner, archivePartner } from '../../features/booking/partnerAdminApi'
import type { Partner } from '../../features/booking/partnerAdminApi'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'

import { PartnerProgramPanel, programUrl, PartnerTotals } from './PartnerProgramPanel'
type PartnerOverview = {
  partner_id: number; bookings: number; earned: number; paid: number; outstanding: number
  cash_waiting: number | null; commission_waiting_for_cash: number | null; reports_enabled?: boolean
}
type CommissionSummary = React.ComponentProps<typeof PartnerTotals>['totals'] & {
  partner_overview?: PartnerOverview[]
  report_schedule?: { daysUntil: number; sendAt: string }
}
const ukSendDate = (locale: string) => new Intl.DateTimeFormat(locale, { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'short' })
const gbp = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' })
const cash = (value: number | null | undefined) => value == null ? 'Not recorded' : gbp.format(value)
const summaryUrl = `${programUrl}/summary`

export function PartnersPage() {
  const t = useAdminCopy()
  const [summary, setSummary] = useState<CommissionSummary | null>(null)
  const [summaryError, setSummaryError] = useState(false)
  function refreshSummary() {
    void request<CommissionSummary>(summaryUrl, { cache: 'no-store' }, true)
      .then(data => { setSummary(data); setSummaryError(false) })
      .catch(() => { setSummary(null); setSummaryError(true) })
  }
  useEffect(() => { refreshSummary() }, [])
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null)
  const partnerButtons = useRef(new Map<number, HTMLButtonElement>())
  const returnTo = useRef<number | null>(null)
  useEffect(() => {
    if (selectedPartner || returnTo.current === null) return
    partnerButtons.current.get(returnTo.current)?.focus()
    returnTo.current = null
  }, [selectedPartner])
  const [partners, setPartners] = useState<Partner[]>([])
  const [editing, setEditing] = useState<Partner | null>(null)
  const [name, setName] = useState('')
  const [active, setActive] = useState(true)
  const [search, setSearch] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [loading, setLoading] = useState(true)
  const { processing, run } = useAsyncAction()
  useEffect(() => {
    let current = true
    listPartners().then(data => { if (current) setPartners(data) }).catch(() => { if (current) setError('Unable to load partners.') }).finally(() => { if (current) setLoading(false) })
    return () => { current = false }
  }, [])
  function reset() { setEditing(null); setName(''); setActive(true) }
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) return
    void run(async () => {
      setError(''); setNotice('')
      try {
        await savePartner({ name: name.trim(), active, version: editing?.version }, editing?.id)
        setPartners(await listPartners()); refreshSummary(); reset(); setNotice('Partner saved.')
      } catch { setError('Unable to confirm the change. Refresh before retrying.') }
    })
  }
  function archive(partner: Partner) {
    if (!window.confirm(t("Archive this partner? Historical records will be retained."))) return
    void run(async () => {
      setError(''); setNotice('')
      try { await archivePartner(partner); setPartners(await listPartners()); refreshSummary(); reset(); setNotice('Partner archived.') }
      catch { setError('Unable to confirm archival. Refresh before retrying.') }
    })
  }
  const overview = new Map<number, PartnerOverview>(summary?.partner_overview?.map(row => [row.partner_id, row]))
  const reportSchedule = summary?.report_schedule
  const visible = partners.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))
  if (selectedPartner) return <PartnerProgramPanel key={selectedPartner.id} partner={selectedPartner}
    figures={overview.get(selectedPartner.id)} onChange={refreshSummary} onBack={() => {
      returnTo.current = selectedPartner.id
      setSelectedPartner(null)
    }} />
  return <section className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
    <div><p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">{t("Partner management")}</p><h1 className="font-title-lg text-title-lg text-on-surface">{t("Partners")}</h1><p className="mt-2 text-sm text-on-surface-variant">{t("See the bookings each partner brings and what you have paid them.")}</p></div>
    <div className="grid gap-4 sm:grid-cols-2"><div className="glass-card rounded-xl p-5">{t("Total partners")}<p className="mt-2 text-3xl font-bold text-admin-primary">{partners.length}</p></div><div className="glass-card rounded-xl p-5">{t("Active partners")}<p className="mt-2 text-3xl font-bold text-admin-primary">{partners.filter(p => p.active && !p.archived).length}</p></div></div>

    <div className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
      <label className="block text-sm font-semibold">{t("Search partners")}<input type="search" value={search} onChange={e => setSearch(e.target.value)} className="mt-2 w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" /></label>
      {loading && <p role="status">{t("Loading partners...")}</p>}{error && <p role="alert" className="text-error">{t(error)}</p>}{notice && <p role="status" className="text-green-800">{t(notice)}</p>}
      <div>
        <h2 className="text-lg font-bold">{t("Bookings and payments by partner")}</h2>
        <p className="mt-1 text-sm text-on-surface-variant">{t("All linked bookings are counted, including cancellations. Cash and payment figures use the current partner accounts. The 2027 TEST figures are separate.")}</p>
      </div>
      {reportSchedule && Array.from(overview.values()).some(row => row.reports_enabled) &&
        <p className="text-sm text-on-surface-variant">{t("Weekly reports use the past Monday to Sunday. The schedule below is a preview and does not send emails.")}</p>}
      {summaryError && <p role="status">{t("Could not load the figures.")} <button type="button" className="underline" onClick={refreshSummary}>{t("Try again")}</button></p>}
      <ul className="grid gap-3">
        {visible.map(p => {
          const figures = overview.get(p.id)
          return <li key={p.id} className="rounded-xl border border-outline-variant bg-white p-4">
            <article aria-label={p.name} className="grid gap-4 xl:grid-cols-[minmax(9rem,1fr)_2fr_1.25fr]">
              <div className="min-w-0">
                <h3 className="break-words font-bold">{p.name}</h3>
                <p className="text-sm text-on-surface-variant">{p.archived ? t("Archived") : p.active ? t("Active") : t("Inactive")}</p>
                {figures?.reports_enabled && reportSchedule &&
                  <div className={reportSchedule.daysUntil === 0
                    ? 'mt-2 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-900'
                    : 'mt-2 rounded-lg border border-outline-variant bg-slate-50 px-3 py-2 text-sm'}>
                    <p className="font-bold">{reportSchedule.daysUntil === 0 ? t("Report due today")
                      : t("Report due in [0] [1]", reportSchedule.daysUntil, t(reportSchedule.daysUntil === 1 ? 'day' : 'days'))}</p>
                    <p>{ukSendDate(t('en-GB')).format(new Date(reportSchedule.sendAt))} {t("at 10:00 UK time")}</p>
                  </div>}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" ref={element => {
                    if (element) partnerButtons.current.set(p.id, element)
                    else partnerButtons.current.delete(p.id)
                  }} onClick={() => setSelectedPartner(p)} className="rounded-lg bg-admin-primary px-3 py-2 text-sm text-white">{t("View partner")}</button>
                  <button type="button" disabled={processing || p.archived} onClick={() => { setEditing(p); setName(p.name); setActive(p.active) }} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">{t("Edit")}</button>
                  <button type="button" disabled={processing || p.archived} onClick={() => archive(p)} className="rounded-lg border px-3 py-2 text-sm disabled:opacity-40">{t("Archive")}</button>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-4">
                {[
                  ['Bookings', figures?.bookings.toLocaleString('en-GB') ?? '—'],
                  ['Earned', figures ? cash(figures.earned) : '—'],
                  ['Paid to partner', figures ? cash(figures.paid) : '—'],
                  ['Still to pay', figures ? cash(figures.outstanding) : '—'],
                ].map(([label, value]) => <div key={label} className="min-w-0">
                  <dt className="text-sm text-on-surface-variant">{t(label)}</dt>
                  <dd className="break-words font-bold tabular-nums">{t(value)}</dd>
                </div>)}
              </dl>
              <dl className="grid gap-3 rounded-lg border border-outline-variant p-3 sm:grid-cols-2">
                <div><dt className="text-sm text-on-surface-variant">{t("Customer cash not yet received")}</dt>
                  <dd className="font-bold tabular-nums">{figures ? cash(figures.cash_waiting) : '—'}</dd></div>
                <div><dt className="text-sm text-on-surface-variant">{t("Commission waiting for cash")}</dt>
                  <dd className="font-bold tabular-nums">{figures ? cash(figures.commission_waiting_for_cash) : '—'}</dd></div>
              </dl>
            </article>
          </li>
        })}
      </ul>
      {!loading && visible.length === 0 && <p>{t("No partners found.")}</p>}
      <p className="text-xs text-on-surface-variant">{t("Commission waiting for cash is not earned or due. If cash records are missing, the figures show “Not recorded”.")}</p>
    </div>
    <form onSubmit={submit} className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
      <h2 className="font-bold">{editing ? t("Edit partner") : t("Add partner")}</h2>
      <label className="block space-y-2 text-sm font-semibold">{t("Partner name")}<input required maxLength={255} value={name} onChange={e => setName(e.target.value)} disabled={processing} className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} disabled={processing} />{t("Active")}</label>
      <div className="flex flex-wrap gap-3"><ProcessingButton type="submit" processing={processing} processingLabel={t("Saving...")} className="rounded-lg bg-admin-primary px-4 py-2 text-white">{t("Save partner")}</ProcessingButton><button type="button" disabled={processing} onClick={reset} className="rounded-lg border px-4 py-2">{t("Clear")}</button></div>
    </form>
    {summary && <details className="space-y-3"><summary className="font-semibold">{t("All partner totals")}</summary><PartnerTotals totals={summary} /></details>}
  </section>
}
