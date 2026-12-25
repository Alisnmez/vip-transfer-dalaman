// Route page content shared by the React route page and the prerender script,
// so crawlers and visitors read the same text. Only facts already published
// elsewhere on the site are used (drive times, waiting time, included items).
import type { FaqEntry } from '../info/siteFaq.ts'
import { paymentCopy } from '../../shared/localization/paymentCopy.ts'
export type RouteJourneyLanguage = 'en' | 'de' | 'ru'

const destinations = {
  kas: {
    minutes: '135–165',
    names: { en: 'Kaş', de: 'Kaş', ru: 'Каш' },
    about: 'The harbour and the old town are close together, but a hotel on the Çukurbağ Peninsula is a separate drive from the centre. If you are joining a boat, ask the skipper for the name of the harbour and the meeting point. For a late villa arrival, agree how to collect the keys before leaving Dalaman.',
  },
  kalkan: {
    minutes: '110',
    names: { en: 'Kalkan', de: 'Kalkan', ru: 'Калкан' },
    about: 'Kalkan is a hillside coastal town with villas, apartments and hotels overlooking the Mediterranean. Give your accommodation name, full address and any access instructions from your host, especially if the property is on a steep or narrow road.',
  },
  marmaris: {
    minutes: '90–115',
    names: { en: 'Marmaris', de: 'Marmaris', ru: 'Мармарис' },
    about: 'Marmaris is one of the busiest resorts on the Turquoise Coast, built around a large natural harbour and marina, with a castle above the old quarter and a long waterfront promenade. Hotels are spread along the main bay and the neighbouring resorts of İçmeler and Turunç, so the exact drop-off matters: enter the full hotel name and address when you request your transfer.',
  },
  fethiye: {
    minutes: '50',
    names: { en: 'Fethiye', de: 'Fethiye', ru: 'Фетхие' },
    about: 'Fethiye is a harbour town on the Gulf of Fethiye. The harbour front and the old quarter, Paspatur, form the town centre, while the beach areas of Çalış and Ölüdeniz are separate drop-offs. Choose Fethiye city centre only if your hotel is in town. Ölüdeniz is listed separately and can be selected for that destination. If your hotel or resort is not listed, including Çalış, contact the team for the correct route and fare; do not assume the Fethiye city-centre fare applies.',
  },
  oludeniz: {
    minutes: '65–75',
    names: { en: 'Ölüdeniz', de: 'Ölüdeniz', ru: 'Олюдениз' },
    about: 'Ölüdeniz is known for its sheltered lagoon and beach, with the Babadağ mountain rising behind the coast. The area includes the beachfront, Belcekız, Hisarönü and Ovacık, which are different drop-offs, and many villas sit on narrow roads. Send your hotel address or the villa map pin so your driver can find the entrance.',
  },
  gocek: {
    minutes: '30',
    names: { en: 'Göcek', de: 'Göcek', ru: 'Гёджек' },
    about: 'Göcek is a small marina town on the Gulf of Fethiye, popular as a starting point for boat and yacht holidays. It lies on the main road between Dalaman and Fethiye. If you are joining a yacht, give the marina name and your agreed meeting point; if you are staying at a hotel first, give its address as the drop-off.',
  },
  icmeler: {
    minutes: '95–115',
    names: { en: 'İçmeler', de: 'İçmeler', ru: 'Ичмелер' },
    about: 'İçmeler is a resort bay close to Marmaris, with a long beach and hotels along the waterfront. Holiday listings often mention Marmaris as well, but choose İçmeler when that is where your accommodation is, so the transfer ends at the right door.',
  },
  dalyan: {
    minutes: '35–45',
    names: { en: 'Dalyan', de: 'Dalyan', ru: 'Дальян' },
    about: 'Dalyan is a riverside town in the Ortaca district, known for the Dalyan river channel, the rock tombs of ancient Kaunos and the nearby İztuzu beach. Many guests stay in small hotels, apartments and villas along the river, where access roads can be narrow, so give the full address and any access instructions from your host.',
  },
  sarigerme: {
    minutes: '20–30',
    names: { en: 'Sarıgerme', de: 'Sarıgerme', ru: 'Сарыгерме' },
    about: 'Sarıgerme is a coastal resort area in the Ortaca district, close to Dalaman Airport, with a long beach and a mix of resort hotels and smaller properties. Check whether your confirmation gives a resort entrance or a village address, and enter the property name together with the pickup point for the return trip.',
  },
} as const

export type RouteJourneySlug = keyof typeof destinations

