import { WhatsAppButton } from '../../features/booking/WhatsAppButton'
import { VehiclePhoto } from './VehiclePhoto'
import { fleetCatalogue } from '../../features/vehicle-type/fleetCatalogue'
import { supportEmail } from '../../features/booking/support'
import { relatedLinks } from '../../features/info/relatedLinks'
import { siteFaq } from '../../features/info/siteFaq'
import { paymentCopy } from '../../shared/localization/paymentCopy'
import { useEffect } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import type { VisibleCampaignTheme } from '../../components/CampaignBanner'
import { HomeCampaignArt } from './HomeCampaignArt'

import { useLanguage } from '../../shared/localization/language'
import { PublicNavbar } from './PublicNavbar'


const infoCopy = {
  en: {
    services: "Services",
    servicesTitle: "Reliable Airport Transfer Services",
    servicesIntro: "Book a private airport transfer and review the published fare before submitting. Your booking is confirmed once it is successfully saved.",
    pickup: "Airport Pickup",
    pickupDetails: "Request a pickup from Dalaman Airport and provide your flight details.",
    hotel: "Hotel Transfer",
    hotelDetails: "Provide your hotel or accommodation address in the booking request.",
    returnTrip: "Return Transfer",
    returnDetails: "Schedule your return journey in advance.",
    flight: "Flight Details",
    flightDetails: "Add your flight number when submitting a booking request.",
    change: "Changes and Cancellations",
    changeDetails: "Use Manage Booking with your booking reference and booking email. Request a change or cancellation with no additional DalamanWay service charge at least 24 hours before the affected pickup (Türkiye local time). Within 24 hours, requests are still reviewed; availability and any applicable cost are confirmed before you decide. The booking stays unchanged until written confirmation.",
    contact: "Contact",
    contactTitle: "Contact DalamanWay",
    contactIntro: "Share your route, travel date, passenger count, and flight number through the booking request form.",
    area: "Service Area",
    destinations: "Dalaman, Fethiye, Gocek, Marmaris, Oludeniz",
    requests: "Booking Requests",
    requestDetails: "Use the online booking form to submit your transfer details.",
    existing: "Existing Booking",
    existingDetails: "Use Manage Booking with your booking reference and booking email. Do not submit duplicate change or cancellation requests while we review them.",
    faqTitle: "Frequently Asked Questions",
    faqLabel: "Frequently asked questions",
    faqIntro: "Answers to common questions about booking a Dalaman airport transfer.",
    book: "Book Your Transfer",
    bookVehicle: "Book a Transfer",
    fleet: "Our Vehicles",
    fleetTitle: "Professional Transfer Vehicles",
    fleetIntro: "Explore our vehicle categories and choose the right option for your transfer. Models are examples; a similar vehicle may be assigned. Vehicle assignment and luggage space are confirmed before travel. Luggage limits depend on the selected vehicle.",
    category: "Vehicle categories",
    passengers: "passengers",
    bags: "bags",
    contactLabel: "Contact details",
    contactUs: "Contact us",
    email: "Email:",
    home: "Back to Home",
  },
  de: {
    services: "Leistungen",
    servicesTitle: "Zuverlässige Flughafentransfers",
    servicesIntro: "Buchen Sie einen privaten Flughafentransfer und prüfen Sie vor dem Absenden den veröffentlichten Preis. Ihre Buchung wird nach erfolgreicher Speicherung bestätigt.",
    pickup: "Abholung am Flughafen",
    pickupDetails: "Buchen Sie die Abholung am Flughafen Dalaman und geben Sie Ihre Flugdaten an.",
    hotel: "Hoteltransfer",
    hotelDetails: "Geben Sie in Ihrer Anfrage die Adresse Ihres Hotels oder Ihrer Unterkunft an.",
    returnTrip: "Rücktransfer",
    returnDetails: "Planen Sie Ihre Rückfahrt im Voraus.",
    flight: "Flugdaten",
    flightDetails: "Geben Sie bei der Buchungsanfrage Ihre Flugnummer an.",
    change: "Änderungen und Stornierungen",
    changeDetails: "Nutzen Sie „Buchung verwalten“ mit Buchungsnummer und Buchungs-E-Mail. Änderungen oder Stornierungen können bis mindestens 24 Stunden vor der betroffenen Abholung (Ortszeit Türkiye) ohne DalamanWay-Servicegebühr angefragt werden. Innerhalb von 24 Stunden prüfen wir die Anfrage und nennen mögliche Kosten, bevor Sie entscheiden. Die Buchung bleibt bis zur schriftlichen Bestätigung unverändert.",
    contact: "Kontakt",
    contactTitle: "Kontakt zu DalamanWay",
    contactIntro: "Teilen Sie uns Strecke, Reisedatum, Anzahl der Fahrgäste und Flugnummer über das Buchungsformular mit.",
    area: "Einsatzgebiet",
    destinations: "Dalaman, Fethiye, Göcek, Marmaris, Ölüdeniz",
    requests: "Buchungsanfragen",
    requestDetails: "Senden Sie Ihre Transferdaten über das Online-Buchungsformular.",
    existing: "Bestehende Buchung",
    existingDetails: "Nutzen Sie „Buchung verwalten“ mit Buchungsnummer und Buchungs-E-Mail. Senden Sie während der Prüfung keine doppelten Änderungs- oder Stornierungsanfragen.",
    faqTitle: "Häufig gestellte Fragen",
    faqLabel: "Häufig gestellte Fragen",
    faqIntro: "Antworten auf häufige Fragen zur Buchung eines Transfers am Flughafen Dalaman.",
    book: "Transfer buchen",
    bookVehicle: "Transfer buchen",
    fleet: "Unsere Fahrzeuge",
    fleetTitle: "Fahrzeuge für professionelle Transfers",
    fleetIntro: "Entdecken Sie unsere Fahrzeugkategorien und wählen Sie das passende Fahrzeug. Die Modelle dienen als Beispiele, ein vergleichbares Fahrzeug kann eingesetzt werden. Fahrzeugzuweisung und Gepäckraum werden vor Reiseantritt bestätigt. Die Gepäckgrenze hängt vom Fahrzeug ab.",
    category: "Fahrzeugkategorien",
    passengers: "Fahrgäste",
    bags: "Gepäckstücke",
    contactLabel: "Kontaktdaten",
    contactUs: "Kontaktieren Sie uns",
    email: "E-Mail:",
    home: "Zur Startseite",
  },
  ru: {
    services: "Услуги",
    servicesTitle: "Надёжные трансферы из аэропорта",
    servicesIntro: "Забронируйте индивидуальный трансфер и проверьте опубликованную цену перед отправкой. Бронирование подтверждается после успешного сохранения.",
    pickup: "Встреча в аэропорту",
    pickupDetails: "Закажите встречу в аэропорту Даламан и укажите данные рейса.",
    hotel: "Трансфер до отеля",
    hotelDetails: "Укажите в заявке адрес отеля или места проживания.",
    returnTrip: "Обратный трансфер",
    returnDetails: "Спланируйте обратную поездку заранее.",
    flight: "Данные рейса",
    flightDetails: "Добавьте номер рейса в заявку.",
    change: "Изменения и отмена",
    changeDetails: "Откройте управление бронированием и укажите номер бронирования и электронную почту из заказа. Запрос на изменение или отмену можно подать без сервисного сбора DalamanWay не позднее чем за 24 часа до затронутой подачи (местное время Турции). Запросы менее чем за 24 часа также рассматриваются; возможную стоимость сообщим до вашего решения. Бронирование не меняется до письменного подтверждения.",
    contact: "Контакты",
    contactTitle: "Связаться с DalamanWay",
    contactIntro: "Укажите маршрут, дату, количество пассажиров и номер рейса в форме бронирования.",
    area: "Зона обслуживания",
    destinations: "Даламан, Фетхие, Гёджек, Мармарис, Олюдениз",
    requests: "Заявки на бронирование",
    requestDetails: "Отправьте данные поездки через онлайн-форму бронирования.",
    existing: "Действующее бронирование",
    existingDetails: "Откройте управление бронированием и укажите номер бронирования и электронную почту из заказа. Не отправляйте повторные запросы на изменение или отмену, пока мы рассматриваем первый.",
    faqTitle: "Часто задаваемые вопросы",
    faqLabel: "Часто задаваемые вопросы",
    faqIntro: "Ответы на частые вопросы о бронировании трансфера из аэропорта Даламан.",
    book: "Забронировать трансфер",
    bookVehicle: "Забронировать трансфер",
    fleet: "Наши автомобили",
    fleetTitle: "Автомобили для трансфера",
    fleetIntro: "Выберите подходящую категорию автомобиля. Модели приведены в качестве примера, возможна подача аналогичного автомобиля. Назначенный автомобиль и багажное пространство подтвердят до поездки. Норма багажа зависит от автомобиля.",
    category: "Категории автомобилей",
    passengers: "пассажиров",
    bags: "мест багажа",
    contactLabel: "Контактные данные",
    contactUs: "Свяжитесь с нами",
    email: "Эл. почта:",
    home: "На главную",
  },
  tr: {
    services: "Hizmetler",
    servicesTitle: "Güvenilir Havalimanı Transfer Hizmetleri",
    servicesIntro: "Özel havalimanı transferinizi ayırtın ve göndermeden önce yayımlanan ücreti kontrol edin. Rezervasyonunuz başarıyla kaydedildiğinde onaylanır.",
    pickup: "Havalimanında Karşılama",
    pickupDetails: "Dalaman Havalimanı'ndan alınmayı talep edin ve uçuş bilgilerinizi belirtin.",
    hotel: "Otel Transferi",
    hotelDetails: "Rezervasyon talebinizde otelinizin veya konaklama yerinizin adresini belirtin.",
    returnTrip: "Dönüş Transferi",
    returnDetails: "Dönüş yolculuğunuzu önceden planlayın.",
    flight: "Uçuş Bilgileri",
    flightDetails: "Rezervasyon talebi gönderirken uçuş numaranızı ekleyin.",
    change: "Değişiklikler ve İptaller",
    changeDetails: "Rezervasyon Yönetimi sayfasında rezervasyon kodunuzu ve kayıtlı e-posta adresinizi kullanın. İlgili alınıştan en az 24 saat önce (Türkiye yerel saatiyle) ek DalamanWay hizmet bedeli olmadan değişiklik veya iptal talep edin. 24 saatten kısa süre kala gönderilen talepler de değerlendirilir; uygunluk ve uygulanabilecek ücret kararınızdan önce doğrulanır. Yazılı onaya kadar rezervasyonunuz değişmez.",
    contact: "İletişim",
    contactTitle: "DalamanWay ile İletişime Geçin",
    contactIntro: "Güzergâhınızı, seyahat tarihinizi, yolcu sayısını ve uçuş numaranızı rezervasyon formuyla paylaşın.",
    area: "Hizmet Bölgemiz",
    destinations: "Dalaman, Fethiye, Göcek, Marmaris, Ölüdeniz",
    requests: "Rezervasyon Talepleri",
    requestDetails: "Transfer bilgilerinizi göndermek için çevrim içi rezervasyon formunu kullanın.",
    existing: "Mevcut Rezervasyon",
    existingDetails: "Rezervasyon kodunuz ve kayıtlı e-posta adresinizle Rezervasyon Yönetimi sayfasını kullanın. İnceleme sürerken aynı değişiklik veya iptal talebini tekrar göndermeyin.",
    faqTitle: "Sıkça Sorulan Sorular",
    faqLabel: "Sıkça sorulan sorular",
    faqIntro: "Dalaman havalimanı transferi rezervasyonu hakkında sık sorulan soruların yanıtları.",
    book: "Transfer Rezervasyonu Yap",
    bookVehicle: "Transfer Rezervasyonu Yap",
    fleet: "Araçlarımız",
    fleetTitle: "Profesyonel Transfer Araçları",
    fleetIntro: "Araç kategorilerimizi inceleyin ve transferiniz için uygun seçeneği belirleyin. Modeller örnektir; benzer bir araç görevlendirilebilir. Araç ve bagaj kapasitesi seyahatten önce doğrulanır. Bagaj sınırları seçilen araca bağlıdır.",
    category: "Araç kategorileri",
    passengers: "yolcu",
    bags: "bagaj",
    contactLabel: "İletişim bilgileri",
    contactUs: "İletişime geçin",
    email: "E-posta:",
    home: "Ana sayfaya dön",
  },
  lt: {
    services: "Paslaugos",
    servicesTitle: "Patikimi pervežimai iš oro uosto",
    servicesIntro: "Prieš užsakydami privatų pervežimą patikrinkite kainą. Užsakymas patvirtinamas jį sėkmingai įrašius.",
    pickup: "Pasitikimas oro uoste",
    pickupDetails: "Užsisakykite pasitikimą Dalamano oro uoste ir nurodykite skrydžio duomenis.",
    hotel: "Kelionė į viešbutį",
    hotelDetails: "Įrašykite viešbučio ar kitos nakvynės vietos adresą.",
    returnTrip: "Kelionė atgal",
    returnDetails: "Iš anksto suplanuokite grįžimą.",
    flight: "Skrydžio duomenys",
    flightDetails: "Užsakydami nurodykite skrydžio numerį.",
    change: "Keitimas ir atšaukimas",
    changeDetails: "Skiltyje „Mano užsakymas“ įveskite kodą ir el. paštą. Likus bent 24 valandoms iki paėmimo Turkijos laiku, galite prašyti keisti ar atšaukti be papildomo „DalamanWay“ aptarnavimo mokesčio. Likus mažiau laiko, peržiūrėsime prašymą ir pranešime galimybes bei kainą prieš jums apsisprendžiant. Kol nepatvirtinsime raštu, užsakymas lieka nepakeistas.",
    contact: "Kontaktai",
    contactTitle: "Susisiekite su „DalamanWay“",
    contactIntro: "Užsakymo formoje nurodykite maršrutą, datą, keleivių skaičių ir skrydžio numerį.",
    area: "Aptarnaujamos vietovės",
    destinations: "Dalamanas, Fetija, Göcek, Marmaris, Ölüdeniz",
    requests: "Užsakymai",
    requestDetails: "Kelionės duomenis pateikite internetinėje formoje.",
    existing: "Esamas užsakymas",
    existingDetails: "Skiltyje „Mano užsakymas“ įveskite kodą ir el. paštą. Kol nagrinėjame prašymą, nesiųskite jo pakartotinai.",
    faqTitle: "Dažniausiai užduodami klausimai",
    faqLabel: "Dažniausiai užduodami klausimai",
    faqIntro: "Atsakymai į klausimus apie pervežimus iš Dalamano oro uosto.",
    book: "Užsisakykite pervežimą",
    bookVehicle: "Užsisakyti pervežimą",
    fleet: "Mūsų automobiliai",
    fleetTitle: "Automobiliai pervežimams",
    fleetIntro: "Pasirinkite tinkamą kategoriją. Nurodyti modeliai yra pavyzdžiai, galime skirti panašų automobilį. Automobilį ir vietą bagažui patvirtinsime prieš kelionę. Leidžiamas bagažo kiekis priklauso nuo automobilio.",
    category: "Automobilių kategorijos",
    passengers: "keleiviai",
    bags: "bagažo vnt.",
    contactLabel: "Kontaktiniai duomenys",
    contactUs: "Susisiekite su mumis",
    email: "El. paštas",
    home: "Grįžti į pradžią",
  },
}

