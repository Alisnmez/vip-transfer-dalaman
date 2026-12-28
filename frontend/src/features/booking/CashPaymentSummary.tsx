import { Link } from 'react-router-dom'
import { useLanguage } from '../../shared/localization/language'
import { paymentCopy } from '../../shared/localization/paymentCopy'
import { convertGbpToEur, getRoundTripPaymentSplit, isValidCashFare } from './paymentTerms'

type CashPaymentSummaryProps = {
  amountGbp: number | null
  tripType: 'one-way' | 'round-trip'
  startsAtAirport?: boolean
  showEurTotal?: boolean
}

/** Display only: never writes a currency, payment choice or paid amount to a booking. */
export function CashPaymentSummary({
  amountGbp, tripType, startsAtAirport = true, showEurTotal = true,
}: CashPaymentSummaryProps) {
  const { language } = useLanguage()
  const text = paymentCopy[language]
  const validTotal = isValidCashFare(amountGbp)
  const split = tripType === 'round-trip' && validTotal
    ? getRoundTripPaymentSplit(amountGbp) : null
  const decimal = (amount: number) => language === 'tr' ? amount.toFixed(2).replace('.', ',') : amount.toFixed(2)
  const amounts = (gbp: number, eur: number) => `£${decimal(gbp)} ${text.or} €${decimal(eur)}`

  return (
    <div className="space-y-3 text-sm leading-6">
      {validTotal && amountGbp > 0 && <p className="font-semibold">{text.fixedFare}</p>}
      {showEurTotal && validTotal && <p className="font-semibold">{text.eurAlternative}: €{decimal(split ? split.totalEur : convertGbpToEur(amountGbp))}</p>}
      {validTotal && <p className="text-xs leading-5">{text.eurQuoteTerms}</p>}
      <p>{text.cashSummary}</p>
      {tripType === 'round-trip' && (
        <>
          <p>{startsAtAirport ? text.roundTripTerms : text.reverseTerms}</p>
          {split && (
            <div className="space-y-2 rounded-lg border border-current/20 p-3">
              <p><strong>{text.totalFare}:</strong> {amounts(split.totalGbp, split.totalEur)}</p>
              <p className="font-semibold">{text.paymentSchedule}</p>
              <dl className="space-y-1">
                {[
                  [startsAtAirport ? text.arrivalPayment : text.firstPayment, split.arrivalDayGbp, split.arrivalDayEur],
                  [startsAtAirport ? text.returnBalance : text.secondPayment, split.returnDayGbp, split.returnDayEur],
                ].map(([label, gbp, eur]) => (
                  <div key={String(label)} className="flex flex-wrap justify-between gap-x-3">
                    <dt>{label}</dt><dd className="font-medium">{amounts(Number(gbp), Number(eur))}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-xs leading-5">{text.splitRounding}</p>
            </div>
          )}
        </>
      )}
      <Link to={language === 'tr' ? '/tr/booking-policy' : '/booking-policy'} className="inline-block underline underline-offset-2">{text.policyLink}</Link>
    </div>
  )
}
