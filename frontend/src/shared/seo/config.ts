import { turkishPage } from '../localization/turkishPages'
import { publicSite } from './publicSite'
import { matchLocalizedRoute } from '../localization/route-locales'
import { travelGuides } from '../../content/guides'

/**
 * Single source of truth for public-page SEO.
 * Do not hardcode brand names or domains inside individual pages.
 */
export const seoConfig = {
  brandName: 'DalamanWay',
  siteUrl: publicSite(import.meta.env.VITE_PUBLIC_SITE_URL),
  defaultLocale: 'en_GB',
  defaultDescription:
    'Book private transfers from Dalaman Airport to Marmaris, Fethiye, Oludeniz and more. Compare vehicle options and prices in GBP.',
}

export type SeoPage = {
  title: string
  description: string
  indexable?: boolean
  openGraphType?: 'article'
}

export const seoPages: Record<string, SeoPage> = {
  '/partners/account': { title: 'Partner account | DalamanWay', description: 'Private partner statement.', indexable: false },
  '/tr/partners/account': { title: 'İş ortağı hesabı | DalamanWay', description: 'İş ortağı hesap özeti.', indexable: false },
  '/partners': { title: 'DalamanWay Partner Programme | Villa, Hotel & Travel Partners', description: 'Refer guests for private Dalaman airport transfers. Partner discount codes, reservation commissions, campaign bonuses and weekly performance reports.' },
  '/': {
    title: 'Private Dalaman Airport Transfers | DalamanWay',
    description: 'Private Dalaman Airport transfers to Marmaris, Fethiye, Ölüdeniz and nearby resorts. Compare vehicle fares in GBP, with flight tracking and free child seats on request.',
  },
  '/routes': {
    title: 'Dalaman Airport Transfer Routes & Prices',
    description: 'Compare Dalaman Airport transfer prices by destination, vehicle and journey type. Explore private transfers across the Turkish Riviera.',
  },
  '/vehicles': {
    title: 'Private Airport Transfer Vehicles in Dalaman',
    description: 'Explore vehicles for your private Dalaman Airport transfer and choose the option that suits your group and luggage.',
  },
  '/services': {
    title: 'Dalaman Airport Private Transfer Services',
    description: 'Explore private airport transfer services from Dalaman Airport to popular holiday destinations in southwest Turkey.',
  },
  '/about': {
    title: 'About DalamanWay | Private Airport Transfers',
    description: 'Find out how DalamanWay arranges private airport transfers in south-west Türkiye, who meets you and how to get in touch before you travel.',
  },
  '/contact': {
    title: 'Contact | Dalaman Airport Transfers',
    description: 'Contact our team about private airport transfers from Dalaman Airport, booking details and travel questions.',
  },
  '/faq': {
    title: 'Dalaman Airport Transfer FAQs | DalamanWay',
    description: 'Find answers about Dalaman airport transfer requests, return journeys, flight details, child seats and booking changes.',
  },
  '/reviews': {
    title: 'Customer Reviews | DalamanWay',
    description: 'Learn about customer feedback and how to share your Dalaman airport transfer experience with DalamanWay.',
  },
  '/guides': {
    title: 'Travel Guides for the Turquoise Coast | DalamanWay',
    description: 'Explore original ideas for Marmaris, Fethiye, Kayaköy, Ölüdeniz and Dalyan, then plan a private airport pickup.',
  },
  ...Object.fromEntries(travelGuides.map(guide => [guide.path, {
    title: `${guide.title} | DalamanWay`,
    description: guide.description,
    openGraphType: 'article' as const,
  }])),
  '/de/booking': { title: 'Flughafentransfer ab Dalaman buchen', description: 'Wählen Sie Ihr Ziel, Ihr Fahrzeug und Ihre Abholzeit für den privaten Transfer.', indexable: false },
  '/booking': { title: 'Book a Dalaman Airport Transfer', description: 'Choose your route, vehicle and travel details to request a private Dalaman Airport transfer.' },
  '/booking/lookup': { title: 'Manage My Booking', description: 'Request a change or cancellation with your booking reference and email address.', indexable: false },
  '/booking-policy': { title: 'Booking and Cancellation Policy', description: 'Read the conditions for changing or cancelling your Dalaman Airport transfer.' },
}

export function getSeoPage(pathname: string): SeoPage {
  const localized = matchLocalizedRoute(pathname)?.copy
  if (localized) return { title: `${localized.heading} | DalamanWay`, description: localized.intro }
  const normalized = pathname.replace(/\/$/, '') || '/'
  if (/^\/tr(?:\/|$)/.test(normalized)) {
    const page = turkishPage(normalized)
    if (page) return page
  }
  const destinations: Record<string, string> = {
    kas: 'Kaş', kalkan: 'Kalkan', marmaris: 'Marmaris', fethiye: 'Fethiye', oludeniz: 'Oludeniz', gocek: 'Gocek', icmeler: 'Icmeler', dalyan: 'Dalyan', sarigerme: 'Sarigerme',
  }
  const slug = normalized.match(/^\/routes\/([a-z]+)$/)?.[1]
  if (slug && Object.hasOwn(destinations, slug)) {
    const name = destinations[slug]
    return {
      title: `Dalaman Airport to ${name} Private Transfer | DalamanWay`,
      description: `Plan a private Dalaman Airport to ${name} transfer. Compare available vehicles and request a one-way or return journey.`,
    }
  }
  return seoPages[normalized] || {
    title: 'Dalaman Airport Transfer Booking',
    description: seoConfig.defaultDescription,
    indexable: false,
  }
}

export function getCanonicalUrl(pathname: string): string | null {
  if (!seoConfig.siteUrl) return null
  const normalized = pathname.replace(/\/$/, '') || '/'
  return `${seoConfig.siteUrl}${normalized === '/' ? '/' : normalized}`
}
