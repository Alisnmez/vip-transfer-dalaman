import type { Language } from './language'

const fields = {
  title: ['Partner account', 'İş ortağı hesabı', 'Partnerkonto', 'Кабинет партнёра', "Partnerio paskyra"],
  login: ['Partner sign in', 'İş ortağı girişi', 'Partner-Login', 'Вход для партнёров', "Partnerių prisijungimas"],
  intro: ['Use the private key from DalamanWay. Your discount code will not sign you in.', 'DalamanWay’in size verdiği özel giriş anahtarını kullanın. İndirim koduyla giriş yapılmaz.', 'Verwenden Sie Ihren persönlichen Zugangsschlüssel von DalamanWay. Der Rabattcode ist dafür nicht gültig.', 'Введите личный ключ от DalamanWay. Промокод не подходит для входа.', "Naudokite asmeninį „DalamanWay“ suteiktą prieigos raktą. Nuolaidos kodas prisijungti netinka."],
  key: ['Access key', 'Giriş anahtarı', 'Zugangsschlüssel', 'Ключ доступа', "Prieigos raktas"],
  view: ['View my statement', 'Hesabımı görüntüle', 'Abrechnung anzeigen', 'Открыть выписку', "Peržiūrėti suvestinę"],
  invalid: ['Check your key or contact DalamanWay for a new one.', 'Anahtarınızı kontrol edin veya DalamanWay’den yeni bir anahtar isteyin.', 'Prüfen Sie Ihren Schlüssel oder fordern Sie bei DalamanWay einen neuen an.', 'Проверьте ключ или запросите новый у DalamanWay.', "Patikrinkite raktą arba paprašykite naujo."],
  retry: ['Unable to load your statement. Try again later.', 'Hesap bilgileri yüklenemedi. Daha sonra tekrar deneyin.', 'Die Abrechnung konnte nicht geladen werden. Versuchen Sie es später erneut.', 'Не удалось загрузить выписку. Повторите попытку позже.', "Dabar nepavyko įkelti suvestinės. Bandykite vėliau."],
  logout: ['Sign out', 'Çıkış yap', 'Abmelden', 'Выйти', "Atsijungti"],
  note: ['Read-only statement · UK time · Closes after 10 minutes', 'Salt okunur hesap özeti · Birleşik Krallık saati · 10 dakika sonra kapanır', 'Nur Lesezugriff · Britische Zeit · Schließt nach 10 Minuten', 'Только просмотр · Британское время · Закроется через 10 минут', "Tik peržiūra · JK laiku · Uždaroma po 10 min."],
  total: ['Total earned including bonuses', 'Bonus dahil toplam hakediş', 'Gesamtverdienst mit Boni', 'Начислено с бонусами', "Uždarbis su premijomis"],
  earned: ['Commission earned', 'Kazanılan komisyon', 'Verdiente Provision', 'Начисленная комиссия', "Uždirbti komisiniai"],
  paid: ['Paid to you', 'Size ödenen', 'Ausgezahlt', 'Вам выплачено', "Išmokėta"],
  unpaid: ['Still to pay', 'Kalan alacağınız', 'Offener Betrag', 'Остаток к выплате', "Liko išmokėti"],
  pending: ['Pending commission', 'Bekleyen komisyon', 'Vorgemerkte Provision', 'Ожидаемая комиссия', "Laukiantys komisiniai"],
  credit: ['Overpayment', 'Fazla ödeme', 'Überzahlung', 'Переплата', "Permoka"],
  bonuses: ['Bonuses', 'Bonuslar', 'Boni', 'Бонусы', "Premijos"],
  bookings: ['Bookings', 'Rezervasyonlar', 'Buchungen', 'Бронирования', "Užsakymai"],
  passengers: ['Passengers', 'Yolcu sayısı', 'Fahrgäste', 'Пассажиры', "Keleiviai"],
  completed: ['Completed bookings', 'Tamamlanan rezervasyonlar', 'Abgeschlossene Buchungen', 'Завершённые бронирования', "Įvykdyti užsakymai"],
  cancelled: ['Cancelled', 'İptal edilen', 'Storniert', 'Отменено', "Atšaukti užsakymai"],
  codes: ['Campaign codes', 'Kampanya kodları', 'Aktionscodes', 'Промокоды', "Jūsų kodai"],
  code: ['Code', 'Kod', 'Code', 'Код', "Kodas"],
  active: ['Enabled', 'Etkin', 'Aktiviert', 'Включён', "Galioja"],
  inactive: ['Disabled', 'Devre dışı', 'Deaktiviert', 'Выключен', "Negalioja"],
  payments: ['Payment history', 'Ödeme geçmişi', 'Auszahlungen', 'История выплат', "Mokėjimų istorija"],
  month: ['Period', 'Dönem', 'Zeitraum', 'Период', "Laikotarpis"],
  date: ['Date recorded', 'Kayıt tarihi', 'Erfasst am', 'Дата записи', "Įrašo data"],
  amount: ['Amount', 'Tutar', 'Betrag', 'Сумма', "Suma"],
  referrals: ['Referred bookings', 'Yönlendirdiğiniz rezervasyonlar', 'Vermittelte Buchungen', 'Ваши бронирования', "Jūsų rekomendacijos"],
  summary: ['Passenger totals use completed bookings only. A return journey counts once. Pending commission is excluded from your balance.', 'Yolcu toplamı yalnızca tamamlanan rezervasyonları içerir. Gidiş dönüş bir kez sayılır. Bekleyen komisyon bakiyeye dahil değildir.', 'Die Fahrgastzahl umfasst abgeschlossene Buchungen. Hin- und Rückfahrt zählen einmal. Vorgemerkte Beträge sind nicht im Saldo enthalten.', 'Пассажиры учтены по завершённым бронированиям. Поездка туда и обратно считается один раз. Ожидаемая комиссия не входит в остаток.', "Skaičiuojami įvykdytų užsakymų keleiviai. Kelionė į abi puses skaičiuojama vieną kartą."],
  empty: ['No records yet.', 'Henüz kayıt yok.', 'Noch keine Einträge.', 'Записей пока нет.', "Įrašų nėra."],
  status: ['Commission', 'Komisyon', 'Provision', 'Комиссия', "Būsena"],
  EARNED: ['Earned', 'Hak edildi', 'Verdient', 'Начислено', "Uždirbta"],
  PENDING: ['Pending', 'Bekliyor', 'Ausstehend', 'Ожидается', "Laukiama"],
  INELIGIBLE: ['Not eligible', 'Hakediş yok', 'Kein Anspruch', 'Без комиссии', "Netaikoma"],
  LEGACY: ['Older record', 'Eski kayıt', 'Altdaten', 'Архив', "Ankstesnis įrašas"],
  showMore: ['Show more', 'Daha fazla göster', 'Mehr anzeigen', 'Показать ещё', "Rodyti daugiau"],
  expired: ['For your privacy, sign in again to see your statement.', 'Güvenliğiniz için tekrar giriş yapın.', 'Bitte melden Sie sich erneut an.', 'Войдите снова для просмотра выписки.', "Dėl saugumo prisijunkite dar kartą."],
} as const

export function partnerText(language: Language) {
  const index = { en: 0, tr: 1, de: 2, ru: 3, lt: 4 }[language]
  return (key: keyof typeof fields) => fields[key][index]
}
