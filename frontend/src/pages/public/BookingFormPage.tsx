import { normalizeFlightNumber } from '../../shared/utils/inputValidation'
import { VehiclePhoto, VehicleViewSwitch, type VehicleView } from './VehiclePhoto'
import { VehicleAmenities } from './VehicleAmenities'
import { complimentaryDrinks } from '../../features/vehicle-type/fleetCatalogue'
import { useBookingCopy } from '../../shared/localization/bookingCopy'
import { bookingScheduleLabel, formatCurrency } from '../../features/booking/formatters'
import { bookingVehicles } from '../../features/booking/bookingVehicles'
import { supportEmail } from '../../features/booking/support'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useId, useRef, useState } from 'react'
import type { Ref } from 'react'

import { BookingPolicyLinks } from './BookingPolicyLinks'
import { PublicNavbar } from './PublicNavbar'
import { RequiredFieldNote, RequiredMark } from '../../components/RequiredFieldNote'
import { trackBookingStage, type TransferBlocker } from '../../features/analytics/analytics'
import { useAnalyticsConsent } from '../../features/analytics/useAnalyticsConsent'
import { AnalyticsConsent, CookieSettingsLink } from '../../features/analytics/AnalyticsConsent'
import { bookingFlowId } from '../../features/booking/receipt'
import { airportCode, airportNames, airportQuery, catalogueHost, regionalRoute, regionalStops, requestedAirport } from '../../features/booking/airportSelection'
import { initialTransferRoute } from '../../features/booking/initialTransferRoute'
import { transferPrices } from '../../features/booking/pricing'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import type { TransferPriceDisplay } from '../../features/booking/useTransferPrices'
import { PriceDisplay } from '../../components/PriceDisplay'
import { parseTurkeyDateTime, turkeyToday } from '../../features/booking/turkeyTime'
import { destinationGroups } from '../../features/booking/destinationGroups'
import { validateTransferSchedule, type TransferSchedule } from '../../features/booking/validateTransferSchedule'
import { validateTransferSelection } from '../../features/booking/validateTransferSelection'

import { CashPaymentSummary } from '../../features/booking/CashPaymentSummary'
import { paymentCopy } from '../../shared/localization/paymentCopy'
import { useLanguage } from '../../shared/localization/language'

const previewVehicles = new Set<string>(['vip-minivan', 'premium-vip-minivan', 'maybach'])

type TransferDraft = {
  tripType?: 'one-way' | 'round-trip'
  vehicleId?: string
  pickUpLocation?: string
  dropOffLocation?: string
  pickUpDate?: string
  pickUpTime?: string
  flightNumber?: string
  returnDate?: string
  returnTime?: string
  passengerCount?: number
  luggageCount?: number
  babySeatCount?: number
}

function readTransferDraft(): TransferDraft {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem('bookingTransferInfo') || '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const raw = value as Record<string, unknown>
    const readString = (key: string) => typeof raw[key] === 'string' ? raw[key] as string : undefined
    const readCount = (key: string) => typeof raw[key] === 'number' && Number.isInteger(raw[key]) ? raw[key] as number : undefined
    return {
      tripType: raw.tripType === 'round-trip' ? 'round-trip' : 'one-way',
      vehicleId: readString('vehicleId'),
      pickUpLocation: readString('pickUpLocation'),
      dropOffLocation: readString('dropOffLocation'),
      pickUpDate: readString('pickUpDate'),
      pickUpTime: readString('pickUpTime'),
      flightNumber: readString('flightNumber'),
      returnDate: readString('returnDate'),
      returnTime: readString('returnTime'),
      passengerCount: readCount('passengerCount'),
      luggageCount: readCount('luggageCount'),
      babySeatCount: readCount('babySeatCount'),
    }
  } catch {
    return {}
  }
}

// Compare the input and decide which field to focus at the same instant.
function scheduleIssue(schedule: TransferSchedule, pickup: number | null) {
  const now = Date.now()
  const message = validateTransferSchedule(schedule, now)
  return message ? { message, invalidPickup: pickup === null || pickup <= now } : null
}

function focusField(field: HTMLElement | null) {
  field?.focus({ preventScroll: true })
  field?.scrollIntoView({ block: 'center' })
}

