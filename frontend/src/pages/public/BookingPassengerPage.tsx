import { sanitizePersonName, isValidPersonName, isValidEmail, passengerDiallingCode, passengerNationalNumber } from '../../shared/utils/inputValidation'
import { bookingScheduleLabel } from '../../features/booking/formatters'
import { AnalyticsConsent } from '../../features/analytics/AnalyticsConsent'
import { useLanguage } from '../../shared/localization/language'
import { useBookingCopy } from '../../shared/localization/bookingCopy'
import { useEffect, useId, useRef, useState, type Ref } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { BookingPolicyLinks } from './BookingPolicyLinks'
import { PublicNavbar } from './PublicNavbar'
import { RequiredFieldNote, RequiredMark } from '../../components/RequiredFieldNote'
import { trackBookingStage } from '../../features/analytics/analytics'
import { useAnalyticsConsent } from '../../features/analytics/useAnalyticsConsent'
import { bookingFlowId } from '../../features/booking/receipt'
import { ProcessingButton } from '../../components/ProcessingButton'
import { useAsyncAction } from '../../hooks/useAsyncAction'
import { validateTransferSelection } from '../../features/booking/validateTransferSelection'
import { validateTransferSchedule } from '../../features/booking/validateTransferSchedule'

import { CashPaymentSummary } from '../../features/booking/CashPaymentSummary'
import { airportCode, airportNames, airportQuery, requestedAirport } from '../../features/booking/airportSelection'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import { isValidCashFare } from '../../features/booking/paymentTerms'
import { PriceDisplay } from '../../components/PriceDisplay'

const dialingCodes = [
  { code: '+90', label: '🇹🇷 +90' },
  { code: '+44', label: '🇬🇧 +44' },
  { code: '+49', label: '🇩🇪 +49' },
  { code: '+7', label: '🇷🇺 +7' },
  { code: '+33', label: '🇫🇷 +33' },
  { code: '+41', label: '🇨🇭 +41' },
  { code: '+1', label: '🇺🇸 +1' },
  { code: '+370', label: '🇱🇹 +370' },
]

type SavedPassenger = {
  customerName?: string
  phoneNumber?: string
  email?: string
  countryOfResidence?: string
  transferAddress?: string
  hotelName?: string
  specialRequests?: string
}

function readPassengerDraft(): SavedPassenger {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem('bookingPassengerInfo') || '{}')
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    const raw = value as Record<string, unknown>
    const readString = (key: string) => typeof raw[key] === 'string' ? raw[key] as string : undefined
    return {
      customerName: readString('customerName'),
      phoneNumber: readString('phoneNumber'),
      email: readString('email'),
      countryOfResidence: readString('countryOfResidence'),
      transferAddress: readString('transferAddress'),
      hotelName: readString('hotelName'),
      specialRequests: readString('specialRequests'),
    }
  } catch {
    return {}
  }
}

function isAirportPickup(): boolean {
  try {
    const saved = JSON.parse(sessionStorage.getItem('bookingTransferInfo') || '{}')
    return !!airportCode(saved?.pickUpLocation)
  } catch {
    return true
  }
}

function focusInvalidContact(input: HTMLElement | null) {
  input?.focus({ preventScroll: true })
  input?.scrollIntoView({ block: 'center', behavior: 'instant' })
}

