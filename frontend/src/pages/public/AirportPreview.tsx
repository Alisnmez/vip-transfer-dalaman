import { Link } from 'react-router-dom'
import { useState } from 'react'
import { useBookingCopy } from '../../shared/localization/bookingCopy'
import { normalizeDestinationSearch } from '../../shared/localization/destinationSearch'
import { bookingVehicles } from '../../features/booking/bookingVehicles'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import { PriceDisplay } from '../../components/PriceDisplay'
import { airportNames, catalogueHost, previewHost, regionalStops, type AirportChoice } from '../../features/booking/airportSelection'
import { PublicNavbar } from './PublicNavbar'
import { useLanguage } from '../../shared/localization/language'

const copy = {
  en: { airport: 'Airport', draft: 'Route preview', unavailable: 'Online fares and bookings are unavailable for this airport.', choose: 'Choose a departure airport', routes: 'View Dalaman routes', unknown: 'Check the airport in your link.' },
  tr: { airport: 'Havalimanı', draft: 'Rota önizlemesi', unavailable: 'Bu havalimanı için henüz fiyat ve çevrim içi rezervasyon yok.', choose: 'Kalkış havalimanını seçin', routes: 'Dalaman rotalarını göster', unknown: 'Bağlantıdaki havalimanını kontrol edin.' },
  de: { airport: 'Flughafen', draft: 'Streckenvorschau', unavailable: 'Für diesen Flughafen sind noch keine Preise oder Onlinebuchungen verfügbar.', choose: 'Abflughafen auswählen', routes: 'Strecken ab Dalaman ansehen', unknown: 'Bitte prüfen Sie den Flughafen im Link.' },
  ru: { airport: 'Аэропорт', draft: 'Предпросмотр маршрутов', unavailable: 'Для этого аэропорта пока нет цен и онлайн-бронирования.', choose: 'Выберите аэропорт отправления', routes: 'Маршруты из Даламана', unknown: 'Проверьте аэропорт в ссылке.' },
  lt: { airport: 'Oro uostas', draft: 'Maršrutų peržiūra', unavailable: 'Šio oro uosto kelionių kainos ir užsakymai internetu dar nepasiekiami.', choose: 'Pasirinkite išvykimo oro uostą', routes: 'Dalamano maršrutai', unknown: 'Patikrinkite nuorodoje nurodytą oro uostą.' },
}

const faresCopy = {
  en: { note: 'Indicative fares per vehicle. Online booking is not yet available for this airport.', contact: 'Enquire about availability' },
  tr: { note: 'Araç başına tahmini fiyatlardır. Bu havalimanı için henüz çevrim içi rezervasyon yapılmıyor.', contact: 'Müsaitlik için iletişime geçin' },
  de: { note: 'Richtpreise pro Fahrzeug. Für diesen Flughafen sind noch keine Onlinebuchungen möglich.', contact: 'Verfügbarkeit anfragen' },
  ru: { note: 'Ориентировочная стоимость за автомобиль. Для этого аэропорта онлайн-бронирование пока недоступно.', contact: 'Уточнить наличие мест' },
  lt: { note: 'Orientacinės kainos už transporto priemonę. Šiam oro uostui rezervuoti internetu kol kas negalima.', contact: 'Pasiteirauti dėl laisvų vietų' },
}

const airports = { DLM: 'Dalaman', AYT: 'Antalya', BJV: 'Milas–Bodrum' } as const

export function AirportLinks({ selected }: { selected: AirportChoice }) {
  const { language } = useLanguage()
  if (!catalogueHost(window.location.hostname)) return null
  const labels = copy[language]
  const path = language === 'tr' ? '/tr/routes' : '/routes'
  return <nav aria-label={labels.choose} className="mt-6 flex flex-wrap items-center gap-2" data-airport-links>
    {(['DLM', 'AYT', 'BJV'] as const).map(code => (
      <Link key={code} aria-current={code === selected ? 'page' : undefined}
        className={`inline-flex min-h-12 items-center rounded-lg border px-4 py-2 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 ${code === selected ? 'border-white bg-white text-admin-primary' : 'border-white/60 text-white underline underline-offset-4'}`}
        to={code === 'DLM' ? path : path + '?origin=' + code}>
        {airports[code]} ({code}){code !== 'DLM' && <span className="ml-2 text-xs"> · {labels.draft}</span>}
      </Link>
    ))}
  </nav>
}

