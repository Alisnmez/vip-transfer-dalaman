// Site-wide FAQ shown on /faq and read by the prerender script, so the first HTML and the
// rendered page contain exactly the same questions and answers.
import { paymentCopy } from '../../shared/localization/paymentCopy.ts'

export type FaqEntry = readonly [question: string, answer: string]

export const siteFaq: Record<'en' | 'de' | 'ru' | 'tr' | 'lt', readonly FaqEntry[]> = {
  en: [
    ["How do I book a transfer?", "Choose your route, travel date, vehicle category and passenger details in the online booking form. Review the details before submitting your request."],
    ["Can I book a return transfer?", "Yes. Select Round Trip and enter your return date and time."],
    ['Can my fare change after I book?', paymentCopy.en.fixedFare],
    [paymentCopy.en.paymentQuestion, `${paymentCopy.en.cashSummary} ${paymentCopy.en.eurTerms}`],
    [paymentCopy.en.roundTripQuestion, `${paymentCopy.en.roundTripTerms} ${paymentCopy.en.reverseTerms}`],
    ["What if my flight is delayed?", "We track your flight. If it is delayed, there is no extra charge for the delay. Your driver will wait free of charge for 60 minutes after your actual landing time. Please contact your driver if you need more time."],
    ["Can I request a child seat?", "Yes. Child seats are free of charge. Select the number of baby seats in the booking form. Availability will be confirmed with your booking."],
    [paymentCopy.en.changeQuestion, `Have your booking reference and email address ready. ${paymentCopy.en.changeDeadline} If you have less than 24 hours, we will check availability and explain any cost before you decide. Please wait for written confirmation. ${paymentCopy.en.refundHandling}`],
    ["How will I know my booking is confirmed?", "Your booking is confirmed once it is successfully saved. The success screen shows the saved booking status and reference. Keep the reference; email delivery is separate from booking confirmation."],
  ],
  de: [
    ["Wie buche ich einen Transfer?", "Wählen Sie Strecke, Reisedatum und Fahrzeugkategorie und geben Sie die Fahrgastdaten ein. Prüfen Sie alles vor dem Absenden."],
    ["Kann ich auch die Rückfahrt buchen?", "Ja. Wählen Sie Hin- und Rückfahrt und geben Sie Datum und Uhrzeit der Rückfahrt ein."],
    ['Kann sich mein Fahrpreis nach der Buchung ändern?', paymentCopy.de.fixedFare],
    [paymentCopy.de.paymentQuestion, `${paymentCopy.de.cashSummary} ${paymentCopy.de.eurTerms}`],
    [paymentCopy.de.roundTripQuestion, `${paymentCopy.de.roundTripTerms} ${paymentCopy.de.reverseTerms}`],
    ["Was passiert bei einer Flugverspätung?", "Wir verfolgen Ihren Flug. Bei einer Flugverspätung entstehen keine zusätzlichen Kosten für die Verspätung. Ihr Fahrer wartet ab der tatsächlichen Landung 60 Minuten kostenlos. Kontaktieren Sie Ihren Fahrer, wenn Sie mehr Zeit benötigen."],
    ["Kann ich einen Kindersitz anfragen?", "Ja. Kindersitze sind kostenlos. Wählen Sie die Anzahl der Kindersitze im Buchungsformular. Die Verfügbarkeit wird mit der Buchung bestätigt."],
    [paymentCopy.de.changeQuestion, `Halten Sie Ihre Buchungsnummer und E-Mail-Adresse bereit. ${paymentCopy.de.changeDeadline} Bei weniger als 24 Stunden prüfen wir die Verfügbarkeit und nennen Ihnen mögliche Kosten vor Ihrer Entscheidung. Bitte warten Sie auf unsere schriftliche Bestätigung. ${paymentCopy.de.refundHandling}`],
    ["Woran erkenne ich, dass meine Buchung bestätigt wurde?", "Ihre Buchung wird bestätigt, sobald sie erfolgreich gespeichert wurde. Die Erfolgsseite zeigt den gespeicherten Status und die Buchungsnummer. Bewahren Sie die Nummer auf. Die E-Mail-Zustellung ist von der Buchungsbestätigung unabhängig."],
  ],
  ru: [
    ["Как забронировать трансфер?", "Укажите маршрут, дату, категорию автомобиля и данные пассажиров в онлайн-форме. Проверьте данные перед отправкой."],
    ["Можно ли заказать обратный трансфер?", "Да. Выберите поездку туда и обратно и укажите дату и время обратного трансфера."],
    ['Может ли измениться стоимость трансфера после бронирования?', paymentCopy.ru.fixedFare],
    [paymentCopy.ru.paymentQuestion, `${paymentCopy.ru.cashSummary} ${paymentCopy.ru.eurTerms}`],
    [paymentCopy.ru.roundTripQuestion, `${paymentCopy.ru.roundTripTerms} ${paymentCopy.ru.reverseTerms}`],
    ["Что делать, если рейс задерживается?", "Мы отслеживаем ваш рейс. За задержку рейса дополнительная плата не взимается. Водитель бесплатно ждёт 60 минут с момента фактической посадки самолёта. Если вам нужно больше времени, свяжитесь с водителем."],
    ["Можно ли заказать детское кресло?", "Да. Детские кресла предоставляются бесплатно. Укажите количество детских кресел в форме. Наличие подтвердят при бронировании."],
    [paymentCopy.ru.changeQuestion, `Подготовьте номер бронирования и адрес электронной почты. ${paymentCopy.ru.changeDeadline} Если осталось менее 24 часов, мы проверим доступность и сообщим о возможных расходах до вашего решения. Дождитесь письменного подтверждения. ${paymentCopy.ru.refundHandling}`],
    ["Как узнать, что бронирование подтверждено?", "Бронирование подтверждается после успешного сохранения. На странице результата указаны сохранённый статус и номер бронирования. Сохраните номер. Доставка письма не влияет на подтверждение бронирования."],
  ],
  tr: [
    ["Nasıl transfer rezervasyonu yaparım?", "Çevrim içi rezervasyon formunda güzergâhınızı, seyahat tarihinizi, araç kategorisini ve yolcu bilgilerinizi seçin. Talebinizi göndermeden önce bilgileri kontrol edin."],
    ["Gidiş-dönüş transfer rezervasyonu yapabilir miyim?", "Evet. Gidiş-Dönüş seçeneğini seçin ve dönüş tarihinizi ve saatinizi girin."],
    ['Rezervasyondan sonra transfer ücretim değişebilir mi?', paymentCopy.tr.fixedFare],
    [paymentCopy.tr.paymentQuestion, `${paymentCopy.tr.cashSummary} ${paymentCopy.tr.eurTerms}`],
    [paymentCopy.tr.roundTripQuestion, `${paymentCopy.tr.roundTripTerms} ${paymentCopy.tr.reverseTerms}`],
    ["Uçuşum gecikirse ne olur?", "Uçuşunuzu takip ediyoruz. Uçuş gecikmesi için ek ücret alınmaz. Şoförünüz uçağınızın fiilî iniş saatinden itibaren 60 dakika ücretsiz bekler. Daha fazla zamana ihtiyacınız varsa şoförünüzle iletişime geçin."],
    ["Çocuk koltuğu talep edebilir miyim?", "Evet. Çocuk koltukları ücretsizdir. Rezervasyon formunda bebek koltuğu sayısını seçin. Uygunluk durumunuz rezervasyonla birlikte onaylanır."],
    [paymentCopy.tr.changeQuestion, `Rezervasyon kodunuzu ve e-posta adresinizi hazır bulundurun. ${paymentCopy.tr.changeDeadline} 24 saatten az kaldıysa uygunluğu kontrol eder ve karar vermenizden önce varsa ücreti bildiririz. Lütfen yazılı onayımızı bekleyin. ${paymentCopy.tr.refundHandling}`],
    ["Rezervasyonumun onaylandığını nasıl anlarım?", "Rezervasyonunuz başarıyla kaydedildiğinde onaylanır. Sonuç ekranında kaydedilen rezervasyon durumunu ve kodunu görürsünüz. Kodu saklayın. E-postanın teslimi rezervasyon onayından bağımsızdır."],
  ],
  lt: [
    ["Kaip užsisakyti pervežimą?", "Formoje pasirinkite maršrutą, datą ir automobilį, įveskite keleivių duomenis. Prieš pateikdami užsakymą patikrinkite informaciją."],
    ["Ar galiu užsisakyti kelionę atgal?", "Taip. Pasirinkite „Į abi puses“ ir nurodykite grįžimo datą bei laiką."],
    ["Ar po užsakymo kaina gali keistis?", paymentCopy.lt.fixedFare],
    [paymentCopy.lt.paymentQuestion, `${paymentCopy.lt.cashSummary} ${paymentCopy.lt.eurTerms}`],
    [paymentCopy.lt.roundTripQuestion, `${paymentCopy.lt.roundTripTerms} ${paymentCopy.lt.reverseTerms}`],
    ["Kas bus, jei skrydis vėluos?", "Stebime jūsų skrydį. Už vėlavimą papildomai mokėti nereikia. Vairuotojas nemokamai lauks 60 minučių nuo faktinio nusileidimo. Jei reikia daugiau laiko, susisiekite su vairuotoju."],
    ["Ar galiu užsisakyti vaikišką kėdutę?", "Taip, kėdutės nemokamos. Formoje nurodykite jų skaičių. Galimybę suteikti kėdutes patvirtinsime kartu su užsakymu."],
    [paymentCopy.lt.changeQuestion, `Pasiruoškite užsakymo kodą ir el. pašto adresą. ${paymentCopy.lt.changeDeadline} Jei liko mažiau nei 24 valandos, patikrinsime galimybes ir prieš jums apsisprendžiant nurodysime kainą. Sulaukite patvirtinimo raštu. ${paymentCopy.lt.refundHandling}`],
    ["Kaip sužinoti, ar užsakymas patvirtintas?", "Užsakymas patvirtinamas jį sėkmingai įrašius. Ekrane matysite būseną ir kodą. Išsaugokite jį. Užsakymo patvirtinimas nepriklauso nuo laiško pristatymo."],
  ],
}
