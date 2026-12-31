import { useAdminCopy } from '../../shared/localization/adminCopy'
import { Booking2027CashPanel } from './Booking2027CashPanel'
import { DispatchDetails } from './DispatchPanel'
import { bookingVehicles, vehicleLabel } from '../../features/booking/bookingVehicles'
import { useEffect, useState } from 'react'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { Link, useLocation, useParams } from 'react-router-dom'
import { ProcessingButton } from '../../components/ProcessingButton'

import { getBooking, getBookingEmailStatuses, updateBooking, updateBookingStatus } from '../../features/booking/api'
import { markBookingViewed } from '../../features/booking/bookingReadState'
import type { BookingEmailStatus } from '../../features/booking/api'
import { adminBookingStatusLabel, bookingStatus, formatBookingReceivedAt, formatTransferDateTime } from '../../features/booking/formatters'
import { bookingEmailHistoryErrorMessage, bookingErrorMessage } from '../../features/booking/api/errors'
import type { Booking, BookingRequest } from '../../features/booking/types'
import { airportCode, airportNames } from '../../features/booking/airportSelection'
import { transferPrices } from '../../features/booking/pricing'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import { parseTurkeyDateTime } from '../../features/booking/turkeyTime'
import { validateAdminSchedule } from '../../features/booking/validateAdminSchedule'
import { validateTransferSelection } from '../../features/booking/validateTransferSelection'


const nextStatuses: Record<string, string[]> = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['CONFIRMED'],
  CANCELLED: [],
}

// API timestamps have no zone. Preserve optional seconds when checking the final pick-up.
function pickupInstant(value: string | null | undefined) {
  const parts = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::([0-5]\d(?:\.\d{1,9})?))?$/.exec(value ?? '')
  if (!parts) return null
  const minute = parseTurkeyDateTime(parts[1], parts[2])
  return minute === null ? null : minute + Math.ceil(Number(parts[3] ?? 0) * 1000)
}