export function BookingFormPage() {
  const { language } = useLanguage()
  const t = useBookingCopy()
  const origin = requestedAirport(useLocation().search)
  const code = origin === 'invalid' ? 'DLM' : origin
  const airport = airportNames[code]
  const regional = code !== 'DLM'
  const { prices: catalogue, findPrice: findTransferPrice, findPriceDisplay, loading: pricesLoading, error: pricesError, refresh: refreshPrices } = useTransferPrices(true, code)
  const navigate = useNavigate()
  const { state: journeyState } = useLocation()
  const flow = bookingFlowId(journeyState)
  const analyticsAllowed = useAnalyticsConsent()
  useEffect(() => {
    if (analyticsAllowed) trackBookingStage('booking_started', flow)
  }, [analyticsAllowed, flow])
  function trackInteraction() {
    trackBookingStage('booking_transfer_engaged', flow)
  }
  const [searchParams] = useSearchParams()
  const [savedDraft] = useState(readTransferDraft)
  const previous = airportCode(savedDraft.pickUpLocation) ?? airportCode(savedDraft.dropOffLocation)
  const draft: TransferDraft = (previous && previous !== code) || searchParams.has('changeAirport') ? {} : savedDraft
  const requestedVehicleId = searchParams.get('vehicle')
  const initialRoute = code === 'DLM' ? initialTransferRoute(searchParams.get('destination'), draft)
    : regionalRoute(code, searchParams.get('destination'), draft)
  const initialVehicleId = bookingVehicles.some(vehicle => vehicle.id === requestedVehicleId) ? requestedVehicleId! : draft.vehicleId
  const requestedTripType = searchParams.get('tripType')
  const [tripType, setTripType] = useState<'one-way' | 'round-trip'>(
    requestedTripType === 'one-way' || requestedTripType === 'round-trip'
      ? requestedTripType
      : draft.tripType ?? 'one-way',
  )
  const [selectedVehicleId, setSelectedVehicleId] = useState(bookingVehicles.some((vehicle) => vehicle.id === initialVehicleId) ? initialVehicleId! : 'vip-minivan')
  const [pickUpLocation, setPickUpLocation] = useState(initialRoute.pickUpLocation)
  const [dropOffLocation, setDropOffLocation] = useState(initialRoute.dropOffLocation)
  const [pickUpDate, setPickUpDate] = useState(draft.pickUpDate ?? '')
  const [pickUpTime, setPickUpTime] = useState(draft.pickUpTime ?? '')
  const [flightNumber, setFlightNumber] = useState(draft.flightNumber ?? '')
  const [returnDate, setReturnDate] = useState(draft.returnDate ?? '')
  const [returnTime, setReturnTime] = useState(draft.returnTime ?? '')
  const [passengers, setPassengers] = useState(draft.passengerCount ?? 1)
  const [luggages, setLuggages] = useState(draft.luggageCount ?? 0)
  const [babySeats, setBabySeats] = useState(draft.babySeatCount ?? 0)
  const [formError, setFormError] = useState('')
  const [compareVehicles, setCompareVehicles] = useState(false)
  const [vehicleView, setVehicleView] = useState<VehicleView>('exterior')
  const transferRef = useRef<HTMLElement>(null)
  const [today, setToday] = useState(turkeyToday)
  const refreshToday = () => setToday(turkeyToday())
  const pickupDateRef = useRef<HTMLInputElement>(null)
  const pickupTimeRef = useRef<HTMLInputElement>(null)
  const flightRef = useRef<HTMLInputElement>(null)
  const pickupDateError = pickUpDate && pickUpDate < today ? 'Please select today or a future date in Turkey.' : ''
  const returnDateRef = useRef<HTMLInputElement>(null)
  const returnTimeRef = useRef<HTMLInputElement>(null)
  const minReturnDate = pickUpDate > today ? pickUpDate : today
  const returnDateError = tripType === 'round-trip' && returnDate && returnDate < minReturnDate
    ? 'Return date cannot be before pickup date or today.'
    : ''
  const pickupTimestamp = parseTurkeyDateTime(pickUpDate, pickUpTime)
  const returnTimestamp = parseTurkeyDateTime(returnDate, returnTime)
  const returnTimeError = tripType === 'round-trip' && !returnDateError && returnDate === pickUpDate &&
    pickupTimestamp !== null && returnTimestamp !== null && returnTimestamp <= pickupTimestamp
    ? 'Please choose a return date and time after your outbound pickup.'
    : ''

  const destinations = code === 'DLM' ? [...new Set(transferPrices.map((price) => price.destination))] : regionalStops[code]
  const groups = regional ? [{ label: airport, names: [...destinations] }] : destinationGroups
  const groupedDestinationOptions = groups.map(group => ({
    ...group, names: group.names.filter(name => destinations.includes(name)),
  }))
  const routeDestination = pickUpLocation === airport ? dropOffLocation : dropOffLocation === airport ? pickUpLocation : ''
  const availableVehicles = bookingVehicles.filter(vehicle => {
    if (!routeDestination) return !regional || catalogue.some(row => row.vehicleId === vehicle.id)
    const amount = findTransferPrice(routeDestination, vehicle.id, tripType)
    return amount !== null && Number.isFinite(amount) && amount > 0
  })
  // Regional catalogues have their own entry-level vehicles. Never substitute
  // a higher Dalaman class if the standard fare is temporarily missing.
  const effectiveVehicleId = availableVehicles.some(vehicle => vehicle.id === selectedVehicleId)
    ? selectedVehicleId : regional ? availableVehicles[0]?.id ?? selectedVehicleId : 'vip-minivan'
  const quickChoices = availableVehicles.flatMap(vehicle => {
    if (!routeDestination || !previewVehicles.has(vehicle.id)) return []
    const fare = findPriceDisplay(routeDestination, vehicle.id, tripType)
    return fare ? [{ vehicle, fare }] : []
  })
  const quickSelection = quickChoices.length > 1 && quickChoices.some(({ vehicle }) => vehicle.id === effectiveVehicleId)
  const priceDisplay = availableVehicles.some(vehicle => vehicle.id === effectiveVehicleId)
    ? findPriceDisplay(routeDestination, effectiveVehicleId, tripType) : null
  const price = priceDisplay?.amount ?? null
  // Report only the presently valid selection/visible price, without their values.
  const routeReady = !!routeDestination && destinations.includes(routeDestination)
  const vehicleReady = routeReady && availableVehicles.some(vehicle => vehicle.id === effectiveVehicleId)
  const fareReady = vehicleReady && !pricesLoading && !pricesError && !!priceDisplay && priceDisplay.amount > 0
  useEffect(() => {
    if (!analyticsAllowed) return
    if (routeReady) trackBookingStage('booking_route_selected', flow)
    if (vehicleReady) trackBookingStage('booking_vehicle_selected', flow)
  }, [analyticsAllowed, flow, routeReady, vehicleReady])
  useEffect(() => {
    if (!analyticsAllowed || !flow || !fareReady || typeof IntersectionObserver === 'undefined') return
    // Observe the selected fare only. A fetched price or a hidden tab is not a view.
    const fares = transferRef.current?.querySelectorAll('[data-selected-fare]')
    if (!fares?.length) return
    let active = true
    const observer = new IntersectionObserver(entries => {
      if (!active || document.visibilityState !== 'visible') return
      if (entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.5)) {
        trackBookingStage('booking_fare_viewed', flow)
        active = false
        observer.disconnect()
      }
    }, { threshold: 0.5, rootMargin: '-80px 0px 0px 0px' })
    function observeVisibleTab() {
      observer.disconnect()
      if (active && document.visibilityState === 'visible') fares?.forEach(fare => observer.observe(fare))
    }
    observeVisibleTab()
    document.addEventListener('visibilitychange', observeVisibleTab)
    return () => {
      active = false
      observer.disconnect()
      document.removeEventListener('visibilitychange', observeVisibleTab)
    }
  }, [analyticsAllowed, flow, fareReady, effectiveVehicleId, routeDestination, tripType])
  const selectedVehicle = bookingVehicles.find((vehicle) => vehicle.id === effectiveVehicleId) ?? bookingVehicles[0]
  const maxAllowedPassengers = selectedVehicle.maxPassengers
  const maxAllowedLuggage = selectedVehicle.maxLuggage
  // Keep the party intact when switching vehicles. Ask before changing the headcount.
  const safePassengers = Math.max(1, passengers)
  const safeLuggages = Math.max(0, luggages)
  const overCapacity = safePassengers > maxAllowedPassengers || safeLuggages > maxAllowedLuggage

  function selectVehicle(id: string) {
    setSelectedVehicleId(id)
    setFormError('')
    trackInteraction()
  }

  function submitTransfer(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    trackInteraction()
    trackBookingStage('booking_transfer_continue', flow)
    const blocker = advanceTransfer()
    if (blocker) trackBookingStage('booking_transfer_invalid', flow, blocker)
  }

  function advanceTransfer(): TransferBlocker | undefined {
    if (overCapacity) {
      focusField(document.getElementById('vehicle-capacity-warning'))
      return 'capacity'
    }
    if (!pickUpLocation.trim() || !dropOffLocation.trim() || !pickUpDate || !pickUpTime) {
      setFormError('Please enter pickup, destination, date and time before continuing.')
      if (!pickUpLocation.trim()) focusField(document.getElementById('booking-pickup'))
      else if (!dropOffLocation.trim()) focusField(document.getElementById('booking-destination'))
      else focusField(!pickUpDate ? pickupDateRef.current : pickupTimeRef.current)
      return !pickUpLocation.trim() || !dropOffLocation.trim() ? 'route' : !pickUpDate ? 'pickup_date' : 'pickup_time'
    }
    if (pickupDateError) {
      setFormError('')
      focusField(pickupDateRef.current)
      return 'pickup_date'
    }
    if (returnDateError) {
      setFormError('')
      focusField(returnDateRef.current)
      return 'return_date'
    }
    if (returnTimeError) {
      setFormError('')
      focusField(returnTimeRef.current)
      return 'return_time'
    }
    if (pricesLoading || pricesError) {
      setFormError(pricesError || 'Please wait while current prices load.')
      return pricesError ? 'price_error' : 'price_loading'
    }
    const issue = scheduleIssue({ pickUpDate, pickUpTime, tripType, returnDate, returnTime }, pickupTimestamp)
    if (issue) {
      setFormError(issue.message)
      if (issue.invalidPickup) focusField(pickupTimeRef.current)
      else focusField(!returnDate ? returnDateRef.current : returnTimeRef.current)
      return 'schedule'
    }
    if (pickUpLocation === dropOffLocation) {
      setFormError('Pickup and destination must be different.')
      return 'route'
    }
    if (price === null) {
      setFormError(regional ? 'No fare available for this route. Please contact us.' : 'This route or vehicle has no published price. Please choose Dalaman Airport as one endpoint and a vehicle with a listed price.')
      return 'fare'
    }
    const selectionError = validateTransferSelection({
      pickUpLocation, dropOffLocation, vehicleId: effectiveVehicleId, tripType,
      passengerCount: safePassengers, luggageCount: safeLuggages, babySeatCount: babySeats,
    })
    if (selectionError) {
      setFormError(selectionError)
      return 'selection'
    }
    if (flightNumber.trim() && !/^[A-Za-z0-9 -]{1,20}$/.test(flightNumber.trim())) {
      setFormError('Please enter a valid flight number (up to 20 letters, digits, spaces or hyphens).')
      focusField(flightRef.current)
      return 'flight'
    }
    setFormError('')
    try {
      sessionStorage.setItem(
        'bookingTransferInfo',
        JSON.stringify({
        dropOffLocation: dropOffLocation.trim(),
        vehicleName: selectedVehicle.name,
        tripType,
        passengerCount: safePassengers,
        pickUpDate,
        pickUpLocation: pickUpLocation.trim(),
        pickUpTime,
        returnDate: tripType === 'round-trip' ? returnDate : undefined,
        returnTime: tripType === 'round-trip' ? returnTime : undefined,
        price,
        currency: 'GBP',
        vehicleId: effectiveVehicleId,
        flightNumber: flightNumber.trim() || undefined,
        luggageCount: safeLuggages,
        babySeatCount: babySeats,
        }),
      )
    } catch {
      setFormError('Your browser could not save the transfer details. Please enable site storage and try again.')
      return 'storage'
    }
    try {
      sessionStorage.removeItem('lastBookingReceipt')
    } catch {
      // Continue when browser storage is unavailable.
    }
    navigate('/booking/passenger' + airportQuery(code), { state: journeyState })
  }

  return (
    <div className="bg-background text-on-background min-h-screen">
      <PublicNavbar />

      <main ref={transferRef} className="pt-24 sm:pt-32 pb-20 px-4 sm:px-margin-page max-w-7xl mx-auto">
        <BookingStepper activeStep={1} />
        {catalogueHost(window.location.hostname) && <label className="mb-3 flex items-center gap-3 text-sm font-bold text-admin-primary sm:mb-5 sm:block">
          {t('Airport')}
          <select id="booking-airport" className="block min-h-12 min-w-0 w-full sm:mt-2 rounded-lg border border-outline-variant bg-white px-4 text-base sm:max-w-sm"
            value={code} onChange={(event) => {
              const next = event.target.value
              // A new airport starts a new flow. Never carry the old fare, leg or vehicle.
              navigate({ search: '?origin=' + next + '&changeAirport=1' })
            }}>
            {Object.entries(airportNames).map(([id, name]) => <option key={id} value={id}>{t(name)} ({id})</option>)}
          </select>
        </label>}
        {pricesLoading && <p role="status">{t("Loading current prices...")}</p>}
        {pricesError && <div role="alert">{t(pricesError)} <button type="button" onClick={refreshPrices}>{t("Refresh prices")}</button></div>}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-grid items-start">
          <section className="lg:col-span-8 bg-white border border-outline-variant rounded-xl p-8 booking-card">
            <div className="mb-4 sm:mb-8">
              <h1 className="font-title-lg text-xl font-bold sm:text-title-lg text-admin-primary mb-2">
                {t("Transfer Information")}
              </h1>
              <div className="space-y-2 text-sm text-slate-700" data-transfer-preview>
                {routeReady && availableVehicles.length > 0 ? <>
                  <div className="font-semibold text-admin-primary break-words">
                    <p>{t(pickUpLocation)} → {t(dropOffLocation)}</p>
                    <p className="text-xs font-medium text-slate-600">{tripType === 'round-trip' ? t("Return total per vehicle") : t("One way per vehicle")}</p>
                  </div>
                  {quickChoices.length > 1 && <QuickFares quickChoices={quickChoices} effectiveVehicleId={effectiveVehicleId}
                    safePassengers={safePassengers} safeLuggages={safeLuggages} onSelect={selectVehicle} />}
                  <div role="status" aria-live="polite" aria-atomic="true">
                    {priceDisplay ? quickSelection ? <>
                      <span className="sr-only">{selectedVehicle.name} {formatCurrency(priceDisplay.amount, 'GBP', language)}</span>
                      <PriceDisplay {...priceDisplay} savingsOnly />
                    </> : <div className="flex flex-wrap items-baseline gap-x-2">
                      <strong data-selected-fare className="text-xl text-admin-primary"><PriceDisplay {...priceDisplay} compact /></strong>
                      <span>{selectedVehicle.name}</span>
                    </div> : <p>{t("Select Vehicle Type")}</p>}
                  </div>
                  <p data-fixed-fare className="text-sm font-medium leading-5 text-admin-primary">{paymentCopy[language].fixedFare}</p>
                </> : !pricesLoading && !pricesError && <p role="status">{routeDestination
                  ? t("No fare available for this route. Please contact us.")
                  : t("Choose a destination to see the price before entering your travel dates.")}</p>}
                <p>{t("No deposit. Pay your driver in cash in GBP or the quoted EUR amount.")}{" "}
                  <a className="underline underline-offset-2" href={language === 'tr' ? '/tr/booking-policy' : '/booking-policy'} target="_blank" rel="noopener noreferrer">{t("Changes and cancellations")}</a>
                </p>
              </div>
            </div>

            <AnalyticsConsent booking />
            <RequiredFieldNote />
            <form id="transfer-details" noValidate className="space-y-8" onSubmit={submitTransfer} onChangeCapture={() => { setFormError(''); trackInteraction() }}
              onClickCapture={event => {
                if (event.target instanceof Element && event.target.closest('button[type="button"]')) trackInteraction()
              }}>
              <div className="inline-flex p-1 bg-slate-100 rounded-lg border border-outline-variant">
                <button
                  className={`px-8 py-2 rounded-md font-label-sm text-label-sm transition-all ${
                    tripType === 'one-way'
                      ? 'bg-admin-primary text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                  aria-pressed={tripType === 'one-way'}
                  onClick={() => setTripType('one-way')}
                  type="button"
                >
                  {t("One Way")}
                </button>
                <button
                  className={`px-8 py-2 rounded-md font-label-sm text-label-sm transition-all ${
                    tripType === 'round-trip'
                      ? 'bg-admin-primary text-white'
                      : 'text-slate-600 hover:bg-white'
                  }`}
                  aria-pressed={tripType === 'round-trip'}
                  onClick={() => setTripType('round-trip')}
                  type="button"
                >
                  {t("Round Trip")}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                <div className="space-y-2">
                  <label htmlFor="booking-pickup" className="font-label-sm text-label-sm text-slate-600 block">{t("Pickup Location")}<RequiredMark /></label>
                  <select id="booking-pickup" aria-label={t("Pickup Location")} className="w-full px-4 py-3 border border-outline-variant rounded-lg" value={pickUpLocation} onChange={(event) => { const next = event.target.value; setPickUpLocation(next); setDropOffLocation(next === airport ? '' : airport); setFormError('') }}>
                    <option value={airport}>{regional ? t(airport) + ' (' + code + ')' : t("Dalaman Airport (DLM)")}</option>
                    {groupedDestinationOptions.map((group) => (
                      <optgroup key={group.label} label={t(group.label)}>
                        {group.names.map((destination) => <option key={destination} value={destination}>{t(destination)}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="booking-destination" className="font-label-sm text-label-sm text-slate-600 block">{t("Destination")}<RequiredMark /></label>
                  <select id="booking-destination" aria-label={t("Destination")} className="w-full px-4 py-3 border border-outline-variant rounded-lg" value={dropOffLocation} onChange={(event) => setDropOffLocation(event.target.value)}>
                    <option value="">{t("Select destination")}</option>
                    {pickUpLocation !== airport && <option value={airport}>{regional ? t(airport) + ' (' + code + ')' : t("Dalaman Airport (DLM)")}</option>}
                    {pickUpLocation === airport && groupedDestinationOptions.map((group) => (
                      <optgroup key={group.label} label={t(group.label)}>
                        {group.names.map((destination) => <option key={destination} value={destination}>{t(destination)}</option>)}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
                <span>{regional ? t(airport) + ' ↔ ' + t('Destination') : t("Published prices cover transfers between Dalaman Airport and the destinations listed above, in either direction.")}</span>
                <button type="button" className="rounded-lg border border-outline-variant px-4 py-2 font-semibold text-admin-primary hover:bg-slate-50" onClick={() => {
                  if (!dropOffLocation) return
                  setPickUpLocation(dropOffLocation)
                  setDropOffLocation(pickUpLocation)
                  setFormError('')
                }}>{t("⇄ Swap pickup and destination")}</button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-stack-md">
                <p id="transfer-local-time" className="text-sm font-semibold text-admin-primary md:col-span-3">{paymentCopy[language].localTime}</p>
                <TextField
                  icon="calendar_today"
                  label={t("Pickup Date")} required
                  type="date"
                  min={today}
                  value={pickUpDate}
                  onFocus={refreshToday}
                  inputRef={pickupDateRef}
                  error={pickupDateError ? t(pickupDateError) : undefined}
                  onChange={(value) => {
                    refreshToday()
                    setPickUpDate(value)
                    setFormError('')
                    if (value) trackBookingStage('booking_date_entered', flow)
                  }}
                />
                <TextField
                  icon="schedule"
                  label={t("Pickup Time")} required
                  inputRef={pickupTimeRef}
                  type="time"
                  value={pickUpTime}
                  onChange={(value) => {
                    setPickUpTime(value)
                    if (value) trackBookingStage('booking_time_entered', flow)
                  }}
                />
                <TextField inputRef={flightRef} icon="flight_takeoff" label={t("Flight Number (optional)")} placeholder="TK1234" value={flightNumber} onChange={(value) => setFlightNumber(normalizeFlightNumber(value))} />
              </div>

              {tripType === 'round-trip' && (
                <div className="space-y-3 rounded-lg border border-outline-variant bg-slate-50 p-4">
                  <p className="font-semibold">{t("Return journey:")} {dropOffLocation ? t(dropOffLocation) : t("Destination")} → {t(pickUpLocation)}</p>
                  <p className="text-sm text-slate-600">{t("Choose when you want to travel back. Your return does not have to be on the same day or at the same time.")}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                    <TextField icon="calendar_today" label={t("Return Date")} required type="date"
                      min={minReturnDate} value={returnDate} onFocus={refreshToday}
                      inputRef={returnDateRef} error={returnDateError ? t(returnDateError) : undefined}
                      onChange={(value) => { refreshToday(); setReturnDate(value); setFormError('') }} />
                    <TextField icon="schedule" label={t("Return Time")} required type="time" value={returnTime}
                      inputRef={returnTimeRef} error={returnTimeError ? t(returnTimeError) : undefined}
                      onChange={(value) => { setReturnTime(value); setFormError('') }} />
                  </div>
                </div>
              )}

              <div className="space-y-3" data-vehicle-picker>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-admin-primary">{t("Select Vehicle Type")}</h2>
                    <p className="mt-1 text-sm text-slate-600">{t("Luggage allowance changes with your vehicle selection.")}</p>
                  </div>
                  <VehicleViewSwitch view={vehicleView} onChange={setVehicleView} />
                </div>
                <VehicleAmenities />
                {availableVehicles.length > 1 && <button type="button" aria-expanded={compareVehicles} aria-controls="booking-vehicles"
                  className="sm:hidden min-h-11 w-full rounded-lg border border-admin-primary px-3 py-2 font-semibold text-admin-primary"
                  onClick={() => setCompareVehicles(shown => !shown)}>
                  {compareVehicles ? t("Show selected vehicle") : t("Compare vehicles")}
                  <span aria-hidden="true"> {compareVehicles ? '−' : '+'}</span>
                </button>}
                <div id="booking-vehicles" className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {availableVehicles.map((vehicle) => {
                    const isSelected = effectiveVehicleId === vehicle.id
                    const vehiclePrice = findPriceDisplay(routeDestination, vehicle.id, tripType)
                    const refreshments = complimentaryDrinks(vehicle, language)
                    const hideOnMobile = !compareVehicles && !isSelected && (!routeDestination || vehicleReady)

                    return (
                      <button
                        className={`min-w-0 flex-col rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary ${hideOnMobile ? 'hidden sm:flex' : 'flex'} ${
                          isSelected
                            ? 'border-admin-primary bg-primary-fixed/20 ring-1 ring-inset ring-admin-primary'
                            : 'border-outline-variant bg-white hover:border-admin-primary'
                        }`}
                        key={vehicle.id}
                        onClick={() => selectVehicle(vehicle.id)}
                        type="button"
                        aria-pressed={isSelected}
                      >
                        <VehiclePhoto vehicleId={vehicle.id} name={vehicle.name} view={vehicleView}
                          className="aspect-[3/2] shrink-0 rounded-lg" />
                        <div className="mt-3 flex w-full items-start justify-between gap-2">
                          <h3 className="min-w-0 text-base font-bold leading-6 text-admin-primary">{vehicle.name}</h3>
                          <span aria-hidden="true" className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                            isSelected ? 'bg-secondary text-white' : 'border border-slate-300'
                          }`}>
                            {isSelected && <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor"
                              strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m3 8 3 3 7-7" /></svg>}
                          </span>
                        </div>
                        <p className="mt-1 text-xs leading-5 text-slate-600">
                          {t("Max")} {vehicle.maxPassengers} {t("passengers")}{vehicle.maxLuggage === null ? '' : `, ${vehicle.maxLuggage} ${t("luggage")}`}
                        </p>
                        {refreshments && (
                          <span className="mt-2 flex max-w-full items-center gap-1.5 rounded-lg bg-teal-50 px-2 py-1 text-xs font-semibold leading-5 text-teal-800">
                            <span aria-hidden="true" className="material-symbols-outlined w-4 shrink-0 overflow-hidden text-base">water_drop</span>
                            <span className="min-w-0 [overflow-wrap:anywhere]">{refreshments}</span>
                          </span>
                        )}
                        <div className="mt-auto w-full pt-3">
                          <span data-selected-fare={isSelected ? '' : undefined}
                            className="block border-t border-slate-200 pt-2 text-sm font-semibold text-admin-primary">
                            {vehiclePrice ? <PriceDisplay {...vehiclePrice} compact /> : t("Select destination")}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-stack-md">
                <CounterField
                  label={t("Passengers")}
                  min={1}
                  max={maxAllowedPassengers}
                  value={safePassengers}
                  onChange={setPassengers}
                />
                <CounterField
                  label={t("Luggages")}
                  min={0}
                  max={maxAllowedLuggage}
                  value={safeLuggages}
                  onChange={setLuggages}
                />
                <CounterField
                  label={t("Baby Seats")}
                  min={0}
                  max={2}
                  value={babySeats}
                  onChange={setBabySeats}
                />
              </div>

              {overCapacity && <p role="alert" tabIndex={-1} id="vehicle-capacity-warning" className="text-error">
                {t("Your group or luggage exceeds this vehicle’s capacity. Choose a larger vehicle or adjust the counts.")}
              </p>}
            </form>
            <div className="transfer-actions sm:mt-8 border-t border-outline-variant bg-white pt-2 sm:pt-8">
              {formError && <p role="alert" className="mb-2 text-sm text-error">{t(formError)}</p>}
              <div className="flex items-center justify-end gap-3">
                {fareReady && priceDisplay && <strong data-selected-fare className="sm:hidden whitespace-nowrap tabular-nums text-admin-primary">
                  {formatCurrency(priceDisplay.amount, 'GBP', language)}
                </strong>}
                <button
                  form="transfer-details"
                  className="min-w-0 min-h-12 flex-1 sm:flex-none px-2 py-3 sm:px-12 sm:py-4 bg-admin-primary text-on-primary text-sm font-semibold sm:font-title-md sm:text-title-md rounded-lg hover:opacity-90 transition-all flex items-center justify-center gap-2 group"
                  type="submit"
                >
                  {t("Next: Passenger Details")}
                  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M4 12h16m-7-7 7 7-7 7" />
                  </svg>
                </button>
              </div>
            </div>
          </section>

          <BookingSummary
            babySeats={babySeats}
            passengers={safePassengers}
            selectedVehicle={selectedVehicle}
            pickUpLocation={pickUpLocation}
            dropOffLocation={dropOffLocation}
            pickUpDate={pickUpDate}
            pickUpTime={pickUpTime}
            priceDisplay={priceDisplay}
            priceGbp={price}
            tripType={tripType}
          />
        </div>
        <div className="mt-6"><BookingPolicyLinks /></div>
      </main>

      <BookingFooter airport={airport} />
    </div>
  )
}

