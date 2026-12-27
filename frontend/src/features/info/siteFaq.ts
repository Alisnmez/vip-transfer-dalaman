// Site-wide FAQ shown on /faq and read by the prerender script, so the first HTML and the
// rendered page contain exactly the same questions and answers.
import { paymentCopy } from '../../shared/localization/paymentCopy.ts'

export type FaqEntry = readonly [question: string, answer: string]

export const siteFaq: Record<'en' | 'de' | 'ru' | 'tr', readonly FaqEntry[]> = {
  en: [
    ["How do I book a transfer?", "Choose your route, travel date, vehicle category and passenger details in the online booking form. Review the details before submitting your request."],
    ["Can I book a return transfer?", "Yes. Select Round Trip and enter your return date and time."],
    ['Can my fare change after I book?', paymentCopy.en.fixedFare],
    [paymentCopy.en.paymentQuestion, `${paymentCopy.en.cashSummary} ${paymentCopy.en.eurTerms}`],
    [paymentCopy.en.roundTripQuestion, `${paymentCopy.en.roundTripTerms} ${paymentCopy.en.reverseTerms} ${paymentCopy.en.refundHandling}`],
    ["What if my flight is delayed?", "We track your flight. If it is delayed, there is no extra charge for the delay. Your driver will wait free of charge for 60 minutes after your actual landing time. Please contact your driver if you need more time."],
    ["Can I request a child seat?", "Yes. Child seats are free of charge. Select the number of baby seats in the booking form. Availability will be confirmed with your booking."],
    ["How can I change or cancel my booking?", `Use Manage Booking with your booking reference and booking email. ${paymentCopy.en.earlyCancellation} Requests within 24 hours are still reviewed, with any applicable cost confirmed before you decide. The booking is unchanged until we confirm in writing.`],
    ["How will I know my booking is confirmed?", "Your booking is confirmed once it is successfully saved. The success screen shows the saved booking status and reference. Keep the reference; email delivery is separate from booking confirmation."],
  ],
  de: [
    ["Wie buche ich einen Transfer?", "Wählen Sie Strecke, Reisedatum und Fahrzeugkategorie und geben Sie die Fahrgastdaten ein. Prüfen Sie alles vor dem Absenden."],
    ["Kann ich auch die Rückfahrt buchen?", "Ja. Wählen Sie Hin- und Rückfahrt und geben Sie Datum und Uhrzeit der Rückfahrt ein."],
    ['Kann sich mein Fahrpreis nach der Buchung ändern?', paymentCopy.de.fixedFare],
    [paymentCopy.de.paymentQuestion, `${paymentCopy.de.cashSummary} ${paymentCopy.de.eurTerms}`],
    [paymentCopy.de.roundTripQuestion, `${paymentCopy.de.roundTripTerms} ${paymentCopy.de.reverseTerms} ${paymentCopy.de.refundHandling}`],
    ["Was passiert bei einer Flugverspätung?", "Wir verfolgen Ihren Flug. Bei einer Flugverspätung entstehen keine zusätzlichen Kosten für die Verspätung. Ihr Fahrer wartet ab der tatsächlichen Landung 60 Minuten kostenlos. Kontaktieren Sie Ihren Fahrer, wenn Sie mehr Zeit benötigen."],
    ["Kann ich einen Kindersitz anfragen?", "Ja. Kindersitze sind kostenlos. Wählen Sie die Anzahl der Kindersitze im Buchungsformular. Die Verfügbarkeit wird mit der Buchung bestätigt."],
    ["Wie kann ich meine Buchung ändern oder stornieren?", `Nutzen Sie „Buchung verwalten“ mit Buchungsnummer und Buchungs-E-Mail. ${paymentCopy.de.earlyCancellation} Anfragen innerhalb von 24 Stunden prüfen wir weiterhin und nennen mögliche Kosten, bevor Sie entscheiden. Die Buchung bleibt bis zu unserer schriftlichen Bestätigung unverändert.`],
    ["Woran erkenne ich, dass meine Buchung bestätigt wurde?", "Ihre Buchung wird bestätigt, sobald sie erfolgreich gespeichert wurde. Die Erfolgsseite zeigt den gespeicherten Status und die Buchungsnummer. Bewahren Sie die Nummer auf. Die E-Mail-Zustellung ist von der Buchungsbestätigung unabhängig."],
  ],
  ru: [
    ["Как забронировать трансфер?", "Укажите маршрут, дату, категорию автомобиля и данные пассажиров в онлайн-форме. Проверьте данные перед отправкой."],
    ["Можно ли заказать обратный трансфер?", "Да. Выберите поездку туда и обратно и укажите дату и время обратного трансфера."],
    ['Может ли измениться стоимость трансфера после бронирования?', paymentCopy.ru.fixedFare],
    [paymentCopy.ru.paymentQuestion, `${paymentCopy.ru.cashSummary} ${paymentCopy.ru.eurTerms}`],
    [paymentCopy.ru.roundTripQuestion, `${paymentCopy.ru.roundTripTerms} ${paymentCopy.ru.reverseTerms} ${paymentCopy.ru.refundHandling}`],
    ["Что делать, если рейс задерживается?", "Мы отслеживаем ваш рейс. За задержку рейса дополнительная плата не взимается. Водитель бесплатно ждёт 60 минут с момента фактической посадки самолёта. Если вам нужно больше времени, свяжитесь с водителем."],
    ["Можно ли заказать детское кресло?", "Да. Детские кресла предоставляются бесплатно. Укажите количество детских кресел в форме. Наличие подтвердят при бронировании."],
    ["Как изменить или отменить бронирование?", `Откройте управление бронированием и укажите номер бронирования и электронную почту из заказа. ${paymentCopy.ru.earlyCancellation} Запросы менее чем за 24 часа также рассматриваются; возможную стоимость сообщим до вашего решения. Бронирование не отменено, пока мы письменно это не подтвердим.`],
    ["Как узнать, что бронирование подтверждено?", "Бронирование подтверждается после успешного сохранения. На странице результата указаны сохранённый статус и номер бронирования. Сохраните номер. Доставка письма не влияет на подтверждение бронирования."],
  ],
  tr: [
    ["Nasıl transfer rezervasyonu yaparım?", "Çevrim içi rezervasyon formunda güzergâhınızı, seyahat tarihinizi, araç kategorisini ve yolcu bilgilerinizi seçin. Talebinizi göndermeden önce bilgileri kontrol edin."],
    ["Gidiş-dönüş transfer rezervasyonu yapabilir miyim?", "Evet. Gidiş-Dönüş seçeneğini seçin ve dönüş tarihinizi ve saatinizi girin."],
    ['Rezervasyondan sonra transfer ücretim değişebilir mi?', paymentCopy.tr.fixedFare],
    [paymentCopy.tr.paymentQuestion, `${paymentCopy.tr.cashSummary} ${paymentCopy.tr.eurTerms}`],
    [paymentCopy.tr.roundTripQuestion, `${paymentCopy.tr.roundTripTerms} ${paymentCopy.tr.reverseTerms} ${paymentCopy.tr.refundHandling}`],
    ["Uçuşum gecikirse ne olur?", "Uçuşunuzu takip ediyoruz. Uçuş gecikmesi için ek ücret alınmaz. Şoförünüz uçağınızın fiilî iniş saatinden itibaren 60 dakika ücretsiz bekler. Daha fazla zamana ihtiyacınız varsa şoförünüzle iletişime geçin."],
    ["Çocuk koltuğu talep edebilir miyim?", "Evet. Çocuk koltukları ücretsizdir. Rezervasyon formunda bebek koltuğu sayısını seçin. Uygunluk durumunuz rezervasyonla birlikte onaylanır."],
    ["Rezervasyonumu nasıl değiştirebilir veya iptal edebilirim?", `Rezervasyon Yönetimi sayfasında rezervasyon kodunuzu ve kayıtlı e-posta adresinizi kullanın. ${paymentCopy.tr.earlyCancellation} 24 saatten daha kısa süre kala gönderilen talepler de değerlendirilir; uygulanabilecek ücret kararınızdan önce bildirilir. Yazılı onayımıza kadar rezervasyonunuz değişmez.`],
    ["Rezervasyonumun onaylandığını nasıl anlarım?", "Rezervasyonunuz başarıyla kaydedildiğinde onaylanır. Sonuç ekranında kaydedilen rezervasyon durumunu ve kodunu görürsünüz. Kodu saklayın. E-postanın teslimi rezervasyon onayından bağımsızdır."],
  ],
}
