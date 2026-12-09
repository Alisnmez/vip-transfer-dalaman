import type { BannerTemplate } from '../features/booking/partnerAdminApi'

const previewPaths = new Set(['/', '/routes', '/vehicles'])
const seasonalThemes = new Set<string>([
  'NEW_YEAR', 'VALENTINE', 'SPRING', 'EASTER', 'EARLY_SUMMER', 'MED_TRAVEL', 'PEAK_SUMMER',
  'LUX_HOLIDAY', 'LATE_SUMMER', 'AUTUMN', 'HALLOWEEN', 'BLACK_FRIDAY', 'WINTER',
  'XMAS_CLASSIC', 'XMAS_PREMIUM', 'EARLY_BOOKING', 'LAST_MINUTE', 'GOLD_LINE',
] satisfies BannerTemplate[])

export function isCampaignThemeTestHost(hostname: string) {
  return hostname === 'vip-transfer-dalaman-test.onrender.com'
}

/** A read-only palette preview for the existing campaign on public card pages, not an offer override. */
export function testCampaignTheme(hostname: string, pathname: string, search: string): BannerTemplate | null {
  if (!isCampaignThemeTestHost(hostname) || !previewPaths.has(pathname)) return null
  const values = new URLSearchParams(search).getAll('theme-preview')
  return values.length === 1 && seasonalThemes.has(values[0]) ? values[0] as BannerTemplate : null
}

export function campaignThemePreviewHref(href: string, preview: BannerTemplate | null) {
  return preview && previewPaths.has(href) ? href + '?theme-preview=' + encodeURIComponent(preview) : href
}
