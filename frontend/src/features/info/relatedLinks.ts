// Contextual links in both the first HTML response and the rendered information pages.
export const relatedLinks = {
  services: [
    { path: '/faq', en: 'Airport pickup FAQs', de: 'Fragen zur Abholung', ru: 'Вопросы о встрече в аэропорту', tr: 'Havalimanında karşılama hakkında SSS' },
    { path: '/reviews', en: 'Passenger reviews', de: 'Gästebewertungen', ru: 'Отзывы пассажиров', tr: 'Yolcu yorumları' },
    { path: '/routes', en: 'Compare routes and fares', de: 'Strecken und Preise vergleichen', ru: 'Сравнить маршруты и цены', tr: 'Güzergâh ve fiyatları karşılaştır' },
  ],
  faq: [
    { path: '/services', en: 'Transfer services', de: 'Transferleistungen', ru: 'Услуги трансфера', tr: 'Transfer hizmetleri' },
    { path: '/booking-policy', en: 'Booking and cancellation policy', de: 'Buchungs- und Stornobedingungen', ru: 'Условия бронирования и отмены', tr: 'Rezervasyon ve iptal koşulları' },
  ],
  contact: [
    { path: '/booking/lookup', en: 'Manage my booking', de: 'Buchung verwalten', ru: 'Управление бронированием', tr: 'Rezervasyonumu yönet' },
    { path: '/booking-policy', en: 'Payment and cancellation terms', de: 'Zahlungs- und Stornierungsbedingungen', ru: 'Условия оплаты и отмены', tr: 'Ödeme ve iptal koşulları' },
    { path: '/partners', en: 'Partner programme for hotels and villa hosts', de: 'Partnerprogramm für Hotels und Villenvermieter', ru: 'Партнёрская программа для отелей и владельцев вилл', tr: 'Oteller ve villa sahipleri için partner programı' },
  ],
} as const
