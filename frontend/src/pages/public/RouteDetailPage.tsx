import { lithuanianGuides } from '../../content/guides/lithuanianGuides'
import { Link, useLocation, useParams } from 'react-router-dom'
import { turkishGuides } from '../../content/guides/turkishGuides'
import { travelGuides } from '../../content/guides'
import { fleetCatalogue } from '../../features/vehicle-type/fleetCatalogue'
import { useTransferPrices } from '../../features/booking/useTransferPrices'
import { transferPrices } from '../../features/booking/pricing'
import { PriceDisplay } from '../../components/PriceDisplay'
import { paymentCopy } from '../../shared/localization/paymentCopy'
import type { TransferPriceDisplay } from '../../features/booking/useTransferPrices'
import { convertGbpToEur } from '../../features/booking/paymentTerms'
import airportArrivalNotes from '../../features/route-price/airport-arrival-notes.json'
import { routeJourneyContent } from '../../features/route-price/routeJourney'
import { useLanguage } from '../../shared/localization/language'
import { PublicNavbar } from './PublicNavbar'
import { alternativeResort, matchLocalizedRoute, routeLanguageLabels, routeLanguagePath, routeLanguages } from '../../shared/localization/route-locales'

const destinations = [
  { slug: 'kas', name: 'Kaş', match: 'Kas', russianName: 'Каш', intro: { en: 'Landing late and staying in Kaş? Check when you can collect your keys, especially if your villa is on the Çukurbağ Peninsula. Kalkan has a separate fare.', de: 'Fahren Sie ins Zentrum von Kaş oder auf die Halbinsel Çukurbağ? Prüfen Sie die Adresse Ihrer Unterkunft. Für Kalkan gilt ein eigener Tarif.', ru: 'Едете в центр Каша или на полуостров Чукурбаг? Проверьте адрес в подтверждении бронирования. Для Калкана действует отдельный тариф.', tr: "Kaş merkezine veya Çukurbağ Yarımadası'na mı gideceksiniz? Konaklama adresinizi kontrol edin. Kalkan için ayrı tarife geçerlidir.", lt: "Vėlai atvykstate į Kaş? Pasitikslinkite, kada galėsite atsiimti raktus, ypač jei vila yra Çukurbağ pusiasalyje. Kelionei į Kalkaną taikoma atskira kaina." } },
  { slug: 'kalkan', name: 'Kalkan', match: 'Kalkan', russianName: 'Калкан', intro: { en: 'Staying in a hillside villa in Kalkan? Ask your host where your driver can pull up to unload your bags. The journey from Dalaman takes about 1 hour 50 minutes.', de: 'Planen Sie Ihren Transfer zur Villa oder zum Hotel in Kalkan. Geben Sie die genaue Adresse an.', ru: 'Запланируйте поездку до виллы или отеля в Калкане. Укажите точный адрес.', tr: "Kalkan'daki villanıza veya otelinize transferinizi planlayın. Tam adresi ve ulaşım talimatlarını belirtin.", lt: "Jei vila Kalkane stovi ant šlaito, pasitikslinkite, kur vairuotojas galės sustoti iškrauti bagažą. Kelionė iš Dalamano trunka apie 1 val. 50 min." } },
  { slug: 'marmaris', name: 'Marmaris', match: 'Marmaris(Any Hotel)', russianName: "Мармарис", intro: { en: 'For a Marmaris waterfront hotel, use the entrance on your booking confirmation. Joining a boat instead? Ask your skipper which marina gate to meet at.', de: "Marmaris ist ein Badeort mit Hotels, Jachthafen und belebter Uferpromenade. Wählen Sie Ihr Fahrzeug, bevor Sie die Abholung am Flughafen anfragen.", ru: "Мармарис — курорт с отелями, яхтенной гаванью и оживлённой набережной. Выберите автомобиль перед бронированием трансфера из аэропорта.", tr: "Marmaris otelleri, yat limanı ve hareketli sahil şeridiyle öne çıkan bir tatil beldesidir. Talebinizde tam varış adresinizi belirtin.", lt: "Vykdami į Marmario pakrantės viešbutį nurodykite užsakyme pažymėtą įėjimą. Jei plauksite laivu, pasitikslinkite, prie kurių vartų susitikti." } },
  { slug: 'fethiye', name: 'Fethiye', match: 'Fethiye City Center(Any Hotel)', russianName: "Фетхие", intro: { en: 'This route takes you to Fethiye town centre, including the harbour and the old quarter of Paspatur. The drive from Dalaman usually takes about 50 minutes.', de: "Fethiye bietet einen Hafen, ein Stadtzentrum und Zugang zur umliegenden Küste. Geben Sie bei der Buchungsanfrage Ihr Hotel oder die genaue Adresse an.", ru: "В Фетхие есть порт, центр города и удобный доступ к побережью. Укажите в заявке отель или точный адрес.", tr: "Fethiye'deki konaklama yerinize havalimanından transferinizi planlayın. Şehir merkezindeki oteller için varış noktası önceden seçilmiştir. Oteliniz merkez dışındaysa formda uygun varış noktasını seçin.", lt: "Šis maršrutas veda į Fetijos centrą, uostą ir Paspatur senamiestį. Iš Dalamano kelionė paprastai trunka apie 50 minučių." } },
  { slug: 'oludeniz', name: 'Oludeniz', match: 'Oludeniz(Any Hotel)', russianName: "Олюдениз", intro: { en: 'Staying near the beach in Ölüdeniz? Allow around 65–75 minutes from Dalaman. A map pin for the villa entrance helps your driver find the right lane.', de: "Ölüdeniz ist für seine Lagune und seinen Strand bekannt. Geben Sie Ihre Unterkunft an, damit das Transferteam die Abholung oder Rückfahrt prüfen kann.", ru: "Олюдениз известен лагуной и пляжем. Укажите адрес проживания, чтобы команда уточнила место посадки или высадки.", tr: "Ölüdeniz'e tek yön transfer veya havalimanına dönüş transferi de talep edebilirsiniz. Rezervasyon için konaklama yerinizin adını ve uçuş numaranızı hazır bulundurun.", lt: "Iki Ölüdeniz paplūdimio iš Dalamano važiuosite apie 65–75 min. Pažymėkite įvažiavimą į vilą žemėlapyje, kad vairuotojas jį lengviau rastų." } },
  { slug: 'gocek', name: 'Gocek', match: 'Gocek', russianName: "Гёджек", intro: { en: 'The drive to Göcek takes about 30 minutes. If you are boarding a yacht on arrival, ask your skipper where to meet before you leave the airport.', de: "Göcek liegt am Golf von Fethiye und ist für seine Jachthäfen bekannt. Geben Sie bei der Anfrage den Jachthafen oder das Hotel an.", ru: "Гёджек расположен в заливе Фетхие и известен яхтенными гаванями. Укажите название гавани или отеля в заявке.", tr: "Fethiye Körfezi'ndeki Göcek, yat limanlarıyla tanınır. Talebinizde yat limanının veya otelinizin adını belirtin.", lt: "Iki Göcek važiuosite apie 30 min. Jei iš karto lipsite į jachtą, dar oro uoste su kapitonu sutarkite, kur susitikti." } },
  { slug: 'icmeler', name: 'Icmeler', match: 'Icmeler(Any Hotel)', russianName: "Ичмелер", intro: { en: 'Some hotels in İçmeler list Marmaris in their postal address. Select İçmeler for the correct fare if that is where your hotel is.', de: "İçmeler ist ein Badeort nahe Marmaris. Wählen Sie im Buchungsformular Ihr Fahrzeug aus und geben Sie Ihre Hotelinformationen an.", ru: "Ичмелер — курорт недалеко от Мармариса. Выберите автомобиль и укажите сведения об отеле в форме бронирования.", tr: "Dalaman'dan İçmeler'deki otelinize gidiş ve otelinizden dönüş transferini birlikte talep edebilirsiniz. Sizi alacağımız giriş ara sokaktaysa formda bunu belirtin.", lt: "Kai kurių İçmeler viešbučių adresuose nurodytas Marmaris. Jei apsistosite İçmeler, pasirinkite šį kurortą, kad matytumėte teisingą kainą." } },
  { slug: 'dalyan', name: 'Dalyan', match: 'Dalyan', russianName: 'Дальян', intro: { en: 'Staying in a riverside guesthouse in Dalyan? Ask your host which street the entrance is on so your driver knows where to stop.', de: 'Dalyan liegt am Fluss im Bezirk Ortaca. Prüfen Sie vor der Anfrage die Adresse Ihrer Unterkunft.', ru: 'Дальян расположен у реки в районе Ортаджа. Проверьте адрес жилья перед оформлением заявки на трансфер.', tr: "Dalyan transferiniz için varış noktası formda önceden seçilmiştir. Nehir kenarında bir pansiyon veya tatil evine gidiyorsanız konaklama adını ve sokak adresini belirtin.", lt: "Jei Daljane apsistosite prie upės, pasitikslinkite, kurioje gatvėje yra įėjimas, kad vairuotojas žinotų, kur sustoti." } },
  { slug: 'sarigerme', name: 'Sarigerme', match: 'Sarigerme', russianName: 'Сарыгерме', intro: { en: 'Sarıgerme is about 20–30 minutes by road from Dalaman Airport. Let your driver know whether you are heading to the village or a hotel by the beach.', de: 'Sarıgerme ist ein Badeort im Bezirk Ortaca. Geben Sie bei der Anfrage Ihr Hotel und den gewünschten Ausstiegspunkt an.', ru: 'Сарыгерме — курорт на побережье в районе Ортаджа. Укажите отель и место высадки при оформлении заявки.', tr: "Sarıgerme'de bir sahil oteline mi yoksa belde içindeki bir konaklama yerine mi gidiyorsunuz? Tam varış adresinizi belirtin. Dönüş için ayrı bir alınış saati girebilirsiniz.", lt: "Iki Sarıgerme iš Dalamano oro uosto važiuosite apie 20–30 min. Nurodykite, ar vyksite į kaimelį, ar pakrantės viešbutį." } },
] as const

