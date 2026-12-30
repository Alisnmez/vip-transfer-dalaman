import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../../shared/localization/language'
import { savedAnalyticsChoice, setAnalyticsConsent } from './analytics'

const consentCopy = {
  en: {
    preference: 'Analytics preference', title: 'Optional website analytics',
    description: 'Google Analytics uses cookies to measure visits and booking steps. “Allow both” also measures quoted fares and lets Google Ads match bookings to ads using cookies and click IDs. No personalised ads. Change your choice in Cookie settings.',
    both: 'Allow both',
    acceptAnalytics: 'Accept analytics', reject: 'Reject',
  },
  de: {
    preference: 'Analyse-Einstellungen', title: 'Optionale Website-Analyse',
    description: 'Google Analytics misst Besuche und Buchungsschritte mit Cookies. „Beides erlauben“ erfasst auch den Buchungswert und ordnet Buchungen über Cookies und Klick-IDs Google Ads zu. Keine personalisierte Werbung. Änderung in den Cookie-Einstellungen.',
    both: 'Beides erlauben',
    acceptAnalytics: 'Analyse zulassen', reject: 'Ablehnen',
  },
  ru: {
    preference: 'Настройки аналитики', title: 'Необязательная аналитика сайта',
    description: 'Google Analytics использует cookie для анализа посещений и этапов бронирования. «Разрешить оба» также позволяет учитывать стоимость брони и связывать её с Google Ads через cookie и ID кликов. Без персонализации рекламы. Выбор можно изменить в настройках cookie.',
    both: 'Разрешить оба',
    acceptAnalytics: 'Разрешить аналитику', reject: 'Отклонить',
  },
  tr: {
    preference: 'Analitik tercihi', title: 'İsteğe bağlı site analitiği',
    description: 'Google Analytics ziyaretleri ve rezervasyon adımlarını çerezlerle ölçer. “İkisine de izin ver” seçeneğiyle rezervasyon tutarı da ölçülür. Google Ads, çerezler ve tıklama kimlikleriyle rezervasyonları reklamlarla eşleştirebilir. Kişiselleştirme yoktur. Tercihini çerez ayarlarından değiştirebilirsin.',
    both: 'İkisine de izin ver',
    acceptAnalytics: 'Analitiğe izin ver', reject: 'Reddet',
  },
  lt: {
    preference: "Analitikos nuostatos", title: "Pasirenkama svetainės analitika",
    description: '„Google Analytics“ slapukais matuoja apsilankymus ir užsakymo veiksmus. „Leisti abu“ taip pat leidžia matuoti užsakymo vertę ir pagal slapukus bei paspaudimų ID susieti užsakymus su „Google Ads“ reklama. Reklama nesuasmeninama. Pasirinkimą keiskite slapukų nustatymuose.',
    both: 'Leisti abu',
    acceptAnalytics: "Leisti analitiką", reject: "Atmesti",
  },
}

const settingsLabels = {
  en: 'Cookie settings', de: 'Cookie-Einstellungen', ru: 'Настройки cookie', tr: 'Çerez ayarları', lt: 'Slapukų nustatymai',
}

export function CookieSettingsLink() {
  const { language } = useLanguage()
  return (
    <a className="w-fit text-sm underline underline-offset-4" href="#analytics-choice" onClick={event => {
      // Preserve the router state and entered booking details on this page.
      event.preventDefault()
      window.dispatchEvent(new Event('dw-cookie-settings'))
    }}>{settingsLabels[language]}</a>
  )
}

export function AnalyticsConsent({ booking = false }: { booking?: boolean }) {
  const { language } = useLanguage()
  const copy = consentCopy[language]
  const [choice, setChoice] = useState(() => {
    // Only an explicit visit to the preference URL can reopen a saved decision.
    if (window.location.hash === '#analytics-choice') return null
    return savedAnalyticsChoice()
  })
  const panel = useRef<HTMLElement>(null)
  useEffect(() => {
    function showPreferences() {
      setChoice(null)
      window.requestAnimationFrame(() => panel.current?.focus())
    }
    window.addEventListener('dw-cookie-settings', showPreferences)
    return () => window.removeEventListener('dw-cookie-settings', showPreferences)
  }, [])
  function choose(allowed: boolean, measureAds = false) {
    if (window.location.hash === '#analytics-choice') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
    setAnalyticsConsent(allowed, measureAds)
    setChoice(savedAnalyticsChoice() ?? 'denied')
  }
  if (choice !== null) return null
  const button = 'min-h-11 rounded-lg border border-slate-400 bg-white px-3 py-2 text-sm font-medium text-slate-900 hover:bg-slate-100 focus-visible:outline-2'
  return (
    <aside ref={panel} tabIndex={-1} aria-label={copy.preference} className={`${booking ? 'mb-5 sm:mb-0 sm:fixed sm:shadow-xl' : 'fixed shadow-xl'} bottom-4 left-4 right-4 z-50 mx-auto max-h-[85dvh] max-w-xl overflow-y-auto rounded-xl border border-slate-300 bg-white p-4`}>
      <p className="font-semibold text-slate-900">{copy.title}</p>
      <p className="mt-1 text-sm text-slate-700">{copy.description}</p>
      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
        <button type="button" className={button} onClick={() => choose(false)}>{copy.reject}</button>
        <button type="button" className={button} onClick={() => choose(true)}>{copy.acceptAnalytics}</button>
        <button type="button" className={button} onClick={() => choose(true, true)}>{copy.both}</button>
      </div>
    </aside>
  )
}