type InfoCopy = typeof infoCopy.en

function pageContent(copy: InfoCopy) {
  return {
    services: {
      eyebrow: copy.services,
      title: copy.servicesTitle,
      description: copy.servicesIntro,
      items: [
        [copy.pickup, copy.pickupDetails],
        [copy.hotel, copy.hotelDetails],
        [copy.returnTrip, copy.returnDetails],
        [copy.flight, copy.flightDetails],
        [copy.change, copy.changeDetails],
      ],
    },
    contact: {
      eyebrow: copy.contact,
      title: copy.contactTitle,
      description: copy.contactIntro,
      items: [
        [copy.area, copy.destinations],
        [copy.requests, copy.requestDetails],
        [copy.existing, copy.existingDetails],
      ],
    },
  }
}

const fleetCopy = {
  tr: { feature: (count: number) => `En fazla ${count} yolcu için özel transfer.`, amenities: ['Klima', 'Şişe su', 'Talep üzerine çocuk koltuğu'] },
  de: {
    feature: (count: number) => `Privater Transfer für bis zu ${count} Fahrgäste.`,
    amenities: ['Klimaanlage', 'Wasser in Flaschen', 'Kindersitze auf Anfrage'],
  },
  ru: {
    feature: (count: number) => `Индивидуальный трансфер до ${count} пассажиров.`,
    amenities: ['Кондиционер', 'Бутилированная вода', 'Детские кресла по запросу'],
  },
  lt: {
    feature: (count: number) => `Privatus pervežimas. Keleivių skaičius – iki ${count}.`,
    amenities: ["Oro kondicionierius", "Vanduo buteliuose", "Vaikiškos kėdutės pagal pageidavimą"],
  },
}