const routeCopy = {
  en: {
    unavailable: "Route not available",
    available: "See available routes",
    breadcrumb: "Breadcrumb",
    routes: "Routes",
    plan: "Plan your journey",
    planDetails: "Compare the available vehicle options and current listed fares on our routes page. Book a one-way or return transfer; your booking is confirmed once it is successfully saved.",
    request: "Request a transfer",
    compare: "Compare routes and prices",
    prepare: "Information to prepare",
    arrival: "Where should we drop you off?",
    prepareDetails: "Have your arrival date and time, flight number if applicable, passenger and luggage counts, and your destination hotel or address ready. For return journeys, include your return pickup date and time.",
    vehicles: "Compare private transfer vehicles and luggage capacity",
    faq: "Read our airport transfer booking FAQs",
    compareDalaman: "Compare Dalaman Airport transfer routes and prices",
  },
  de: {
    unavailable: "Strecke nicht verfügbar",
    available: "Verfügbare Strecken ansehen",
    breadcrumb: "Brotkrumennavigation",
    routes: "Strecken",
    plan: "Planen Sie Ihre Fahrt",
    planDetails: "Vergleichen Sie auf unserer Streckenseite die verfügbaren Fahrzeuge und aktuellen Preise. Buchen Sie eine einfache Fahrt oder einen Hin- und Rücktransfer. Ihre Buchung wird bestätigt, sobald sie erfolgreich gespeichert wurde.",
    request: "Transfer anfragen",
    compare: "Strecken und Preise vergleichen",
    prepare: "Was Sie bereithalten sollten",
    arrival: "Wo sollen wir Sie absetzen?",
    prepareDetails: "Halten Sie Ankunftsdatum und -zeit, gegebenenfalls die Flugnummer, die Anzahl der Fahrgäste und Gepäckstücke sowie Ihr Hotel oder Ihre Zieladresse bereit. Geben Sie bei einer Rückfahrt auch Abholdatum und -zeit an.",
    vehicles: "Fahrzeuge und Gepäckkapazität vergleichen",
    faq: "Häufige Fragen zur Buchung lesen",
    compareDalaman: "Strecken und Preise ab Flughafen Dalaman vergleichen",
  },
  ru: {
    unavailable: "Маршрут недоступен",
    available: "Посмотреть доступные маршруты",
    breadcrumb: "Навигационная цепочка",
    routes: "Маршруты",
    plan: "Планирование поездки",
    planDetails: "Сравните доступные автомобили и актуальные цены на странице маршрутов. Закажите поездку в одну сторону или туда и обратно. Бронирование подтверждается после успешного сохранения.",
    request: "Запросить трансфер",
    compare: "Сравнить маршруты и цены",
    prepare: "Что нужно подготовить",
    arrival: "Где вас высадить?",
    prepareDetails: "Подготовьте дату и время прибытия, номер рейса при наличии, количество пассажиров и багажа, а также название отеля или точный адрес. Для обратной поездки укажите дату и время подачи автомобиля.",
    vehicles: "Сравнить автомобили и вместимость багажа",
    faq: "Прочитать ответы на вопросы о бронировании",
    compareDalaman: "Сравнить маршруты и цены трансферов из аэропорта Даламан",
  },
  tr: {
    unavailable: "Güzergâh kullanılamıyor",
    available: "Mevcut güzergâhları gör",
    breadcrumb: "Sayfa gezinme yolu",
    routes: "Güzergâhlar",
    plan: "Yolculuğunuzu planlayın",
    planDetails: "Güzergâhlar sayfamızda uygun araç seçeneklerini ve yayımlanan güncel ücretleri karşılaştırın. Tek yön veya gidiş-dönüş transfer rezervasyonu yapın; rezervasyonunuz başarıyla kaydedildiğinde onaylanır.",
    request: "Transfer rezervasyonu yap",
    compare: "Güzergâhları ve fiyatları karşılaştır",
    prepare: "Hazırlamanız gereken bilgiler",
    arrival: "Sizi nereye bırakalım?",
    prepareDetails: "Geliş tarihinizi ve saatinizi, varsa uçuş numaranızı, yolcu ve bagaj sayısını, varış otelinizi veya adresinizi hazır bulundurun. Dönüş yolculukları için dönüş alınış tarihi ve saatini de ekleyin.",
    vehicles: "Özel transfer araçlarını ve bagaj kapasitesini karşılaştır",
    faq: "Havalimanı transferi rezervasyonuyla ilgili sık sorulan soruları oku",
    compareDalaman: "Dalaman Havalimanı transfer güzergâhlarını ve fiyatlarını karşılaştır",
  },
  lt: {
    unavailable: "Maršrutas nepasiekiamas",
    available: "Peržiūrėti maršrutus",
    breadcrumb: "Naršymo kelias",
    routes: "Maršrutai",
    plan: "Suplanuokite kelionę",
    planDetails: "Maršrutų puslapyje palyginkite automobilius ir kainas. Galite užsisakyti kelionę į vieną ar abi puses. Užsakymas patvirtinamas jį sėkmingai įrašius.",
    request: "Užsisakyti pervežimą",
    compare: "Palyginti maršrutus ir kainas",
    prepare: "Ką pasiruošti",
    arrival: "Kur jus nuvežti?",
    prepareDetails: "Nurodykite atvykimo datą ir laiką, skrydžio numerį, jei taikoma, keleivių bei bagažo skaičių ir viešbutį arba adresą. Jei keliausite atgal, pridėkite grįžimo datą ir laiką.",
    vehicles: "Palyginkite automobilius ir bagažo talpą",
    faq: "Dažniausi klausimai apie pervežimus",
    compareDalaman: "Palyginkite maršrutus ir kainas iš Dalamano oro uosto",
  },
}