export function BookingDetailPage() {
  const t = useAdminCopy()
  const location = useLocation()
  const { bookingId } = useParams()
  const id = Number(bookingId)
  const [booking, setBooking] = useState<Booking | null>(null)
  const code = airportCode(booking?.pickUpLocation) ?? airportCode(booking?.dropOffLocation) ?? 'DLM'
  const airport = airportNames[code]
  const { prices: currentPrices, loading: pricesLoading } = useTransferPrices(!!booking, code)
  const catalogue = code === 'DLM' ? transferPrices : currentPrices.filter(price => price.origin === code)
  const pricedDestinations = [...new Set(catalogue.map(price => price.destination))]
  const [emailStatuses, setEmailStatuses] = useState<BookingEmailStatus[] | null>(null)
  const [emailError, setEmailError] = useState('')
  const [emailLoading, setEmailLoading] = useState(false)
  const [error, setError] = useState('')
  const [errorAction, setErrorAction] = useState('loading booking')
  const [notice, setNotice] = useState('')
  const { processing: saving, run: runSaving } = useAsyncAction()
  const [editing, setEditing] = useState(false)
  const [emailOpenFor, setEmailOpenFor] = useState<number | null>(null)
  const [emailCopyMessage, setEmailCopyMessage] = useState('')
  const [draft, setDraft] = useState<BookingRequest | null>(null)
  const [loading, setLoading] = useState(Number.isSafeInteger(id) && id > 0)

  useEffect(() => {
    if (!Number.isSafeInteger(id) || id < 1) return
    let active = true
    getBooking(id)
      .then(value => {
        if (!active) return
        setBooking(value)
        if (value.id === id) markBookingViewed(id)
      })
      .catch((err: Error) => { if (active) setError(err.message) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  async function refreshEmailStatuses() {
    if (!Number.isSafeInteger(id) || id < 1) return
    setEmailLoading(true); setEmailError('')
    try { setEmailStatuses(await getBookingEmailStatuses(id)) }
    catch (error) { setEmailError(bookingEmailHistoryErrorMessage(error)) }
    finally { setEmailLoading(false) }
  }

  async function changeStatus(status: string) {
    if (!booking || booking.id !== id || saving || status === bookingStatus(booking.status)) return
    if (!(nextStatuses[bookingStatus(booking.status)] ?? []).includes(status)) return
    if (bookingStatus(booking.status) === 'PENDING' && status === 'CONFIRMED' && !window.confirm(t("Confirm this legacy pending booking? Driver assignment is separate. Check email history for notification status."))) return
    if (status === 'CANCELLED' && !window.confirm(t("Cancel this booking?"))) return
    if (bookingStatus(booking.status) === 'COMPLETED' && !window.confirm(t("Reopen this completed booking as [0]? Only do this to correct an incorrectly completed booking. No new confirmation email will be queued.", t(adminBookingStatusLabel(status))))) return
    await runSaving(async () => {
      let completionConfirmed = false
      if (status === 'COMPLETED') {
        const returning = !!booking.returnDateTime || booking.tripType?.trim().toLowerCase().replace(/[_ ]/g, '-') === 'round-trip'
        const pickup = returning ? booking.returnDateTime : booking.transferDateTime
        const instant = pickupInstant(pickup)
        if (!pickup || instant === null || instant > Date.now()) {
          setNotice('')
          setErrorAction('updating status')
          setError(!pickup || instant === null
            ? t("Check the final pick-up time before completing this booking. Return bookings require a return pick-up time.")
            : t("You cannot complete this booking before the final pick-up at [0] (Turkey time).", formatTransferDateTime(pickup)))
          return
        }
        const finalLeg = returning
          ? t("Booking #[0] · Return pick-up [1] (Turkey time). Confirm only after both the outbound and return transfers have finished.", booking.id, formatTransferDateTime(pickup))
          : t("Booking #[0] · Pick-up [1] (Turkey time). Confirm only after the passenger has reached the destination.", booking.id, formatTransferDateTime(pickup))
        completionConfirmed = window.confirm([
          t("Mark this transfer as completed?"),
          finalLeg,
          t("If eligible, the customer will receive a thank-you email on first completion. No copy goes back to the sender."),
        ].join('\n\n'))
        if (!completionConfirmed) return
      }
      setError(''); setNotice('')
      try { setBooking(await updateBookingStatus(booking.id, status, completionConfirmed)); setNotice('Status updated successfully.'); window.dispatchEvent(new Event('dispatch-updated')) }
      catch (err) { setError(bookingErrorMessage(err, 'status')); setErrorAction('updating status') }
    })
  }

  function beginEdit() {
    if (!booking) return
    setDraft({
      customerName: booking.customerName, passengerCount: booking.passengerCount,
      pickUpLocation: booking.pickUpLocation, dropOffLocation: booking.dropOffLocation,
      transferDateTime: booking.transferDateTime.slice(0, 16),
      returnDateTime: booking.returnDateTime?.slice(0, 16) || undefined,
      flightNumber: booking.flightNumber || '', luggageCount: booking.luggageCount ?? 0,
      babySeatCount: booking.babySeatCount ?? 0, phoneNumber: booking.phoneNumber || '',
      email: booking.email || '', vehicleId: booking.vehicleId || '',
      countryOfResidence: booking.countryOfResidence || '', transferAddress: booking.transferAddress || '',
      hotelName: booking.hotelName || '', specialRequests: booking.specialRequests || '',
      tripType: booking.tripType === 'round-trip' ? 'round-trip' : 'one-way',
    })
    setEditing(true); setError(''); setNotice('')
  }

  const destination = draft ? (draft.pickUpLocation === airport ? draft.dropOffLocation : draft.pickUpLocation) : ''
  const routeValid = !!draft && (draft.pickUpLocation === airport) !== (draft.dropOffLocation === airport)
  const selectedPrice = draft && routeValid && !pricesLoading
    ? currentPrices.find(price => price.destination === destination && price.vehicleId === draft.vehicleId)
    : undefined
  const capacityValid = !!draft && validateTransferSelection(draft, booking?.vehicleId) === null
  const previewFare = selectedPrice && draft && capacityValid
    ? (draft.tripType === 'round-trip' ? selectedPrice.roundTrip : selectedPrice.oneWay)
    : null

  const customerEmail = booking?.email?.trim() || ''
  const canDraftEmail = /^[^\s@,;<>]+@[^\s@,;<>]+$/.test(customerEmail)
  const emailOpen = emailOpenFor === booking?.id
  const emailSubject = `DalamanWay booking ${booking?.reference || `#${id}`}`
  const gmailDraft = new URLSearchParams({ view: 'cm', fs: '1', to: customerEmail, su: emailSubject })

  async function copyEmailAddress() {
    setEmailCopyMessage('')
    try { await navigator.clipboard.writeText(customerEmail); setEmailCopyMessage('Email address copied.') }
    catch { setEmailCopyMessage('Copy is unavailable. Select the address above to copy it manually.') }
  }

  async function saveDetails(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || !booking) return
    const scheduleError = validateAdminSchedule(draft, booking)
    if (scheduleError) { setError(scheduleError); setErrorAction('saving details'); return }
    const destination = draft.pickUpLocation === airport ? draft.dropOffLocation : draft.pickUpLocation
    const validRoute = (draft.pickUpLocation === airport) !== (draft.dropOffLocation === airport)
    const priced = catalogue.some(price => price.destination === destination && price.vehicleId === draft.vehicleId)
    const fareChanged = draft.pickUpLocation !== booking.pickUpLocation
      || draft.dropOffLocation !== booking.dropOffLocation
      || draft.vehicleId !== booking.vehicleId
      || draft.tripType !== booking.tripType
      || draft.passengerCount !== booking.passengerCount
    if (fareChanged && !['PENDING', 'CONFIRMED', 'COMPLETED'].includes(bookingStatus(booking.status))) {
      setError(t('This booking is already') + ' ' + t(bookingStatus(booking.status)) + t(". Fare-changing edits are not allowed for cancelled bookings."))
      setErrorAction('saving details')
      return
    }
    if (fareChanged && (!validRoute || !priced)) {
      setError('Choose an airport route and a vehicle from the price list before saving.')
      setErrorAction('saving details')
      return
    }
    if (fareChanged && (previewFare === null || !capacityValid)) { setError('Select a valid route, vehicle and passenger/luggage capacity to calculate the new fare.'); setErrorAction('saving details'); return }
    if (fareChanged && !window.confirm(t("Update booking fare from £[0] to £[1]?[2]", Number(booking.price).toFixed(2), previewFare?.toFixed(2), bookingStatus(booking.status) === 'COMPLETED' ? ' ' + t('This trip is already completed; this will correct its historical fare.') : ' ' + t('Confirm the new price with the customer before saving.')))) return
    await runSaving(async () => {
      setError(''); setNotice('')
      try { setBooking(await updateBooking(booking.id, draft)); setEditing(false); setNotice('Booking details saved.'); window.dispatchEvent(new Event('dispatch-updated')) }
      catch (err) { setError(bookingErrorMessage(err, 'edit')); setErrorAction('saving details') }
    })
  }

  return (
    <section className="min-w-0 max-w-4xl p-4 sm:p-8">
      <Link className="text-admin-primary underline" to={{pathname:'/admin/bookings',search:location.state?.dispatchQuery || ''}}>{t("Back to bookings")}</Link>
      <h1 className="mt-6 mb-5 text-2xl font-bold">{t("Booking #")}{bookingId}</h1>
      {(!Number.isSafeInteger(id) || id < 1) && <p role="alert">{t("Invalid booking reference.")}</p>}
      {loading && Number.isSafeInteger(id) && id > 0 && <p>{t("Loading booking...")}</p>}
      {error && <p role="alert" className="text-error">{t("Error while")} {t(errorAction)}: {t(error)}</p>}
      {notice && <p role="status" className="mb-4 text-green-800">{t(notice)}</p>}
      {booking && <div className="mb-5 flex flex-wrap items-end gap-3 rounded-xl border border-outline-variant bg-white p-4">
        <label className="text-sm font-semibold">{t("Booking status")} <select aria-label={t("Booking status")} disabled={saving} value={bookingStatus(booking.status)} onChange={event => { void changeStatus(event.target.value) }} className="mt-2 block rounded-lg border border-outline-variant bg-white px-4 py-3 text-gray-900">
            {[bookingStatus(booking.status), ...(nextStatuses[bookingStatus(booking.status)] ?? [])].map(status => <option key={status} value={status}>{t(adminBookingStatusLabel(status))}</option>)}
          </select>
        </label>
        {booking.phoneNumber && <a className="rounded-lg border p-3" href={`tel:${booking.phoneNumber}`}>{t("Call customer")}</a>}
        {customerEmail ? <button type="button" className="rounded-lg border p-3" aria-expanded={emailOpen} aria-controls="customer-email-options" onClick={() => {
          setEmailOpenFor(emailOpen ? null : booking.id)
          setEmailCopyMessage('')
        }}>{t("Email customer")}</button> : <p className="self-center text-sm text-on-surface-variant">{t("No customer email on file.")}</p>}
        <button type="button" className="rounded-lg border p-3" onClick={async () => {
          try { await navigator.clipboard.writeText([booking.reference, booking.customerName, booking.pickUpLocation+' → '+booking.dropOffLocation, formatTransferDateTime(booking.transferDateTime), booking.returnDateTime && 'Return '+formatTransferDateTime(booking.returnDateTime), booking.passengerCount+' passengers'].filter(Boolean).join('\n')); setNotice('Trip details copied.') }
          catch { setNotice('Clipboard unavailable in this browser.') }
        }}>{t("Copy trip details")}</button>
        <button type="button" disabled={saving} onClick={editing ? () => setEditing(false) : beginEdit} className="rounded-lg border border-outline-variant bg-white px-4 py-3 font-semibold text-gray-900">{editing ? t("Cancel editing") : t("Edit booking details")}</button>
        <div id="customer-email-options" hidden={!emailOpen || !customerEmail} className="w-full rounded-lg border border-outline-variant bg-surface-container-low p-4">
          <label className="block text-sm font-semibold">{t("Customer email address")} <input readOnly value={customerEmail} className="mt-1 block w-full max-w-md select-text rounded-lg border border-outline-variant bg-white px-3 py-2 font-normal" />
          </label>
          <div className="mt-3 flex flex-wrap gap-2">
            {canDraftEmail && <>
              <a className="inline-flex min-h-11 items-center rounded-lg bg-admin-primary px-3 text-sm font-semibold text-white" href={`https://mail.google.com/mail/?${gmailDraft}`} target="_blank" rel="noopener noreferrer">{t("Open Gmail draft (new tab)")}</a>
              <a className="inline-flex min-h-11 items-center rounded-lg border border-outline-variant bg-white px-3 text-sm font-semibold" href={`mailto:${encodeURIComponent(customerEmail).replace('%40', '@')}?subject=${encodeURIComponent(emailSubject)}`}>{t("Use default mail app")}</a>
            </>}
            <button type="button" className="min-h-11 rounded-lg border border-outline-variant bg-white px-3 text-sm font-semibold" onClick={() => { void copyEmailAddress() }}>{t("Copy email address")}</button>
          </div>
          <p className="mt-2 text-xs text-on-surface-variant">{canDraftEmail ? t("Opens a draft. Review and send it from your email account.") : t("The saved address is not in a valid format. Update the booking email before opening a draft.")}</p>
          <p className="mt-1 text-sm text-on-surface-variant" role="status">{t(emailCopyMessage)}</p>
        </div>
        <p className="w-full text-sm text-on-surface-variant">{t("New bookings are confirmed when successfully saved. Crew dispatch and driver assignment are separate operations below. Check email history for notification status; confirmation does not prove email delivery.")}</p>
      </div>}
      {booking?.id === id && bookingStatus(booking.status) === 'COMPLETED' && <Booking2027CashPanel key={`cash-${id}`} id={id} />}
      {booking && <DispatchDetails key={`dispatch-${booking.id}`} id={booking.id} price={booking.price} returning={!!booking.returnDateTime} completed={bookingStatus(booking.status) === 'COMPLETED'} readNoticeLeg={location.state?.readNoticeLeg} />}
      {editing && draft && <form onSubmit={event => { void saveDetails(event) }} className="mb-6 grid grid-cols-1 gap-4 rounded-xl border border-outline-variant bg-white p-4 sm:grid-cols-2 sm:p-6">
        {([
          ['customerName', 'Customer name', 'text'], ['countryOfResidence', 'Country of residence', 'text'], ['phoneNumber', 'Phone', 'tel'], ['email', 'Email', 'email'],
          ['transferDateTime', 'Pickup time (Turkey)', 'datetime-local'], ['returnDateTime', 'Return time (Turkey)', 'datetime-local'],
          ['passengerCount', 'Passengers', 'number'], ['luggageCount', 'Luggage', 'number'], ['babySeatCount', 'Baby seats', 'number'],
          ['flightNumber', 'Flight number', 'text'], ['hotelName', 'Hotel', 'text'],
          ['transferAddress', 'Transfer address', 'text'],
        ] as const).map(([key, label, type]) => <label key={key} className="block min-w-0 text-sm font-semibold">{t(label)}
          <input type={type} min={type === 'number' ? (key === 'passengerCount' ? 1 : 0) : undefined} required={['customerName', 'phoneNumber', 'email', 'pickUpLocation', 'dropOffLocation', 'transferDateTime', 'passengerCount', 'transferAddress'].includes(key)}
            value={draft[key] ?? ''} onChange={event => setDraft(current => current ? { ...current, [key]: type === 'number' ? Number(event.target.value) : event.target.value } : current)}
            className="mt-2 block w-full min-w-0 rounded-lg border border-outline-variant bg-white px-3 py-3 text-gray-900" />
        </label>)}
        {(['pickUpLocation', 'dropOffLocation'] as const).map(key => (
          <label key={key} className="text-sm font-semibold">{key === 'pickUpLocation' ? t("Pickup") : t("Destination")}
            <select required value={draft[key]} onChange={event => setDraft(current => current ? { ...current, [key]: event.target.value } : current)} className="mt-2 block w-full rounded-lg border border-outline-variant bg-white p-3 text-gray-900">
              <option value="">{t("Select location")}</option>
              {[...new Set([airport, ...pricedDestinations, ...(booking ? [booking.pickUpLocation, booking.dropOffLocation] : [])])].map(location => <option key={location} value={location}>{location}</option>)}
            </select>
          </label>
        ))}
        <label className="text-sm font-semibold">{t("Vehicle")} <select aria-label={t("Vehicle")} required value={draft.vehicleId} onChange={event => setDraft(current => current ? { ...current, vehicleId: event.target.value } : current)} className="mt-2 block w-full rounded-lg border border-outline-variant bg-white p-3 text-gray-900">
            <option value="">{t("Select vehicle")}</option>
            {bookingVehicles.map(vehicle => <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>)}
            {booking?.vehicleId && !bookingVehicles.some(vehicle => vehicle.id === booking.vehicleId) && (
              <option value={booking.vehicleId}>{vehicleLabel(booking.vehicleId)} {t("(previous category)")}</option>
            )}
          </select>
        </label>
        <label className="text-sm font-semibold">{t("Trip type")}<select value={draft.tripType} onChange={event => setDraft(current => current ? { ...current, tripType: event.target.value as BookingRequest['tripType'], returnDateTime: event.target.value === 'one-way' ? undefined : current.returnDateTime } : current)} className="mt-2 block w-full rounded-lg border border-outline-variant bg-white p-3 text-gray-900"><option value="one-way">{t("One-way")}</option><option value="round-trip">{t("Round-trip")}</option></select></label>
        <label className="sm:col-span-2 text-sm font-semibold">{t("Special requests")}<textarea value={draft.specialRequests} onChange={event => setDraft(current => current ? { ...current, specialRequests: event.target.value } : current)} className="mt-2 block w-full rounded-lg border border-outline-variant bg-white p-3 text-gray-900" /></label>
        <div className="sm:col-span-2 rounded-lg border border-outline-variant bg-gray-50 p-4" aria-live="polite">
          <p className="text-sm text-on-surface-variant">{t("Current saved fare")}</p>
          <p className="text-lg font-bold">£{Number(booking?.price ?? 0).toFixed(2)}</p>
          <p className="mt-2 text-sm text-on-surface-variant">{t("New fare for selected destination, vehicle and trip type")}</p>
          <p className="text-xl font-bold">{previewFare === null ? t("Unavailable — check route and capacity") : `£${previewFare.toFixed(2)}`}</p>
          <p className="mt-1 text-xs text-on-surface-variant">{t("Preview from the published price list. The server recalculates the fare only when pricing inputs change; other edits keep the saved fare.")}</p>
        </div>
        <div className="sm:col-span-2"><p className="mb-3 text-sm text-on-surface-variant">{t("Contact and flight edits keep the original fare. Changing route, vehicle, trip type or passenger count recalculates the fare; changing dates requires a future pickup.")}</p><ProcessingButton type="submit" processing={saving} processingLabel={t("Saving booking...")} className="rounded-lg bg-admin-primary px-5 py-3 font-semibold text-white disabled:opacity-50">{t("Save booking details")}</ProcessingButton></div>
      </form>}
      {booking && !editing && (
        <dl className="grid min-w-0 grid-cols-1 gap-5 rounded-xl border border-outline-variant bg-white p-4 sm:grid-cols-2 sm:p-6">
          {[
            ['Received at (Turkey)', t(formatBookingReceivedAt(booking.createdAt))],
            ['Customer', booking.customerName],
            ['Passengers', booking.passengerCount],
            ['Pickup', booking.pickUpLocation],
            ['Destination', booking.dropOffLocation],
            ['Pickup time (Turkey)', formatTransferDateTime(booking.transferDateTime)],
            ['Return time (Turkey)', booking.returnDateTime ? formatTransferDateTime(booking.returnDateTime) : t('One-way')],
            ['Flight', booking.flightNumber || t('Not provided')],
            ['Status', t(adminBookingStatusLabel(booking.status))],
            ['Email', booking.email || t('Not provided')],
            ['Phone', booking.phoneNumber || t('Not provided')],
            ['Hotel', booking.hotelName || t('Not provided')],
            ['Transfer address', booking.transferAddress || t('Not provided')],
            ['Special requests', booking.specialRequests || t('None')],
            ['Vehicle category', vehicleLabel(booking.vehicleId)],
            ['Luggage', booking.luggageCount ?? t('Not provided')],
            ['Baby seats', booking.babySeatCount ?? t('Not provided')],
            ['Published fare (GBP)', `£${Number(booking.price).toFixed(2)}`],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-on-surface-variant">{t(label)}</dt>
              <dd className="font-semibold break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {booking && <section aria-label={t("Booking email history")} className="mt-6 rounded-xl border border-outline-variant bg-white p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold">{t("Email delivery history")}</h2><p className="text-sm text-on-surface-variant">{t("Provider acceptance is not proof of inbox delivery. No messages are resent from this screen.")}</p></div>
          <button type="button" disabled={emailLoading} onClick={() => { void refreshEmailStatuses() }} className="rounded-lg bg-admin-primary px-4 py-2 font-semibold text-white disabled:opacity-50">{emailLoading ? t("Checking...") : t("Check email status")}</button>
        </div>
        {emailError && <p role="alert" className="mt-3 text-error">{t(emailError)}</p>}
        {emailStatuses && <div className="mt-4 space-y-3" aria-live="polite">
          {emailStatuses.length === 0 && <p>{t("No queued emails were found for this booking. Check whether email was enabled when it was created.")}</p>}
          {emailStatuses.map(item => <article key={item.id} className="rounded-lg border border-outline-variant bg-gray-50 p-3 text-sm">
            <div className="flex flex-wrap justify-between gap-2"><strong>{item.recipientRole === 'CUSTOMER' ? t("Customer") : t("Operator / other")} · {t(item.eventType)}</strong><strong>{t(item.status)}</strong></div>
            <p>{t("Attempts:")} {item.attempts} {t("· Created:")} {new Date(item.createdAt).toLocaleString()}</p>
            <p>{t("Accepted by provider:")} {item.providerAccepted ? t("Yes (not delivery confirmation)") : t("No / unknown")}</p>
            {item.lastError && <p className="text-error">{t("Last error:")} {item.lastError}</p>}
            {item.status === 'FAILED' && <p className="font-semibold text-amber-800">{t("Requires manual review. Do not resend without checking the mailbox first.")}</p>}
          </article>)}
        </div>}
      </section>}
      <p className="mt-6 text-sm text-on-surface-variant">{t("Status changes and customer detail edits are separate. Editing details only recalculates the fare when pricing inputs change. Verify the new fare with the customer before saving fare-changing edits.")}</p>
    </section>
  )
}