// {name} and {minutes} are replaced per destination.
const labels = {
  en: {
    faqHeading: 'Frequently asked questions',
    journeyHeading: 'Journey time and what is included',
    driveTime: 'Approximate drive time from Dalaman Airport: {minutes} minutes, depending on traffic and your exact drop-off.',
    included: [
      'A private vehicle for your own party; the transfer is not shared.',
      'Your driver tracks your flight and waits free of charge for 60 minutes after your actual landing time.',
      'Child seats are free of charge on request; availability is confirmed with your booking.',
      'Night transfers, parking and road tolls are included in the listed prices.',
      'After collecting your luggage, follow the meeting instructions for your flight. If you cannot find the pickup point, contact your driver before changing location.',
      paymentCopy.en.earlyCancellation,
    ],
    faq: [
      ['How long does the transfer from Dalaman Airport to {name} take?', 'Allow about {minutes} minutes by road. Traffic, the time of day and your exact drop-off in {name} can change this.'],
      ['Can I book a return transfer from {name} to Dalaman Airport?', 'Yes. Select Round Trip in the booking form and enter your return date and time.'],
      ['What if my flight to Dalaman is delayed?', 'We track your flight. If it is delayed, there is no extra charge for the delay. Your driver will wait free of charge for 60 minutes after your actual landing time.'],
      ['Which vehicle should I choose for a family with luggage?', 'Count every passenger, including children. Check both the seat and bag limits in the vehicle table. For a pushchair, travel cot or oversized case, confirm the space you need with us before booking.'],
      ['Can I request a child seat for my transfer to {name}?', 'Yes. Child seats are free of charge. Select the number of baby seats in the booking form; availability will be confirmed with your booking.'],
    ],
  },
  de: {
    faqHeading: 'Häufig gestellte Fragen',
    journeyHeading: 'Fahrzeit und enthaltene Leistungen',
    driveTime: 'Ungefähre Fahrzeit vom Flughafen Dalaman: {minutes} Minuten, abhängig vom Verkehr und Ihrem genauen Zielort.',
    included: [
      'Ein privates Fahrzeug nur für Ihre Gruppe; der Transfer wird nicht geteilt.',
      'Ihr Fahrer verfolgt Ihren Flug und wartet nach der tatsächlichen Landung 60 Minuten kostenlos.',
      'Kindersitze sind auf Anfrage kostenlos; die Verfügbarkeit wird mit Ihrer Buchung bestätigt.',
      'Nachttransfers, Parken und Mautgebühren sind in den angezeigten Preisen enthalten.',
      'Folgen Sie nach der Gepäckausgabe den Treffpunkthinweisen für Ihren Flug. Falls Sie den Treffpunkt nicht finden, kontaktieren Sie Ihren Fahrer, bevor Sie den Standort wechseln.',
      paymentCopy.de.earlyCancellation,
    ],
    faq: [
      ['Wie lange dauert der Transfer vom Flughafen Dalaman nach {name}?', 'Rechnen Sie mit etwa {minutes} Minuten Fahrzeit. Verkehr, Tageszeit und Ihr genauer Zielort in {name} können das ändern.'],
      ['Kann ich einen Rücktransfer von {name} zum Flughafen Dalaman buchen?', 'Ja. Wählen Sie im Buchungsformular „Hin und zurück“ und geben Sie Datum und Uhrzeit der Rückfahrt an.'],
      ['Was passiert, wenn mein Flug nach Dalaman Verspätung hat?', 'Wir verfolgen Ihren Flug. Bei Verspätung entstehen keine Zusatzkosten. Ihr Fahrer wartet nach der tatsächlichen Landung 60 Minuten kostenlos.'],
      ['Kann ich für den Transfer nach {name} einen Kindersitz anfragen?', 'Ja. Kindersitze sind kostenlos. Wählen Sie im Buchungsformular die Anzahl der Babysitze; die Verfügbarkeit wird mit Ihrer Buchung bestätigt.'],
    ],
  },
  ru: {
    faqHeading: 'Часто задаваемые вопросы',
    journeyHeading: 'Время в пути и что включено',
    driveTime: 'Примерное время в пути от аэропорта Даламан: {minutes} минут, в зависимости от трафика и точного адреса высадки.',
    included: [
      'Отдельный автомобиль только для вашей группы; трансфер не совмещается с другими пассажирами.',
      'Водитель отслеживает ваш рейс и бесплатно ждёт 60 минут после фактической посадки самолёта.',
      'Детские кресла предоставляются бесплатно по запросу; наличие подтверждается вместе с бронированием.',
      'Ночные трансферы, парковка и платные дороги включены в указанные цены.',
      'После получения багажа следуйте инструкциям о месте встречи для вашего рейса. Если вы не нашли место встречи, свяжитесь с водителем, прежде чем уходить.',
      paymentCopy.ru.earlyCancellation,
    ],
    faq: [
      ['Сколько занимает трансфер из аэропорта Даламан до пункта «{name}»?', 'Рассчитывайте примерно на {minutes} минут в пути. Трафик, время суток и точный адрес высадки могут изменить это время.'],
      ['Можно ли заказать обратный трансфер из пункта «{name}» в аэропорт Даламан?', 'Да. Выберите «Туда и обратно» в форме бронирования и укажите дату и время обратной поездки.'],
      ['Что будет, если мой рейс в Даламан задержится?', 'Мы отслеживаем ваш рейс. За задержку дополнительная плата не взимается. Водитель бесплатно ждёт 60 минут после фактической посадки.'],
      ['Можно ли заказать детское кресло для трансфера в пункт «{name}»?', 'Да. Детские кресла бесплатны. Укажите количество детских кресел в форме бронирования; наличие подтверждается вместе с бронированием.'],
    ],
  },
} as const

