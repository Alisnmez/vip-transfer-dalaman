import { useState } from 'react'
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
  const [motionControlHost, setMotionControlHost] = useState<HTMLDivElement | null>(null)
  const [campaignTheme, setCampaignTheme] = useState<VisibleCampaignTheme | null>(null)
  const path = pathname.toLowerCase().replace(/^\/tr(?=\/|$)/, '').replace(/\/+$/, '') || '/'
  const protectMarketingCopy = marketingPages.has(path) || /^(?:\/(?:de|ru|tr))?\/routes\/[^/]+$/.test(path) || /^\/guides\/[^/]+$/.test(path)
  return <><div className={protectMarketingCopy ? 'contents marketing-copy' : 'contents'}><CampaignBanner language={language} motionControlHost={motionControlHost} onThemeChange={setCampaignTheme} /><Outlet context={campaignTheme} /></div><div ref={setMotionControlHost} className="text-center" /><WhatsAppButton /></>
}
