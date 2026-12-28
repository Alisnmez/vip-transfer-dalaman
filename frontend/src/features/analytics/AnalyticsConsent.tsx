import { useState } from 'react'
import { useLanguage } from '../../shared/localization/language'
import { setAnalyticsConsent } from './analytics'

const consentCopy = {
  en: {
    preference: 'Analytics preference', title: 'Optional website analytics',
    description: 'May we use Google Analytics to understand visits and booking steps? This is optional. We do not send names, contact details or booking references. To change your choice later, visit /#analytics-choice.',
    acceptAnalytics: 'Accept analytics', reject: 'Reject',
  },
  de: {
    preference: 'Analyse-Einstellungen', title: 'Optionale Website-Analyse',
    description: 'Dürfen wir Google Analytics verwenden, um Besuche und Buchungsschritte besser zu verstehen? Dies ist freiwillig. Wir übermitteln keine Namen, Kontaktdaten oder Buchungsnummern. Ihre Auswahl können Sie unter /#analytics-choice ändern.',
    acceptAnalytics: 'Analyse zulassen', reject: 'Ablehnen',
  },
  ru: {
    preference: 'Настройки аналитики', title: 'Необязательная аналитика сайта',
    description: 'Можно ли использовать Google Analytics, чтобы изучать посещения и этапы бронирования? Это необязательно. Мы не передаём имена, контактные данные и номера бронирований. Изменить выбор можно на /#analytics-choice.',
    acceptAnalytics: 'Разрешить аналитику', reject: 'Отклонить',
  },
  tr: {
    preference: 'Analitik tercihi', title: 'İsteğe bağlı site analitiği',
    description: 'Ziyaretleri ve rezervasyon adımlarını anlamak için Google Analytics kullanmamıza izin verir misiniz? Bu isteğe bağlıdır. Ad, iletişim bilgisi veya rezervasyon kodu göndermiyoruz. Tercihinizi daha sonra /#analytics-choice adresinde değiştirebilirsiniz.',
    acceptAnalytics: 'Analitiğe izin ver', reject: 'Reddet',
  },
}

export function AnalyticsConsent() {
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
    <aside aria-label={copy.preference} className="fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-xl rounded-xl border border-slate-300 bg-white p-5 shadow-xl">
      <p className="font-semibold text-slate-900">{copy.title}</p>
      <p className="mt-2 text-sm text-slate-700">{copy.description}</p>
      <div className="mt-4 flex gap-3">
        <button type="button" className="rounded-lg bg-slate-900 px-4 py-2 text-white" onClick={() => choose(true)}>{copy.acceptAnalytics}</button>
        <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-slate-900" onClick={() => choose(false)}>{copy.reject}</button>
      </div>
    </aside>
  )
}
