// schema.org JSON-LD for prerendered public pages.
// Only facts that are already visible on the page are included: no prices, ratings, phone numbers or addresses (add them only once they are confirmed and shown on the site).

import { brandProfiles } from '../src/shared/seo/brandProfiles.ts'

const brandName = 'DalamanWay'
const organisationRef = site => ({
  '@type': 'Organization', '@id': site + '/#organization', name: brandName, url: site + '/',
})

export function websiteData(site) {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': site + '/#website',
    name: brandName,
    url: site + '/',
    publisher: organisationRef(site),
  }
}

export function aboutPageData(site, path, title, language) {
  return {
    '@context': 'https://schema.org',
    '@type': 'AboutPage',
    url: site + path,
    name: title,
    inLanguage: language,
    isPartOf: { '@id': site + '/#website' },
    mainEntity: organisationRef(site),
  }
}

// "<" is escaped so page text can never close the script element.
export function jsonLdScript(data, path) {
  return `<script type="application/ld+json" data-prerender-path="${path}">${JSON.stringify(data).replaceAll('<', '\\u003c')}</script>`
}

// areaServed lists the destinations the site publishes routes for.
export function organizationData(site, destinationNames = [], supportEmail) {
  return {
    '@context': 'https://schema.org',
    ...organisationRef(site),
    sameAs: brandProfiles.map(profile => profile.url),
    logo: `${site}/favicon.png`,
    ...(supportEmail ? { contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer service',
      email: supportEmail,
    } } : {}),
    description: 'Private Dalaman Airport transfers to Marmaris, Fethiye, Ölüdeniz, Göcek, İçmeler, Dalyan and Sarıgerme.',
    ...(destinationNames.length ? { areaServed: destinationNames.map(name => ({ '@type': 'Place', name })) } : {}),
  }
}

// entries: [[question, answer]] exactly as shown on the page.
export function faqPageData(entries) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: entries.map(([question, answer]) => ({
      '@type': 'Question', name: question, acceptedAnswer: { '@type': 'Answer', text: answer },
    })),
  }
}

// items: [{ name, path }] ordered from the home page to the current page.
export function breadcrumbData(site, items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(({ name, path }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: `${site}${path}`,
    })),
  }
}

export function routeServiceData(site, { heading, description, path, language, destinationName }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    serviceType: 'Private airport transfer',
    name: heading,
    description,
    url: `${site}${path}`,
    inLanguage: language,
    areaServed: { '@type': 'Place', name: destinationName },
    provider: organisationRef(site),
  }
}

// Guides store their review date as text such as "21 November 2026".
export function toIsoDate(text) {
  const date = new Date(`${text} UTC`)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString().slice(0, 10)
}

export function guideArticleData(site, guide) {
  const publisher = organisationRef(site)
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: guide.title,
    description: guide.description,
    url: `${site}${guide.path}`,
    mainEntityOfPage: `${site}${guide.path}`,
    inLanguage: 'en',
    dateModified: toIsoDate(guide.reviewed),
    author: publisher,
    publisher,
  }
}
