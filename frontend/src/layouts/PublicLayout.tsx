import { CampaignBanner } from '../components/CampaignBanner'
import { Outlet, useLocation } from 'react-router-dom'
import { usePageSeo } from '../shared/seo/usePageSeo'

export function PublicLayout() {
  usePageSeo()
  const { pathname } = useLocation()
  return <>{pathname === '/' && <CampaignBanner language={document.documentElement.lang} />}<Outlet /></>
}