function QuickFares({ quickChoices, effectiveVehicleId, safePassengers, safeLuggages, onSelect }: {
  quickChoices: { vehicle: (typeof bookingVehicles)[number]; fare: TransferPriceDisplay }[]
  effectiveVehicleId: string
  safePassengers: number
  safeLuggages: number
  onSelect: (id: string) => void
}) {
  const { language } = useLanguage()
  const t = useBookingCopy()
  return <div role="group" aria-label={t("Select Vehicle Type")} data-quick-fares
    className={quickChoices.length === 3 ? 'grid grid-cols-3 gap-1.5 sm:gap-3' : 'grid grid-cols-2 gap-2'}>
    {quickChoices.map(({ vehicle, fare }) => {
      const selected = effectiveVehicleId === vehicle.id
      const fits = safePassengers <= vehicle.maxPassengers && safeLuggages <= vehicle.maxLuggage
      const limits = t("Max") + ' ' + vehicle.maxPassengers + ' ' + t("passengers") + ', ' + vehicle.maxLuggage + ' ' + t("luggage")
      return <button key={vehicle.id} type="button" aria-pressed={selected} disabled={!fits}
        data-quick-vehicle={vehicle.id} title={limits} onClick={() => onSelect(vehicle.id)}
        className={`min-w-0 scroll-mt-24 scroll-mb-28 rounded-lg border px-1 py-2 text-admin-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-primary disabled:cursor-not-allowed disabled:line-through ${selected
          ? 'border-admin-primary bg-primary-fixed/20 ring-1 ring-inset ring-admin-primary'
          : 'border-outline-variant bg-white hover:border-admin-primary'}`}>
        <span className="flex min-h-8 items-center justify-center text-xs font-semibold leading-4 sm:text-sm">
          {selected && <span aria-hidden="true" className="mr-0.5">✓</span>}{vehicle.name}
        </span>
        <strong data-selected-fare={selected ? '' : undefined} className="block break-words text-base leading-6 tabular-nums sm:text-lg">
          {formatCurrency(fare.amount, 'GBP', language)}
        </strong>
        <span className="sr-only">{limits}</span>
        <span aria-hidden="true" className="flex items-center justify-center gap-1 text-xs text-slate-700">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="8" cy="4" r="3" /><path d="M2 15v-1a6 5 0 0 1 12 0v1" />
          </svg>{vehicle.maxPassengers}
          <svg className="ml-1" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
            <rect x="2" y="4" width="12" height="10" rx="2" /><path d="M6 4V2h4v2M5 7v4m6-4v4" />
          </svg>{vehicle.maxLuggage}
        </span>
      </button>
    })}
  </div>
}

