import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useLanguage } from '../../shared/localization/language'
import { analyticsConsent, setAnalyticsConsent } from './analytics'

const consentCopy = {
  en: {
    preference: 'Analytics preference', title: 'Optional website analytics',
    description: 'May we use Google Analytics to understand visits and booking steps? This is optional. We do not send names, contact details or booking references.',
    acceptAnalytics: 'Accept analytics', reject: 'Reject', privacy: 'Cookie settings',
    change: 'Change analytics preference', accepted: 'Analytics: accepted. You can change your choice.',
    declined: 'Analytics: not accepted. You can change your choice.', accept: 'Accept',
  },
  de: {
    preference: 'Analyse-Einstellungen', title: 'Optionale Website-Analyse',
    description: 'Dürfen wir Google Analytics verwenden, um Besuche und Buchungsschritte besser zu verstehen? Dies ist freiwillig. Wir übermitteln keine Namen, Kontaktdaten oder Buchungsnummern.',
    acceptAnalytics: 'Analyse zulassen', reject: 'Ablehnen', privacy: 'Datenschutzeinstellungen',
    change: 'Analyse-Einstellungen ändern', accepted: 'Analyse zugelassen. Sie können Ihre Auswahl ändern.',
    declined: 'Analyse nicht zugelassen. Sie können Ihre Auswahl ändern.', accept: 'Zulassen',
  },
  ru: {
    preference: 'Настройки аналитики', title: 'Необязательная аналитика сайта',
    description: 'Можно ли использовать Google Analytics, чтобы изучать посещения и этапы бронирования? Это необязательно. Мы не передаём имена, контактные данные и номера бронирований.',
    acceptAnalytics: 'Разрешить аналитику', reject: 'Отклонить', privacy: 'Настройки конфиденциальности',
    change: 'Изменить настройки аналитики', accepted: 'Аналитика разрешена. Вы можете изменить выбор.',
    declined: 'Аналитика не разрешена. Вы можете изменить выбор.', accept: 'Разрешить',
  },
  tr: {
    preference: 'Analitik tercihi', title: 'İsteğe bağlı site analitiği',
    description: 'Ziyaretleri ve rezervasyon adımlarını anlamak için Google Analytics kullanmamıza izin verir misiniz? Bu isteğe bağlıdır. Ad, iletişim bilgisi veya rezervasyon kodu göndermiyoruz.',
    acceptAnalytics: 'Analitiğe izin ver', reject: 'Reddet', privacy: 'Çerez ayarları',
    change: 'Analitik tercihini değiştir', accepted: 'Analitik: izin verildi. Tercihinizi değiştirebilirsiniz.',
    declined: 'Analitik: izin verilmedi. Tercihinizi değiştirebilirsiniz.', accept: 'İzin ver',
  },
}

function CookieSettings({ choose }: { choose: (allowed: boolean) => void }) {
  const { language } = useLanguage()
  const copy = consentCopy[language]
  const [open, setOpen] = useState(false)
  function save(allowed: boolean) {
    choose(allowed)
    setOpen(false)
  }
  return (
    <>
      <button type="button" className="block min-h-11 w-full break-words rounded-md px-4 py-3 text-left text-base font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 lg:px-3 lg:py-2 lg:text-sm" aria-expanded={open} onClick={() => setOpen(!open)}>{copy.privacy}</button>
      {open && <div role="group" aria-label={copy.change} className="rounded-lg bg-slate-50 p-3 text-slate-800">
    <p className="mb-3 text-sm">{analyticsConsent() ? copy.accepted : copy.declined}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="rounded bg-slate-900 px-3 py-2 text-xs text-white" onClick={() => save(true)}>{copy.accept}</button>
      <button type="button" className="rounded border border-slate-300 px-3 py-2 text-xs" onClick={() => save(false)}>{copy.reject}</button>
    </div>
      </div>}
    </>
  )
}

export function AnalyticsConsent({ settingsHost }: { settingsHost: HTMLElement | null }) {
  const { language } = useLanguage()
  const copy = consentCopy[language]
  const [choice, setChoice] = useState(() => {
    try { return localStorage.getItem('vip-analytics-consent') } catch { return 'denied' }
  })
  function choose(allowed: boolean) {
    setAnalyticsConsent(allowed)
    setChoice(allowed ? 'granted' : 'denied')
  }
  if (choice === 'granted' || choice === 'denied') {
    return settingsHost && createPortal(<CookieSettings choose={choose} />, settingsHost)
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
