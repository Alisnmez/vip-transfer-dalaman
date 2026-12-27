import { useState } from 'react'
import { AnalyticsConsent } from '../features/analytics/AnalyticsConsent'
import { SettingsHost } from './settingsHost'
import { WhatsAppButton } from '../features/booking/WhatsAppButton'
import { CampaignBanner } from '../components/CampaignBanner'
import type { VisibleCampaignTheme } from '../components/CampaignBanner'
import { useLanguage } from '../shared/localization/language'
import { Outlet, useLocation } from 'react-router-dom'
import { usePageSeo } from '../shared/seo/usePageSeo'

const marketingPages = new Set(['/', '/routes', '/guides', '/vehicles', '/services', '/faq'])

export function PublicLayout() {
  const { language } = useLanguage()
  usePageSeo(language)
  const { pathname } = useLocation()
  const [settingsHost, setSettingsHost] = useState<HTMLDivElement | null>(null)
  const [campaignTheme, setCampaignTheme] = useState<VisibleCampaignTheme | null>(null)
  const path = pathname.toLowerCase().replace(/^\/tr(?=\/|$)/, '').replace(/\/+$/, '') || '/'
  const protectMarketingCopy = marketingPages.has(path) || /^(?:\/(?:de|ru|tr))?\/routes\/[^/]+$/.test(path) || /^\/guides\/[^/]+$/.test(path)
  return (
    <>
      <div className={protectMarketingCopy ? 'contents marketing-copy' : 'contents'}>
        <CampaignBanner language={language} motionControlHost={settingsHost} onThemeChange={setCampaignTheme} />
        <SettingsHost.Provider value={setSettingsHost}>
          <Outlet context={campaignTheme} />
        </SettingsHost.Provider>
      </div>
      <WhatsAppButton />
      <AnalyticsConsent settingsHost={settingsHost} />
    </>
  )
}