function BookingStepper({ activeStep }: { activeStep: number }) {
  const t = useBookingCopy()
  const steps = [t("Transfer"), t("Passenger"), t("Confirmation")]

  return (
    <div className="w-full max-w-4xl mx-auto mb-3 sm:mb-12">
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const stepNumber = index + 1
          const isActive = stepNumber === activeStep

          return (
            <div className="flex items-center flex-1 last:flex-none" key={step}>
              <div className="flex flex-col items-center gap-2">
                <div
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold ${
                    isActive
                      ? 'bg-admin-primary text-on-primary'
                      : 'bg-slate-200 text-slate-600 border border-outline-variant'
                  }`}
                >
                  {stepNumber}
                </div>
                <span
                  className={`font-label-sm text-label-sm ${
                    isActive ? 'text-admin-primary' : 'text-slate-600'
                  }`}
                >
                  {step}
                </span>
              </div>
              {stepNumber < steps.length && (
                <div
                  className={`stepper-line mx-1 sm:mx-4 ${
                    stepNumber < activeStep ? 'bg-admin-primary' : 'bg-slate-200'
                  }`}
                />
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

function TextField({
  icon,
  label,
  onChange,
  placeholder,
  type = 'text',
  min,
  onFocus,
  value,
  required = false,
  inputRef,
  error,
}: {
  icon: 'calendar_today' | 'schedule' | 'flight_takeoff'
  label: string
  required?: boolean
  onChange?: (value: string) => void
  placeholder?: string
  type?: string
  min?: string
  onFocus?: () => void
  value?: string
  inputRef?: Ref<HTMLInputElement>
  error?: string
}) {
  const fieldId = useId()
  return (
    <div className="space-y-2">
      <label htmlFor={fieldId} className="font-label-sm text-label-sm text-slate-600">
        {label}{required && <RequiredMark />}
      </label>
      <div className="relative">
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round"
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-500">
          {icon === 'calendar_today' ? <path d="M4 5h16v16H4zM8 3v5m8-5v5M4 10h16" />
            : icon === 'schedule' ? <><circle cx="12" cy="12" r="9" /><path d="M12 6v6l4 2" /></>
            : <path d="m3 13 8-5V4a1 1 0 0 1 2 0v4l8 5v2l-8-2v5l3 2v1l-4-1-4 1v-1l3-2v-5l-8 2z" />}
        </svg>
        <input
          id={fieldId}
          ref={inputRef}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? fieldId + '-error' : type === 'date' || type === 'time' ? 'transfer-local-time' : undefined}
          required={required}
          className="w-full pl-10 pr-4 py-3 border border-outline-variant rounded-lg focus:ring-2 focus:ring-admin-primary focus:border-admin-primary font-body-md text-body-md outline-none"
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={placeholder}
          type={type}
          min={min}
          onFocus={onFocus}
          value={value}
        />
      </div>
      {error && <p id={fieldId + '-error'} role="alert" className="text-sm text-error">{error}</p>}
    </div>
  )
}

function CounterField({
  label,
  min,
  max,
  onChange,
  value,
}: {
  label: string
  min: number
  max: number
  onChange: (value: number) => void
  value: number
}) {
  const t = useBookingCopy()
  const fieldId = useId()
  return (
    <div className="space-y-2">
      <label htmlFor={fieldId} className="font-label-sm text-label-sm text-slate-600">
        {label}
      </label>
      <div className="flex items-center border border-outline-variant rounded-lg overflow-hidden">
        <button
          className="px-4 py-3 hover:bg-slate-100 text-admin-primary"
          disabled={value <= min}
          aria-label={`${t("Decrease")} ${label}`}
          onClick={() => onChange(Math.max(min, value - 1))}
          type="button"
        >
          <span translate="no" className="material-symbols-outlined">remove</span>
        </button>
        <input
          id={fieldId}
          className="w-full text-center border-none font-body-md text-body-md focus:ring-0"
          readOnly
          type="text"
          value={value}
        />
        <button
          className="px-4 py-3 hover:bg-slate-100 text-admin-primary"
          disabled={value >= max}
          aria-label={`${t("Increase")} ${label}`}
          onClick={() => onChange(Math.min(max, value + 1))}
          type="button"
        >
          <span translate="no" className="material-symbols-outlined">add</span>
        </button>
      </div>
    </div>
  )
}

function BookingSummary({
  babySeats,
  passengers,
  selectedVehicle,
  pickUpLocation,
  dropOffLocation,
  pickUpDate,
  pickUpTime,
  priceDisplay,
  priceGbp,
  tripType,
}: {
  babySeats: number
  passengers: number
  selectedVehicle: (typeof bookingVehicles)[number]
  pickUpLocation: string
  dropOffLocation: string
  pickUpDate: string
  pickUpTime: string
  priceDisplay: TransferPriceDisplay | null
  priceGbp: number | null
  tripType: 'one-way' | 'round-trip'
}) {
  const t = useBookingCopy()
  const { language } = useLanguage()
  return (
    <aside className="lg:col-span-4 sticky top-24">
      <div className="bg-white border border-outline-variant rounded-xl overflow-hidden booking-card">
        <div className="bg-admin-primary p-6 text-on-primary">
          <h2 className="font-title-md text-title-md">{t("Booking Summary")}</h2>
          <p className="font-label-xs text-label-xs opacity-70">
            {t("Review your trip details")}
          </p>
        </div>
        <div className="p-6 space-y-6">
          <div className="flex gap-4">
            <div className="flex flex-col items-center gap-1 py-1">
              <div className="w-3 h-3 rounded-full border-2 border-admin-primary bg-white" />
              <div className="w-0.5 flex-1 border-l-2 border-dashed border-outline-variant" />
              <div className="w-3 h-3 rounded-full bg-secondary" />
            </div>
            <div className="flex-1 space-y-4">
              <SummaryLocation label={t("Pickup")} value={t(pickUpLocation)} />
              <SummaryLocation
                label={t("Dropoff")}
                value={dropOffLocation ? t(dropOffLocation) : t("Select destination")}
              />
            </div>
          </div>

          <hr className="border-outline-variant" />

          <div className="space-y-4">
            <SummaryRow
              icon="directions_car"
              label={t("Vehicle")}
              value={selectedVehicle.name}
            />
            <SummaryRow
              icon="group"
              label={t("Passengers")}
              value={String(passengers)}
            />
            <SummaryRow
              icon="child_care"
              label={t("Baby Seats")}
              value={String(babySeats)}
            />
            <SummaryRow
              icon="calendar_today"
              label={t("Date & Time")}
              value={pickUpDate && pickUpTime ? bookingScheduleLabel(`${pickUpDate} ${pickUpTime}`, language) : t("Select date and time")}
            />
          </div>

          <hr className="border-outline-variant" />

          <div className="pt-2">
            <div className="flex justify-between items-center mb-2">
              <span className="font-body-md text-body-md text-slate-600">
                {t("Subtotal")}
              </span>
              <span className="font-label-sm text-label-sm text-admin-primary">
                {priceGbp === null ? t("Price on request") : <PriceDisplay amount={priceGbp} compact />}
              </span>
            </div>

            <div className="flex justify-between items-end bg-slate-100 p-4 rounded-lg">
              <div>
                <span className="font-label-xs text-label-xs text-slate-600 uppercase">
                  {t("Estimated Total")}
                </span>
                <div data-selected-fare className="font-title-lg text-title-lg text-admin-primary">
                  {priceDisplay ? <PriceDisplay {...priceDisplay} /> : t("Price on request")}
                </div>
              </div>
              <div className="text-[10px] text-slate-600 text-right">
                {t("Review the published fare before submitting")}
              </div>
            </div>
          </div>

          <CashPaymentSummary amountGbp={priceGbp} tripType={tripType} startsAtAirport={!!airportCode(pickUpLocation)} />

          <div className="flex items-center gap-3 p-3 bg-secondary/10 rounded-lg">
            <span translate="no"
              className="material-symbols-outlined text-secondary"
              style={{ fontVariationSettings: "'FILL' 1" }}
            >
              verified_user
            </span>
            <span className="text-[12px] text-slate-800 font-medium leading-tight">
              {paymentCopy[language].bookingRequest}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-center gap-6">
        <img
          alt=""
          className="h-6 opacity-40 grayscale"
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuDTtYdWvT_DAGPuhBEsSWELdGFgiUSnKFofsHvXY-u8Y6S6yEFbg62MoFIBLlvGJWjPLz05CUuyd-yR48jNWhNNwCUv5JjsXWyuvIT1tkIDsD1qTdhrIdolO8OBxVwb_gIghIV5DA-8YwMOq9PrEMVw5-Ay8C0yoaatvKfrU4yvO_jf-ddqB4KLib5nsF13XkScYbr6x-ilp4ceyXVUjxoXd-qDeKByxneJ8SxYi0K7RuyffPDGOKOCvWiZN8JMtsxtyweL-x0xvXI"
        />
      </div>
    </aside>
  )
}

function SummaryLocation({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="font-label-xs text-label-xs text-slate-600 uppercase tracking-wider">
        {label}
      </p>
      <p className="font-label-sm text-label-sm text-admin-primary">{value}</p>
    </div>
  )
}

function SummaryRow({
  icon,
  label,
  value,
}: {
  icon: string
  label: string
  value: string
}) {
  return (
    <div className="flex justify-between items-center">
      <div className="flex items-center gap-2 text-slate-600">
        <span translate="no" className="material-symbols-outlined text-[20px]">{icon}</span>
        <span className="font-body-md text-body-md">{label}</span>
      </div>
      <span className="font-label-sm text-label-sm text-admin-primary">
        {value}
      </span>
    </div>
  )
}

function BookingFooter({ airport }: { airport: string }) {
  const t = useBookingCopy()
  return (
    <footer className="w-full py-8 bg-slate-200 border-t border-outline-variant mt-12">
      <div className="max-w-7xl mx-auto px-margin-page flex flex-col gap-2">
        <img src="/dalamanway-logo.svg?v=dw-307c59f2" alt={t("DalamanWay — Private Airport Transfers")} className="h-12 w-auto max-w-[240px] object-contain" />
        <p className="font-body-md text-body-sm text-slate-600">
          {airport === airportNames.DLM ? t("Private airport transfer booking requests for Dalaman and nearby destinations.") : t(airport)}
        </p>
        <p className="font-body-md text-body-sm text-slate-600">
          {t("Prices are shown in GBP. Your booking is confirmed after it is successfully saved.")}
        </p>
        <p className="font-body-md text-body-sm text-slate-600">
          {t("Contact:")} <a href={`mailto:${supportEmail}`} className="underline">{supportEmail}</a>
        </p>
        <p className="font-body-md text-body-sm text-slate-600">
          © {new Date().getFullYear()} DalamanWay. <CookieSettingsLink />
        </p>
      </div>
    </footer>
  )
}
