export const routeLanguages = ['en', 'de', 'ru', 'tr'] as const
type RouteLanguage = typeof routeLanguages[number]

export const localizedRouteCopy = {
  kas: {
    destination: 'Kas',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Kaş', intro: 'Fahren Sie ins Zentrum von Kaş oder auf die Halbinsel Çukurbağ? Prüfen Sie die Adresse Ihrer Unterkunft. Für Kalkan gilt ein eigener Tarif.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Каш', intro: 'Едете в центр Каша или на полуостров Чукурбаг? Проверьте адрес в подтверждении бронирования. Для Калкана действует отдельный тариф.' },
    tr: { heading: "Dalaman Havalimanı – Kaş Özel Transfer", intro: "Kaş merkezine veya Çukurbağ Yarımadası'na mı gideceksiniz? Konaklama adresinizi kontrol edin. Kalkan için ayrı tarife geçerlidir." },
  },
  kalkan: {
    destination: 'Kalkan',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Kalkan', intro: 'Planen Sie Ihren Transfer zur Villa oder zum Hotel in Kalkan. Geben Sie die genaue Adresse und Hinweise zur Zufahrt an.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Калкан', intro: 'Запланируйте поездку до виллы или отеля в Калкане. Укажите точный адрес и инструкции по подъезду.' },
    tr: { heading: "Dalaman Havalimanı – Kalkan Özel Transfer", intro: "Kalkan'daki villanıza veya otelinize transferinizi planlayın. Tam adresi ve ulaşım talimatlarını belirtin." },
  },
  marmaris: {
    destination: 'Marmaris(Any Hotel)',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Marmaris', intro: 'Marmaris ist ein Badeort mit Hotels, Jachthafen und belebter Uferpromenade. Geben Sie bei der Anfrage Ihre genaue Zieladresse an.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Мармарис', intro: 'Мармарис — курорт с отелями, яхтенной гаванью и оживлённой набережной. Укажите точный адрес при оформлении заявки.' },
    tr: { heading: "Dalaman Havalimanı – Marmaris Özel Transfer", intro: "Marmaris otelleri, yat limanı ve hareketli sahil şeridiyle öne çıkan bir tatil beldesidir. Talebinizde tam varış adresinizi belirtin." },
  },
  fethiye: {
    destination: 'Fethiye City Center(Any Hotel)',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Fethiye', intro: 'Planen Sie die Fahrt vom Flughafen zu Ihrer Unterkunft in Fethiye. Für ein Hotel im Stadtzentrum ist das Ziel bereits vorausgewählt. Liegt Ihr Hotel außerhalb des Zentrums, wählen Sie im Formular das passende Ziel.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Фетхие', intro: 'Для поездки в центр Фетхие этот пункт назначения уже выбран в форме. Если ваш отель находится за пределами центра, выберите район отеля при оформлении заявки.' },
    tr: { heading: "Dalaman Havalimanı – Fethiye Özel Transfer", intro: "Fethiye'deki konaklama yerinize havalimanından transferinizi planlayın. Şehir merkezindeki oteller için varış noktası önceden seçilmiştir. Oteliniz merkez dışındaysa formda uygun varış noktasını seçin." },
  },
  oludeniz: {
    destination: 'Oludeniz(Any Hotel)',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Ölüdeniz', intro: 'Für die Fahrt nach Ölüdeniz können Sie eine einfache Fahrt oder eine Rückfahrt zum Flughafen anfragen. Halten Sie den Namen Ihrer Unterkunft und die Flugnummer für die Buchung bereit.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Олюдениз', intro: 'Для поездки в Олюдениз можно заказать трансфер в одну сторону или сразу указать обратную поездку в аэропорт. При оформлении заявки укажите название отеля и номер рейса.' },
    tr: { heading: "Dalaman Havalimanı – Ölüdeniz Özel Transfer", intro: "Ölüdeniz'e tek yön transfer veya havalimanına dönüş transferi de talep edebilirsiniz. Rezervasyon için konaklama yerinizin adını ve uçuş numaranızı hazır bulundurun." },
  },
  icmeler: {
    destination: 'Icmeler(Any Hotel)',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach İçmeler', intro: 'Für ein Hotel in İçmeler können Sie die Hinfahrt ab Dalaman und die Rückfahrt ab Hotel zusammen anfragen. Liegt der Abholeingang an einer Seitenstraße, geben Sie ihn im Buchungsformular an.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Ичмелер', intro: 'Для поездки в отель в Ичмелере можно сразу заказать и обратный трансфер. Если вход для посадки находится на боковой улице, уточните его в заявке.' },
    tr: { heading: "Dalaman Havalimanı – İçmeler Özel Transfer", intro: "Dalaman'dan İçmeler'deki otelinize gidiş ve otelinizden dönüş transferini birlikte talep edebilirsiniz. Sizi alacağımız giriş ara sokaktaysa formda bunu belirtin." },
  },
  dalyan: {
    destination: 'Dalyan',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Dalyan', intro: 'Für Ihre Fahrt nach Dalyan ist der Zielort im Formular vorausgewählt. Bei einer Pension oder einem Ferienhaus am Fluss hilft der Name der Unterkunft zusammen mit der Straßenadresse.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Дальян', intro: 'Дальян уже выбран в форме как пункт назначения. Если вы едете в гостевой дом или на виллу у реки, добавьте название жилья и адрес для подъезда.' },
    tr: { heading: "Dalaman Havalimanı – Dalyan Özel Transfer", intro: "Dalyan transferiniz için varış noktası formda önceden seçilmiştir. Nehir kenarında bir pansiyon veya tatil evine gidiyorsanız konaklama adını ve sokak adresini belirtin." },
  },
  sarigerme: {
    destination: 'Sarigerme',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Sarıgerme', intro: 'Reisen Sie zu einem Strandhotel in Sarıgerme oder zu einer Unterkunft im Ort? Geben Sie das konkrete Fahrtziel an. Für die Rückfahrt lässt sich die Abholzeit gesondert eintragen.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Сарыгерме', intro: 'Укажите, куда вас отвезти в Сарыгерме: к въезду в пляжный отель или по адресу в посёлке. Для обратного трансфера можно отдельно указать время подачи машины.' },
    tr: { heading: "Dalaman Havalimanı – Sarıgerme Özel Transfer", intro: "Sarıgerme'de bir sahil oteline mi yoksa belde içindeki bir konaklama yerine mi gidiyorsunuz? Tam varış adresinizi belirtin. Dönüş için ayrı bir alınış saati girebilirsiniz." },
  },
  gocek: {
    destination: 'Gocek',
    de: { heading: 'Privater Transfer vom Flughafen Dalaman nach Göcek', intro: 'Göcek liegt am Golf von Fethiye und ist für seine Jachthäfen bekannt. Geben Sie bei der Anfrage den Jachthafen oder das Hotel an.' },
    ru: { heading: 'Индивидуальный трансфер из аэропорта Даламан в Гёджек', intro: 'Гёджек расположен в заливе Фетхие и известен яхтенными гаванями. Укажите название гавани или отеля в заявке.' },
    tr: { heading: "Dalaman Havalimanı – Göcek Özel Transfer", intro: "Fethiye Körfezi'ndeki Göcek, yat limanlarıyla tanınır. Talebinizde yat limanının veya otelinizin adını belirtin." },
  },
} as const

