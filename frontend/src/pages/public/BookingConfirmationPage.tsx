import { AnalyticsConsent } from '../../features/analytics/AnalyticsConsent'
import { useLanguage } from '../../shared/localization/language'
import { useBookingCopy } from '../../shared/localization/bookingCopy'
import { vehicleLabel } from '../../features/booking/bookingVehicles'
import { supportEmail } from '../../features/booking/support'
import { Link, useLocation, useOutletContext } from 'react-router-dom'
import { useEffect, useLayoutEffect, useState } from 'react'

import { BookingPolicyLinks } from './BookingPolicyLinks'
import { PublicNavbar } from './PublicNavbar'
import { trackBookingStage } from '../../features/analytics/analytics'
import { useAnalyticsConsent } from '../../features/analytics/useAnalyticsConsent'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { ProcessingButton } from '../../components/ProcessingButton'
import { PriceDisplay } from '../../components/PriceDisplay'
import { createBooking, request } from '../../features/booking/api'
import { bookingScheduleLabel, bookingStatus, bookingStatusMessage, formatCurrency } from '../../features/booking/formatters'
import { BookingApiError, bookingErrorMessage } from '../../features/booking/api/errors'
import { airportCode, airportNames, regionalBookingHost } from '../../features/booking/airportSelection'
import { campaignPricingChangeEvent, useTransferPrices } from '../../features/booking/useTransferPrices'
import { validateBookingDetails } from '../../features/booking/validateBookingDetails'
import type { TransferDetails, PassengerDetails } from '../../features/booking/validateBookingDetails'
import { bookingFlowId, markBookingFlowComplete, readReceiptFromStorages, saveReceiptToStorages } from '../../features/booking/receipt'
import type { BookingReceipt, ReceiptStorage } from '../../features/booking/receipt'

import { CashPaymentSummary } from '../../features/booking/CashPaymentSummary'

type FareQuote = { original: number; discount: number; total: number }

function validFareQuote(value: FareQuote): boolean {
  return !!value && [value.original, value.discount, value.total].every(Number.isFinite)
    && value.total > 0 && value.discount >= 0
    && Math.abs(value.original - value.discount - value.total) < 0.001
}

function couponQuoteError(error: unknown): string {
  if (error instanceof BookingApiError && (error.status === 400 || error.status === 422)) {
    if (error.message === 'Invalid coupon code.') return 'Invalid coupon code.'
    if (error.message === 'Coupon is unavailable for this transfer.' || error.message === 'Coupon is unavailable for this fare.' || error.message === 'Discount must leave a positive fare.') return 'Coupon is unavailable for this transfer.'
    return 'Could not apply this coupon. Check the code or remove it.'
  }
  return 'Could not apply this coupon. Please retry or remove it.'
}

function availableReceiptStorages(): ReceiptStorage[] {
  const storages: ReceiptStorage[] = []
  try { storages.push(sessionStorage) } catch { /* Storage may be disabled. */ }
  return storages
}

function readReceipt(flow: string | null): BookingReceipt | null {
  const saved = readReceiptFromStorages(availableReceiptStorages())
  return saved && (!saved.flowId || saved.flowId === flow) ? saved : null
}

function readSavedDetails<T>(key: string): T {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(key) || '{}')
    return value && typeof value === 'object' && !Array.isArray(value) ? value as T : {} as T
  } catch {
    return {} as T
  }
}


