import { Link } from 'react-router-dom'
import { useLanguage } from '../../shared/localization/language'

const copy = {
  en: {
    title: 'Your transfer, from booking to arrival',
    intro: 'From booking to airport meet-and-greet and arrival, here is how your private transfer works.',
    steps: [
      ['1. Submit your booking', 'Choose your route, vehicle, pickup time and contact details. Review the published fare, then submit. Your booking is confirmed once it is successfully saved.'],
      ['2. Keep your confirmation', 'The success screen shows your saved booking status and reference. Your booking email confirms the saved details; email delivery does not determine booking status. Keep your reference handy.'],
      ['3. Confirm your pickup on WhatsApp', 'Around 24 hours before your pickup, we’ll message you on WhatsApp to ask if you’re still travelling as planned. Reply to confirm or let us know if anything has changed.'],
      ['4. Flight tracking and airport pickup', 'For airport pickups, your driver monitors your flight status and prepares for your arrival. Your driver waits free of charge for 60 minutes after landing. Your pickup instructions explain where to meet.'],
      ['5. Meet your driver', 'Your driver meets you at the airport meeting point stated in your pickup instructions. After landing, contact your driver directly using the provided details if you need help finding the meeting point. For hotel pickups, follow your confirmed pickup instructions.'],
      ['6. Enjoy your private transfer', 'Once you meet your driver, enjoy your private journey to the destination on your confirmed booking. If your flight details or travel plans change, let us know as soon as possible.'],
    ],
    note: 'Need help or haven’t received your pickup instructions? Message our team on WhatsApp. If you don’t use WhatsApp, let us know when booking so we can arrange another way to reach you.',
    manage: 'Manage an existing booking',
  },
  de: {
    title: 'Wie läuft Ihr Transfer ab?',
    intro: 'Von der Buchung über die Flughafenbegrüßung bis zur Ankunft: So läuft Ihr Privattransfer ab.',
    steps: [
      ['1. Buchung absenden', 'Wählen Sie Strecke, Fahrzeug, Abholzeit und Kontaktdaten. Prüfen Sie den veröffentlichten Preis und senden Sie die Buchung ab. Sie wird nach erfolgreicher Speicherung bestätigt.'],
      ['2. Bestätigung aufbewahren', 'Die Erfolgsseite zeigt den gespeicherten Status und die Buchungsnummer. Die Buchungs-E-Mail bestätigt die gespeicherten Daten. Die E-Mail-Zustellung bestimmt nicht den Buchungsstatus. Bewahren Sie die Nummer auf.'],
      ['3. Abholung per WhatsApp bestätigen', 'Etwa 24 Stunden vor der Abholung fragen wir Sie per WhatsApp, ob Ihre Fahrt wie geplant stattfindet. Antworten Sie kurz zur Bestätigung oder teilen Sie uns Änderungen mit.'],
      ['4. Flugverfolgung und Flughafenabholung', 'Bei Abholungen am Flughafen verfolgt Ihr Fahrer den Flugstatus und bereitet sich auf Ihre Ankunft vor. Ihr Fahrer wartet nach der Landung 60 Minuten kostenlos. Den Treffpunkt finden Sie in Ihren Abholhinweisen.'],
      ['5. Fahrer treffen', 'Ihr Fahrer erwartet Sie am in den Abholhinweisen genannten Treffpunkt am Flughafen. Wenn Sie nach der Landung Hilfe brauchen, erreichen Sie ihn direkt über die angegebenen Kontaktdaten. Bei Hotelabholungen gelten die bestätigten Abholhinweise.'],
      ['6. Privattransfer genießen', 'Nach dem Treffen mit Ihrem Fahrer fahren Sie privat zu Ihrem bestätigten Ziel. Informieren Sie uns möglichst früh über Änderungen Ihrer Flugdaten oder Reisepläne.'],
    ],
    note: 'Brauchen Sie Hilfe oder fehlen die Abholhinweise? Schreiben Sie unserem Team per WhatsApp. Wenn Sie WhatsApp nicht nutzen, geben Sie bei der Buchung eine andere Kontaktmöglichkeit an.',
    manage: 'Bestehende Buchung verwalten',
  },
  ru: {
    title: 'Как проходит ваш трансфер?',
    intro: 'От бронирования до встречи в аэропорту и прибытия: как проходит ваш индивидуальный трансфер.',
    steps: [
      ['1. Отправьте бронирование', 'Выберите маршрут, автомобиль, время подачи и укажите контакты. Проверьте опубликованную цену и отправьте данные. Бронирование подтверждается после успешного сохранения.'],
      ['2. Сохраните подтверждение', 'На странице результата указаны сохранённый статус и номер бронирования. Письмо подтверждает сохранённые данные, но его доставка не определяет статус бронирования. Сохраните номер.'],
      ['3. Подтвердите поездку в WhatsApp', 'Примерно за 24 часа до подачи машины мы напишем вам в WhatsApp и уточним, всё ли в силе. Подтвердите поездку ответным сообщением или сообщите нам об изменениях.'],
      ['4. Отслеживание рейса и встреча в аэропорту', 'При встрече в аэропорту водитель отслеживает статус вашего рейса и готовится к прибытию. Водитель бесплатно ждёт 60 минут после посадки самолёта. Место встречи указано в инструкции по трансферу.'],
      ['5. Встреча с водителем', 'Водитель встретит вас в указанном в инструкции месте аэропорта. После приземления при необходимости свяжитесь с ним напрямую по предоставленным контактам. При встрече у отеля следуйте подтверждённым инструкциям.'],
      ['6. Частная поездка', 'После встречи с водителем отправляйтесь в индивидуальную поездку по подтверждённому маршруту. Если данные рейса или планы изменились, сообщите нам как можно раньше.'],
    ],
    note: 'Нужна помощь или не получили инструкцию по встрече? Напишите нашей команде в WhatsApp. Если вы не пользуетесь WhatsApp, укажите другой способ связи при бронировании.',
    manage: 'Управление бронированием',
  },
  tr: {
    title: "Rezervasyondan varışa transferiniz",
    intro: "Rezervasyondan havalimanında karşılanmaya ve varışa kadar özel transferinizin nasıl gerçekleştiğini öğrenin.",
    steps: [["1. Rezervasyonunuzu gönderin","Güzergâhınızı, aracınızı, alınış saatinizi ve iletişim bilgilerinizi seçin. Yayımlanan ücreti kontrol edip gönderin. Rezervasyonunuz başarıyla kaydedildiğinde onaylanır."],["2. Onay bilgilerinizi saklayın","Sonuç ekranı kaydedilen rezervasyon durumunu ve kodunu gösterir. Rezervasyon e-postanız kaydedilen bilgileri doğrular; e-posta teslimi rezervasyon durumunu belirlemez. Kodunuzu elinizin altında tutun."],["3. WhatsApp üzerinden alınışınızı doğrulayın","Alınıştan yaklaşık 24 saat önce WhatsApp üzerinden seyahatinizin planlandığı gibi devam edip etmediğini sorarız. Onaylamak veya değişiklikleri bildirmek için yanıt verin."],["4. Uçuş takibi ve havalimanında karşılama","Havalimanı transferlerinde şoförünüz uçuşunuzu takip eder ve varışınıza hazırlanır. İnişten sonra 60 dakika ücretsiz bekler. Alınış talimatlarınız buluşma yerini açıklar."],["5. Şoförünüzle buluşun","Şoförünüz alınış talimatlarınızda belirtilen havalimanı buluşma noktasında sizi karşılar. İnişten sonra buluşma yerini bulmak için yardıma ihtiyacınız varsa verilen iletişim bilgileriyle şoförünüze doğrudan ulaşın. Otelden alınış için onaylanmış alınış talimatlarını izleyin."],["6. Özel transferinizin keyfini çıkarın","Şoförünüzle buluştuktan sonra onaylanan rezervasyonunuzdaki varış noktasına özel araçla seyahat edin. Uçuş bilgileriniz veya seyahat planlarınız değişirse bize mümkün olan en kısa sürede bildirin."]],
    note: "Yardıma mı ihtiyacınız var veya alınış talimatları gelmedi mi? WhatsApp üzerinden ekibimize yazın. WhatsApp kullanmıyorsanız farklı bir iletişim yöntemi belirleyebilmemiz için rezervasyon sırasında bize bildirin.",
    manage: "Mevcut rezervasyonu yönet",
  },
  lt: {
    title: "Jūsų kelionė nuo užsakymo iki atvykimo",
    intro: "Sužinokite, kaip užsisakyti pervežimą, kur susitikti su vairuotoju ir kaip nuvykti į kelionės tikslą.",
    steps: [
      ["1. Pateikite užsakymą", "Pasirinkite maršrutą, automobilį ir paėmimo laiką. Įveskite kontaktus, patikrinkite kainą ir pateikite užsakymą. Jis patvirtinamas sėkmingai įrašius."],
      ["2. Išsaugokite patvirtinimą", "Ekrane matysite užsakymo būseną ir kodą. Išsaugokite kodą. Duomenis atsiųsime el. paštu, tačiau užsakymo būsena nuo laiško pristatymo nepriklauso."],
      ["3. Patvirtinkite kelionę per „WhatsApp“", "Likus maždaug 24 valandoms iki kelionės per „WhatsApp“ paklausime, ar planai nepasikeitė. Atsakydami patvirtinkite kelionę arba praneškite apie pasikeitimus."],
      ["4. Skrydžio stebėjimas ir pasitikimas", "Vairuotojas stebės jūsų skrydį ir nemokamai lauks 60 minučių po nusileidimo. Susitikimo vietą rasite pasitikimo instrukcijoje."],
      ["5. Susitikite su vairuotoju", "Vairuotojas lauks nurodytoje oro uosto vietoje. Jei nerandate susitikimo vietos, susisiekite su juo pateiktais kontaktais. Jei vykstate iš viešbučio, vadovaukitės patvirtintomis instrukcijomis."],
      ["6. Mėgaukitės kelione", "Susitikę su vairuotoju privačiai vyksite užsakyme nurodytu adresu. Pasikeitus skrydžiui ar planams kuo greičiau mums praneškite."],
    ],
    note: "Reikia pagalbos arba negavote instrukcijų? Parašykite per „WhatsApp“. Jei šia programėle nesinaudojate, praneškite užsakydami ir sutarsime, kaip susisiekti.",
    manage: "Tvarkyti užsakymą",
  },
} as const

export function TransferJourneyGuide() {
  const { language } = useLanguage()
  const text = copy[language]
  return (
    <section aria-labelledby="transfer-journey-title" className="border-y border-outline bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-container-max px-gutter">
        <h2 id="transfer-journey-title" className="font-headline-lg text-headline-lg text-on-surface">{text.title}</h2>
        <p className="mt-3 max-w-3xl text-on-surface-variant">{text.intro}</p>
        <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {text.steps.map(([heading, detail]) => (
            <li key={heading} className="rounded-2xl border border-outline bg-white p-6">
              <h3 className="font-title-md text-on-surface">{heading}</h3>
              <p className="mt-2 text-sm leading-6 text-on-surface-variant">{detail}</p>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-4xl border-l-4 border-secondary pl-4 text-sm leading-6 text-on-surface-variant">{text.note}</p>
        <Link className="mt-4 inline-block font-semibold text-secondary underline" to="/booking/lookup">{text.manage}</Link>
      </div>
    </section>
  )
}
