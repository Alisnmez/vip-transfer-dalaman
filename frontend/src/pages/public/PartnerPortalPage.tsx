import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { PublicNavbar } from './PublicNavbar'
import { request } from '../../features/booking/api'
import { BookingApiError } from '../../features/booking/api/errors'
import { useLanguage } from '../../shared/localization/language'
import { partnerText } from '../../shared/localization/partnerPortal'

type Referral = {
  status: string
  state: 'EARNED' | 'PENDING' | 'INELIGIBLE' | 'LEGACY'
  booked_at: string | null
  passenger_count: number | null
  code: string | null
  amount: number
}
type Statement = {
  name: string
  totals: { earned: number; pending: number; paid: number; bonus: number; outstanding: number; credit: number }
  referrals: Referral[]
  payments: { payment_month: string; paid_at: string; amount: number }[]
  codes: { code: string; active: boolean; starts_at: string | null; ends_at: string | null }[]
  bonuses: { name: string; threshold: number; amount: number; earned_at: string }[]
}

const panel = 'min-w-0 rounded-2xl border border-outline bg-white p-5 shadow-sm sm:p-6'
const focus = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary'
const button = 'rounded-xl bg-primary px-5 py-3 font-bold text-white transition-colors hover:bg-on-primary-fixed-variant disabled:opacity-60 ' + focus
const endpoint = (import.meta.env.VITE_API_BASE_URL || '') + '/partner-portal/statement'

// Visual sample for the isolated Railway environment. Never submit a key or fetch a statement.
const previewStatement: Statement = {
  name: 'DEMO · Villa Mavi',
  totals: { earned: 6, bonus: 0, pending: 1.5, paid: 3, outstanding: 3, credit: 0 },
  codes: [
    { code: 'DEMO-MAVI', active: true, starts_at: '2026-10-01', ends_at: null },
    { code: 'DEMO-SEA', active: false, starts_at: '2026-10-01', ends_at: '2026-11-30' },
  ],
  payments: [
    { payment_month: '2026-11-01', paid_at: '2026-12-03T11:00:00Z', amount: 1.5 },
    { payment_month: '2026-10-01', paid_at: '2026-11-04T11:00:00Z', amount: 1.5 },
  ],
  bonuses: [],
  referrals: [
    { status: 'CONFIRMED', state: 'PENDING', booked_at: '2026-12-23', passenger_count: 2, code: 'DEMO-MAVI', amount: 0 },
    { status: 'COMPLETED', state: 'EARNED', booked_at: '2026-12-16', passenger_count: 4, code: 'DEMO-MAVI', amount: 1.5 },
    { status: 'CANCELLED', state: 'INELIGIBLE', booked_at: '2026-12-11', passenger_count: 2, code: 'DEMO-MAVI', amount: 0 },
    { status: 'COMPLETED', state: 'EARNED', booked_at: '2026-12-08', passenger_count: 3, code: 'DEMO-MAVI', amount: 1.5 },
    { status: 'COMPLETED', state: 'EARNED', booked_at: '2026-11-13', passenger_count: 2, code: 'DEMO-SEA', amount: 1.5 },
    { status: 'COMPLETED', state: 'EARNED', booked_at: '2026-10-20', passenger_count: 1, code: 'DEMO-SEA', amount: 1.5 },
  ],
}

