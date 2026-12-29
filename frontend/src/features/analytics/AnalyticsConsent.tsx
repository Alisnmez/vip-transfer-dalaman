import { useState } from 'react'
import { useLanguage } from '../../shared/localization/language'
import { setAnalyticsConsent } from './analytics'

const consentCopy = {
  en: {
    preference: 'Analytics preference', title: 'Optional website analytics',
    description: 'May Google Analytics measure visits and booking steps? We exclude names, contact details and booking references. Change later at /#analytics-choice.',
    acceptAnalytics: 'Accept analytics', reject: 'Reject',
  },
  de: {
    preference: 'Analyse-Einstellungen', title: 'Optionale Website-Analyse',
    description: 'Darf Google Analytics Besuche und Buchungsschritte messen? Ohne Namen, Kontaktdaten oder Buchungsnummern. Änderung unter /#analytics-choice.',
    acceptAnalytics: 'Analyse zulassen', reject: 'Ablehnen',
  },
  ru: {
    preference: 'Настройки аналитики', title: 'Необязательная аналитика сайта',
    description: 'Разрешить Google Analytics учитывать визиты и этапы бронирования без имён, контактов и номеров брони? Изменить выбор: /#analytics-choice.',
    acceptAnalytics: 'Разрешить аналитику', reject: 'Отклонить',
  },
  tr: {
    preference: 'Analitik tercihi', title: 'İsteğe bağlı site analitiği',
    description: 'Google Analytics ziyaretleri ve rezervasyon adımlarını ölçebilir mi? İsim, iletişim bilgisi ve rezervasyon kodu paylaşılmaz. Tercih değişikliği için /#analytics-choice.',
    acceptAnalytics: 'Analitiğe izin ver', reject: 'Reddet',
  },
  lt: {
    preference: "Analitikos nuostatos", title: "Pasirenkama svetainės analitika",
    description: "Ar leidžiate „Google Analytics“ matuoti apsilankymus ir užsakymo etapus? Vardų, kontaktų ir užsakymo kodų neįtraukiame. Pasirinkimą galite keisti adresu /#analytics-choice.",
    acceptAnalytics: "Leisti analitiką", reject: "Atmesti",
  },
}

export function AnalyticsConsent({ booking = false }: { booking?: boolean }) {
  const { language } = useLanguage()
  const copy = consentCopy[language]
  const [choice, setChoice] = useState(() => {
    // Only an explicit visit to the preference URL can reopen a saved decision.
    if (window.location.hash === '#analytics-choice') return null
    try { return localStorage.getItem('vip-analytics-consent') } catch { return 'denied' }
  })
  function choose(allowed: boolean) {
    if (window.location.hash === '#analytics-choice') {
      window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search)
    }
    setAnalyticsConsent(allowed)
    setChoice(allowed ? 'granted' : 'denied')
  }
  if (choice === 'granted' || choice === 'denied') {
    return null
  }
  return (
    <aside aria-label={copy.preference} className={`${booking ? 'mb-5 sm:mb-0 sm:fixed sm:shadow-xl' : 'fixed shadow-xl'} bottom-4 left-4 right-4 z-50 mx-auto max-w-xl rounded-xl border border-slate-300 bg-white p-4`}>
      <p className="font-semibold text-slate-900">{copy.title}</p>
      <p className="mt-1 text-sm text-slate-700">{copy.description}</p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" className="rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={() => choose(true)}>{copy.acceptAnalytics}</button>
        <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-slate-900" onClick={() => choose(false)}>{copy.reject}</button>
      </div>
    </aside>
  )
}
