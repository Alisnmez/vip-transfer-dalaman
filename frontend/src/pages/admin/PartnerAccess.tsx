import { useEffect, useState } from 'react'
import { request } from '../../features/booking/api'
import type { Partner } from '../../features/booking/partnerAdminApi'
import { useAdminCopy } from '../../shared/localization/adminCopy'

export function PartnerAccess({ partner }: { partner: Partner }) {
  const t = useAdminCopy()
  const [key, setKey] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<'failed' | 'revoked' | null>(null)
  useEffect(() => {
    if (!key) return
    const hide = () => setKey('')
    const timer = window.setTimeout(hide, 60000)
    window.addEventListener('pagehide', hide)
    return () => { window.clearTimeout(timer); window.removeEventListener('pagehide', hide) }
  }, [key])

  async function change(action: 'ISSUE' | 'REVOKE') {
    const message = action === 'ISSUE'
      ? t("Generate a new key? This invalidates the previous key.")
      : t("Revoke access to the partner account?")
    if (busy || !window.confirm(partner.name + '\n' + message)) return
    setBusy(true)
    setKey('')
    setNotice(null)
    try {
      const url = (import.meta.env.VITE_API_BASE_URL || '') + '/admin/partner-program/' + partner.id + '/access'
      const result = await request<{ key: string | null }>(url, {
        method: 'POST', cache: 'no-store', body: JSON.stringify({ action }),
      }, true)
      if (action === 'REVOKE' && result.key === null) setNotice('revoked')
      else if (action === 'ISSUE' && result.key && /^DW-[A-Za-z0-9_-]{43}$/.test(result.key)) setKey(result.key)
      else setNotice('failed')
    } catch { setNotice('failed') }
    finally { setBusy(false) }
  }
  const button = 'rounded-lg border border-slate-300 px-4 py-3 text-sm font-bold disabled:opacity-60'
  return <details className="rounded-xl border border-slate-200 bg-white p-4 text-slate-900" onToggle={e => { if (!e.currentTarget.open) setKey('') }}>
    <summary className="cursor-pointer font-bold">{t("Partner portal access")}</summary>
    <p className="my-3 break-all text-sm">{window.location.origin}/partners/account</p>
    <div className="flex flex-wrap gap-3">
      <button type="button" className={button + ' bg-admin-primary text-white'} disabled={busy} onClick={() => void change('ISSUE')}>{t("Generate new key")}</button>
      <button type="button" className={button} disabled={busy} onClick={() => void change('REVOKE')}>{t("Revoke access")}</button>
    </div>
    {key && <div className="mt-4 space-y-3">
      <p>{t("Share securely with this partner only. The key is hidden after 60 seconds.")}</p>
      <code className="block select-all break-all rounded-lg bg-slate-100 p-3">{key}</code>
      <button type="button" className={button} onClick={() => setKey('')}>{t("Hide key")}</button>
    </div>}
    {notice === 'failed' && <p role="alert">{t("Change not confirmed. Do not share a key.")}</p>}
    {notice === 'revoked' && <p role="status">{t("Portal access revoked.")}</p>}
  </details>
}
