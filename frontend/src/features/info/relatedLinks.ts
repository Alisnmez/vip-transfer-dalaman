// Contextual links in both the first HTML response and the rendered information pages.
export const relatedLinks = {
  services: [
    { path: '/faq', lt: 'Pasitikimas oro uoste', en: 'Airport pickup FAQs', de: 'Fragen zur Abholung', ru: 'Вопросы о встрече в аэропорту', tr: 'Havalimanında karşılama hakkında SSS' },
    { path: '/reviews', lt: 'Keleivių atsiliepimai', en: 'Passenger reviews', de: 'Gästebewertungen', ru: 'Отзывы пассажиров', tr: 'Yolcu yorumları' },
    { path: '/routes', lt: 'Maršrutai ir kainos', en: 'Compare routes and fares', de: 'Strecken und Preise vergleichen', ru: 'Сравнить маршруты и цены', tr: 'Güzergâh ve fiyatları karşılaştır' },
  ],
  faq: [
    { path: '/services', lt: 'Pervežimo paslaugos', en: 'Transfer services', de: 'Transferleistungen', ru: 'Услуги трансфера', tr: 'Transfer hizmetleri' },
    { path: '/booking-policy', lt: 'Užsakymo ir atšaukimo taisyklės', en: 'Booking and cancellation policy', de: 'Buchungs- und Stornobedingungen', ru: 'Условия бронирования и отмены', tr: 'Rezervasyon ve iptal koşulları' },
  ],
  contact: [
    { path: '/booking/lookup', lt: 'Mano užsakymas', en: 'Manage my booking', de: 'Buchung verwalten', ru: 'Управление бронированием', tr: 'Rezervasyonumu yönet' },
    { path: '/booking-policy', lt: 'Mokėjimas ir atšaukimas', en: 'Payment and cancellation terms', de: 'Zahlungs- und Stornierungsbedingungen', ru: 'Условия оплаты и отмены', tr: 'Ödeme ve iptal koşulları' },
    { path: '/partners', lt: 'Partnerystė viešbučiams ir vilų šeimininkams', en: 'Partner programme for hotels and villa hosts', de: 'Partnerprogramm für Hotels und Villenvermieter', ru: 'Партнёрская программа для отелей и владельцев вилл', tr: 'Oteller ve villa sahipleri için partner programı' },
  ],
} as const