export function BookingPassengerPage() {
  const t = useBookingCopy()
  const navigate = useNavigate()
  const { state: journeyState, search } = useLocation()
  const origin = requestedAirport(search)
  const suffix = origin === 'invalid' ? '' : airportQuery(origin)
  const flow = bookingFlowId(journeyState)
  const analyticsAllowed = useAnalyticsConsent()
  useEffect(() => {
    if (analyticsAllowed) trackBookingStage('booking_passenger_step', flow)
  }, [analyticsAllowed, flow])
  const { processing, run } = useAsyncAction()
  const [draft] = useState(readPassengerDraft)
  const [firstName, setFirstName] = useState(() => draft.customerName?.trim().split(/\s+/)[0] ?? '')
  const [lastName, setLastName] = useState(() => draft.customerName?.trim().split(/\s+/).slice(1).join(' ') ?? '')
  const savedPhone = draft.phoneNumber ?? ''
  const savedCountryCode = dialingCodes.find(({ code }) => savedPhone.startsWith(code))?.code
  const [phoneNumber, setPhoneNumber] = useState(() => savedCountryCode ? savedPhone.slice(savedCountryCode.length) : '')
  const [countryCode, setCountryCode] = useState(() => {
    const locale = navigator.language.toLowerCase()
    return savedCountryCode ?? (locale === 'en-gb' ? '+44' : locale === 'de-de' ? '+49' : '+90')
  })
  const manualDiallingCode = useRef(Boolean(savedCountryCode))
  const firstNameRef = useRef<HTMLInputElement>(null)
  const lastNameRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const emailRef = useRef<HTMLInputElement>(null)
  const [email, setEmail] = useState(draft.email ?? '')
  const [countryOfResidence, setCountryOfResidence] = useState(draft.countryOfResidence ?? '')
  const [transferAddress, setTransferAddress] = useState(draft.transferAddress ?? '')
  const [hotelName, setHotelName] = useState(draft.hotelName ?? '')
  const [specialRequests, setSpecialRequests] = useState(draft.specialRequests ?? '')
  const [error, setError] = useState('')
  const [invalidField, setInvalidField] = useState<'firstName' | 'lastName' | 'phone' | 'email' | 'country' | 'address' | null>(null)
  const emailError = invalidField === 'email' ? error : ''
  const phoneError = invalidField === 'phone' ? error : ''

  function handleSubmit() {
    setError('')
    setInvalidField(null)
    let savedTransferInfo: string | null
    try {
      savedTransferInfo = sessionStorage.getItem('bookingTransferInfo')
    } catch {
      setError('Browser storage is unavailable. Please enable site storage and retry.')
      return false
    }
    if (!savedTransferInfo) {
      setError('Please fill transfer information first.')
      return false
    }
    if (!isValidPersonName(firstName) || !isValidPersonName(lastName)) {
      const firstInvalid = !isValidPersonName(firstName)
      setInvalidField(firstInvalid ? 'firstName' : 'lastName')
      setError(!firstName.trim() || !lastName.trim()
        ? 'Please complete your name, phone number and email address.'
        : 'First and last names must contain at least 2 letters and cannot contain numbers or symbols.')
      focusInvalidContact(firstInvalid ? firstNameRef.current : lastNameRef.current)
      return false
    }
    const digits = passengerNationalNumber(phoneNumber, countryCode)
    if (digits === null) {
      const guidance: Record<string, string> = {
        '+44': 'Check your UK number. You can enter 07700 900982 or +44 7700 900982.',
        '+90': 'Turkish mobile numbers must contain 10 digits and start with 5 (without +90).',
        '+1': 'US and Canadian numbers must contain 10 digits (without +1).',
        '+7': 'Enter 10 digits after the +7 dialing code.',
      }
      setInvalidField('phone')
      setError(guidance[countryCode] ?? 'Enter a valid national number: at least 7 digits and no more than 15 digits including the country code.')
      focusInvalidContact(phoneRef.current)
      return false
    }
    if (!isValidEmail(email)) {
      setInvalidField('email')
      setError('Please enter a valid email address.')
      focusInvalidContact(emailRef.current)
      return false
    }
    let transferInfo: Record<string, unknown>
    try {
      const parsed: unknown = JSON.parse(savedTransferInfo)
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('Invalid transfer draft')
      transferInfo = parsed as Record<string, unknown>
    } catch {
      setError('Transfer details could not be read. Please return to the transfer step.')
      return false
    }
    const selectionError = validateTransferSelection({
      pickUpLocation: typeof transferInfo.pickUpLocation === 'string' ? transferInfo.pickUpLocation : undefined,
      dropOffLocation: typeof transferInfo.dropOffLocation === 'string' ? transferInfo.dropOffLocation : undefined,
      vehicleId: typeof transferInfo.vehicleId === 'string' ? transferInfo.vehicleId : undefined,
      tripType: transferInfo.tripType === 'round-trip' ? 'round-trip' : transferInfo.tripType === 'one-way' ? 'one-way' : undefined,
      passengerCount: typeof transferInfo.passengerCount === 'number' ? transferInfo.passengerCount : undefined,
      luggageCount: typeof transferInfo.luggageCount === 'number' ? transferInfo.luggageCount : undefined,
      babySeatCount: typeof transferInfo.babySeatCount === 'number' ? transferInfo.babySeatCount : undefined,
    })
    if (selectionError) {
      setError(selectionError)
      return false
    }
    const scheduleError = validateTransferSchedule({
      pickUpDate: typeof transferInfo.pickUpDate === 'string' ? transferInfo.pickUpDate : undefined,
      pickUpTime: typeof transferInfo.pickUpTime === 'string' ? transferInfo.pickUpTime : undefined,
      tripType: transferInfo.tripType === 'round-trip' ? 'round-trip' : 'one-way',
      returnDate: typeof transferInfo.returnDate === 'string' ? transferInfo.returnDate : undefined,
      returnTime: typeof transferInfo.returnTime === 'string' ? transferInfo.returnTime : undefined,
    })
    if (scheduleError) {
      setError(scheduleError)
      return false
    }
    if (!countryOfResidence) {
      setInvalidField('country')
      setError('Please select your country of residence.')
      focusInvalidContact(document.getElementById('country-of-residence'))
      return false
    }
    if (!transferAddress.trim()) {
      setInvalidField('address')
      setError('Please enter the exact hotel, accommodation or transfer address in Turkey.')
      focusInvalidContact(document.getElementById('passenger-transfer-address'))
      return false
    }
    if (firstName.trim().length > 80 || lastName.trim().length > 80 || transferAddress.trim().length > 250 || hotelName.trim().length > 120 || specialRequests.trim().length > 1000) {
      setError('Please shorten the name, transfer address or special requests before continuing.')
      return false
    }
    try {
      sessionStorage.setItem('bookingPassengerInfo', JSON.stringify({
      customerName: `${firstName.trim()} ${lastName.trim()}`,
      phoneNumber: `${countryCode}${digits}`,
      email: email.trim().toLowerCase(),
      countryOfResidence,
      transferAddress: transferAddress.trim(),
      hotelName: hotelName.trim(),
      specialRequests: specialRequests.trim(),
      }))
    } catch {
      setError('Your browser could not save the passenger details. Please enable site storage and try again.')
      return false
    }
    navigate('/booking/confirmation' + suffix, { state: journeyState })
    return true
  }

  return (
    <div className="bg-surface text-on-surface min-h-screen flex flex-col">
      <PublicNavbar />

      <main className="mt-20 flex-grow px-margin-page py-12 max-w-7xl mx-auto w-full">
        <AnalyticsConsent booking />
        <PassengerStepper />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-grid">
          <div className="lg:col-span-8">
            <div className="bg-surface-container-lowest border border-outline-variant rounded-xl p-container-padding shadow-sm">
              <h2 className="font-title-lg text-title-lg text-admin-primary mb-6">
                {t("Customer Details")}
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant mb-8">
                {t("Please provide your contact information to ensure a smooth pickup experience.")}
              </p>

              <RequiredFieldNote />
              <div className="mb-5"><BookingPolicyLinks /></div>
              <form id="passenger-details-form" noValidate className="space-y-stack-md" onChangeCapture={() => { setError(''); setInvalidField(null) }} onSubmit={(event) => {
                event.preventDefault()
                void run(async () => {
                  // Let React paint the shared processing state before client-side navigation.
                  await new Promise<void>(resolve => window.requestAnimationFrame(() => resolve()))
                  const advanced = handleSubmit()
                  if (!advanced) trackBookingStage('booking_passenger_invalid', flow)
                })
              }}>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                  <FormField
                    label={t("First Name")} required
                    placeholder={t("e.g. Alexander")}
                    inputRef={firstNameRef}
                    errorMessage={invalidField === 'firstName' ? t(error) : undefined}
                    value={firstName}
                    onChange={(value) => setFirstName(sanitizePersonName(value))}
                  />
                  <FormField
                    label={t("Last Name")} required
                    placeholder={t("e.g. Hamilton")}
                    inputRef={lastNameRef}
                    errorMessage={invalidField === 'lastName' ? t(error) : undefined}
                    value={lastName}
                    onChange={(value) => setLastName(sanitizePersonName(value))}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-stack-md">
                  <div className="flex flex-col gap-2">
                    <label htmlFor="passenger-phone" className="font-label-sm text-label-sm text-on-surface-variant">
                      {t("Phone Number")}<RequiredMark />
                    </label>
                    <div className="flex min-w-0">
                      <select aria-label={t("Country dialing code")} className="border border-r-0 border-outline-variant bg-slate-100 rounded-l-lg px-2 text-sm" value={countryCode} onChange={(event) => {
                        manualDiallingCode.current = true
                        setCountryCode(event.target.value)
                      }}>
                        {dialingCodes.map(({ code, label }) => <option key={code} value={code}>{label}</option>)}
                      </select>
                      <input
                        id="passenger-phone"
                        ref={phoneRef}
                        className="min-w-0 flex-1 border-outline-variant rounded-r-lg p-3 font-body-md text-body-md focus:border-admin-primary focus:ring-0 form-input-shadow transition-all"
                        onChange={(event) => {
                          const value = event.target.value
                          setCountryCode(passengerDiallingCode(value, countryCode, manualDiallingCode.current))
                          setPhoneNumber(value)
                        }}
                        placeholder={countryCode === '+90' ? '5551234567' : t("Phone number")}
                        autoComplete="tel-national"
                        inputMode="tel"
                        type="tel"
                        value={phoneNumber}
                        required
                        aria-invalid={phoneError ? true : undefined}
                        aria-describedby={phoneError ? 'passenger-phone-help passenger-phone-error' : 'passenger-phone-help'}
                      />
                    </div>
                    <p id="passenger-phone-help" className="text-sm text-on-surface-variant">
                      {t("We use this number to contact you about your pickup.")}
                    </p>
                    {phoneError && <p id="passenger-phone-error" role="alert" className="text-sm text-error">{t(phoneError)}</p>}
                  </div>
                  <FormField
                    label={t("Email Address")} required
                    inputRef={emailRef}
                    errorMessage={emailError ? t(emailError) : undefined}
                    onChange={setEmail}
                    placeholder="name@example.com"
                    type="email"
                    value={email}
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="country-of-residence" className="font-label-sm text-label-sm text-on-surface-variant">{t("Country of Residence")}<RequiredMark /></label>
                  <select id="country-of-residence" aria-invalid={invalidField === 'country' || undefined}
                    aria-describedby={invalidField === 'country' ? 'country-error' : undefined}
                    className="w-full border-outline-variant rounded-lg p-3 font-body-md text-body-md bg-white" value={countryOfResidence} onChange={(event) => setCountryOfResidence(event.target.value)} required>
                    <option value="">{t("Select your country")}</option>
                    <option value="United Kingdom">{t("United Kingdom")}</option>
                    <option value="Russia">{t("Russia")}</option>
                    <option value="Germany">{t("Germany")}</option>
                    <option value="Lebanon">{t("Lebanon")}</option>
                    <option value="Netherlands">{t("Netherlands")}</option>
                    <option value="Denmark">{t("Denmark")}</option>
                    <option value="Turkey">{t("Turkey")}</option>
                    <option value="United States">{t("United States")}</option>
                    <option value="France">{t("France")}</option>
                    <option value="Belgium">{t("Belgium")}</option>
                    <option value="Romania">{t("Romania")}</option>
                    <option value="Sweden">{t("Sweden")}</option>
                    <option value="Norway">{t("Norway")}</option>
                    <option value="Australia">{t("Australia")}</option>
                    <option value="Italy">{t("Italy")}</option>
                    <option value="Ukraine">{t("Ukraine")}</option>
                    <option value="Ireland">{t("Ireland")}</option>
                    <option value="Switzerland">{t("Switzerland")}</option>
                    <option value="United Arab Emirates">{t("United Arab Emirates")}</option>
                    <option value="Saudi Arabia">{t("Saudi Arabia")}</option>
                    <option value="Cyprus">{t("Cyprus")}</option>
                    <option value="Finland">{t("Finland")}</option>
                    <option value="Lithuania">{t("Lithuania")}</option>
                    <option value="Latvia">{t("Latvia")}</option>
                    <option value="Estonia">{t("Estonia")}</option>
                    <option value="Other">{t("Other")}</option>
                  </select>
                  {invalidField === 'country' && <p id="country-error" role="alert" className="text-sm text-error">{t(error)}</p>}
                  <p className="text-sm text-on-surface-variant">{t("Your home country, not your transfer address in Turkey.")}</p>
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="passenger-transfer-address" className="font-label-sm text-label-sm text-on-surface-variant">
                    {isAirportPickup() ? t("Drop-off Address in Turkey") : t("Pickup Address in Turkey")}<RequiredMark />
                  </label>
                  <p id="passenger-transfer-address-help" className="text-sm text-on-surface-variant">
                    {t("Enter the hotel, villa, apartment or exact street address where the driver should meet you or drop you off. Not your home address abroad.")}
                  </p>
                  <input
                    id="passenger-transfer-address"
                    aria-invalid={invalidField === 'address' || undefined}
                    aria-describedby={invalidField === 'address' ? 'passenger-transfer-address-help address-error' : 'passenger-transfer-address-help'}
                    className="w-full border-outline-variant rounded-lg p-3 font-body-md text-body-md focus:border-admin-primary focus:ring-0 form-input-shadow transition-all"
                    placeholder={origin === 'DLM' ? t("e.g. Green Nature Diamond Hotel, Siteler, Marmaris") : undefined}
                    type="text"
                    value={transferAddress}
                    onChange={(event) => setTransferAddress(event.target.value)}
                    required
                  />
                  {invalidField === 'address' && <p id="address-error" role="alert" className="text-sm text-error">{t(error)}</p>}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="hotel-name" className="font-label-sm text-label-sm text-on-surface-variant">{t("Hotel or Accommodation Name (optional)")}</label>
                  <input id="hotel-name" className="w-full border-outline-variant rounded-lg p-3 font-body-md text-body-md" placeholder={origin === 'DLM' ? t("e.g. Green Nature Diamond Hotel") : undefined} maxLength={120} value={hotelName} onChange={(event) => setHotelName(event.target.value)} />
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="passenger-special-requests" className="font-label-sm text-label-sm text-on-surface-variant">
                    {t("Special Requests")}
                  </label>
                  <textarea
                    id="passenger-special-requests"
                    className="w-full border-outline-variant rounded-lg p-3 font-body-md text-body-md focus:border-admin-primary focus:ring-0 form-input-shadow transition-all resize-none"
                    placeholder={t("Child seat requirements, extra luggage details, or other pickup instructions...")}
                    rows={4}
                    value={specialRequests}
                    onChange={(event) => setSpecialRequests(event.target.value)}
                  />
                </div>
              </form>

              {error && !invalidField && (
                <div role="alert" className="mt-6 rounded-lg border border-error/30 bg-error-container p-4 text-error">
                  {t(error)}
                </div>
              )}

              <div className="mt-12 flex justify-between items-center border-t border-outline-variant pt-8">
                <Link
                  className="flex items-center gap-2 px-6 py-3 border border-outline-variant rounded-lg font-label-sm text-label-sm text-on-surface-variant hover:bg-slate-100 transition-colors active:scale-95"
                  to={'/booking' + suffix} state={journeyState}
                >
                  <span translate="no" className="material-symbols-outlined text-base">
                    arrow_back
                  </span>
                  {t("Back")}
                </Link>
                <ProcessingButton
                  className="flex min-w-0 max-w-full flex-wrap items-center justify-center gap-2 px-4 sm:px-8 py-3 bg-admin-primary text-on-primary rounded-lg font-label-sm text-label-sm text-center hover:opacity-90 shadow-md transition-all disabled:opacity-60"
                  type="submit"
                  form="passenger-details-form"
                  processing={processing}
                  processingLabel={t("Continuing...")}
                >
                  {t("Continue to Confirmation")}
                  <span translate="no" className="material-symbols-outlined text-base">
                    arrow_forward
                  </span>
                </ProcessingButton>
              </div>
            </div>
          </div>

          <PassengerSummary />
        </div>
      </main>

      <PassengerFooter />
    </div>
  )
}