const airportWaitingCopy = {
  en: '60 min free waiting after landing',
  de: '60 Min. kostenlose Wartezeit nach der Landung',
  ru: '60 мин. бесплатного ожидания после посадки самолёта',
  tr: 'İnişten sonra 60 dakika ücretsiz bekleme', lt: "60 min. nemokamo laukimo nusileidus",
}

const fareCopy = {
  en: {
    oneWay: 'One way', roundTrip: 'Return', unit: 'Prices in GBP per vehicle',
    loading: 'Loading current prices…', error: 'Current prices could not be loaded.', missing: 'Unavailable',
    quote: 'Request the current fare from our team.', eurCash: 'EUR cash alternative',
    payment: 'Pay in GBP or EUR cash on the service day. Review the published fare before submitting; your booking is confirmed after a successful save.',
  },
  de: {
    oneWay: 'Hinfahrt', roundTrip: 'Hin und zurück', unit: 'Preise in GBP pro Fahrzeug',
    loading: 'Aktuelle Preise werden geladen…', error: 'Aktuelle Preise konnten nicht geladen werden.', missing: 'Nicht verfügbar',
    quote: 'Fragen Sie den aktuellen Preis bei unserem Team an.', eurCash: 'Barzahlung alternativ in EUR',
    payment: 'Barzahlung in GBP oder EUR am Tag der Fahrt. Prüfen Sie vor dem Absenden den veröffentlichten Preis. Ihre Buchung wird nach erfolgreicher Speicherung bestätigt.',
  },
  ru: {
    oneWay: 'В одну сторону', roundTrip: 'Туда и обратно', unit: 'Цены в GBP за автомобиль',
    loading: 'Загружаются актуальные цены…', error: 'Не удалось загрузить актуальные цены.', missing: 'Недоступно',
    quote: 'Уточните актуальную стоимость у нашей команды.', eurCash: 'Оплата наличными в EUR',
    payment: 'Оплата наличными в GBP или EUR в день поездки. Проверьте опубликованную цену перед отправкой. Бронирование подтверждается после успешного сохранения.',
  },
  tr: {
    oneWay: 'Tek yön', roundTrip: 'Gidiş-dönüş', unit: 'Araç başına GBP fiyatları',
    loading: 'Güncel fiyatlar yükleniyor…', error: 'Güncel fiyatlar yüklenemedi.', missing: 'Mevcut değil',
    quote: 'Ekibimizden güncel fiyatı isteyin.', eurCash: 'EUR nakit ödeme alternatifi',
    payment: 'Hizmet gününde GBP veya EUR nakit ödeyin. Rezervasyonu göndermeden önce yayımlanan ücreti kontrol edin; rezervasyonunuz başarıyla kaydedildiğinde onaylanır.',
  },
  lt: {
    oneWay: "Į vieną pusę", roundTrip: "Į abi puses", unit: "Kainos GBP už automobilį",
    loading: "Įkeliamos kainos…", error: "Nepavyko įkelti kainų.", missing: "Nėra",
    quote: "Dėl kainos susisiekite su mumis.", eurCash: "Galima mokėti eurais",
    payment: "Kelionės dieną mokėkite grynaisiais svarais arba eurais. Prieš užsakydami patikrinkite kainą. Užsakymas patvirtinamas jį sėkmingai įrašius.",
  },
}

