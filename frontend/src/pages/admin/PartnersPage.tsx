import { useEffect, useState } from 'react'
import { request } from '../../features/booking/api'
import { listPartners, savePartner, archivePartner } from '../../features/booking/partnerAdminApi'
import type { Partner } from '../../features/booking/partnerAdminApi'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'

type CommissionRow = { booking_id: number; reference: string; status: string; trip_type: string; commission_per_leg: number | null; leg: string | null; amount: number | null; paid: number; balance: number; reversed_at: string | null }
const gbp = (value: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(value)
type PaymentRow = { id: number; booking_id: number; reference: string; leg: string; amount: number; paid_at: string }
type CommissionSummary = { outstanding: number; paid: number; credit: number }
const summaryUrl = `${import.meta.env.VITE_API_BASE_URL || ''}/admin/partners/commissions/summary`
const commissionUrl = (id: number) => `${import.meta.env.VITE_API_BASE_URL || ''}/admin/partners/${id}/commissions`

function CommissionPanel({ partner, onChange }: { partner: Partner; onChange: () => void }) {
  const [payments, setPayments] = useState<PaymentRow[]>([])
  const [rows, setRows] = useState<CommissionRow[]>([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const { processing, run } = useAsyncAction()
  useEffect(() => {
    let live = true
    Promise.all([request<CommissionRow[]>(commissionUrl(partner.id), {}, true), request<PaymentRow[]>(commissionUrl(partner.id) + '/payments', {}, true)]).then(([data, history]) => { if (live) { setRows(data); setPayments(history) } }).catch(() => { if (live) setError('Unable to load commissions.') }).finally(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [partner.id])
  function settle(row: CommissionRow, leg: string, action: 'earn' | 'pay' | 'reverse') {
    let amount = 0
    if (action === 'pay') {
      const input = window.prompt('Payment amount in GBP', String(row.balance))
      if (input === null) return
      amount = Number(input)
      if (!Number.isFinite(amount) || amount <= 0 || amount > row.balance || !/^\d+(\.\d{1,2})?$/.test(input)) { setError('Enter a valid payment amount.'); return }
    }
    if (!window.confirm(action === 'earn' ? 'Confirm this transfer leg is completed and customer payment received?' : action === 'pay' ? 'Confirm the partner payment has been made?' : 'Reverse this commission? Existing payments remain in history.')) return
    void run(async () => {
      setError('')
      try {
        await request(`${commissionUrl(partner.id)}/${row.booking_id}/${action}`, { method: 'POST', body: JSON.stringify({ leg, ...(action === 'pay' ? { amount, requestKey: crypto.randomUUID() } : {}) }) }, true)
        onChange()
        const [data, history] = await Promise.all([request<CommissionRow[]>(commissionUrl(partner.id), {}, true), request<PaymentRow[]>(commissionUrl(partner.id) + '/payments', {}, true)])
        setRows(data); setPayments(history)
      } catch { setError('Unable to confirm change. Refresh and verify the ledger before retrying.') }
    })
  }
  const owed = rows.reduce((sum, row) => sum + Math.max(0, Number(row.balance)), 0)
  const paid = rows.reduce((sum, row) => sum + Number(row.paid), 0)
  const credit = rows.reduce((sum, row) => sum + Math.max(0, -Number(row.balance)), 0)
  return <div className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
    <h2 className="font-bold">Commissions · {partner.name}</h2>
    {loading ? <p role="status">Loading commissions...</p> : <div className="grid gap-3 sm:grid-cols-3"><p>Outstanding: <strong>{gbp(owed)}</strong></p><p>Paid: <strong>{gbp(paid)}</strong></p><p>Overpayment credit: <strong>{gbp(credit)}</strong></p></div>}
    {error && <p role="alert" className="text-error">{error}</p>}
    <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead><tr>{['Booking','Status','Leg','Commission','Paid','Balance','Actions'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>
    {rows.map(row => <tr key={row.booking_id + ':' + (row.leg || 'pending')} className="border-t border-outline-variant"><td className="p-3">{row.reference || row.booking_id}</td><td className="p-3">{row.status}</td><td className="p-3">{row.leg || 'Pending'}</td><td className="p-3">{row.commission_per_leg === null ? 'Unavailable' : gbp(Number(row.amount ?? row.commission_per_leg))}</td><td className="p-3">{gbp(Number(row.paid))}</td><td className="p-3">{gbp(Number(row.balance))}</td><td className="p-3 space-x-2">{row.commission_per_leg !== null && !row.leg && row.status !== 'CANCELLED' && <button disabled={processing} onClick={() => settle(row, 'outbound', 'earn')}>Confirm outbound</button>}{row.trip_type === 'round-trip' && row.status !== 'CANCELLED' && row.commission_per_leg !== null && !rows.some(r => r.booking_id === row.booking_id && r.leg === 'return') && <button disabled={processing} onClick={() => settle(row, 'return', 'earn')}>Confirm return</button>}{row.leg && !row.reversed_at && <><button disabled={processing || row.balance <= 0} onClick={() => settle(row, row.leg!, 'pay')}>Record payment</button><button disabled={processing} onClick={() => settle(row, row.leg!, 'reverse')}>Reverse</button></>}</td></tr>)}
    </tbody></table></div>
    <h3 className="font-semibold">Payment history</h3>
    <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead><tr>{['Booking','Leg','Amount','Date'].map(h => <th key={h} className="p-3">{h}</th>)}</tr></thead><tbody>{payments.map(p => <tr key={p.id} className="border-t border-outline-variant"><td className="p-3">{p.reference || p.booking_id}</td><td className="p-3">{p.leg}</td><td className="p-3">{gbp(Number(p.amount))}</td><td className="p-3">{new Date(p.paid_at).toLocaleString('en-GB', { timeZone: 'Europe/Istanbul' })}</td></tr>)}</tbody></table>{!loading && payments.length === 0 && <p>No payments recorded.</p>}</div>
  </div>
}

export function PartnersPage() {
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
    if (!window.confirm('Archive this partner? Historical records will be retained.')) return
    void run(async () => {
      setError(''); setNotice('')
      try { await archivePartner(partner); setPartners(await listPartners()); reset(); setNotice('Partner archived.') }
      catch { setError('Unable to confirm archival. Refresh before retrying.') }
    })
  }
  const visible = partners.filter(p => p.name.toLowerCase().includes(search.trim().toLowerCase()))
  return <section className="min-w-0 space-y-6 p-4 sm:p-6 lg:p-8">
    <div><p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">Partner management</p><h1 className="font-title-lg text-title-lg text-on-surface">Partners</h1><p className="mt-2 text-sm text-on-surface-variant">Manage referral partners and retain their historical records.</p></div>
    <div className="grid gap-4 sm:grid-cols-2"><div className="glass-card rounded-xl p-5">Total partners<p className="mt-2 text-3xl font-bold text-admin-primary">{partners.length}</p></div><div className="glass-card rounded-xl p-5">Active partners<p className="mt-2 text-3xl font-bold text-admin-primary">{partners.filter(p => p.active && !p.archived).length}</p></div></div>
    <div className="grid gap-4 sm:grid-cols-3">{([["Outstanding commission", summary?.outstanding], ["Total paid", summary?.paid], ["Overpayment credit", summary?.credit]] as const).map(([label, value]) => <div key={label} className="glass-card rounded-xl p-5">{label}<p className="mt-2 text-2xl font-bold">{value === undefined ? 'Unavailable' : gbp(Number(value))}</p></div>)}</div>
    <form onSubmit={submit} className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
      <h2 className="font-bold">{editing ? 'Edit partner' : 'Add partner'}</h2>
      <label className="block space-y-2 text-sm font-semibold">Partner name<input required maxLength={255} value={name} onChange={e => setName(e.target.value)} disabled={processing} className="w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" /></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={active} onChange={e => setActive(e.target.checked)} disabled={processing} />Active</label>
      <div className="flex flex-wrap gap-3"><ProcessingButton type="submit" processing={processing} processingLabel="Saving..." className="rounded-lg bg-admin-primary px-4 py-2 text-white">Save partner</ProcessingButton><button type="button" disabled={processing} onClick={reset} className="rounded-lg border px-4 py-2">Clear</button></div>
    </form>
    <div className="glass-card space-y-4 rounded-xl p-4 sm:p-6">
      <label className="block text-sm font-semibold">Search partners<input type="search" value={search} onChange={e => setSearch(e.target.value)} className="mt-2 w-full rounded-lg border border-outline-variant bg-white px-4 py-3 text-base font-normal" /></label>
      {loading && <p role="status">Loading partners...</p>}{error && <p role="alert" className="text-error">{error}</p>}{notice && <p role="status" className="text-green-800">{notice}</p>}
      <div className="overflow-x-auto rounded-lg border border-outline-variant"><table className="w-full min-w-[420px] text-left text-sm"><thead className="bg-admin-primary text-white"><tr><th className="p-4">Partner</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead><tbody>
      {visible.map(p => <tr key={p.id} className="border-t border-outline-variant"><td className="p-4 font-medium">{p.name}</td><td className="p-4">{p.archived ? 'Archived' : p.active ? 'Active' : 'Inactive'}</td><td className="p-4"><div className="flex flex-wrap gap-2"><button type="button" disabled={processing || p.archived} onClick={() => { setEditing(p); setName(p.name); setActive(p.active) }} className="rounded-lg border px-3 py-2 disabled:opacity-40">Edit</button><button type="button" disabled={processing || p.archived} onClick={() => archive(p)} className="rounded-lg border px-3 py-2 disabled:opacity-40">Archive</button><button type="button" onClick={() => setSelectedPartner(p)} className="rounded-lg border px-3 py-2">Commissions</button></div></td></tr>)}
      {!loading && visible.length === 0 && <tr><td colSpan={3} className="p-6 text-center">No partners found.</td></tr>}</tbody></table></div>
    </div>
    {selectedPartner && <CommissionPanel key={selectedPartner.id} partner={selectedPartner} onChange={refreshSummary} />}
  </section>
}