export function PartnerPortalPage() {
  const { language } = useLanguage()
  const t = partnerText(language)
  const preview = window.location.origin === 'https://dw-test-web-test.up.railway.app'
    && new URLSearchParams(window.location.search).get('preview') === 'demo'
  const [data, setData] = useState<Statement | null>(null)
  const [issue, setIssue] = useState<'invalid' | 'retry' | 'expired' | null>(null)
  const [busy, setBusy] = useState(false)
  const generation = useRef(0)
  useEffect(() => {
    const clear = () => {
      generation.current++
      setData(null)
      setBusy(false)
      setIssue('expired')
    }
    const timer = data ? window.setTimeout(clear, 600000) : undefined
    window.addEventListener('pagehide', clear)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('pagehide', clear)
    }
  }, [data])

  async function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const key = String(new FormData(event.currentTarget).get('access') || '').trim()
    event.currentTarget.reset()
    const current = ++generation.current
    setBusy(true)
    setIssue(null)
    try {
      const result = await request<Statement>(endpoint, {
        method: 'POST', cache: 'no-store', redirect: 'error', body: JSON.stringify({ key }),
      })
      if (!result?.totals || !Array.isArray(result.referrals)) throw new Error()
      if (current === generation.current) setData(result)
    } catch (error) {
      if (current === generation.current) setIssue(error instanceof BookingApiError && error.status === 401 ? 'invalid' : 'retry')
    } finally {
      if (current === generation.current) setBusy(false)
    }
  }

  return <>
    <PublicNavbar />
    <main className="min-h-screen bg-slate-50 px-4 pb-20 pt-32 text-slate-900">
      {preview ? <>
        <p className="mx-auto mb-4 max-w-6xl rounded-xl border border-secondary/20 bg-secondary-container/20 p-4 text-sm font-semibold text-on-secondary-fixed-variant">
          {{ tr: 'Örnek hesap · Tüm tutarlar ve kayıtlar temsilidir.', en: 'Sample account · All amounts and records are fictional.',
            de: 'Beispielkonto · Alle Beträge und Einträge sind fiktiv.', ru: 'Демо-счёт · Все суммы и записи вымышлены.', lt: "Pavyzdinė paskyra · Visos sumos ir įrašai išgalvoti." }[language]}
        </p>
        <StatementView data={previewStatement} close={() => window.location.replace(window.location.pathname)} />
      </> : data ? <StatementView data={data} close={() => { setData(null); setIssue(null) }} /> :
        <form method="post" className={panel + ' mx-auto max-w-md space-y-6 border-t-4 border-t-secondary p-6 sm:p-8'} onSubmit={e => void signIn(e)}>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight text-primary">{t('login')}</h1>
            <p className="text-sm leading-6 text-slate-700">{t('intro')}</p>
          </div>
          <label className="block font-semibold">{t('key')}
            <input name="access" type="password" autoComplete="off" autoCapitalize="none" spellCheck={false}
              required maxLength={64} disabled={busy} className={"mt-2 block w-full rounded-xl border border-slate-400 bg-surface px-4 py-3 text-slate-900 focus:border-secondary focus:ring-secondary " + focus} />
          </label>
          {issue && <p role="alert" className="rounded-xl border border-outline bg-surface p-3 text-sm font-medium leading-6 text-slate-900">{t(issue)}</p>}
          <button type="submit" className={button + ' w-full'} aria-busy={busy} disabled={busy}>{t('view')}</button>
        </form>}
    </main>
  </>
}