function RelatedInformation({ section }: { section: keyof typeof relatedLinks }) {
  const { language } = useLanguage()
  return (
    <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-semibold text-admin-primary">
      {relatedLinks[section].map(link => <li key={link.path}>
        <Link className="inline-flex min-h-11 items-center underline underline-offset-4" to={language === 'tr' ? `/tr${link.path}` : link.path}>{link[language]}</Link>
      </li>)}
    </ul>
  )
}

export function FAQPage() {
  const { language } = useLanguage()
  const copy = infoCopy[language]
  return (
    <div className="min-h-screen bg-background text-on-surface">
      <PublicNavbar />
      <main className="pt-32 pb-20 px-margin-page max-w-4xl mx-auto">
        <h1 className="font-display-lg text-3xl font-bold leading-tight sm:text-display-lg text-admin-primary mb-4">{copy.faqTitle}</h1>
        <p className="text-on-surface-variant mb-8">{copy.faqIntro}</p>
        <section aria-label={copy.faqLabel} className="space-y-3">
          {siteFaq[language].map(([question, answer]) => (
            <details key={question} className="rounded-xl border border-outline-variant bg-white p-5">
              <summary className="cursor-pointer font-semibold text-admin-primary">{question}</summary>
              <p className="mt-3 text-on-surface-variant">{answer}</p>
            </details>
          ))}
        </section>
        <RelatedInformation section="faq" />
        <Link className="mt-8 inline-flex rounded-lg bg-admin-primary px-8 py-3 font-bold text-white" to={language === 'tr' ? '/tr/booking' : '/booking'}>{copy.book}</Link>
      </main>
    </div>
  )
}

