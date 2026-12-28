import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useState } from 'react'
import { request } from '../../features/booking/api'

type Report = {
  preview: { item: string; value: string }[]
  sections: { heading: string; fromInclusive: number; toExclusive: number }[]
  csv: string
  draft: { subject: string; body: string; html?: string }
}

const field = 'mt-1 block w-full min-w-0 rounded-lg border border-outline-variant bg-white px-3 py-2'

function download(text: string, type: string, filename: string) {
  const url = URL.createObjectURL(new Blob([text], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  // Keep the object URL valid until the browser has started the local download.
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function Partner2027PreviewPanel({ previewUrl }: { previewUrl: string }) {
  const t = useAdminCopy()
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [report, setReport] = useState<Report | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  function submitRange(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return
    setReport(null)
    setError('')
    const lastDay = Date.parse(to + 'T00:00:00Z')
    if (!from || !Number.isFinite(lastDay) || from > to) {
      setError('The last day must be on or after the first day.')
      return
    }
    // The form includes both selected UTC dates. The server still uses its exclusive end boundary.
    void load(new URLSearchParams({ from: from + 'T00:00:00Z', to: new Date(lastDay + 86_400_000).toISOString().replace('.000Z', 'Z') }))
  }

  async function load(bounds: URLSearchParams) {
    if (loading) return
    setReport(null)
    setError('')
    setLoading(true)
    try {
      setReport(await request<Report>(`${previewUrl}?${bounds}`, { cache: 'no-store' }, true))
    } catch {
      setError('Could not load this preview. Check the completed date range and try again.')
    } finally {
      setLoading(false)
    }
  }

  const emailHtml = report?.draft.html
  return <section aria-label={t("2027 partner report preview")} className="min-w-0 space-y-3 rounded-xl border border-outline-variant bg-slate-50 p-4">
    <h3 className="text-lg font-bold">{t("2027 partner report preview")}</h3>
    <p className="text-sm">{t("Preview the last completed Monday to Sunday in UK time, or choose a custom date range. This TEST preview does not send email or plan a payment.")}</p>
    <button type="button" disabled={loading} className="rounded-lg border px-3 py-2 disabled:opacity-50"
      onClick={() => { void load(new URLSearchParams({ period: 'previous-uk-week' })) }}>{t("Preview previous UK week")}</button>
    <p className="text-sm">{t("Custom date ranges use UTC and include both selected days.")}</p>
    <form onSubmit={submitRange} className="grid gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm font-semibold">{t("First day in the report")}<input required type="date" disabled={loading} value={from} className={field}
        onChange={event => { setFrom(event.target.value); setReport(null); setError('') }} /></label>
      <label className="min-w-0 text-sm font-semibold">{t("Last day in the report")}<input required type="date" disabled={loading} value={to} className={field}
        onChange={event => { setTo(event.target.value); setReport(null); setError('') }} /></label>
      <button type="submit" disabled={loading} className="self-end rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">
        {loading ? t("Loading preview…") : t("Preview 2027 report")}
      </button>
    </form>
    {error && <p role="alert" className="text-error">{t(error)}</p>}
    {report && <>
      {emailHtml && <details>
        <summary className="font-semibold">{t("View email draft")}</summary>
        <iframe title={t("Weekly partner email draft")} srcDoc={emailHtml} sandbox=""
          className="mt-2 h-[38rem] w-full rounded-lg border border-outline-variant bg-white" />
      </details>}
      {report.sections.map(section => <section key={section.heading} aria-label={section.heading} className="space-y-2">
        <h4 className="font-semibold">{section.heading}</h4>
        {section.heading === 'Payout information' && <p className="text-sm">{t("A possible payment has not been planned or paid.")}</p>}
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {report.preview.slice(section.fromInclusive, section.toExclusive).map((row, index) => <div key={`${section.fromInclusive + index}-${row.item}`} className="min-w-0 break-words rounded-lg bg-white p-2 text-sm"><dt>{row.item}</dt><dd className="font-semibold">{row.value}</dd></div>)}
        </dl>
      </section>)}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="rounded-lg border px-3 py-2" onClick={() => download(report.csv, 'text/csv;charset=utf-8', 'dalamanway-partner-preview.csv')}>{t("Download preview CSV")}</button>
        <button type="button" className="rounded-lg border px-3 py-2" onClick={() => download(report.draft.body, 'text/plain;charset=utf-8', 'dalamanway-partner-draft.txt')}>{t("Download report draft")}</button>
        {emailHtml && <button type="button" className="rounded-lg border px-3 py-2"
          onClick={() => download(emailHtml, 'text/html;charset=utf-8', 'dalamanway-partner-email.html')}>{t("Download email draft")}</button>}
      </div>
    </>}
  </section>
}