function StatementView({ data, close }: { data: Statement; close: () => void }) {
  const { language } = useLanguage()
  const t = partnerText(language)
  const [limit, setLimit] = useState(20)
  const locale = language === 'en' ? 'en-GB' : language
  const currency = new Intl.NumberFormat(locale, { style: 'currency', currency: 'GBP' })
  const day = new Intl.DateTimeFormat(locale, { timeZone: 'Europe/London', dateStyle: 'medium' })
  const period = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const date = (value: string | null) => value ? day.format(new Date(value)) : '—'
  const { totals, referrals, codes, payments, bonuses } = data
  const byCode = new Map<string, number>()
  for (const referral of referrals) {
    if (referral.code) byCode.set(referral.code, (byCode.get(referral.code) ?? 0) + 1)
  }
  const completed = referrals.filter(x => x.status === 'COMPLETED')
  const passengers = completed.some(x => x.passenger_count == null) ? '—'
    : completed.reduce((n, x) => n + (x.passenger_count ?? 0), 0)
  const empty = <p className="mt-3 text-slate-600">{t('empty')}</p>
  const headlineMetrics = [
    [t('unpaid'), currency.format(totals.outstanding)],
    [t('total'), currency.format(totals.earned + totals.bonus)],
    [t('paid'), currency.format(totals.paid)],
    [t('pending'), currency.format(totals.pending)],
  ]
  const detailMetrics = [
    [t('earned'), currency.format(totals.earned)], [t('bonuses'), currency.format(totals.bonus)],
    [t('bookings'), referrals.length], [t('completed'), completed.length],
    [t('passengers'), passengers], [t('cancelled'), referrals.filter(r => r.status === 'CANCELLED').length],
  ]
  if (totals.credit > 0) detailMetrics.push([t('credit'), currency.format(totals.credit)])
  const heading = 'text-xl font-bold tracking-tight text-primary'
  const pill = (accent: boolean) => 'inline-flex max-w-full items-center rounded-full px-3 py-1 text-xs font-semibold ' +
    (accent ? 'bg-secondary-container/30 text-on-secondary-fixed-variant' : 'bg-slate-100 text-slate-700')
  return <div className="mx-auto max-w-6xl space-y-5 [overflow-wrap:anywhere]">
    <header className={panel + ' flex flex-wrap items-center justify-between gap-5 border-t-4 border-t-secondary'}>
      <div className="min-w-0 basis-full sm:flex-1">
        <p className="text-sm font-semibold text-on-secondary-fixed-variant">{t('title')}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-primary sm:text-3xl">{data.name}</h1>
        <p className="mt-2 text-sm leading-6 text-slate-700">{t('note')}</p>
      </div>
      <button type="button" className={'w-full rounded-xl border border-outline-variant bg-white px-5 py-3 font-semibold text-primary hover:bg-surface sm:w-auto ' + focus} onClick={close}>{t('logout')}</button>
    </header>
    <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" data-testid="partner-balance">
      {headlineMetrics.map(([label, value], i) => <div key={label} className={i === 0 ? panel.replace('border-outline bg-white', 'border-secondary/30 bg-secondary-container/20') : panel}>
        <dt className="text-sm font-medium text-slate-700">{label}</dt>
        <dd className={'mt-2 font-bold tracking-tight tabular-nums text-primary ' + (i === 0 ? 'text-3xl' : 'text-2xl')}>{value}</dd>
      </div>)}
    </dl>
    <div className={panel}>
      <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6" data-testid="partner-details">
        {detailMetrics.map(([label, value]) => <div key={label} className="min-w-0 rounded-xl bg-surface p-3">
          <dt className="text-sm font-medium leading-5 text-slate-700">{label}</dt>
          <dd className="mt-2 text-xl font-bold tabular-nums text-primary">{value}</dd>
        </div>)}
      </dl>
      <p className="mt-4 text-sm leading-6 text-slate-700">{t('summary')}</p>
    </div>
    <div className="grid gap-5 lg:grid-cols-2">
      <section className={panel}><h2 className={heading}>{t('codes')}</h2>
        {!codes.length && empty}
        {codes.map(o => <div className="mt-4 border-t border-slate-200 pt-3" key={o.code}>
          <div className="flex flex-wrap justify-between gap-2"><strong className="text-on-secondary-fixed-variant">{o.code}</strong>
            <span className={pill(o.active)}>{o.active ? t('active') : t('inactive')}</span></div>
          <p className="text-sm text-slate-700">{t('bookings')} · {byCode.get(o.code) ?? 0}</p>
          {(o.starts_at || o.ends_at) && <p className="text-sm text-slate-700">{date(o.starts_at)} – {date(o.ends_at)}</p>}
        </div>)}
      </section>
      <section className={panel}><h2 className={heading}>{t('payments')}</h2>
        {!payments.length && empty}
        {payments.map((p, i) => <div key={i} className="mt-4 flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-3">
          <div><p>{t('date')} · {date(p.paid_at)}</p>
            <p className="text-sm text-slate-700">{t('month')} · {period.format(new Date(p.payment_month))}</p></div>
          <strong className="tabular-nums text-primary">{currency.format(p.amount)}</strong>
        </div>)}
      </section>
    </div>
    {bonuses.length > 0 && <section className={panel}><h2 className={heading}>{t('bonuses')}</h2>
      {bonuses.map((b, i) => <p key={i} className="mt-3">{b.name} · {b.threshold} · {date(b.earned_at)} · <strong>{currency.format(b.amount)}</strong></p>)}
    </section>}
    <section className={panel}><h2 className={heading}>{t('referrals')}</h2>
      {!referrals.length && empty}
      {referrals.slice(0, limit).map((r, i) => <dl key={i} className="mt-3 grid grid-cols-2 gap-3 rounded-xl border border-outline bg-surface p-4 sm:grid-cols-5">
        {[[t('date'), date(r.booked_at)], [t('code'), r.code ?? '—'], [t('passengers'), r.passenger_count ?? '—'],
          [t('status'), r.status === 'CANCELLED' ? t('cancelled') : t(r.state)], [t('amount'), currency.format(r.amount)]].map(([label, value]) =>
          <div key={label} className="min-w-0"><dt className="text-sm text-slate-700">{label}</dt><dd className={label === t('status') ? 'mt-1 ' + pill(r.state === 'EARNED' && r.status !== 'CANCELLED') : 'mt-1 font-semibold tabular-nums text-primary'}>{value}</dd></div>)}
      </dl>)}
      {referrals.length > limit && <button className={button + ' mt-5'} type="button" onClick={() => setLimit(n => n + 20)}>{t('showMore')}</button>}
    </section>
  </div>
}