export function AirportPreview({ airport }: { airport: Exclude<AirportChoice, 'DLM'> }) {
  const { language } = useLanguage()
  const labels = copy[language]
  if (airport !== 'invalid' && catalogueHost(window.location.hostname)) {
    return <RegionalRoutes airport={airport} key={airport} />
  }
  return <main className="min-h-screen bg-background px-5 pt-28 text-admin-primary" data-airport-preview="invalid">
    <h1 className="text-2xl font-bold">{labels.unknown}</h1>
    <p className="mt-3" role="status">{labels.unavailable}</p>
    <Link className="mt-6 inline-flex min-h-12 items-center rounded-lg bg-admin-primary px-5 py-3 font-bold text-white" to={language === 'tr' ? '/tr/routes' : '/routes'}>{labels.routes}</Link>
  </main>
}

function RegionalRoutes({ airport }: { airport: 'AYT' | 'BJV' }) {
  const { language } = useLanguage()
  const t = useBookingCopy()
  const preview = previewHost(window.location.hostname)
  const [query, setQuery] = useState('')
  const [vehicle, setVehicle] = useState('')
  const [trip, setTrip] = useState<'one-way' | 'round-trip'>('one-way')
  const { prices, loading, error, refresh, findPriceDisplay } = useTransferPrices(true, airport)
  const fleet = bookingVehicles.filter(v => prices.some(p => p.vehicleId === v.id))
  const search = normalizeDestinationSearch(query, language)
  const matches = regionalStops[airport].filter(town =>
    [town, t(town)].some(label => normalizeDestinationSearch(label, language).includes(search))
    && prices.some(p => p.destination === town && (!vehicle || p.vehicleId === vehicle)))
  const field = 'min-h-12 min-w-0 w-full rounded-lg border border-outline-variant bg-white px-3 text-base text-admin-primary'
  return <main className="min-h-screen bg-background text-admin-primary" data-airport-preview={airport}>
    <PublicNavbar hideBooking={!preview} />
    <section className="bg-admin-primary px-5 pb-10 pt-28 text-white">
      <div className="mx-auto max-w-6xl">
        <h1 className="mt-4 text-3xl font-bold text-white">{t(airportNames[airport])} ({airport})</h1>
        <AirportLinks selected={airport} />
        <p className="mt-4 font-semibold text-white" data-airport-notice>{preview ? t('TEST only. No booking will be submitted.') : faresCopy[language].note}</p>
        {!preview && <Link className="mt-3 inline-flex min-h-11 items-center rounded-lg border border-white px-4 font-semibold text-white underline underline-offset-4" to={language === 'tr' ? '/tr/contact' : '/contact'}>{faresCopy[language].contact}</Link>}
      </div>
    </section>
    <section className="mx-auto max-w-6xl px-5 py-8">
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <input type="search" aria-label={t('Search destinations')} placeholder={t('Search destinations')} className={field}
          value={query} onChange={event => setQuery(event.target.value)} />
        <select aria-label={t('Vehicle')} className={field} value={vehicle} onChange={event => setVehicle(event.target.value)}>
          <option value="">{t('All vehicles')}</option>
          {fleet.map(v => <option value={v.id} key={v.id}>{v.name}</option>)}
        </select>
        <select aria-label={t('Trip Type')} className={field} value={trip}
          onChange={event => setTrip(event.target.value === 'round-trip' ? 'round-trip' : 'one-way')}>
          <option value="one-way">{t('One way per vehicle')}</option>
          <option value="round-trip">{t('Return total per vehicle')}</option>
        </select>
      </div>
      {loading ? <p role="status">{t('Loading current prices...')}</p>
        : error ? <div role="alert">{t(error)} <button type="button" onClick={refresh} className="font-bold underline">{t('Refresh prices')}</button></div>
        : !matches.length ? <p role="status">{t('No matching destinations.')}</p>
        : <ul className="grid gap-5 md:grid-cols-2">
          {matches.map(town => <li key={town} data-town={town} className="min-w-0 rounded-xl border border-outline-variant bg-white p-4 shadow-sm">
            <h2 className="mb-3 text-xl font-bold">{airport} → {t(town)}</h2>
            {fleet.map(v => {
              const price = findPriceDisplay(town, v.id, trip)
              if (!price || (vehicle && vehicle !== v.id)) return null
              const params = new URLSearchParams({ origin: airport, destination: town, vehicle: v.id, tripType: trip })
              return <div key={v.id} data-vehicle={v.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant py-3">
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-bold">{v.name}</span>
                  <PriceDisplay {...price} compact />
                </div>
                {preview && <Link className="inline-flex min-h-11 items-center rounded-lg bg-admin-primary px-4 py-2 text-sm font-semibold text-white"
                  aria-label={t('Choose transfer') + ' · ' + t(town) + ' · ' + v.name}
                  to={(language === 'tr' ? '/tr/booking?' : '/booking?') + params}>{t('Choose transfer')} →</Link>}
              </div>
            })}
          </li>)}
        </ul>}
    </section>
  </main>
}