function PassengerStepper() {
  const t = useBookingCopy()
  return (
    <div className="mb-12 max-w-3xl mx-auto">
      <div className="flex items-center justify-between relative">
        <div className="absolute top-1/2 left-0 w-full h-0.5 bg-surface-container-high -translate-y-1/2 z-0" />
        <StepperItem complete label={t("Transfer")} />
        <StepperItem active label={t("Passenger")} number="2" />
        <StepperItem label={t("Confirmation")} number="3" />
      </div>
    </div>
  )
}

function StepperItem({
  active = false,
  complete = false,
  label,
  number,
}: {
  active?: boolean
  complete?: boolean
  label: string
  number?: string
}) {
  return (
    <div className="relative z-10 flex flex-col items-center">
      <div
        className={`w-10 h-10 rounded-full flex items-center justify-center ${
          complete
            ? 'bg-status-closed text-white'
            : active
              ? 'bg-admin-primary text-on-primary border-4 border-surface'
              : 'bg-surface-container-high text-on-surface-variant'
        }`}
      >
        {complete ? (
          <span translate="no" className="material-symbols-outlined text-base">check</span>
        ) : (
          <span className="font-label-sm text-label-sm">{number}</span>
        )}
      </div>
      <span
        className={`mt-2 font-label-sm text-label-sm ${
          active
            ? 'text-admin-primary font-bold'
            : complete
              ? 'text-on-surface'
              : 'text-on-surface-variant'
        }`}
      >
        {label}
      </span>
    </div>
  )
}

