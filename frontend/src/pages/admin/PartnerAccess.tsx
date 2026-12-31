import { useEffect, useRef, useState } from 'react'
import { request } from '../../features/booking/api'
import type { Partner } from '../../features/booking/partnerAdminApi'
import { useAdminCopy } from '../../shared/localization/adminCopy'

export function PartnerAccess({ partner }: { partner: Partner }) {
  const t = useAdminCopy()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<'failed' | 'revoked' | null>(null)
  const details = useRef<HTMLDetailsElement>(null)
  const generation = useRef(0)
  useEffect(() => {
    const hide = () => {
      generation.current++
      setKey('')
    }
    window.addEventListener('pagehide', hide)
    return () => {
      generation.current++
      window.removeEventListener('pagehide', hide)
    }
  }, [])
  useEffect(() => {
    if (!key) return
    const timer = window.setTimeout(() => setKey(''), 60000)
    return () => window.clearTimeout(timer)
  }, [key])

  async function change(action: 'ISSUE' | 'REVOKE') {
    const message = action === 'ISSUE'
      ? t("Generate a new key? This invalidates the previous key.")
      : t("Revoke access to the partner account?")
    if (busy || !window.confirm(partner.name + '\n' + message)) return
    const current = ++generation.current
    setBusy(true)
    setKey('')
    setNotice(null)
    try {
      const url = (import.meta.env.VITE_API_BASE_URL || '') + '/admin/partner-program/' + partner.id + '/access'
      const result = await request<{ key: string | null }>(url, {
        method: 'POST', cache: 'no-store', redirect: 'error', body: JSON.stringify({ action }),
      }, true)
      if (current !== generation.current || !details.current?.open) return
      if (action === 'REVOKE' && result.key === null) setNotice('revoked')
      else if (action === 'ISSUE' && result.key && /^DW-[A-Za-z0-9_-]{43}$/.test(result.key)) setKey(result.key)
      else setNotice('failed')
    } catch { if (current === generation.current && details.current?.open) setNotice('failed') }
    finally { setBusy(false) }
  }
  const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary'
  const button = 'min-h-11 rounded-xl border border-outline-variant px-4 py-3 text-sm font-semibold disabled:opacity-60 ' + focus
  return <details ref={details} className="rounded-2xl border border-outline bg-white p-5 text-slate-900 shadow-sm" onToggle={e => {
    if (!e.currentTarget.open) {
      generation.current++
      setKey('')
    }
  }}>
    <summary className={'cursor-pointer rounded font-bold text-admin-primary ' + focus} onClick={() => {
      if (details.current?.open) {
        generation.current++
        setKey('')
      }
    }}>{t("Partner portal access")}</summary>
    <p className="my-4 break-all rounded-xl bg-surface p-3 text-sm font-medium text-slate-700">{window.location.origin}/partners/account</p>
    <div className="grid gap-3 sm:flex sm:flex-wrap" aria-busy={busy}>
      <button type="button" className={button + ' bg-admin-primary text-white hover:bg-primary'} disabled={busy} onClick={() => void change('ISSUE')}>{t("Generate new key")}</button>
      <button type="button" className={button + ' bg-white text-admin-primary hover:bg-surface'} disabled={busy} onClick={() => void change('REVOKE')}>{t("Revoke access")}</button>
    </div>
    {key && <div className="mt-4 space-y-3 rounded-xl border border-secondary/30 bg-secondary-container/20 p-4">
      <p className="text-sm leading-6 text-slate-800">{t("Share securely with this partner only. The key is hidden after 60 seconds.")}</p>
      <code className="block select-all break-all rounded-lg border border-outline bg-white p-3 text-sm text-admin-primary">{key}</code>
      <button type="button" className={button + ' bg-white text-admin-primary'} onClick={() => setKey('')}>{t("Hide key")}</button>
    </div>}
    {notice === 'failed' && <p role="alert" className="mt-4 rounded-xl border border-outline bg-surface p-3 text-sm font-medium">{t("Change not confirmed. Do not share a key.")}</p>}
    {notice === 'revoked' && <p role="status" className="mt-4 rounded-xl bg-secondary-container/20 p-3 text-sm font-medium text-on-secondary-fixed-variant">{t("Portal access revoked.")}</p>}
  </details>
}
