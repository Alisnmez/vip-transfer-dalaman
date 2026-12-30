import { useState } from 'react'
import { AnalyticsConsent } from '../features/analytics/AnalyticsConsent'
import { WhatsAppButton } from '../features/booking/WhatsAppButton'
import { CampaignBanner } from '../components/CampaignBanner'
import type { VisibleCampaignTheme } from '../components/CampaignBanner'
import { useLanguage } from '../shared/localization/language'
import { Outlet, useLocation } from 'react-router-dom'
import { AirportPreview } from '../pages/public/AirportPreview'
import { requestedAirport } from '../features/booking/airportSelection'
import { usePageSeo } from '../shared/seo/usePageSeo'

const marketingPages = new Set(['/', '/routes', '/guides', '/vehicles', '/services', '/faq'])

export function PublicLayout() {
  const { language } = useLanguage()
  usePageSeo(language)
  const { pathname, search } = useLocation()
  const [campaignTheme, setCampaignTheme] = useState<VisibleCampaignTheme | null>(null)
  const path = pathname.toLowerCase().replace(/^\/tr(?=\/|$)/, '').replace(/\/+$/, '') || '/'
  const airport = requestedAirport(search)
  if (airport !== 'DLM' && /^\/(?:(?:de|ru)\/)?routes(?:\/|$)/.test(path)) {
    return <AirportPreview key={airport} airport={path === '/routes' ? airport : 'invalid'} />
  }
  const protectMarketingCopy = marketingPages.has(path) || /^(?:\/(?:de|ru|tr))?\/routes\/[^/]+$/.test(path) || /^\/guides\/[^/]+$/.test(path)
  return (
    <>
      <div className={protectMarketingCopy ? 'contents marketing-copy' : 'contents'}>
        {airport === 'DLM' && <CampaignBanner language={language} onThemeChange={setCampaignTheme} />}
        <Outlet context={campaignTheme} />
      </div>
      <WhatsAppButton />
      { !['/booking', '/de/booking', '/booking/passenger', '/booking/confirmation'].includes(path) && <AnalyticsConsent /> }
    </>
  )
}
