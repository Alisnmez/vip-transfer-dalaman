import type { Language } from './language'

const fields = {
  title: ['Partner account', 'İş ortağı hesabı', 'Partnerkonto', 'Кабинет партнёра'],
  login: ['Partner sign in', 'İş ortağı girişi', 'Partner-Login', 'Вход для партнёров'],
  intro: ['Use the private key from DalamanWay. Your discount code will not sign you in.', 'DalamanWay’in size verdiği özel giriş anahtarını kullanın. İndirim koduyla giriş yapılmaz.', 'Verwenden Sie Ihren persönlichen Zugangsschlüssel von DalamanWay. Der Rabattcode ist dafür nicht gültig.', 'Введите личный ключ от DalamanWay. Промокод не подходит для входа.'],
  key: ['Access key', 'Giriş anahtarı', 'Zugangsschlüssel', 'Ключ доступа'],
  view: ['View my statement', 'Hesabımı görüntüle', 'Abrechnung anzeigen', 'Открыть выписку'],
  invalid: ['Check your key or contact DalamanWay for a new one.', 'Anahtarınızı kontrol edin veya DalamanWay’den yeni bir anahtar isteyin.', 'Prüfen Sie Ihren Schlüssel oder fordern Sie bei DalamanWay einen neuen an.', 'Проверьте ключ или запросите новый у DalamanWay.'],
  retry: ['Unable to load your statement. Try again later.', 'Hesap bilgileri yüklenemedi. Daha sonra tekrar deneyin.', 'Die Abrechnung konnte nicht geladen werden. Versuchen Sie es später erneut.', 'Не удалось загрузить выписку. Повторите попытку позже.'],
  logout: ['Sign out', 'Çıkış yap', 'Abmelden', 'Выйти'],
  note: ['Read-only statement · UK time · Closes after 10 minutes', 'Salt okunur hesap özeti · Birleşik Krallık saati · 10 dakika sonra kapanır', 'Nur Lesezugriff · Britische Zeit · Schließt nach 10 Minuten', 'Только просмотр · Британское время · Закроется через 10 минут'],
  total: ['Total earned including bonuses', 'Bonus dahil toplam hakediş', 'Gesamtverdienst mit Boni', 'Начислено с бонусами'],
  earned: ['Commission earned', 'Kazanılan komisyon', 'Verdiente Provision', 'Начисленная комиссия'],
  paid: ['Paid to you', 'Size ödenen', 'Ausgezahlt', 'Вам выплачено'],
  unpaid: ['Still to pay', 'Kalan alacağınız', 'Offener Betrag', 'Остаток к выплате'],
  pending: ['Pending commission', 'Bekleyen komisyon', 'Vorgemerkte Provision', 'Ожидаемая комиссия'],
  credit: ['Overpayment', 'Fazla ödeme', 'Überzahlung', 'Переплата'],
  bonuses: ['Bonuses', 'Bonuslar', 'Boni', 'Бонусы'],
  bookings: ['Bookings', 'Rezervasyonlar', 'Buchungen', 'Бронирования'],
  passengers: ['Passengers', 'Yolcu sayısı', 'Fahrgäste', 'Пассажиры'],
  completed: ['Completed bookings', 'Tamamlanan rezervasyonlar', 'Abgeschlossene Buchungen', 'Завершённые бронирования'],
  cancelled: ['Cancelled', 'İptal edilen', 'Storniert', 'Отменено'],
  codes: ['Campaign codes', 'Kampanya kodları', 'Aktionscodes', 'Промокоды'],
  code: ['Code', 'Kod', 'Code', 'Код'],
  active: ['Enabled', 'Etkin', 'Aktiviert', 'Включён'],
  inactive: ['Disabled', 'Devre dışı', 'Deaktiviert', 'Выключен'],
  payments: ['Payment history', 'Ödeme geçmişi', 'Auszahlungen', 'История выплат'],
  month: ['Period', 'Dönem', 'Zeitraum', 'Период'],
  date: ['Date recorded', 'Kayıt tarihi', 'Erfasst am', 'Дата записи'],
  amount: ['Amount', 'Tutar', 'Betrag', 'Сумма'],
  referrals: ['Referred bookings', 'Yönlendirdiğiniz rezervasyonlar', 'Vermittelte Buchungen', 'Ваши бронирования'],
  summary: ['Passenger totals use completed bookings only. A return journey counts once. Pending commission is excluded from your balance.', 'Yolcu toplamı yalnızca tamamlanan rezervasyonları içerir. Gidiş dönüş bir kez sayılır. Bekleyen komisyon bakiyeye dahil değildir.', 'Die Fahrgastzahl umfasst abgeschlossene Buchungen. Hin- und Rückfahrt zählen einmal. Vorgemerkte Beträge sind nicht im Saldo enthalten.', 'Пассажиры учтены по завершённым бронированиям. Поездка туда и обратно считается один раз. Ожидаемая комиссия не входит в остаток.'],
  empty: ['No records yet.', 'Henüz kayıt yok.', 'Noch keine Einträge.', 'Записей пока нет.'],
  status: ['Commission', 'Komisyon', 'Provision', 'Комиссия'],
  EARNED: ['Earned', 'Hak edildi', 'Verdient', 'Начислено'],
  PENDING: ['Pending', 'Bekliyor', 'Ausstehend', 'Ожидается'],
  INELIGIBLE: ['Not eligible', 'Hakediş yok', 'Kein Anspruch', 'Без комиссии'],
  LEGACY: ['Older record', 'Eski kayıt', 'Altdaten', 'Архив'],
  showMore: ['Show more', 'Daha fazla göster', 'Mehr anzeigen', 'Показать ещё'],
  expired: ['For your privacy, sign in again to see your statement.', 'Güvenliğiniz için tekrar giriş yapın.', 'Bitte melden Sie sich erneut an.', 'Войдите снова для просмотра выписки.'],
} as const

export function partnerText(language: Language) {
  const index = { en: 0, tr: 1, de: 2, ru: 3 }[language]
  return (key: keyof typeof fields) => fields[key][index]
}