const confirmedAmenities = {
  tr: ['Ücretsiz Wi-Fi', 'Klima', 'USB şarj', 'Ücretsiz su ve içecekler', 'TV ve eğlence', 'Deri koltuklar', 'Talep üzerine çocuk koltuğu'],
  en: ['Free Wi-Fi', 'Air conditioning', 'USB charging', 'Complimentary water & drinks', 'TV & entertainment', 'Leather seating', 'Child seats on request'],
  de: ['Kostenloses WLAN', 'Klimaanlage', 'USB-Lademöglichkeit', 'Kostenloses Wasser & Getränke', 'TV & Unterhaltung', 'Ledersitze', 'Kindersitze auf Anfrage'],
  ru: ['Бесплатный Wi-Fi', 'Кондиционер', 'USB-зарядка', 'Бесплатная вода и напитки', 'ТВ и развлечения', 'Кожаные сиденья', 'Детские кресла по запросу'], lt: ["Nemokamas belaidis internetas", "Oro kondicionierius", "USB įkrovimas", "Nemokamas vanduo ir gėrimai", "Televizija ir pramogos", "Odinės sėdynės", "Vaikiškos kėdutės pagal pageidavimą"],
} as const

const amenityIcons = ['wifi', 'ac_unit', 'usb', 'water_drop', 'tv', 'airline_seat_recline_extra', 'child_care'] as const

