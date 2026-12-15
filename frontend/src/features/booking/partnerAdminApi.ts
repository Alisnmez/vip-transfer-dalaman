import { request } from './api'

const base = import.meta.env.VITE_API_BASE_URL || ''
export type Partner = { id: number; name: string; active: boolean; archived: boolean; version: number }
export type PartnerChange = { name: string; active: boolean; version?: number }
export type BannerTemplate =
  | 'MINIMAL' | 'LUXURY' | 'SEASONAL' | 'MODERN' | 'NEW_YEAR'
  | 'VALENTINE' | 'SPRING' | 'EASTER' | 'EARLY_SUMMER' | 'MED_TRAVEL'
  | 'PEAK_SUMMER' | 'LUX_HOLIDAY' | 'LATE_SUMMER' | 'AUTUMN' | 'HALLOWEEN'
  | 'BLACK_FRIDAY' | 'WINTER' | 'XMAS_CLASSIC' | 'XMAS_PREMIUM' | 'EARLY_BOOKING'
  | 'LAST_MINUTE' | 'CLEAN_TRAVEL' | 'GOLD_LINE' | 'MED_BREEZE' | 'SOFT_NEUTRAL'
  | 'AIRPORT_MOTION'
export type CampaignBannerSettings = {
  bannerEnabled?: boolean; bannerTemplate?: BannerTemplate;
  bannerBackground?: string | null; bannerTextColor?: string | null;
  bannerMessage?: Partial<Record<'en' | 'de' | 'ru', string>>;
  bannerSpeed?: number; priceIncludesDiscount?: boolean
}
export type PricingOffer = CampaignBannerSettings & {
  id: number; partnerId: number | null; code: string | null; name: string; active: boolean;
  startsAt: string | null; endsAt: string | null; dateBasis: 'BOOKING' | 'TRAVEL';
  discountType: 'PERCENTAGE' | 'FIXED'; discountValue: number;
  commissionType: 'PERCENTAGE' | 'FIXED' | null; commissionValue: number | null;
  usageLimit: number | null; usedCount: number; destinations: string[]; vehicles: string[]; version: number
}
export type OfferChange = Omit<PricingOffer, 'id' | 'usedCount' | 'version'> & { version?: number }
export const listPartners = () => request<Partner[]>(base + '/admin/partners', {}, true)
export const savePartner = (change: PartnerChange, id?: number) => request<Partner>(base + '/admin/partners' + (id === undefined ? '' : '/' + id), { method: id === undefined ? 'POST' : 'PUT', body: JSON.stringify(change) }, true)
export const archivePartner = (partner: Partner) => request<Partner>(base + '/admin/partners/' + partner.id + '/archive', { method: 'POST', body: JSON.stringify({ version: partner.version }) }, true)
export const listOffers = () => request<PricingOffer[]>(base + '/admin/pricing-offers', {}, true)
export const saveOffer = (change: OfferChange, id?: number) => request<PricingOffer>(base + '/admin/pricing-offers' + (id === undefined ? '' : '/' + id), { method: id === undefined ? 'POST' : 'PUT', body: JSON.stringify(change) }, true)