const fareFaq = {
  en: ['How much is a private airport transfer?', 'Compare the current one-way and return fares in the table above. Prices are in GBP per vehicle.'],
  de: ['Was kostet ein privater Flughafentransfer?', 'Vergleichen Sie die aktuellen Preise für Hin- und Rückfahrten in der Tabelle oben. Die Preise gelten in GBP pro Fahrzeug.'],
  ru: ['Сколько стоит индивидуальный трансфер из аэропорта?', 'Сравните актуальные цены на поездки в одну сторону и туда и обратно в таблице выше. Цены указаны в GBP за автомобиль.'],
  tr: ['Özel havalimanı transferi ne kadar?', 'Yukarıdaki tabloda güncel tek yön ve gidiş-dönüş ücretlerini karşılaştırın. Fiyatlar araç başına GBP olarak gösterilir.'], lt: ["Kiek kainuoja privatus pervežimas iš oro uosto?", "Lentelėje palyginkite kainas į vieną ir abi puses. Kainos nurodytos GBP už automobilį."],
}

export function RouteDetailPage() {
  const { language, setLanguage } = useLanguage()
  const copy = routeCopy[language]
  const labels = routeLanguageLabels[language]
  const { slug } = useParams()
  const localized = matchLocalizedRoute(useLocation().pathname)
  const route = destinations.find((item) => item.slug === (localized?.slug ?? slug))
  const showFares = !!route && ['marmaris', 'icmeler', 'fethiye', 'oludeniz', 'dalyan', 'kalkan', 'kas'].includes(route.slug)
  const { findPriceDisplay, loading, error } = useTransferPrices(!!route)
  const fares = fareCopy[language]
  const available = route ? transferPrices.some((price) => price.destination.toLowerCase().includes(route.match.toLowerCase())) : false

  if (!route || !available) {
    return <><title>{copy.unavailable + ' | DalamanWay'}</title><meta name="robots" content="noindex,nofollow" /><PublicNavbar /><main className="mx-auto max-w-4xl px-6 pb-20 pt-36"><h1 className="text-3xl font-bold">{copy.unavailable}</h1><Link className="mt-6 inline-block underline" to="/routes">{copy.available}</Link></main></>
  }

  const heading = localized?.copy?.heading ?? {
    en: `Dalaman Airport to ${route.name} private transfer`,
    de: `Privater Transfer vom Flughafen Dalaman nach ${route.name}`,
    ru: `Индивидуальный трансфер из аэропорта Даламан — ${route.russianName}`,
    tr: `Dalaman Havalimanı – ${route.name} Özel Transfer`, lt: `Privatus pervežimas iš Dalamano oro uosto – ${route.name}`,
  }[language]
  const title = `Dalaman Airport to ${route.name} Private Transfer | DalamanWay`
  const description = `Plan a private Dalaman Airport to ${route.name} transfer. Compare available vehicles and request a one-way or return journey.`

  const relatedGuides = travelGuides.filter(guide => guide.destinationSlug === route.slug)
  const journey = routeJourneyContent(route.slug, language)
  const relatedGuideHeading = { en: 'Related travel guides', de: 'Passende Reiseführer', ru: 'Путеводители по направлению', tr: 'İlgili seyahat rehberleri', lt: "Susiję kelionių vadovai" }[language]
  const farePath = showFares ? `/routes?destination=${encodeURIComponent(route.slug === 'kas' ? route.match : route.name)}#all-routes` : '/routes'
  const alternative = alternativeResort[route.slug]
  const bookingPath = `${language === 'de' ? '/de' : ''}/booking?destination=${encodeURIComponent(route.match)}`
  const oneWayFares = !loading && !error
    ? fleetCatalogue.map(vehicle => findPriceDisplay(route.match, vehicle.bookingVehicleId, 'one-way'))
      .filter((value): value is TransferPriceDisplay => value !== null && Number.isFinite(value.amount) && value.amount > 0)
    : []
  const startingFare = oneWayFares.reduce<TransferPriceDisplay | null>((minimum, fare) => !minimum || fare.amount < minimum.amount ? fare : minimum, null)
  const exampleVehicle = fleetCatalogue.find(vehicle => vehicle.bookingVehicleId === 'vip-minivan' && vehicle.maxPassengers >= 4)
  const vito = showFares && !loading && !error && exampleVehicle
    ? findPriceDisplay(route.match, exampleVehicle.bookingVehicleId, 'one-way') : null
  const share = vito && Number.isFinite(vito.amount) && vito.amount > 0
    ? new Intl.NumberFormat({ en: 'en-GB', de: 'de-DE', ru: 'ru-RU', tr: 'tr-TR', lt: "lt-LT" }[language], { style: 'currency', currency: 'GBP' }).format(vito.amount / 4)
    : null
  const fareFrom = { en: 'From', de: 'Ab', ru: 'От', tr: 'Başlangıç', lt: "Nuo" }[language]
  const fareUnit = {
    en: 'per vehicle · One way',
    de: 'pro Fahrzeug · Hinfahrt',
    ru: 'за автомобиль · В одну сторону',
    tr: 'araç başına · Tek yön', lt: "už automobilį į vieną pusę",
  }[language]

  return (
    <>
      {!localized && <><title>{title}</title><meta name="description" content={description} /></>}
      <PublicNavbar />
      <main className="mx-auto max-w-5xl px-5 pb-20 pt-28 sm:px-8 sm:pt-36">
        <nav aria-label={copy.breadcrumb} className="mb-5 text-sm text-on-surface-variant sm:mb-8"><Link className="underline" to="/routes">{copy.routes}</Link> / {language === 'ru' ? route.russianName : route.name}</nav>
        <h1 className="max-w-3xl text-3xl font-bold text-admin-primary sm:text-5xl">{heading}</h1>
        <div className="mt-5 max-w-3xl" data-route-landing-hero>
          <div className="flex flex-col items-start gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-5">
            <div id="route-starting-fare" role="status" className="text-lg font-bold leading-snug text-admin-primary sm:text-xl">
              {loading ? fares.loading : error ? fares.error : startingFare !== null ? <>
                <div className="flex items-baseline gap-2"><span className="text-sm font-medium">{fareFrom}</span><PriceDisplay {...startingFare} /></div>
                <p className="mt-1 text-sm font-normal text-on-surface-variant">{fareUnit}</p>
              </> : fares.quote}
            </div>
            <Link className="inline-flex min-h-12 w-full items-center justify-center rounded-lg bg-admin-primary px-6 py-3 font-semibold text-white hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-admin-primary sm:w-auto"
              aria-describedby="route-starting-fare route-payment-terms" to={bookingPath}>{copy.request}</Link>
          </div>
          {startingFare !== null && <p className="mt-3 flex flex-wrap items-baseline gap-2 text-sm text-on-surface-variant">{fares.eurCash}: <PriceDisplay amount={convertGbpToEur(startingFare.amount)} currency="EUR" compact /></p>}
          <p id="route-payment-terms" className="mt-2 max-w-2xl text-sm leading-relaxed text-on-surface-variant"><strong className="block font-semibold text-admin-primary">{paymentCopy[language].fixedFare}</strong>{fares.payment}</p>
        </div>
        <p className="mt-6 max-w-3xl text-lg leading-relaxed">{localized?.copy?.intro ?? route.intro[language]}</p>
        {localized && <nav className="mt-4 flex flex-wrap gap-4 text-sm">
          {routeLanguages.map(option => <Link key={option} lang={option} hrefLang={option}
            className="underline" aria-current={option === language ? 'page' : undefined}
            to={routeLanguagePath(route.slug, option)} onClick={() => setLanguage(option)}>{routeLanguageLabels[option].name}</Link>)}
        </nav>}
        <section className="mt-8 max-w-3xl">
          <h2 className="text-2xl font-bold text-admin-primary">{route.slug === 'marmaris' ? labels.pickupAndDropoff : copy.arrival}</h2>
          <p className="mt-3 leading-relaxed">{airportArrivalNotes[route.slug][language]}</p>
          {alternative && <p className="mt-3"><Link className="font-semibold underline underline-offset-2" to={routeLanguagePath(alternative.slug, language)}>
            Dalaman → {alternative.name}
          </Link></p>}
        </section>
        {journey?.about && <section className="mt-8 max-w-3xl">
          <h2 className="text-2xl font-bold text-admin-primary">{journey.aboutHeading}</h2>
          <p className="mt-3 leading-relaxed">{journey.about}</p>
        </section>}
        {journey && <section className="mt-8 max-w-3xl">
          <h2 className="text-2xl font-bold text-admin-primary">{journey.journeyHeading}</h2>
          <p className="mt-3 leading-relaxed">{journey.driveTime}</p>
          <ul className="mt-4 list-disc space-y-1 pl-5 leading-relaxed">{journey.included.map(item => <li key={item}>{item}</li>)}</ul>
        </section>}
        <section className="mt-8 max-w-3xl">
          <h2 className="text-2xl font-bold text-admin-primary">{labels.fleet}</h2>
          {showFares && <p className="mt-2 text-sm">{fares.unit}</p>}
          {showFares && (loading || error) && <p role="status" className="mt-2 text-sm">{loading ? fares.loading : fares.error}</p>}
          <div className="relative overflow-x-auto">
            <table className="my-4 w-full text-left text-sm">
              <thead><tr>{[labels.vehicle, labels.passengers, labels.luggage, ...(showFares ? [fares.oneWay, fares.roundTrip] : [])].map(label => <th scope="col" className="py-2" key={label}>{label}</th>)}</tr></thead>
              <tbody>{fleetCatalogue.map(vehicle => <tr key={vehicle.bookingVehicleId} className="border-t border-outline-variant">
                <th scope="row" className="py-2">{vehicle.name}</th><td>{vehicle.maxPassengers}</td><td>{vehicle.luggage}</td>
                {showFares && (['one-way', 'round-trip'] as const).map(tripType => {
                  const fare = findPriceDisplay(route.match, vehicle.bookingVehicleId, tripType)
                  return <td key={tripType} className="whitespace-nowrap px-2 py-3 tabular-nums">{loading || error ? '—' : fare ? <PriceDisplay {...fare} compact /> : fares.missing}</td>
                })}
              </tr>)}</tbody>
            </table>
          </div>
          {share && <p className="mb-4 text-sm leading-relaxed text-on-surface-variant" data-fare-example>
            {{ en: `Four people sharing a Standard Vito would pay about ${share} each one way. The booking price is for the whole vehicle.`,
              de: `Bei vier Personen im Standard Vito sind das etwa ${share} pro Person für die Hinfahrt. Der Buchungspreis gilt für das ganze Fahrzeug.`,
              ru: `Для четырёх пассажиров в Standard Vito поездка в одну сторону обойдётся примерно в ${share} с человека. При бронировании указана цена за весь автомобиль.`, tr: `Standard Vito ile dört yolcu için tek yön kişi başına yaklaşık ${share}. Rezervasyonda tüm araç için fiyat gösterilir.`, lt: `Keturiems žmonėms vykstant „Standard Vito“ kelionė į vieną pusę kainuotų apie ${share} asmeniui. Užsakymo kaina taikoma visam automobiliui.` }[language]}
          </p>}
          <p className="mb-3 flex items-center gap-2 text-sm text-on-surface-variant"><span aria-hidden="true" className="material-symbols-outlined text-lg text-secondary">schedule</span>{airportWaitingCopy[language]}</p>
          <Link className="underline" to={farePath}>{labels.fare}</Link>
        </section>
        <section className="mt-12 rounded-2xl border border-outline-variant bg-white p-6 sm:p-8">
          <h2 className="text-2xl font-bold text-admin-primary">{copy.plan}</h2>
          <p className="mt-3 leading-relaxed">{copy.planDetails}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link className="rounded-lg bg-admin-primary px-6 py-3 font-semibold text-white" to={bookingPath}>{copy.request}</Link>
            <Link className="rounded-lg border border-outline-variant px-6 py-3 font-semibold text-admin-primary" to={farePath}>{copy.compare}</Link>
          </div>
        </section>
        {journey && <section className="mt-12 max-w-3xl">
          <h2 className="text-2xl font-bold text-admin-primary">{journey.faqHeading}</h2>
          {[...(showFares ? [fareFaq[language]] : []), ...journey.faqs].map(([question, answer]) => <div key={question} className="mt-4">
            <h3 className="font-semibold">{question}</h3>
            <p className="mt-2 leading-relaxed">{answer}</p>
          </div>)}
        </section>}
        {relatedGuides.length > 0 && <section className="mt-12 max-w-3xl">
          <h2 className="text-2xl font-bold text-admin-primary">{relatedGuideHeading}</h2>
          <ul className="mt-4 list-disc space-y-1 pl-5 leading-relaxed">
            {relatedGuides.map(guide => {
              const article = language === 'lt' ? lithuanianGuides[guide.path] : language === 'tr' ? turkishGuides[guide.path] : 'translations' in guide ? guide.translations[language] : guide
              return <li key={guide.path}><Link className="font-semibold underline underline-offset-2" to={guide.path}>{article.title}</Link></li>
            })}
          </ul>
        </section>}
        <section className="mt-12">
          <h2 className="text-2xl font-bold text-admin-primary">{copy.prepare}</h2>
          <p className="mt-3 leading-relaxed">{copy.prepareDetails}</p>
          <ul className="mt-4 list-disc space-y-1 pl-5 leading-relaxed">
            {(route.slug === 'kas' || route.slug === 'kalkan') && <li>
              <Link className="font-semibold underline underline-offset-2" to={routeLanguagePath(route.slug === 'kas' ? 'kalkan' : 'kas', language)}>
                {route.slug === 'kas' ? 'Dalaman → Kalkan' : 'Dalaman → Kaş'}
              </Link>
            </li>}
            <li><Link className="font-semibold underline underline-offset-2" to="/vehicles">{copy.vehicles}</Link></li>
            <li><Link className="font-semibold underline underline-offset-2" to="/faq">{copy.faq}</Link></li>
            <li><Link className="font-semibold underline underline-offset-2" to="/routes">{copy.compareDalaman}</Link></li>
          </ul>
        </section>
      </main>
    </>
  )
}