export function VehiclesPage() {
  const campaignTheme = useOutletContext<VisibleCampaignTheme | null>()
  const { language } = useLanguage()
  const copy = infoCopy[language]
  return (
    <div className="min-h-screen bg-background text-on-surface">
      <PublicNavbar />
      <main className="mx-auto max-w-7xl px-margin-page pb-20 pt-32">
        <header className="mb-10 max-w-3xl">
          <p className="mb-4 text-sm font-bold uppercase tracking-wide text-secondary">{copy.fleet}</p>
          <h1 className="mb-4 font-display-lg text-display-lg text-admin-primary">{copy.fleetTitle}</h1>
          <p className="text-lg text-on-surface-variant">
            {copy.fleetIntro}
          </p>
        </header>
        <section aria-label={copy.category} className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {fleetCatalogue.map((vehicle) => {
            const details = language === 'en' ? vehicle : { feature: fleetCopy[language].feature(vehicle.maxPassengers), amenities: fleetCopy[language].amenities }
            return (
              <article className="dw-fleet-vehicle-card relative flex h-full flex-col overflow-hidden rounded-xl border border-outline-variant bg-white shadow-sm" key={vehicle.name}>
                <HomeCampaignArt theme={campaignTheme} slot="vehicle-card" />
                <VehiclePhoto vehicleId={vehicle.bookingVehicleId} name={vehicle.name} className="h-56 shrink-0" />
                <div className="flex flex-1 flex-col gap-4 p-6">
                  <h2 className="text-xl font-bold text-admin-primary">{vehicle.name}</h2>
                  <div className="flex flex-wrap gap-4 text-sm text-on-surface-variant">
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-lg">person</span>{vehicle.passengers} {copy.passengers}</span>
                    <span className="flex items-center gap-1"><span className="material-symbols-outlined text-lg">luggage</span>{vehicle.luggage} {copy.bags}</span>
                  </div>
                  <p className="text-sm text-on-surface-variant">{details.feature}</p>
                  <ul className="grid grid-cols-1 gap-2 text-sm text-on-surface-variant sm:grid-cols-2">
                    {confirmedAmenities[language].map((amenity, index) => (
                      <li className="flex items-center gap-2" key={amenity}>
                        <span aria-hidden="true" className="material-symbols-outlined text-lg text-secondary">{amenityIcons[index]}</span>
                        <span>{amenity}</span>
                      </li>
                    ))}
                  </ul>
                  <Link to={`${language === 'tr' ? '/tr' : ''}/booking?vehicle=${encodeURIComponent(vehicle.bookingVehicleId)}`} className="mt-auto block rounded-lg bg-admin-primary px-5 py-3 text-center font-bold text-white hover:opacity-90">
                    {copy.bookVehicle}
                  </Link>
                </div>
              </article>
            )
          })}
        </section>
      </main>
    </div>
  )
}