export const routeLanguageLabels = {
  lt: { name: 'Lietuvių', fleet: 'Kuris automobilis tinka jūsų grupei?', vehicle: 'Automobilis', passengers: 'Daugiausia keleivių', luggage: 'Bagažo vnt.', fare: 'Palyginkite kainas GBP už automobilį', pickupAndDropoff: 'Pasitikimas oro uoste ir išlaipinimas', arrival: 'Kur jus nuvežti?', booking: 'Užsisakyti pervežimą' },
  en: { name: 'English', fleet: 'Which vehicle fits your group?', vehicle: 'Vehicle', passengers: 'Max. passengers', luggage: 'Max. bags', fare: 'Compare current fares in GBP per vehicle', pickupAndDropoff: 'Airport pickup and drop-off', arrival: 'Where should we drop you off?', booking: 'Request a transfer' },
  de: { name: 'Deutsch', fleet: 'Welches Fahrzeug passt zu Ihrer Gruppe?', vehicle: 'Fahrzeug', passengers: 'Max. Fahrgäste', luggage: 'Max. Gepäckstücke', fare: 'Aktuelle Preise in GBP pro Fahrzeug vergleichen', pickupAndDropoff: 'Abholung am Flughafen und Zieladresse', arrival: 'Wo sollen wir Sie absetzen?', booking: 'Transfer anfragen' },
  ru: { name: 'Русский', fleet: 'Какой автомобиль подойдёт вашей группе?', vehicle: 'Автомобиль', passengers: 'Макс. пассажиров', luggage: 'Макс. мест багажа', fare: 'Сравнить актуальные цены в фунтах за автомобиль', pickupAndDropoff: 'Встреча в аэропорту и адрес прибытия', arrival: 'Где вас высадить?', booking: 'Заказать трансфер' },
  tr: { name: 'Türkçe', fleet: 'Grubunuza hangi araç uygun?', vehicle: 'Araç', passengers: 'En fazla yolcu', luggage: 'En fazla bagaj', fare: 'Araç başına güncel GBP fiyatlarını karşılaştırın', pickupAndDropoff: 'Havalimanında karşılama ve bırakılma', arrival: 'Sizi nereye bırakalım?', booking: 'Transfer rezervasyonu yap' },
} as const

export function isLocalizedRoute(slug: string): slug is keyof typeof localizedRouteCopy {
  return Object.hasOwn(localizedRouteCopy, slug)
}

export function routeLanguagePath(slug: string, language: RouteLanguage | 'lt'): string {
  const prefix = language !== 'en' && language !== 'lt' && isLocalizedRoute(slug) ? `/${language}` : ''
  return `${prefix}/routes/${slug}`
}

export function matchLocalizedRoute(pathname: string) {
  const match = /^(?:\/(de|ru|tr))?\/routes\/([a-z]+)\/?$/.exec(pathname)
  if (!match || !isLocalizedRoute(match[2])) return null
  const slug = match[2]
  const language = (match[1] ?? 'en') as RouteLanguage
  return { slug, language, copy: language === 'en' ? undefined : localizedRouteCopy[slug][language] }
}

// Pair easily confused resorts at the point where visitors choose the drop-off.
export const alternativeResort: Partial<Record<string, { slug: string, name: string }>> = {
  marmaris: { slug: 'icmeler', name: 'İçmeler' },
  icmeler: { slug: 'marmaris', name: 'Marmaris' },
  fethiye: { slug: 'oludeniz', name: 'Ölüdeniz' },
  oludeniz: { slug: 'fethiye', name: 'Fethiye' },
}

export function routeAlternates(slug: string) {
  return [...routeLanguages, 'x-default' as const].map(language => ({
    language,
    path: routeLanguagePath(slug, language === 'x-default' ? 'en' : language),
  }))
}