export function BookingConfirmationPage() {
  const t = useBookingCopy()
  const { language } = useLanguage()
  const fare = (amount: number) => language === 'tr' ? formatCurrency(amount, 'GBP', language) : '£' + amount.toFixed(2)
  const [detailsAccepted, setDetailsAccepted] = useState(false)
  const { processing, run } = useAsyncAction()
  const { processing: copyingReference, run: runCopy } = useAsyncAction()
  const [referenceCopied, setReferenceCopied] = useState(false)
  const flow = bookingFlowId(useLocation().state)
  const completedReceipt = useOutletContext<BookingReceipt | null>()
  const [receipt, setReceipt] = useState<BookingReceipt | null>(() => completedReceipt ?? readReceipt(flow))
  const [transfer] = useState<TransferDetails>(() => readSavedDetails<TransferDetails>('bookingTransferInfo'))
  const airport = airportCode(transfer.pickUpLocation) ?? airportCode(transfer.dropOffLocation) ?? 'DLM'
  const readOnly = airport !== 'DLM' && !regionalBookingHost(window.location.hostname)
  const { findPrice: findTransferPrice, loading: pricesLoading, error: pricesError, refresh: refreshPrices } = useTransferPrices(receipt === null, airport)

  useLayoutEffect(() => {
    if (receipt !== null) window.scrollTo(0, 0)
  }, [receipt])

  const [error, setError] = useState('')
  const [submissionUncertain, setSubmissionUncertain] = useState(false)

  const [passenger] = useState<PassengerDetails>(() => readSavedDetails<PassengerDetails>('bookingPassengerInfo'))
  const analyticsAllowed = useAnalyticsConsent()
  useEffect(() => {
    if (!analyticsAllowed || !flow || receipt || validateBookingDetails(transfer, passenger)) return
    trackBookingStage('booking_review_step', flow)
  }, [analyticsAllowed, flow, receipt, transfer, passenger])

  const display = (v: unknown) => v == null || v === '' ? t('Not provided') : String(v)
  const routeDestination = transfer.pickUpLocation === airportNames[airport] ? transfer.dropOffLocation : transfer.dropOffLocation === airportNames[airport] ? transfer.pickUpLocation : ''
  const catalogPrice = routeDestination && transfer.vehicleId && transfer.tripType ? findTransferPrice(routeDestination, transfer.vehicleId, transfer.tripType) : null
  const [coupon, setCoupon] = useState(() => (new URLSearchParams(window.location.search).get('coupon') || '').trim().toUpperCase())
  const [couponDraft, setCouponDraft] = useState(coupon)
  const [quote, setQuote] = useState<FareQuote | null>(null)
  const [baseQuote, setBaseQuote] = useState<FareQuote | null>(null)
  const missingQuoteDetails = !transfer.pickUpLocation || !transfer.dropOffLocation || !transfer.vehicleId || !transfer.tripType || !transfer.passengerCount || !transfer.pickUpDate || !transfer.pickUpTime
  const [quoteError, setQuoteError] = useState(missingQuoteDetails ? 'Required booking information is missing. Please return to the previous steps.' : '')
  const [quoteLoading, setQuoteLoading] = useState(!missingQuoteDetails)
  const [revision, setRevision] = useState(0)
  const couponPending = couponDraft !== coupon
  function refreshQuote(nextCoupon = coupon) {
    if (missingQuoteDetails) return
    setCoupon(nextCoupon)
    setQuote(null)
    setQuoteError('')
    setQuoteLoading(true)
    setDetailsAccepted(false)
    setRevision(value => value + 1)
  }
  useEffect(() => {
    if (receipt) return
    if (!transfer.pickUpLocation || !transfer.dropOffLocation || !transfer.vehicleId || !transfer.tripType || !transfer.passengerCount || !transfer.pickUpDate || !transfer.pickUpTime) return
    let live = true
    const params = new URLSearchParams({ pickup: transfer.pickUpLocation, destination: transfer.dropOffLocation, vehicle: transfer.vehicleId, trip: transfer.tripType, passengers: String(transfer.passengerCount), travelAt: transfer.pickUpDate + 'T' + transfer.pickUpTime + ':00' })
    const fetchQuote = async (code: string) => {
      params.set('coupon', code)
      const value = await request<FareQuote>(`${import.meta.env.VITE_API_BASE_URL || ''}/campaigns/quote?${params}`)
      if (!validFareQuote(value)) throw new Error('Invalid fare response.')
      return value
    }
    void (async () => {
      try {
        const base = await fetchQuote('')
        if (!live) return
        setBaseQuote(base)
        if (!coupon) { setQuote(base); return }
        try {
          const discounted = await fetchQuote(coupon)
          if (!live) return
          if (Math.abs(discounted.original - base.original) > 0.001 || discounted.total > base.total + 0.001) throw new Error('Fare changed during quote.')
          setQuote(discounted)
        } catch (err) {
          if (live) setQuoteError(couponQuoteError(err))
        }
      } catch (err) {
        if (live) { setBaseQuote(null); setQuoteError(bookingErrorMessage(err, 'create')) }
      } finally {
        if (live) setQuoteLoading(false)
      }
    })()
    return () => { live = false }
  }, [transfer, coupon, revision, receipt])
  useEffect(() => {
    if (receipt || submissionUncertain || processing || missingQuoteDetails) return
    const refresh = () => { setQuote(null); setBaseQuote(null); setQuoteError(''); setQuoteLoading(true); setDetailsAccepted(false); setRevision(value => value + 1) }
    window.addEventListener(campaignPricingChangeEvent, refresh)
    return () => window.removeEventListener(campaignPricingChangeEvent, refresh)
  }, [receipt, submissionUncertain, processing, missingQuoteDetails])
  const finalPrice = quote?.total ?? null
  const shownQuote = quote ?? baseQuote
  const couponSaving = quote && baseQuote && coupon ? Math.max(0, Math.round((baseQuote.total - quote.total) * 100) / 100) : 0
  const schedule = transfer.pickUpDate && transfer.pickUpTime ? transfer.pickUpDate + ' ' + transfer.pickUpTime : t("Not provided")
  const returnSchedule = transfer.returnDate && transfer.returnTime ? transfer.returnDate + ' ' + transfer.returnTime : t("Not provided")

  function handleConfirm() {
    if (readOnly || !detailsAccepted || receipt !== null || pricesLoading || pricesError || catalogPrice === null || !quote || quoteLoading || quoteError || couponPending) return
    void run(async () => {
    setError('')
    setSubmissionUncertain(false)
    try {
      const savedTransfer = sessionStorage.getItem('bookingTransferInfo')
      const savedPassenger = sessionStorage.getItem('bookingPassengerInfo')
      if (!savedTransfer || !savedPassenger) {
        setError('Your booking information is missing. Please start the booking again.')
        return
      }
      let transfer: unknown
      let passenger: unknown
      try {
        transfer = JSON.parse(savedTransfer)
        passenger = JSON.parse(savedPassenger)
      } catch {
        setError('Saved booking details are invalid. Please return to the previous steps and enter them again.')
        return
      }
      if (!transfer || typeof transfer !== 'object' || Array.isArray(transfer) ||
          !passenger || typeof passenger !== 'object' || Array.isArray(passenger)) {
        setError('Saved booking details are invalid. Please return to the previous steps.')
        return
      }
      const transferData = transfer as TransferDetails
      const passengerData = passenger as PassengerDetails
      const validationError = validateBookingDetails(transferData, passengerData)
      if (validationError) {
        setError(validationError)
        return
      }
      // TypeScript narrows optional draft fields before constructing the API request.
      if (!transferData.pickUpDate || !transferData.pickUpTime || !transferData.vehicleId ||
          !transferData.pickUpLocation || !transferData.dropOffLocation || !transferData.tripType ||
          transferData.passengerCount === undefined || !passengerData.customerName ||
          !passengerData.phoneNumber || !passengerData.email) {
        setError('Required booking information is missing. Please return to the previous steps.')
        return
      }
      trackBookingStage('booking_submit_attempted', flow)
      const booking = await createBooking({
        customerName: passengerData.customerName,
        passengerCount: transferData.passengerCount,
        pickUpLocation: transferData.pickUpLocation,
        dropOffLocation: transferData.dropOffLocation,
        transferDateTime: `${transferData.pickUpDate}T${transferData.pickUpTime}:00`,
        ...(transferData.tripType === 'round-trip' ? { returnDateTime: `${transferData.returnDate}T${transferData.returnTime}:00` } : {}),
        phoneNumber: passengerData.phoneNumber,
        email: passengerData.email,
        vehicleId: transferData.vehicleId,
        ...(transferData.flightNumber ? { flightNumber: transferData.flightNumber } : {}),
        ...(typeof transferData.luggageCount === 'number' ? { luggageCount: transferData.luggageCount } : {}),
        ...(typeof transferData.babySeatCount === 'number' ? { babySeatCount: transferData.babySeatCount } : {}),
        countryOfResidence: passengerData.countryOfResidence || '',
        transferAddress: passengerData.transferAddress || '',
        hotelName: passengerData.hotelName || '',
        specialRequests: passengerData.specialRequests || '',
        tripType: transferData.tripType,
        expectedPrice: quote.total,
        ...(coupon ? { couponCode: coupon } : {}),
      }).catch((err: unknown) => {
        // Only a definitive rejection of the create call counts. Transport failures may follow a save.
        if (err instanceof BookingApiError && !err.uncertain && err.status !== null && err.status >= 400 && err.status < 500) {
          trackBookingStage('booking_submit_failed', flow)
        }
        throw err
      })
      if (typeof booking.reference !== 'string' || !/^[A-Z0-9]{7}$/.test(booking.reference)) {
        setSubmissionUncertain(true)
        setError('Your booking request was received, but its reference could not be displayed. Please contact support; do not submit another booking.')
        return
      }
      const savedReceipt: BookingReceipt = {
        id: booking.id,
        reference: booking.reference,
        status: bookingStatus(booking.status),
        savedAt: Date.now(),
        ...(flow ? { flowId: flow } : {}),
        customerName: passengerData.customerName,
        pickUpLocation: transferData.pickUpLocation,
        dropOffLocation: transferData.dropOffLocation,
        schedule: `${transferData.pickUpDate} ${transferData.pickUpTime}`,
        ...(transferData.tripType === 'round-trip' ? { returnSchedule: `${transferData.returnDate} ${transferData.returnTime}` } : {}),
      }
      saveReceiptToStorages(savedReceipt, availableReceiptStorages())
      if (flow) markBookingFlowComplete(flow)
      setReceipt(savedReceipt)
      trackBookingStage('booking_request_submitted', flow, booking.price === quote.total ? booking.price : undefined)
      try {
        sessionStorage.removeItem('bookingTransferInfo')
        sessionStorage.removeItem('bookingPassengerInfo')
      } catch {
        // Booking succeeded; failure to clean up local drafts must not show an error.
      }
    } catch (err) {
      // The server rejects a stale fare before saving. Keep uncertain retries on the same payload.
      if (err instanceof BookingApiError && err.status === 409 && err.message === 'Fare has changed. Please confirm a new quote.') {
        refreshPrices()
        refreshQuote()
        setError('The fare has changed. Please review the updated price before confirming.')
        return
      }
      setSubmissionUncertain(err instanceof BookingApiError && err.uncertain)
      setError(bookingErrorMessage(err, 'create'))
    }
    })
  }

  return (
    <div className="bg-surface text-on-surface min-h-screen">
      <PublicNavbar />

      <main className="pt-32 pb-24 px-margin-page max-w-6xl mx-auto">
        <AnalyticsConsent booking />
        {receipt === null && pricesLoading && <p role="status">{t("Loading current prices...")}</p>}
        {receipt === null && pricesError && <div role="alert">{t(pricesError)} <button type="button" onClick={refreshPrices}>{t("Refresh prices")}</button></div>}
        {receipt !== null ? (
          <section role="status" className="mx-auto max-w-2xl rounded-2xl border border-green-200 bg-white p-4 sm:p-10 break-words text-center shadow-lg">
            <div className="mb-5 text-6xl text-green-600" aria-hidden="true">✓</div>
            <h1 className="text-3xl font-bold text-admin-primary mb-3">{t(receipt.status === 'CONFIRMED' ? "Your Transfer Booking Is Confirmed!" : "Your Booking Has Been Saved!")}</h1>
            <p className="mb-3 text-on-surface-variant">{t(bookingStatusMessage(receipt.status))}</p>
            <p className="mb-6 text-sm text-on-surface-variant">{t("Email delivery is separate from booking status. Please check your inbox and spam folder, and contact us if your booking email does not arrive.")}</p>
            <p className="text-4xl font-bold text-admin-primary mb-8">{receipt.reference}</p>
            <div className="mb-6 flex flex-wrap justify-center gap-3">
              <button
                className="rounded-lg border border-admin-primary px-5 py-2 font-semibold text-admin-primary hover:bg-slate-100"
                disabled={copyingReference}
                onClick={() => {
                  void runCopy(async () => {
                    setReferenceCopied(false)
                    setError('')
                    if (!navigator.clipboard?.writeText) {
                      setError('Automatic copy is unavailable. Please select the booking reference above.')
                      return
                    }
                    try {
                      await navigator.clipboard.writeText(receipt.reference)
                      setReferenceCopied(true)
                    } catch {
                      setError('Unable to copy automatically. Please select the booking reference above.')
                    }
                  })
                }}
                type="button"
              >
                {t("Copy Booking Reference")}
              </button>
              <a
                className="rounded-lg bg-admin-primary px-5 py-2 font-semibold text-white"
                href={`mailto:${supportEmail}?subject=${encodeURIComponent(language === 'tr' ? `Rezervasyon ${receipt.reference}` : `Booking ${receipt.reference}`)}&body=${encodeURIComponent(language === 'tr' ? `Merhaba,\n\n${receipt.reference} kodlu rezervasyonumla ilgili yardım rica ediyorum.\n\nTeşekkürler.` : `Hello, I am contacting you about booking ${receipt.reference}.\n\nPlease help with my booking.\n\nThank you.`)}`}
              >
                {t("Contact About This Booking")}
              </a>
              <Link className="rounded-lg border border-admin-primary px-5 py-2 font-semibold text-admin-primary"
                to="/booking/lookup">{t("Manage or Cancel Booking")}</Link>
            </div>
            <p className="mb-5 text-sm text-on-surface-variant">{t("Changes and cancellations are requests only. Your booking remains unchanged until the operator confirms.")}</p>
            <p aria-live="polite" className={referenceCopied ? 'mb-4 text-sm text-on-surface' : ''}>
              {referenceCopied ? t("Booking reference copied.") : ''}
            </p>
            {error && <p role="alert" className="mb-4 text-sm text-error">{t(error)}</p>}
            <div className="rounded-xl bg-slate-100 p-5 text-left space-y-2">
              <p><strong>{t("Passenger:")}</strong> {display(receipt.customerName)}</p>
              <p><strong>{t("Pickup:")}</strong> {t(display(receipt.pickUpLocation))}</p>
              <p><strong>{t("Destination:")}</strong> {t(display(receipt.dropOffLocation))}</p>
              {receipt.returnSchedule && <p><strong>{t("Return:")}</strong> {bookingScheduleLabel(receipt.returnSchedule, language)} ({t(receipt.dropOffLocation)} → {t(receipt.pickUpLocation)})</p>}
              <p><strong>{t("Schedule:")}</strong> {bookingScheduleLabel(receipt.schedule, language)}</p>
              <p className="text-sm text-on-surface-variant">{t("Keep this reference for your records. Use Manage Booking to view your current booking details.")}</p>
            </div>
            <Link to="/" className="mt-8 inline-block rounded-full bg-admin-primary px-8 py-3 text-white">{t("Back to Home")}</Link>
          </section>
        ) : (
          <>
        <ConfirmationStepper />

        <header className="text-center mb-12">
          <h1 className="font-title-lg text-title-lg text-admin-primary mb-2">
            {t("Review Your Booking")}
          </h1>
          <p className="font-body-md text-body-md text-on-surface-variant">
            {t("Please review your details before submitting. Your booking will be confirmed once it is successfully saved.")}
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-grid">
          <section className="md:col-span-8 bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding card-soft-shadow transition-standard hover:border-primary-fixed-dim">
            <div className="flex items-center gap-3 mb-6 border-b border-outline-variant pb-4">
              <span translate="no" className="material-symbols-outlined text-admin-primary">
                directions_car
              </span>
              <h2 className="font-title-md text-title-md text-on-surface">
                {t("Transfer Summary")}
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="flex flex-col gap-4">
                <SummaryBlock
                  icon="flight_takeoff"
                  label={t("Pickup Location")}
                  value={t(display(transfer.pickUpLocation))}
                />
                <SummaryBlock
                  icon="location_on"
                  label={t("Destination")}
                  value={t(display(transfer.dropOffLocation))}
                />
              </div>
              <div className="flex flex-col gap-4">
                <SummaryBlock
                  icon="calendar_today"
                  label={t("Outbound Pickup")}
                  value={bookingScheduleLabel(schedule, language)}
                />
                {transfer.tripType === 'round-trip' && (
                  <>
                    <SummaryBlock
                      icon="event"
                      label={t("Return Pickup")}
                      value={bookingScheduleLabel(returnSchedule, language)}
                    />
                    <SummaryBlock
                      icon="sync_alt"
                      label={t("Return Route")}
                      value={t(display(transfer.dropOffLocation)) + ' → ' + t(display(transfer.pickUpLocation))}
                    />
                  </>
                )}
                {transfer.flightNumber && <SummaryBlock icon="flight_takeoff" label={t("Flight Number")} value={transfer.flightNumber} />}
                <SummaryBlock icon="group" label={t("Passengers")} value={display(transfer.passengerCount)} />
                <SummaryBlock icon="luggage" label={t("Luggage")} value={display(transfer.luggageCount)} />
                <SummaryBlock icon="child_care" label={t("Baby Seats")} value={display(transfer.babySeatCount)} />
                <SummaryBlock
                  icon="airport_shuttle"
                  label={t("Vehicle Class")}
                  value={vehicleLabel(transfer.vehicleId)}
                />
              </div>
            </div>
          </section>

          <aside className="md:col-span-4 bg-primary-container text-on-primary-container rounded-xl p-container-padding flex flex-col justify-between shadow-lg">
            <div>
              <h3 className="font-title-md text-title-md text-primary-fixed-dim mb-2">
                {t("Price Details")}
              </h3>
              <label className="block mb-2">{t("Coupon code")}
                <input className="block w-full rounded border p-2 text-on-surface bg-white" maxLength={64} disabled={processing || submissionUncertain} value={couponDraft} onChange={event => { setDetailsAccepted(false); setCouponDraft(event.target.value.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase()) }} />
              </label>
              <div className="flex flex-wrap gap-2 mb-3">
                <button type="button" className="rounded border border-current px-3 py-2 font-semibold" disabled={processing || submissionUncertain || !couponDraft || (quoteLoading && !couponPending)} onClick={() => refreshQuote(couponDraft)}>{t("Apply coupon")}</button>
                {(coupon || couponDraft) && <button type="button" className="underline px-2 py-2" disabled={processing || submissionUncertain} onClick={() => { setCouponDraft(''); refreshQuote('') }}>{t("Remove coupon")}</button>}
              </div>
              {quoteLoading && <p role="status">{t("Loading current prices...")}</p>}
              {quoteError && <p role="alert">{t(quoteError)}</p>}
              {coupon && quote && !quoteLoading && !quoteError && <p className="text-sm font-semibold">{t("Coupon applied")}: {coupon}</p>}
              {couponPending && <p className="text-sm">{t("Apply or remove the coupon before confirming.")}</p>}
              <button type="button" className="underline text-sm" disabled={processing || submissionUncertain} onClick={() => refreshQuote()}>{t("Refresh prices")}</button>
            </div>
            <div className="py-6 border-y border-on-primary-container/20" aria-live="polite">
              {shownQuote && baseQuote && !quoteLoading && <dl className="space-y-2 mb-4 text-sm">
                <div className="flex justify-between gap-2"><dt>{t("Published Route Price")}</dt><dd>{fare(baseQuote.original)}</dd></div>
                {baseQuote.discount > 0 && <div className="flex justify-between gap-2"><dt>{t("Campaign discount")}</dt><dd>−{fare(baseQuote.discount)}</dd></div>}
                {couponSaving > 0 && <div className="flex justify-between gap-2"><dt>{t("Coupon discount")}</dt><dd>−{fare(couponSaving)}</dd></div>}
              </dl>}
              <div className="flex flex-wrap justify-between items-center gap-3">
                <span className="font-body-md text-body-md">{t(quote && !quoteLoading && !quoteError ? "Total to pay" : "Current fare without coupon")}</span>
                <div className="rounded-lg bg-white p-4">
                  {quoteLoading ? <span className="text-admin-primary">{t("Loading current prices...")}</span> : shownQuote ? <PriceDisplay amount={shownQuote.total} /> : <span className="text-admin-primary">{t("Price to be confirmed")}</span>}
                </div>
              </div>
              <p className="font-label-xs text-label-xs text-primary-fixed-dim mt-2">
                {t("This is the published fare for your selected route and vehicle. There are no extra charges.")}
              </p>
            </div>
            <div className="mt-4 flex items-center gap-2">
              <span translate="no" className="material-symbols-outlined text-sm">info</span>
              <span className="font-label-sm text-label-sm">
                {t("Please check your luggage count and special requests before submitting.")}
              </span>
            </div>
          </aside>

          <section className="md:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding card-soft-shadow">
            <div className="flex items-center gap-3 mb-6">
              <span translate="no" className="material-symbols-outlined text-admin-primary">
                person
              </span>
              <h2 className="font-title-md text-title-md">{t("Customer Details")}</h2>
            </div>
            <div className="space-y-4">
              <DetailRow label={t("Full Name")} value={display(passenger.customerName)} />
              <DetailRow label={t("Phone")} value={display(passenger.phoneNumber)} />
              <DetailRow label={t("Email")} value={display(passenger.email)} />
              <DetailRow label={t("Country of Residence")} value={t(display(passenger.countryOfResidence))} />
              {passenger.hotelName && <DetailRow label={t("Hotel / Accommodation")} value={passenger.hotelName} />}
              <DetailRow label={t("Transfer Address in Turkey")} value={display(passenger.transferAddress)} />
              {passenger.specialRequests && <DetailRow label={t("Special Requests")} value={passenger.specialRequests} />}
            </div>
          </section>

          <section className="md:col-span-6 bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding card-soft-shadow flex flex-col">
            <div className="flex items-center gap-3 mb-6">
              <span translate="no" className="material-symbols-outlined text-secondary">
                payments
              </span>
              <h2 className="font-title-md text-title-md">{t("Payment Information")}</h2>
            </div>
            <div className="flex-grow space-y-4">
              <CashPaymentSummary amountGbp={finalPrice} tripType={transfer.tripType === 'round-trip' ? 'round-trip' : 'one-way'} startsAtAirport={!!airportCode(transfer.pickUpLocation)} />
              <p className="font-label-sm text-on-surface-variant">
                {t("Your booking will be confirmed after a successful save. No separate operator approval is required.")}
              </p>
            </div>
          </section>
        </div>

        <section className="mt-12 bg-white border border-outline-variant rounded-xl p-8 card-soft-shadow text-center max-w-2xl mx-auto">
          <div className="mb-6"><BookingPolicyLinks /></div>
          <div className="flex flex-col items-center gap-6">
            <label className="flex items-center gap-3 cursor-pointer group">
              <input
                checked={detailsAccepted}
                className="w-6 h-6 rounded border-outline-variant text-admin-primary focus:ring-admin-primary transition-standard"
                onChange={(event) => setDetailsAccepted(event.target.checked)}
                type="checkbox"
              />
              <span className="font-body-md text-on-surface-variant group-hover:text-on-surface">
                {t("I confirm that all information provided is correct.")}
              </span>
            </label>
            {error && <p role="alert" className="text-error">{t(error)}</p>}
            {submissionUncertain && <p role="status" className="max-w-lg text-sm text-on-surface-variant">{t("The request may have reached us. Keep this page open. You can retry using the same button; the booking reference key is reused for this request. If you remain unsure, contact support before starting a new booking.")}</p>}
            {readOnly && <p role="status" className="font-semibold text-admin-primary">{t('TEST only. No booking will be submitted.')}</p>}
            <ProcessingButton
              processing={processing}
              processingLabel={t("PROCESSING...")}
              className="w-full md:w-auto px-12 py-5 bg-admin-primary text-on-primary font-title-md text-title-md rounded-full shadow-lg hover:shadow-xl transition-standard active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed"
              disabled={readOnly || !detailsAccepted || processing || receipt !== null || pricesLoading || !!pricesError || catalogPrice === null || !quote || quoteLoading || !!quoteError || couponPending}
              onClick={handleConfirm}
              type="button"
            >
              {t("CONFIRM BOOKING")}
            </ProcessingButton>
            <p className="font-label-xs text-label-xs text-outline">
              {t("By submitting, you confirm the details above are accurate. Your booking is confirmed only after it is successfully saved.")}
            </p>
          </div>
        </section>
          </>
        )}
      </main>

      <ConfirmationFooter />
    </div>
  )
}

