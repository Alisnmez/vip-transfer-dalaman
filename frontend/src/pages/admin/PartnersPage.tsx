import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useState } from 'react'
import { request } from '../../features/booking/api'
import { listPartners, savePartner, archivePartner } from '../../features/booking/partnerAdminApi'
import type { Partner } from '../../features/booking/partnerAdminApi'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'

import { PartnerProgramPanel, programUrl, PartnerTotals } from './PartnerProgramPanel'
type CommissionSummary = React.ComponentProps<typeof PartnerTotals>['totals']
const summaryUrl = `${programUrl}/summary`

export function PartnersPage() {
  const t = useAdminCopy()
  const [summary, setSummary] = useState<CommissionSummary | null>(null)
  function refreshSummary() { void request<CommissionSummary>(summaryUrl, {}, true).then(setSummary).catch(() => setSummary(null)) }
  useEffect(() => { refreshSummary() }, [])
  const [selectedPartner, setSelectedPartner] = useState<Partner | null>(null)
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
        setPartners(await listPartners()); reset(); setNotice('Partner saved.')
      } catch { setError('Unable to confirm the change. Refresh before retrying.') }
    })
  }
  function archive(partner: Partner) {
    if (!window.confirm(t("Archive this partner? Historical records will be retained."))) return
    void run(async () => {
      setError(''); setNotice('')
      try { await archivePartner(partner); setPartners(await listPartners()); reset(); setNotice('Partner archived.') }
      catch { setError('Unable to confirm archival. Refresh before retrying.') }
    })
  }
  const visible = partners.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
    <div><p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">{t("Partner management")}</p><h1 className="font-title-lg text-title-lg text-on-surface">{t("Partners")}</h1><p className="mt-2 text-sm text-on-surface-variant">{t("Manage referral partners and retain their historical records.")}</p></div>
    <div className="grid gap-4 sm:grid-cols-2"><div className="glass-card rounded-xl p-5">{t("Total partners")}<p className="mt-2 text-3xl font-bold text-admin-primary">{partners.length}</p></div><div className="glass-card rounded-xl p-5">{t("Active partners")}<p className="mt-2 text-3xl font-bold text-admin-primary">{partners.filter(p => p.active && !p.archived).length}</p></div></div>
    {summary && <PartnerTotals totals={summary} />}
    <form onSubmit={submit} className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
      <h2 className="font-bold">{editing ? t("Edit partner") : t("Add partner")}</h2>
      <label className="block space-y-2 text-sm font-semibold">{t("Partner name")}<input required maxLength={255} value={name} onChange={e => setName(e.target.value)} disabled={processing} className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} disabled={processing} />{t("Active")}</label>
      <div className="flex flex-wrap gap-3"><ProcessingButton type="submit" processing={processing} processingLabel={t("Saving...")} className="rounded-lg bg-admin-primary px-4 py-2 text-white">{t("Save partner")}</ProcessingButton><button type="button" disabled={processing} onClick={reset} className="rounded-lg border px-4 py-2">{t("Clear")}</button></div>
    </form>
    <div className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
      <label className="block text-sm font-semibold">{t("Search partners")}<input type="search" value={search} onChange={e => setSearch(e.target.value)} className="mt-2 w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" /></label>
      {loading && <p role="status">{t("Loading partners...")}</p>}{error && <p role="alert" className="text-error">{t(error)}</p>}{notice && <p role="status" className="text-green-800">{t(notice)}</p>}
      <div className="overflow-x-auto rounded-lg border border-outline-variant"><table className="w-full min-w-[420px] text-left text-sm"><thead className="bg-admin-primary text-white"><tr><th className="p-4">{t("Partner")}</th><th className="p-4">{t("Status")}</th><th className="p-4">{t("Actions")}</th></tr></thead><tbody>
      {visible.map(p => <tr key={p.id} className="border-t border-outline-variant"><td className="p-4 font-medium">{p.name}</td><td className="p-4">{p.archived ? t("Archived") : p.active ? t("Active") : t("Inactive")}</td><td className="p-4"><div className="flex flex-wrap gap-2"><button type="button" disabled={processing || p.archived} onClick={() => { setEditing(p); setName(p.name); setActive(p.active) }} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t("Edit")}</button><button type="button" disabled={processing || p.archived} onClick={() => archive(p)} className="rounded-lg border px-3 py-2 disabled:opacity-40">{t("Archive")}</button><button type="button" onClick={() => setSelectedPartner(p)} className="rounded-lg border px-3 py-2">{t("Commissions")}</button></div></td></tr>)}
      {!loading && visible.length === 0 && <tr><td colSpan={3} className="p-6 text-center">{t("No partners found.")}</td></tr>}</tbody></table></div>
    </div>
    {selectedPartner && <PartnerProgramPanel key={selectedPartner.id} partner={selectedPartner} onChange={refreshSummary} />}
  </section>
}