function FormField({
  label,
  inputRef,
  errorMessage,
  onChange,
  placeholder,
  type = 'text',
  value,
  required = false,
}: {
  label: string
  inputRef?: Ref<HTMLInputElement>
  errorMessage?: string
  required?: boolean
  onChange?: (value: string) => void
  placeholder: string
  type?: string
  value?: string
}) {
  const fieldId = useId()
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={fieldId} className="font-label-sm text-label-sm text-on-surface-variant">
        {label}{required && <RequiredMark />}
      </label>
      <input
        id={fieldId}
        ref={inputRef}
        aria-invalid={errorMessage ? true : undefined}
        aria-describedby={errorMessage ? fieldId + '-error' : undefined}
        required={required}
        className="w-full border-outline-variant rounded-lg p-3 font-body-md text-body-md focus:border-admin-primary focus:ring-0 form-input-shadow transition-all"
        onChange={(event) => onChange?.(event.target.value)}
        placeholder={placeholder}
        type={type}
        value={value}
      />
      {errorMessage && <p id={fieldId + '-error'} role="alert" className="text-sm text-error">{errorMessage}</p>}
    </div>
  )
}

function PassengerSummary() {
  const { language } = useLanguage()
  const t = useBookingCopy()
  // Browser storage may be disabled or contain an invalid draft.
  const [transfer] = useState<Record<string, unknown>>(() => {
    try {
      const saved: unknown = JSON.parse(sessionStorage.getItem('bookingTransferInfo') || '{}')
      return saved && typeof saved === 'object' && !Array.isArray(saved)
        ? saved as Record<string, unknown> : {}
    } catch {
      return {}
    }
  })
  const airport = airportCode(transfer.pickUpLocation) ?? airportCode(transfer.dropOffLocation) ?? 'DLM'
  const { findPriceDisplay } = useTransferPrices(true, airport)
  const destination = transfer.pickUpLocation === airportNames[airport] ? transfer.dropOffLocation : transfer.dropOffLocation === airportNames[airport] ? transfer.pickUpLocation : ''
  const tripType = transfer.tripType === 'round-trip' ? 'round-trip' : 'one-way'
  const priceDisplay = typeof destination === 'string' && typeof transfer.vehicleId === 'string' ? findPriceDisplay(destination, transfer.vehicleId, tripType) : null
  const priceGbp = priceDisplay?.amount ?? null
  return (
    <div className="lg:col-span-4">
      <div className="sticky top-24 space-y-gutter-grid">
        <div className="bg-admin-primary text-on-primary rounded-xl overflow-hidden shadow-lg">
          <div className="p-6 space-y-6">
            <div>
              <h3 className="font-title-md text-title-md mb-2">
                {t("Booking Summary")}
              </h3>
              <div className="flex items-center gap-2 opacity-80">
                <span translate="no" className="material-symbols-outlined text-sm">
                  directions_car
                </span>
                <span className="font-label-sm text-label-sm">
                  {typeof transfer.vehicleName === 'string' ? transfer.vehicleName : t("Not selected")}
                </span>
              </div>
            </div>
            <div className="space-y-4 border-t border-white/10 pt-4">
              <SummaryPoint
                icon="location_on"
                label={t("Pickup")}
                meta={bookingScheduleLabel(`${typeof transfer.pickUpDate === 'string' ? transfer.pickUpDate : ''} ${typeof transfer.pickUpTime === 'string' ? transfer.pickUpTime : ''}`, language)}
                value={typeof transfer.pickUpLocation === 'string' ? t(transfer.pickUpLocation) : t("Not selected")}
              />
              <SummaryPoint
                icon="near_me"
                label={t("Drop-off")}
                value={typeof transfer.dropOffLocation === 'string' ? t(transfer.dropOffLocation) : t("Not selected")}
              />
            </div>
            <div className="bg-white rounded-lg p-4 space-y-2 text-admin-primary">
              <div className="flex justify-between items-center gap-3">
                <span className="font-label-sm text-label-sm">{t("Base Fare")}</span>
                {isValidCashFare(priceGbp) ? <PriceDisplay amount={priceGbp} compact /> : t("Price to be confirmed")}
              </div>
              <div className="flex justify-between items-center gap-3 pt-2 border-t border-outline-variant">
                <span className="font-title-md text-title-md">{t("Total")}</span>
                {priceDisplay && isValidCashFare(priceGbp) ? <PriceDisplay {...priceDisplay} /> : t("Price to be confirmed")}
              </div>
            </div>
            <CashPaymentSummary amountGbp={priceGbp} tripType={tripType} startsAtAirport={!!airportCode(transfer.pickUpLocation)} />
            <div className="flex items-center gap-3 text-status-closed bg-white/5 p-3 rounded-lg">
              <span translate="no"
                className="material-symbols-outlined"
                style={{ fontVariationSettings: "'FILL' 1" }}
              >
                verified_user
              </span>
              <span className="font-label-sm text-label-sm">
                {t("Review the price before submitting your request.")}
              </span>
            </div>
          </div>
        </div>

        <div className="bg-slate-100 border border-outline-variant p-6 rounded-xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-primary-container flex items-center justify-center text-admin-primary">
            <span translate="no" className="material-symbols-outlined">headset_mic</span>
          </div>
          <div>
            <p className="font-label-sm text-label-sm text-admin-primary font-bold">
              {t("Need Assistance?")}
            </p>
            <p className="font-label-xs text-label-xs text-on-surface-variant">
              {t("Use the contact page for transfer questions.")}
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

function SummaryPoint({
  icon,
  label,
  meta,
  value,
}: {
  icon: string
  label: string
  meta?: string
  value: string
}) {
  return (
    <div className="flex items-start gap-4">
      <span translate="no" className="material-symbols-outlined text-primary-fixed-dim">
        {icon}
      </span>
      <div>
        <p className="font-label-xs text-label-xs text-primary-fixed-dim uppercase">
          {label}
        </p>
        <p className="font-body-md text-body-md">{value}</p>
        {meta && <p className="font-label-sm text-label-sm opacity-70">{meta}</p>}
      </div>
    </div>
  )
}

function PassengerFooter() {
  const t = useBookingCopy()
  return (
    <footer className="w-full border-t border-outline-variant bg-slate-100 px-4 py-8">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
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