function ConfirmationStepper() {
  const t = useBookingCopy()
  return (
    <section className="mb-12">
      <div className="flex justify-between items-center max-w-3xl mx-auto relative">
        <StepperItem complete label={t("Transfer")} />
        <StepperItem complete label={t("Passenger")} />
        <StepperItem active label={t("Confirmation")} />
      </div>
    </section>
  )
}

function StepperItem({
  active = false,
  complete = false,
  label,
}: {
  active?: boolean
  complete?: boolean
  label: string
}) {
  return (
    <div
      className={`confirmation-step flex flex-col items-center gap-2 ${
        complete ? 'is-complete' : ''
      }`}
    >
      <div
        className={`rounded-full flex items-center justify-center ${
          active
            ? 'w-12 h-12 border-4 border-admin-primary bg-white shadow-lg -translate-y-1'
            : 'w-10 h-10 bg-admin-primary text-on-primary'
        }`}
      >
        <span
          className={`material-symbols-outlined ${active ? 'text-admin-primary' : ''}`}
          style={{ fontVariationSettings: complete ? "'FILL' 1" : "'FILL' 0" }}
        >
          {active ? 'fact_check' : 'check'}
        </span>
      </div>
      <span className="font-label-sm text-label-sm text-admin-primary font-bold">
        {label}
      </span>
    </div>
  )
}

