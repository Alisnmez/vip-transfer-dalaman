import { useState } from 'react'
import { WhatsAppButton } from '../features/booking/WhatsAppButton'
import { CampaignBanner } from '../components/CampaignBanner'
import { useLanguage } from '../shared/localization/language'
import { Outlet } from 'react-router-dom'
import { usePageSeo } from '../shared/seo/usePageSeo'

export function PublicLayout() {
  usePageSeo()
  const { language } = useLanguage()
  const [motionControlHost, setMotionControlHost] = useState<HTMLDivElement | null>(null)
  return <><CampaignBanner language={language} motionControlHost={motionControlHost} /><Outlet /><div ref={setMotionControlHost} className="text-center" /><WhatsAppButton /></>
}
