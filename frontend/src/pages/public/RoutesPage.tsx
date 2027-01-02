import { useMemo, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import type { VisibleCampaignTheme } from '../../components/CampaignBanner'
import { HomeCampaignArt } from './HomeCampaignArt'

import { bookingVehicles } from '../../features/booking/bookingVehicles'
import { AirportLinks } from './AirportPreview'
import { matchesDestination, normalizeDestinationSearch } from '../../shared/localization/destinationSearch'
import { destinationLabel } from '../../shared/localization/destinationLabels'
import { useLanguage } from '../../shared/localization/language'
import { routeLanguagePath } from '../../shared/localization/route-locales'
import { PublicNavbar } from './PublicNavbar'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import type { TransferPrice } from '../../features/booking/useTransferPrices'
import { PriceDisplay } from '../../components/PriceDisplay'
import { paymentCopy } from '../../shared/localization/paymentCopy'
import { routeJourneyContent } from '../../features/route-price/routeJourney'

const featuredDestinations = [
  { name: 'Marmaris(Any Hotel)', slug: 'marmaris' },
  { name: 'Fethiye City Center(Any Hotel)', slug: 'fethiye' },
  { name: 'Oludeniz(Any Hotel)', slug: 'oludeniz' },
  { name: 'Gocek', slug: 'gocek' },
  { name: 'Icmeler(Any Hotel)', slug: 'icmeler' },
  { name: 'Dalyan', slug: 'dalyan' },
  { name: 'Sarigerme', slug: 'sarigerme' },
  { name: 'Kalkan', slug: 'kalkan' },
]

const routesCopy = {
  en: {
    loading: "Updating route prices",
    loadError: "Unable to load current prices. Please refresh and try again.",
    refresh: "Refresh prices",
    eyebrow: "PRIVATE AIRPORT TRANSFERS",
    title: "Your journey from Dalaman starts here.",
    intro: "Explore private transfers between Dalaman Airport and the Turkish Riviera. Compare transparent, per-vehicle prices and plan your arrival or return journey.",
    book: "Book your transfer",
    explore: "Explore routes",
    coast: "EXPLORE THE COAST",
    popular: "Popular destinations",
    starting: "Starting one-way prices per vehicle. Night transfers, parking and road tolls included.",
    private: "Private transfer",
    airport: "Dalaman Airport",
    drive: "Approx. drive",
    from: "From",
    compare: "Compare prices for",
    plan: "PLAN YOUR TRANSFER",
    find: "Find your route & price",
    findDetails: "Choose a vehicle and journey type to compare prices from the same list used by our booking form.",
    destination: "Destination",
    search: "Search destinations",
    vehicle: "Vehicle",
    journey: "Journey type",
    oneWay: "One way",
    roundTrip: "Round trip",
    found: "destinations found · Prices in GBP, per vehicle",
    bookNow: "Book now",
    empty: "No matching destinations. Try a different search.",
    comfort: "TRAVEL IN COMFORT",
    ready: "Ready for a smooth arrival?",
    readyDetails: "Select your travel details and find the right private transfer for your journey.",
    start: "Start your booking",
  },
  de: {
    loading: "Streckenpreise werden aktualisiert",
    loadError: "Die aktuellen Preise konnten nicht geladen werden. Bitte versuchen Sie es erneut.",
    refresh: "Preise aktualisieren",
    eyebrow: "PRIVATE FLUGHAFENTRANSFERS",
    title: "Ihre Reise ab Dalaman beginnt hier.",
    intro: "Entdecken Sie private Transfers zwischen dem Flughafen Dalaman und der Türkischen Riviera. Vergleichen Sie Preise pro Fahrzeug und planen Sie Ihre An- oder Rückreise.",
    book: "Transfer buchen",
    explore: "Strecken entdecken",
    coast: "DIE KÜSTE ENTDECKEN",
    popular: "Beliebte Ziele",
    starting: "Einfache Fahrt zum Einstiegspreis pro Fahrzeug. Nachttransfers, Park- und Mautgebühren inklusive.",
    private: "Privater Transfer",
    airport: "Flughafen Dalaman",
    drive: "Fahrzeit ca.",
    from: "Ab",
    compare: "Preise vergleichen für",
    plan: "TRANSFER PLANEN",
    find: "Strecke und Preis finden",
    findDetails: "Wählen Sie Fahrzeug und Fahrtart aus, um die Preise aus dem Buchungsformular zu vergleichen.",
    destination: "Ziel",
    search: "Ziele suchen",
    vehicle: "Fahrzeug",
    journey: "Fahrtart",
    oneWay: "Einfache Fahrt",
    roundTrip: "Hin- und Rückfahrt",
    found: "Ziele gefunden · Preise in GBP pro Fahrzeug",
    bookNow: "Jetzt buchen",
    empty: "Keine passenden Ziele gefunden. Ändern Sie Ihre Suche.",
    comfort: "KOMFORTABEL REISEN",
    ready: "Bereit für eine entspannte Ankunft?",
    readyDetails: "Geben Sie Ihre Reisedaten ein und finden Sie den passenden privaten Transfer.",
    start: "Buchung starten",
  },
  ru: {
    loading: "Обновляем цены на маршруты",
    loadError: "Не удалось загрузить актуальные цены. Попробуйте ещё раз.",
    refresh: "Обновить цены",
    eyebrow: "ИНДИВИДУАЛЬНЫЕ ТРАНСФЕРЫ",
    title: "Ваша поездка из Даламана начинается здесь.",
    intro: "Посмотрите варианты индивидуального трансфера между аэропортом Даламан и Турецкой Ривьерой. Сравните цены за автомобиль и спланируйте поездку.",
    book: "Забронировать трансфер",
    explore: "Смотреть маршруты",
    coast: "ОТКРОЙТЕ ПОБЕРЕЖЬЕ",
    popular: "Популярные направления",
    starting: "Начальные цены за автомобиль в одну сторону. Ночные трансферы, парковка и платные дороги включены.",
    private: "Индивидуальный трансфер",
    airport: "Аэропорт Даламан",
    drive: "Время в пути ≈",
    from: "От",
    compare: "Сравнить цены по направлению",
    plan: "СПЛАНИРУЙТЕ ТРАНСФЕР",
    find: "Найти маршрут и цену",
    findDetails: "Выберите автомобиль и тип поездки, чтобы сравнить цены из формы бронирования.",
    destination: "Пункт назначения",
    search: "Поиск направлений",
    vehicle: "Автомобиль",
    journey: "Тип поездки",
    oneWay: "В одну сторону",
    roundTrip: "Туда и обратно",
    found: "— число направлений · Цены в фунтах за автомобиль",
    bookNow: "Забронировать",
    empty: "Подходящих направлений нет. Попробуйте другой запрос.",
    comfort: "ПУТЕШЕСТВУЙТЕ С КОМФОРТОМ",
    ready: "Готовы к комфортному прибытию?",
    readyDetails: "Укажите данные о поездке и подберите подходящий индивидуальный трансфер.",
    start: "Начать бронирование",
  },
  tr: {
    loading: "Güzergâh fiyatları güncelleniyor",
    loadError: "Güncel fiyatlar yüklenemedi. Sayfayı yenileyip tekrar deneyin.",
    refresh: "Fiyatları yenile",
    eyebrow: "ÖZEL HAVALİMANI TRANSFERLERİ",
    title: "Dalaman'dan yolculuğunuz burada başlıyor.",
    intro: "Dalaman Havalimanı ile Türkiye'nin Turkuaz Kıyıları arasındaki özel transferleri inceleyin. Araç başına şeffaf fiyatları karşılaştırın ve geliş veya dönüş yolculuğunuzu planlayın.",
    book: "Transfer rezervasyonu yap",
    explore: "Güzergâhları keşfet",
    coast: "KIYILARI KEŞFET",
    popular: "Popüler varış noktaları",
    starting: "Araç başına tek yön başlangıç fiyatları. Gece transferleri, otopark ve geçiş ücretleri dahildir.",
    private: "Özel transfer",
    airport: "Dalaman Havalimanı",
    drive: "Yaklaşık yolculuk",
    from: "Başlangıç",
    compare: "Şunun için fiyatları karşılaştır:",
    plan: "TRANSFERİNİZİ PLANLAYIN",
    find: "Güzergâh ve fiyatınızı bulun",
    findDetails: "Rezervasyon formumuzda kullanılan aynı listeden fiyatları karşılaştırmak için araç ve yolculuk türünü seçin.",
    destination: "Varış noktası",
    search: "Varış noktası ara",
    vehicle: "Araç",
    journey: "Yolculuk türü",
    oneWay: "Tek yön",
    roundTrip: "Gidiş-dönüş",
    found: "varış noktası bulundu · Araç başına GBP fiyatları",
    bookNow: "Rezervasyon yap",
    empty: "Eşleşen varış noktası yok. Farklı bir arama deneyin.",
    comfort: "KONFORLU SEYAHAT",
    ready: "Sorunsuz bir varışa hazır mısınız?",
    readyDetails: "Seyahat bilgilerinizi seçin ve yolculuğunuz için uygun özel transferi bulun.",
    start: "Rezervasyona başla",
  },
  lt: {
    loading: "Atnaujinamos kainos",
    loadError: "Nepavyko įkelti kainų. Atnaujinkite puslapį ir bandykite dar kartą.",
    refresh: "Atnaujinti kainas",
    eyebrow: "PRIVATŪS PERVEŽIMAI IŠ ORO UOSTO",
    title: "Jūsų kelionė iš Dalamano prasideda čia.",
    intro: "Peržiūrėkite privačius pervežimus tarp Dalamano oro uosto ir Turkijos Rivjeros. Palyginkite kainas už automobilį ir suplanuokite atvykimą ar grįžimą.",
    book: "Užsisakyti pervežimą",
    explore: "Peržiūrėti maršrutus",
    coast: "ATRASKITE PAKRANTĘ",
    popular: "Populiarios kryptys",
    starting: "Pradinės kainos už automobilį į vieną pusę. Kelionė naktį, stovėjimas ir kelių mokesčiai įskaičiuoti.",
    private: "Privatus pervežimas",
    airport: "Dalamano oro uostas",
    drive: "Apytikslė trukmė",
    from: "Nuo",
    compare: "Palyginti kainas",
    plan: "PLANUOKITE KELIONĘ",
    find: "Raskite maršrutą ir kainą",
    findDetails: "Pasirinkite automobilį ir kelionės tipą. Rodome tas pačias kainas kaip ir užsakymo formoje.",
    destination: "Kelionės tikslas",
    search: "Ieškoti vietovės",
    vehicle: "Automobilis",
    journey: "Kelionės tipas",
    oneWay: "Į vieną pusę",
    roundTrip: "Į abi puses",
    found: "krypčių · Kainos GBP už automobilį",
    bookNow: "Užsisakyti",
    empty: "Krypčių nerasta. Pabandykite kitą paiešką.",
    comfort: "KELIAUKITE PATOGIAI",
    ready: "Pasiruošę kelionei?",
    readyDetails: "Pasirinkite kelionės duomenis ir raskite tinkamą privatų pervežimą.",
    start: "Pradėti užsakymą",
  },
}

export function RoutesPage() {
  const campaignTheme = useOutletContext<VisibleCampaignTheme | null>()
  const { language } = useLanguage()
  const copy = routesCopy[language]
  const { prices: transferPrices, loading, error, refresh } = useTransferPrices()
  const featuredRoutes = useMemo(() => {
    const minimums = new Map<string, TransferPrice>()
    for (const price of transferPrices.filter(row => bookingVehicles.some(vehicle => vehicle.id === row.vehicleId))) {
      if (!Number.isFinite(price.oneWay) || price.oneWay <= 0) continue
      const current = minimums.get(price.destination)
      if (!current || price.oneWay < current.oneWay) minimums.set(price.destination, price)
    }
    return featuredDestinations.map(({ name, slug }) => {
      const from = minimums.get(name)
      const journey = routeJourneyContent(slug, language)
      return from !== undefined && journey ? { destination: name, from, slug, minutes: journey.minutes } : null
    }).filter((route): route is NonNullable<typeof route> => route !== null)
  }, [transferPrices, language])

  const [searchParams] = useSearchParams()
  const [search, setSearch] = useState(() => searchParams.get('destination') ?? '')
  const [selectedVehicle, setSelectedVehicle] = useState<string>(bookingVehicles[0].id)
  const [tripType, setTripType] = useState<'one-way' | 'round-trip'>('one-way')

  const routes = useMemo(() => {
    const query = normalizeDestinationSearch(search, language)
    return transferPrices
      .filter((route) => route.vehicleId === selectedVehicle && matchesDestination(route.destination, destinationLabel(route.destination, language), query, language))
      .sort((a, b) => language === 'tr' ? destinationLabel(a.destination, language).localeCompare(destinationLabel(b.destination, language), 'tr') : a.destination.localeCompare(b.destination))
  }, [search, selectedVehicle, transferPrices, language])

  return (
    <div className="min-h-screen min-w-0 bg-background text-on-surface [overflow-wrap:anywhere]">
      <PublicNavbar />
      <main>
        {loading && <span className="sr-only" role="status">{copy.loading}</span>}
        {error && <div role="alert" className="pt-24 px-4">{copy.loadError} <button type="button" onClick={refresh}>{copy.refresh}</button></div>}
        <section className="relative overflow-hidden bg-admin-primary px-4 pb-16 pt-32 text-white sm:px-8 sm:pb-20 sm:pt-40">
          <div className="pointer-events-none absolute -right-28 -top-24 h-80 w-80 rounded-full border border-white/10" />
          <div className="pointer-events-none absolute -bottom-52 right-12 h-96 w-96 rounded-full border border-white/10" />
          <div className="relative mx-auto max-w-7xl">
            <p className="mb-4 text-xs font-bold uppercase tracking-[0.25em] text-secondary-fixed">{copy.eyebrow}</p>
            <h1 className="max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              {copy.title}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/80 sm:text-lg">
              {copy.intro}
            </p>
            <AirportLinks selected="DLM" />
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link className="inline-flex min-h-12 items-center justify-center rounded-lg bg-secondary px-7 py-3 text-base font-bold text-on-secondary transition-colors hover:bg-on-secondary-fixed-variant" to={language === 'tr' ? '/tr/booking' : '/booking'}>
                {copy.book} <span translate="no" aria-hidden="true" className="material-symbols-outlined ml-2 w-5 shrink-0 overflow-hidden text-xl">arrow_forward</span>
              </Link>
              <a className="inline-flex min-h-12 items-center justify-center rounded-lg border border-white/40 px-7 py-3 font-semibold text-white transition-colors hover:bg-white/10" href="#all-routes">
                {copy.explore}
              </a>
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-8 sm:py-20" aria-labelledby="popular-routes-heading">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">{copy.coast}</p>
              <h2 className="text-2xl font-bold tracking-tight text-admin-primary sm:text-3xl" id="popular-routes-heading">{copy.popular}</h2>
              <p className="mt-2 text-sm text-on-surface-variant">{copy.starting}</p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {loading && featuredDestinations.map(({ slug }) => <div aria-hidden="true" className="min-h-48 animate-pulse rounded-2xl border border-outline-variant bg-slate-100" data-testid="popular-destination-placeholder" key={slug} />)}
            {featuredRoutes.map((route, index) => (
              <article className="group relative flex min-h-48 min-w-0 flex-col justify-between rounded-2xl border border-outline-variant bg-white p-6 shadow-sm transition-shadow hover:shadow-lg" key={route.destination}>
                <HomeCampaignArt theme={campaignTheme} slot="card" />
                <div className="flex items-start justify-between gap-4">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-admin-primary/5 text-admin-primary">
                    <span translate="no" aria-hidden="true" className="material-symbols-outlined">{index % 2 === 0 ? 'location_on' : 'explore'}</span>
                  </span>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">{copy.private}</span>
                </div>
                <div className="mt-8 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-admin-primary">{destinationLabel(route.destination, language)}</h3>
                    <p className="mt-1 text-xs text-on-surface-variant">{copy.airport}</p>
                    <div className="mt-3 flex flex-wrap items-baseline gap-2"><span className="text-xs text-on-surface-variant">{copy.from}</span><PriceDisplay amount={route.from.oneWay} original={route.from.originalOneWay} saving={route.from.savingOneWay} compact /></div>
                    <p className="mt-1 text-sm text-on-surface-variant">{copy.drive} {route.minutes} {language === 'ru' ? 'мин' : language === 'tr' ? 'dk' : 'min'}</p>
                  </div>
                  <Link className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-primary bg-white text-admin-primary transition-colors hover:bg-primary hover:text-white focus-visible:bg-primary focus-visible:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary" to={routeLanguagePath(route.slug, language)} aria-label={`${copy.compare} ${destinationLabel(route.destination, language)}`}>
                    <span translate="no" aria-hidden="true" className="material-symbols-outlined w-6 overflow-hidden">arrow_forward</span>
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <p className="mx-auto max-w-7xl px-5 pb-8 text-center">
          <Link className="font-semibold text-admin-primary underline underline-offset-4" to={routeLanguagePath('kas', language)}>
            {{ en: 'Dalaman Airport to Kaş transfers and fares', de: 'Transfer vom Flughafen Dalaman nach Kaş und Preise', ru: 'Трансфер из аэропорта Даламан в Каш и цены', tr: 'Dalaman Havalimanı – Kaş transferleri ve fiyatları', lt: "Pervežimai iš Dalamano oro uosto į Kaş ir kainos" }[language]}
          </Link>
        </p>

        <section className="bg-surface-container-low px-4 py-14 sm:px-8 sm:py-20" id="all-routes" aria-labelledby="all-routes-heading">
          <div className="mx-auto max-w-7xl">
            <div className="mb-8">
              <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-secondary">{copy.plan}</p>
              <h2 className="text-2xl font-bold tracking-tight text-admin-primary sm:text-3xl" id="all-routes-heading">{copy.find}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant">{copy.findDetails}</p>
              <p className="mt-2 max-w-2xl text-sm font-semibold leading-relaxed text-admin-primary">{paymentCopy[language].fixedFare}</p>
            </div>
            <div className="rounded-2xl border border-outline-variant bg-white p-4 shadow-sm sm:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <label className="min-w-0 space-y-2 text-sm font-semibold text-admin-primary">
                  <span className="block">{copy.destination}</span>
                  <input className="min-h-12 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-4 text-base font-normal text-on-surface outline-offset-2" onChange={(event) => setSearch(event.target.value)} placeholder={copy.search} type="search" value={search} />
                </label>
                <label className="min-w-0 space-y-2 text-sm font-semibold text-admin-primary">
                  <span className="block">{copy.vehicle}</span>
                  <select aria-label={copy.vehicle} className="min-h-12 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-4 text-base font-normal text-on-surface" onChange={(event) => setSelectedVehicle(event.target.value)} value={selectedVehicle}>
                    {bookingVehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.name}</option>)}
                  </select>
                </label>
                <label className="min-w-0 space-y-2 text-sm font-semibold text-admin-primary">
                  <span className="block">{copy.journey}</span>
                  <select aria-label={copy.journey} className="min-h-12 w-full min-w-0 rounded-lg border border-outline-variant bg-white px-4 text-base font-normal text-on-surface" onChange={(event) => setTripType(event.target.value as 'one-way' | 'round-trip')} value={tripType}>
                    <option value="one-way">{copy.oneWay}</option>
                    <option value="round-trip">{copy.roundTrip}</option>
                  </select>
                </label>
              </div>
              <p aria-live="polite" className="mt-5 text-sm text-on-surface-variant">{routes.length} {copy.found}</p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {routes.map((route) => (
                  <article className="dw-compact-theme-card relative flex min-w-0 flex-col justify-between gap-4 rounded-xl border border-outline-variant bg-background p-4 sm:p-5" key={route.destination}>
                    <HomeCampaignArt theme={campaignTheme} slot="card" />
                    <div>
                      <p className="text-xs text-on-surface-variant">{copy.airport} ↔</p>
                      <h3 className="mt-1 font-semibold text-admin-primary">{destinationLabel(route.destination, language)}</h3>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
                      <div>
                        <p className="text-xs text-on-surface-variant">{tripType === 'one-way' ? copy.oneWay : copy.roundTrip}</p>
                        <PriceDisplay amount={tripType === 'one-way' ? route.oneWay : route.roundTrip} original={tripType === 'one-way' ? route.originalOneWay : route.originalRoundTrip} saving={tripType === 'one-way' ? route.savingOneWay : route.savingRoundTrip} compact />
                      </div>
                      <Link className="inline-flex min-h-11 items-center rounded-lg bg-admin-primary px-4 py-2 text-sm font-bold text-white transition-opacity hover:opacity-90" to={`${language === 'tr' ? '/tr' : ''}/booking?${new URLSearchParams({ destination: route.destination, vehicle: selectedVehicle, tripType })}`}>{copy.bookNow}</Link>
                    </div>
                  </article>
                ))}
              </div>
              {routes.length === 0 && <p className="py-12 text-center text-on-surface-variant">{copy.empty}</p>}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-14 text-center sm:px-8 sm:py-20">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-secondary">{copy.comfort}</p>
          <h2 className="mx-auto mt-3 max-w-2xl text-2xl font-bold text-admin-primary sm:text-3xl">{copy.ready}</h2>
          <p className="mx-auto mt-4 max-w-xl text-on-surface-variant">{copy.readyDetails}</p>
          <Link className="mt-7 inline-flex min-h-12 items-center justify-center rounded-lg bg-admin-primary px-8 py-3 font-bold text-white transition-opacity hover:opacity-90" to={language === 'tr' ? '/tr/booking' : '/booking'}>{copy.start}</Link>
        </section>
      </main>
    </div>
  )
}