function SummaryBlock({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div className="flex items-start gap-4">
      <div className="p-2 rounded bg-slate-100 text-admin-primary">
        <span translate="no" className="material-symbols-outlined text-[20px]">{icon}</span>
      </div>
      <div>
        <p className="font-label-xs text-label-xs text-on-surface-variant uppercase tracking-wider">
          {label}
        </p>
        <p className="font-title-md text-title-md">{value}</p>
      </div>
    </div>
  )
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-1 p-3 rounded-lg bg-slate-100 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <span className="font-label-sm text-on-surface-variant">{label}</span>
      <span className="min-w-0 break-words font-body-md font-semibold sm:text-right">{value}</span>
    </div>
  )
}

function ConfirmationFooter() {
  const t = useBookingCopy()
  return (
    <footer className="w-full border-t border-outline-variant bg-slate-100 px-4 py-8">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <img src="/dalamanway-mark.svg?v=dw-307c59f2" alt="" aria-hidden="true" className="h-9 w-12 object-contain" />
          <p className="text-sm text-on-surface-variant">© {new Date().getFullYear()} DalamanWay</p>
        </div>
        <div className="flex gap-5 text-sm">
          <Link className="text-admin-primary hover:underline" to="/contact">{t("Contact")}</Link>
          <Link className="text-admin-primary hover:underline" to="/services">{t("Services")}</Link>
        </div>
      </div>
    </footer>
  )
}
