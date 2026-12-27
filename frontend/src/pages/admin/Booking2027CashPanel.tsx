import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useEffect, useState } from 'react'
import { confirmProgramme2027Cash, getProgramme2027Cash } from '../../features/booking/api'
import { useAsyncAction } from '../../hooks/useAsyncAction'

const gbp = (pence: number) => new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(pence / 100)
const moment = (value: string) => new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC',
}).format(new Date(value)) + ' UTC'
const observedLabels = {
  NOT_COLLECTED: 'No cash collected — recorded',
  PARTIAL: 'Partial cash recorded — not verified by DalamanWay',
  WITH_DRIVER: 'Cash with driver — not verified by DalamanWay',
} as const
const field = 'mt-1 block w-full min-w-0 rounded-lg border px-3 py-2'

export function Booking2027CashPanel({ id }: { id: number }) {
  const t = useAdminCopy()
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getProgramme2027Cash>>>()
  const [amount, setAmount] = useState('')
  const [receivedAt, setReceivedAt] = useState('')
  const [error, setError] = useState('')
  const { processing, run } = useAsyncAction()

  useEffect(() => {
    let current = true
    getProgramme2027Cash(id).then(value => {
      if (current) setStatus(value)
    }).catch(() => { if (current) setStatus(undefined) })
    return () => { current = false }
  }, [id])

  if (!status) return null
  const expected = status.expectedPence
  const confirmed = status.confirmation
  const observation = confirmed ? null : status.observation

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const parsed = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount.trim())
    const pence = parsed ? Number(parsed[1]) * 100 + Number((parsed[2] || '').padEnd(2, '0')) : NaN
    const receiptTime = new Date(receivedAt + 'Z')
    if (!Number.isSafeInteger(pence) || pence !== expected || !Number.isFinite(receiptTime.getTime())) {
      setError('Enter the full saved GBP fare received by DalamanWay and its actual receipt time.')
      return
    }
    void run(async () => {
      setError('')
      try {
        const confirmation = await confirmProgramme2027Cash(id, pence, receiptTime.toISOString())
        setStatus(previous => previous ? { ...previous, confirmation, observation: null } : previous)
      } catch {
        setError('Cash confirmation could not be verified. Reload the booking to check the recorded status before retrying.')
      }
    })
  }

  return <section aria-label={t("2027 DalamanWay cash confirmation")} className="mb-5 min-w-0 space-y-3 rounded-xl border border-outline-variant bg-white p-4">
    <h2 className="font-bold">{t("2027 DalamanWay cash confirmation")}</h2>
    <p className="text-sm">{t("Isolated TEST. This records customer cash only and does not send money or a notification.")}</p>
    <dl className="grid gap-3 text-sm sm:grid-cols-2">
      <div><dt>{t("Service status")}</dt><dd className="font-semibold">{t("Completed")}</dd></div>
      <div><dt>{t("Saved expected cash")}</dt><dd className="font-semibold">{gbp(expected)}</dd></div>
      <div><dt>{t("Customer cash")}</dt><dd className="font-semibold">{confirmed ? t("Paid — DalamanWay verified") : observation ? t(observedLabels[observation.state]) : t("No cash observation recorded")}</dd></div>
      <div><dt>{t("Partner earnings")}</dt><dd className="font-semibold">{confirmed
        ? confirmed.earnedPence == null ? t("Under review") : t("Earned [0]", gbp(confirmed.earnedPence))
        : t("No earnings recorded")}</dd></div>
      {observation && <>
        <div><dt>{t("Observed amount")}</dt><dd>{gbp(observation.observedPence)}</dd></div>
        <div><dt>{t("Cash observed at")}</dt><dd>{moment(observation.observedAt)}</dd></div>
        <div><dt>{t("Observation recorded at")}</dt><dd>{moment(observation.recordedAt)}</dd></div>
      </>}
      {confirmed && <>
        <div><dt>{t("Cash received at")}</dt><dd>{moment(confirmed.receivedAt)}</dd></div>
        <div><dt>{t("Verified at")}</dt><dd>{moment(confirmed.recordedAt)}</dd></div>
      </>}
    </dl>
    {!confirmed && <form onSubmit={submit} className="grid gap-3 sm:grid-cols-3">
      <label className="min-w-0 text-sm font-semibold">{t("GBP cash received by DalamanWay")}<input className={field}
        required inputMode="decimal" disabled={processing} value={amount} onChange={event => setAmount(event.target.value)} /></label>
      <label className="min-w-0 text-sm font-semibold">{t("Actual cash receipt time (UTC)")}<input className={field}
        required type="datetime-local" disabled={processing} value={receivedAt} onChange={event => setReceivedAt(event.target.value)} /></label>
      <button type="submit" disabled={processing} className="self-end rounded-lg bg-admin-primary px-4 py-2 text-white disabled:opacity-50">
        {processing ? t("Confirming cash…") : t("Confirm DalamanWay cash (Paid)")}
      </button>
    </form>}
    {error && <p role="alert" className="text-error">{t(error)}</p>}
  </section>
}