// Destination-specific questions that already existed on the route pages.
const destinationFaq: Partial<Record<RouteJourneySlug, Record<RouteJourneyLanguage, FaqEntry>>> = {
  kas: {
    en: ['My address says Kalkan, Kaş. Which fare should I choose?', 'Choose Kalkan if you are staying in Kalkan. Kaş can appear as the district in a postal address. For a stay in Kaş town, select Kas in the booking form and enter the full address.'],
    de: ['Meine Adresse lautet Kalkan, Kaş. Welchen Tarif wähle ich?', 'Wählen Sie für einen Aufenthalt in Kalkan den Tarif Kalkan. Kaş kann als Bezirk in der Adresse stehen. Für das Zentrum von Kaş wählen Sie Kas und geben die vollständige Adresse an.'],
    ru: ['В адресе указано Калкан, Каш. Какой тариф выбрать?', 'Если вы остановились в Калкане, выберите Kalkan. Каш может быть указан как район. Для поездки в город Каш выберите Kas и укажите полный адрес.'],
  },
  fethiye: {
    en: ['Can I book a transfer to my hotel in Fethiye?', 'Yes. Enter your hotel or exact address in Fethiye city centre when requesting your transfer.'],
    de: ['Kann ich einen Transfer zu meinem Hotel in Fethiye buchen?', 'Ja. Geben Sie bei der Anfrage Ihr Hotel oder die genaue Adresse im Stadtzentrum von Fethiye an.'],
    ru: ['Можно ли заказать трансфер до отеля в Фетхие?', 'Да. Укажите отель или точный адрес в центре Фетхие при оформлении заявки.'],
  },
  oludeniz: {
    en: ['Can I request a transfer to my accommodation in Ölüdeniz?', 'Enter your accommodation name and address so our team can confirm the pickup or drop-off location.'],
    de: ['Kann ich einen Transfer zu meiner Unterkunft in Ölüdeniz anfragen?', 'Geben Sie Name und Adresse Ihrer Unterkunft an, damit unser Team den Abhol- oder Zielort bestätigen kann.'],
    ru: ['Можно ли заказать трансфер до жилья в Олюденизе?', 'Укажите название и адрес жилья, чтобы наша команда могла подтвердить место посадки или высадки.'],
  },
  dalyan: {
    en: ['Can I request a private transfer to a villa in Dalyan?', 'Provide the villa name and exact address so our team can review your requested drop-off.'],
    de: ['Kann ich einen privaten Transfer zu einer Villa in Dalyan anfragen?', 'Geben Sie den Namen und die genaue Adresse der Villa an, damit unser Team den Zielort prüfen kann.'],
    ru: ['Можно ли заказать индивидуальный трансфер до виллы в Дальяне?', 'Укажите название и точный адрес виллы, чтобы наша команда могла проверить место высадки.'],
  },
}

const fill = (text: string, values: Record<string, string>) => text.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '')

export function routeJourneyContent(slug: string, language: RouteJourneyLanguage) {
  const destination = destinations[slug as RouteJourneySlug]
  if (!destination) return undefined
  const copy = labels[language]
  const values = { name: destination.names[language], minutes: destination.minutes }
  const specific = destinationFaq[slug as RouteJourneySlug]?.[language]
  const payment = paymentCopy[language]
  return {
    minutes: destination.minutes,
    // The descriptive paragraph is written in English only.
    aboutHeading: language === 'en' ? `About ${values.name}` : undefined,
    about: language === 'en' ? destination.about : undefined,
    faqHeading: copy.faqHeading,
    journeyHeading: copy.journeyHeading,
    driveTime: fill(copy.driveTime, values),
    included: copy.included,
    faqs: [
      ...(specific ? [specific] : []),
      // YDA Dalaman Airport: /en/passengers/taxi and /en/passengers/public-transport (23 Dec 2026).
      ...(slug === 'oludeniz' && language === 'en' ? [[
        'Should I take an airport taxi or pre-book a transfer to Ölüdeniz?',
        'The Dalaman Airport Taxi Cooperative provides taxis at the airport. For a pre-booked private transfer, compare the price for your whole group and check how many bags each vehicle takes. If you choose the Havaş shuttle to Fethiye bus station, plan a separate journey from there to your accommodation in Ölüdeniz.',
      ] as FaqEntry] : []),
      ...copy.faq.map(([question, answer]): FaqEntry => [fill(question, values), fill(answer, values)]),
      [payment.paymentQuestion, `${payment.cashSummary} ${payment.eurTerms}`] as FaqEntry,
      [payment.roundTripQuestion, `${payment.roundTripTerms} ${payment.reverseTerms} ${payment.refundHandling}`] as FaqEntry,
    ],
  }
}

export const routeDestinationName = (slug: string, language: RouteJourneyLanguage) => destinations[slug as RouteJourneySlug]?.names[language]
