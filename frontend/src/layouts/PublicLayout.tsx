import { WhatsAppButton } from '../features/booking/WhatsAppButton'
import { CampaignBanner } from '../components/CampaignBanner'
import { useLanguage } from '../shared/localization/language'
import { Outlet, useLocation } from 'react-router-dom'
import { usePageSeo } from '../shared/seo/usePageSeo'

export function PublicLayout() {
  usePageSeo()
  const { language } = useLanguage()
  const { pathname } = useLocation()
  return <>{pathname === '/' && <CampaignBanner language={language} />}<Outlet /><WhatsAppButton /></>
}
