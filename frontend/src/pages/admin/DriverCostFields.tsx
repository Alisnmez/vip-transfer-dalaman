import { useState } from 'react'
import { asPence, readCost, type DriverCost } from '../../features/booking/driverReceipts'
import { formatCurrency } from '../../features/booking/formatters'
import { useAdminCopy } from '../../shared/localization/adminCopy'
import { useLanguage } from '../../shared/localization/language'

const field = 'mt-1 block w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base font-normal text-slate-900'

export function DriverCostFields({ cost, fare, returning = false }: {
  cost?: DriverCost | null; fare: number | null; returning?: boolean
}) {
  const t = useAdminCopy()
  const { language } = useLanguage()
  const [currency, setCurrency] = useState<string>(cost?.currency ?? 'GBP')
  const [fee, setFee] = useState(cost ? (cost.minor / 100).toFixed(2) : '')
  const [rate, setRate] = useState(cost?.tryPerGbp ?? '')
  const entered = readCost(fee, currency, rate)
  const money = (pence: number) => formatCurrency(pence / 100, 'GBP', language === 'tr' ? 'tr' : 'en')
  return (
    <fieldset className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:col-span-2">
      <legend className="px-1 text-sm font-bold text-admin-primary">{t("Agreed driver fee")}</legend>
      <div className="grid gap-3 text-sm font-medium sm:grid-cols-3">
        <label className="min-w-0">{t("Fee for this journey")}
          <input name="driverFee" className={field} inputMode="decimal" placeholder="0.00"
            value={fee} onChange={event => setFee(event.target.value)} />
        </label>
        <label className="min-w-0">{t("Fee currency")}
          <select name="driverCurrency" className={field} value={currency} onChange={event => setCurrency(event.target.value)}>
            <option value="GBP">GBP (£)</option><option value="TRY">TL (₺)</option>
          </select>
        </label>
        {currency === 'TRY' && <label className="min-w-0">{t("TL per £1")}
          <input name="driverRate" className={field} inputMode="decimal" value={rate}
            onChange={event => setRate(event.target.value)} />
        </label>}
      </div>
      {returning && <p className="mt-2 text-xs text-slate-600">{t("The return fare is split equally across both journeys. Any odd penny goes to the outbound journey.")}</p>}
      <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums text-slate-700" aria-live="polite">
        {fare != null && <span>{t("Journey fare")} <b>{money(fare)}</b></span>}
        {entered && <span>{t("Driver cost")} <b>{money(asPence(entered))}</b></span>}
        {entered && fare != null && <span className={fare < asPence(entered) ? 'text-rose-800' : 'text-teal-800'}>
          {t("Transfer margin")} <b>{money(fare - asPence(entered))}</b>
        </span>}
        {!entered && (fee || rate) && <span className="text-amber-900">{t("Check the fee and enter a positive exchange rate for TL.")}</span>}
      </p>
    </fieldset>
  )
}