export function ServicesPage() {
  const { language } = useLanguage()
  const copy = infoCopy[language]
  const content = pageContent({ ...copy, changeDetails: `${copy.changeDetails} ${paymentCopy[language].earlyCancellation}` }).services
  return <InfoPage content={content} copy={copy} isContact={false} />
}

export function ContactPage() {
  const { language } = useLanguage()
  const copy = infoCopy[language]
  return <InfoPage content={pageContent(copy).contact} copy={copy} isContact={true} />
}

function InfoPage({
  content,
  copy,
  isContact,
}: {
  copy: InfoCopy
  isContact: boolean
  content: {
    description: string
    eyebrow: string
    items: string[][]
    title: string
  }
}) {
  const { language } = useLanguage()
  useEffect(() => {
    const previousTitle = document.title
    const description = document.querySelector('meta[name="description"]')
    const previousDescription = description?.getAttribute('content') ?? null
    const meta = description ?? document.createElement('meta')
    if (!description) {
      meta.setAttribute('name', 'description')
      document.head.appendChild(meta)
    }
    document.title = `${content.title} | DalamanWay`
    meta.setAttribute('content', content.description)
    return () => {
      document.title = previousTitle
      if (previousDescription === null) {
        if (!description) meta.remove()
        else meta.removeAttribute('content')
      } else {
        meta.setAttribute('content', previousDescription)
      }
    }
  }, [content.title, content.description])

  return (
    <div className="min-h-screen bg-background text-on-surface">
      <PublicNavbar />
      <main className="pt-32 pb-20 px-margin-page max-w-7xl mx-auto">
        <section className="max-w-3xl mb-12">
          <p className="font-label-sm text-label-sm uppercase text-secondary mb-4">
            {content.eyebrow}
          </p>
          <h1 className="mb-4 break-words font-display-lg text-3xl text-admin-primary sm:text-display-lg">
            {content.title}
          </h1>
          <p className="font-body-lg text-body-lg text-on-surface-variant">
            {content.description}
          </p>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-gutter-grid">
          {content.items.map(([title, description]) => (
            <article
              className="bg-white border border-outline-variant rounded-xl p-6 card-soft-shadow"
              key={title}
            >
              <h2 className="font-title-md text-title-md text-admin-primary mb-2">
                {title}
              </h2>
              <p className="font-body-md text-body-md text-on-surface-variant">
                {description}
              </p>
            </article>
          ))}
        </section>

        {isContact && (
          <section aria-label={copy.contactLabel} className="mt-8 rounded-xl border border-outline-variant bg-white p-6">
            <h2 className="font-title-md text-title-md text-admin-primary mb-4">{copy.contactUs}</h2>
            <div className="flex flex-col gap-3">
              <a className="text-admin-primary underline underline-offset-4" href={`mailto:${supportEmail}`}>{copy.email} {supportEmail}</a>
              <WhatsAppButton inline />
            </div>
          </section>
        )}

        <RelatedInformation section={isContact ? 'contact' : 'services'} />
        <div className="mt-12 flex flex-col sm:flex-row gap-stack-md">
          <Link
            className="inline-flex justify-center bg-admin-primary text-white px-8 py-3 rounded-lg font-bold hover:opacity-90 transition-opacity"
            to={language === 'tr' ? '/tr/booking' : '/booking'}
          >
            {copy.book}
          </Link>
          <Link
            className="inline-flex justify-center bg-white border border-outline-variant text-admin-primary px-8 py-3 rounded-lg font-bold hover:bg-slate-100 transition-colors"
            to={language === 'tr' ? '/tr' : '/'}
          >
            {copy.home}
          </Link>
        </div>
      </main>
    </div>
  )
}
