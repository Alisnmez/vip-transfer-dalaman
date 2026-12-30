import { Link } from 'react-router-dom'
import { previewHost, previewStops, type AirportChoice } from '../../features/booking/airportSelection'
import { useLanguage } from '../../shared/localization/language'

const copy = {
  en: { airport: 'Airport', centre: 'Bodrum town centre', draft: 'Route preview', unavailable: 'Online fares and bookings are unavailable for this airport.', choose: 'Choose a departure airport', routes: 'View Dalaman routes', unknown: 'Check the airport in your link.' },
  tr: { airport: 'Havalimanı', centre: 'Bodrum Merkez', draft: 'Rota önizlemesi', unavailable: 'Bu havalimanı için henüz fiyat ve çevrim içi rezervasyon yok.', choose: 'Kalkış havalimanını seçin', routes: 'Dalaman rotalarını göster', unknown: 'Bağlantıdaki havalimanını kontrol edin.' },
  de: { airport: 'Flughafen', centre: 'Bodrum Zentrum', draft: 'Streckenvorschau', unavailable: 'Für diesen Flughafen sind noch keine Preise oder Onlinebuchungen verfügbar.', choose: 'Abflughafen auswählen', routes: 'Strecken ab Dalaman ansehen', unknown: 'Bitte prüfen Sie den Flughafen im Link.' },
  ru: { airport: 'Аэропорт', centre: 'Центр Бодрума', draft: 'Предпросмотр маршрутов', unavailable: 'Для этого аэропорта пока нет цен и онлайн-бронирования.', choose: 'Выберите аэропорт отправления', routes: 'Маршруты из Даламана', unknown: 'Проверьте аэропорт в ссылке.' },
  lt: { airport: 'Oro uostas', centre: 'Bodrumo centras', draft: 'Maršrutų peržiūra', unavailable: 'Šio oro uosto kelionių kainos ir užsakymai internetu dar nepasiekiami.', choose: 'Pasirinkite išvykimo oro uostą', routes: 'Dalamano maršrutai', unknown: 'Patikrinkite nuorodoje nurodytą oro uostą.' },
}

const airports = { DLM: 'Dalaman', AYT: 'Antalya', BJV: 'Milas–Bodrum' } as const

export function AirportLinks({ selected }: { selected: AirportChoice }) {
  const { language } = useLanguage()
  if (!previewHost(window.location.hostname)) return null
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

// Do not mount price, coupon or passenger components when the airport has no published fares.
export function AirportPreview({ airport }: { airport: Exclude<AirportChoice, 'DLM'> }) {
  const { language } = useLanguage()
  const labels = copy[language]
  const showStops = airport !== 'invalid' && previewHost(window.location.hostname)
  return <main className="min-h-screen bg-background" data-airport-preview={airport}>
    <meta name="robots" content="noindex,nofollow" />
    <section className="bg-admin-primary px-5 pb-12 pt-28 text-white">
      <div className="mx-auto max-w-4xl">
        <p className="text-sm font-bold">{showStops ? labels.draft : labels.airport}</p>
        <h1 className="mt-3 text-3xl font-bold text-white">{airport === 'invalid' ? labels.unknown : airports[airport] + ' (' + airport + ')'}</h1>
        <p className="mt-3 text-base text-white" role="status">{labels.unavailable}</p>
        <AirportLinks selected={airport} />
      </div>
    </section>
    <div className="mx-auto max-w-4xl px-5 py-8">
      {showStops && <ul className="mb-6 grid gap-3 sm:grid-cols-2">
        {previewStops[airport].map(stop => <li className="rounded-xl border border-outline-variant bg-white p-4 font-semibold text-admin-primary" key={stop}>
          {airport} <span aria-hidden="true">→</span> {stop === 'Bodrum' ? labels.centre : stop}
        </li>)}
      </ul>}
      <Link className="inline-flex min-h-12 items-center rounded-lg bg-admin-primary px-5 py-3 font-bold text-white" to={language === 'tr' ? '/tr/routes' : '/routes'}>{labels.routes}</Link>
    </div>
  </main>
}
