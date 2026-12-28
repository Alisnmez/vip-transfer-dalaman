import { Link } from 'react-router-dom'
import { supportEmail } from '../../features/booking/support'
import { useLanguage } from '../../shared/localization/language'

const policyCopy = {
  en: {
    changes: 'Changes and cancellations',
    changesText: 'If you have a booking reference, use Manage Booking to contact us. We verify your request using the contact details on the booking. Wait for written confirmation before treating your transfer as changed or cancelled. Our team will explain any terms that apply to your request.',
    manage: 'Manage Booking',
    fullPolicy: 'Read the 24-hour policy',
    privacy: 'How we use your booking details',
    privacyText: 'We use your name, contact details and journey information to review your request, arrange the transfer and contact you about your booking. For questions about your booking data, email us at',
  },
  de: {
    changes: 'Änderungen und Stornierungen',
    changesText: 'Wenn Sie eine Buchungsnummer haben, kontaktieren Sie uns über „Buchung verwalten“. Wir prüfen Ihre Anfrage anhand der Kontaktdaten Ihrer Buchung. Warten Sie auf unsere schriftliche Bestätigung einer Änderung oder Stornierung. Unser Team erläutert Ihnen die geltenden Bedingungen.',
    manage: 'Buchung verwalten',
    fullPolicy: '24-Stunden-Regeln lesen',
    privacy: 'So verwenden wir Ihre Buchungsdaten',
    privacyText: 'Wir verwenden Ihren Namen, Ihre Kontaktdaten und Ihre Reisedaten, um Ihre Anfrage zu prüfen, den Transfer zu organisieren und Sie zu Ihrer Buchung zu kontaktieren. Bei Fragen zu Ihren Buchungsdaten schreiben Sie an',
  },
  ru: {
    changes: 'Изменение и отмена бронирования',
    changesText: 'Если у вас есть номер бронирования, свяжитесь с нами через раздел «Управление бронированием». Мы проверим запрос по контактным данным из бронирования. Дождитесь письменного подтверждения изменения или отмены. Наша команда сообщит вам применимые условия.',
    manage: 'Управление бронированием',
    fullPolicy: 'Правила за 24 часа',
    privacy: 'Как мы используем данные бронирования',
    privacyText: 'Мы используем ваше имя, контактные данные и сведения о поездке, чтобы рассмотреть заявку, организовать трансфер и связаться с вами по поводу бронирования. С вопросами об этих данных пишите на',
  },
  tr: {
    changes: "Değişiklikler ve iptaller",
    changesText: "Rezervasyon kodunuz varsa bizimle iletişime geçmek için Rezervasyon Yönetimi sayfasını kullanın. Talebinizi rezervasyonda kayıtlı iletişim bilgileriyle doğrularız. Transferinizin değiştiğini veya iptal edildiğini kabul etmeden önce yazılı onayı bekleyin. Ekibimiz talebiniz için geçerli koşulları açıklar.",
    manage: "Rezervasyon Yönetimi",
    fullPolicy: "24 saatlik koşulları oku",
    privacy: "Rezervasyon bilgilerinizi nasıl kullanıyoruz?",
    privacyText: "Adınızı, iletişim ve seyahat bilgilerinizi talebinizi incelemek, transferi düzenlemek ve rezervasyonunuz hakkında size ulaşmak için kullanıyoruz. Rezervasyon verilerinizle ilgili sorular için bize şu adresten yazın:",
  },
  lt: {
    changes: "Keitimas ir atšaukimas",
    changesText: "Jei turite kodą, susisiekite per „Mano užsakymas“. Prašymą patikrinsime pagal užsakymo kontaktinius duomenis. Paaiškinsime sąlygas. Pakeitimas ar atšaukimas galioja tik patvirtinus raštu.",
    manage: "Mano užsakymas",
    fullPolicy: "24 valandų taisyklė",
    privacy: "Kaip naudojame jūsų duomenis",
    privacyText: "Vardą, kontaktus ir kelionės duomenis naudojame prašymui peržiūrėti, pervežimui organizuoti ir su jumis susisiekti. Jei kilo klausimų dėl duomenų, rašykite adresu",
  },
}

export function BookingPolicyLinks() {
  const { language } = useLanguage()
  const copy = policyCopy[language]

  return (
    <div className="divide-y divide-outline-variant rounded-lg border border-outline-variant bg-slate-50 text-left text-sm text-on-surface-variant">
      <details className="px-4 py-3">
        <summary className="cursor-pointer font-semibold text-admin-primary">{copy.changes}</summary>
        <p className="mt-2">{copy.changesText}</p>
        <Link to={language === 'tr' ? '/tr/booking/lookup' : '/booking/lookup'} className="mt-2 inline-block font-semibold text-admin-primary underline">{copy.manage}</Link>
        <span className="mx-2">·</span><Link to={language === 'tr' ? '/tr/booking-policy' : '/booking-policy'} className="inline-block font-semibold text-admin-primary underline">{copy.fullPolicy}</Link>
      </details>
      <details className="px-4 py-3">
        <summary className="cursor-pointer font-semibold text-admin-primary">{copy.privacy}</summary>
        <p className="mt-2">{copy.privacyText} <a href={`mailto:${supportEmail}`} className="break-words font-semibold text-admin-primary underline">{supportEmail}</a>.</p>
      </details>
    </div>
  )
}
