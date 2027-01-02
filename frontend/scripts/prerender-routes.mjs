import { about } from '../src/features/info/about.ts'
import { brandProfiles } from '../src/shared/seo/brandProfiles.ts'
import { resolveSupportEmail } from '../src/features/booking/support.ts'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import { publicSite } from '../src/shared/seo/publicSite.ts'
import { turkishPath } from '../src/shared/localization/turkishPreview.ts'
import { pageAlternates, turkishPublicPaths, turkishPage } from '../src/shared/localization/turkishPages.ts'
import { turkishGuides } from '../src/content/guides/turkishGuides.ts'
import { relatedLinks } from '../src/features/info/relatedLinks.ts'
import { fleetCatalogue } from '../src/features/vehicle-type/fleetCatalogue.ts'
import { destinationRoutes } from './destination-routes.mjs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import airportArrivalNotes from '../src/features/route-price/airport-arrival-notes.json' with { type: 'json' }
import { alternativeResort, isLocalizedRoute, localizedRouteCopy, routeAlternates, routeLanguageLabels, routeLanguagePath, routeLanguages } from '../src/shared/localization/route-locales.ts'
import { travelGuides } from '../src/content/guides/index.ts'
import { routeDestinationName, routeJourneyContent } from '../src/features/route-price/routeJourney.ts'
import { siteFaq } from '../src/features/info/siteFaq.ts'
import { aboutPageData, websiteData, breadcrumbData, faqPageData, guideArticleData, jsonLdScript, organizationData, routeServiceData } from './structured-data.mjs'

// Page text can contain quotes and ampersands, so it is escaped before it goes into HTML.
const escapeHtml = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const site = publicSite(process.env.VITE_PUBLIC_SITE_URL)
const production = Boolean(site)
const buildRouteLanguages = routeLanguages
const alternateTags = path => production ? pageAlternates(path).map(item =>
  `<link rel="alternate" hreflang="${item.language}" href="${site}${item.path}" />`).join('') : ''
const pages = destinationRoutes.map(({ slug, name, intro }) => [slug, name, intro])
const template = await readFile('dist/index.html', 'utf8')
 
// Inline the small compiled entry stylesheet on the booking landing page only.
// Other pages retain the shared cacheable stylesheet.
let bookingTemplate = template
const entryStyles = [...template.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="(\/assets\/[^"]+\.css)"[^>]*>/g)]
for (const [tag, href] of entryStyles) {
  const css = await readFile(join('dist', href.slice(1)), 'utf8')
  if (/<\/style/i.test(css) || /url\(\s*['"]?(?!data:|https?:|\/|#)[^'")\s]+/i.test(css)) continue
  bookingTemplate = bookingTemplate.replace(tag, () => `<style data-booking-entry-css>${css}</style>`)
}


// Render's SPA fallback uses this shell for non-prerendered paths.
// Keep the same app entry point without the homepage's indexing metadata.
const appShell = template
  .replace(/<title>[^<]*<\/title>/, '<title>DalamanWay</title>')
  .replace(/<meta name="robots" content="[^"]*"\s*\/>/, '<meta name="robots" content="noindex,nofollow" />')
  .replace(/<meta name="description"[^>]*>/, '')
  .replace(/<link rel="canonical"[^>]*>|<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>/g, '')
await writeFile('dist/app-shell.html', appShell)

for (const [slug, name, intro] of pages) {
  const pilot = isLocalizedRoute(slug) ? localizedRouteCopy[slug] : undefined
  const alternates = production && pilot
    ? routeAlternates(slug).map(({ language, path }) => `<link rel="alternate" hreflang="${language}" href="${site}${path}" />`).join('')
    : ''
  const languageLinks = pilot ? buildRouteLanguages.map(language =>
    `<a href="${routeLanguagePath(slug, language)}" lang="${language}" hreflang="${language}">${routeLanguageLabels[language].name}</a>`,
  ).join(' ') : ''
  const robots = production ? 'index,follow' : 'noindex,nofollow'
  for (const language of pilot ? buildRouteLanguages : ['en']) {
    const copy = language === 'en' ? undefined : pilot[language]
    const heading = copy?.heading ?? `Dalaman Airport to ${name} Private Transfer`
    const title = `${heading} | DalamanWay`
    const description = copy?.intro ?? `Plan a private Dalaman Airport to ${name} transfer. Compare available vehicles and request a one-way or return journey.`
    const path = routeLanguagePath(slug, language)
    const canonical = production ? `<link rel="canonical" href="${site}${path}" />` : ''
    const breadcrumbs = language === 'tr'
      ? [{ name: 'Ana Sayfa', path: '/tr' }, { name: 'Güzergâhlar', path: '/tr/routes' }, { name: heading, path }]
      : language === 'en'
      ? [{ name: 'Home', path: '/' }, { name: 'Routes', path: '/routes' }, { name, path }]
      : [{ name: 'Home', path: '/' }, { name: heading, path }]
    const journey = routeJourneyContent(slug, language)
    const structuredData = production
      ? jsonLdScript(routeServiceData(site, { heading, description, path, language, destinationName: name }), path) + jsonLdScript(breadcrumbData(site, breadcrumbs), path) + jsonLdScript(faqPageData(journey.faqs), path)
      : ''
    const labels = routeLanguageLabels[language]
    const vehicleRows = fleetCatalogue.map(vehicle =>
      `<tr><th scope="row">${vehicle.name}</th><td>${vehicle.maxPassengers}</td><td>${vehicle.luggage}</td></tr>`,
    ).join('')
    const waiting = { en: '60 min free waiting after landing', de: '60 Min. kostenlose Wartezeit nach der Landung', ru: '60 мин. бесплатного ожидания после посадки самолёта', tr: 'İnişten sonra 60 dakika ücretsiz bekleme' }[language]
    const fleet = `<section><h2>${labels.fleet}</h2><table><thead><tr><th scope="col">${labels.vehicle}</th><th scope="col">${labels.passengers}</th><th scope="col">${labels.luggage}</th></tr></thead><tbody>${vehicleRows}</tbody></table><p>${escapeHtml(paymentCopy[language].fixedFare)}</p><p>${waiting}</p><a href="${language === 'tr' ? '/tr/routes' : '/routes'}">${labels.fare}</a></section>`
    const booking = pilot ? `/booking?destination=${encodeURIComponent(pilot.destination)}` : '/booking'
    const alternative = alternativeResort[slug]
    const alternativeLink = alternative ? `<p><a href="${routeLanguagePath(alternative.slug, language)}">Dalaman → ${escapeHtml(alternative.name)}</a></p>` : ''
    const neighbour = slug === 'kas' ? 'kalkan' : slug === 'kalkan' ? 'kas' : ''
    const neighbourLink = neighbour ? ` <a href="${routeLanguagePath(neighbour, language)}">Dalaman → ${neighbour === 'kas' ? 'Kaş' : 'Kalkan'}</a>` : ''
    const routeLink = language === 'en' ? ' <a href="/routes">Compare routes and prices</a>' : ''
    // Guide titles exist in English only here, so related guides are listed on the English page.
    const relatedGuides = language === 'en' ? travelGuides.filter(guide => guide.destinationSlug === slug) : []
    const relatedGuideLinks = relatedGuides.length
      ? `<section><h2>Related travel guides</h2><ul>${relatedGuides.map(guide => `<li><a href="${guide.path}">${guide.title}</a></li>`).join('')}</ul></section>`
      : ''
    const aboutSection = journey.about ? `<section><h2>${escapeHtml(journey.aboutHeading)}</h2><p>${escapeHtml(journey.about)}</p></section>` : ''
    const journeySection = `<section><h2>${escapeHtml(journey.journeyHeading)}</h2><p>${escapeHtml(journey.driveTime)}</p><ul>${journey.included.map(item => `<li>${escapeHtml(item)}</li>`).join('')}</ul></section>`
    const faqSection = `<section><h2>${escapeHtml(journey.faqHeading)}</h2>${journey.faqs.map(([question, answer]) => `<div><h3>${escapeHtml(question)}</h3><p>${escapeHtml(answer)}</p></div>`).join('')}</section>`
    const html = template
      .replace('<html lang="en">', `<html lang="${language}">`)
      .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
      .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${description}" />`)
      .replace(/<meta name="robots" content="[^"]*"\s*\/>/, `<meta name="robots" content="${robots}" />`)
      .replace('</head>', `${canonical}${alternates}<meta property="og:type" content="website" /><meta property="og:title" content="${title}" /><meta property="og:description" content="${description}" />${production ? `<meta property="og:url" content="${site}${path}" />` : ''}<meta name="twitter:card" content="summary" />${structuredData}</head>`)
      .replace('<div id="root"></div>', `<div id="root"><main data-prerender-fallback><h1>${heading}</h1><p>${copy?.intro ?? intro}</p><h2>${slug === 'marmaris' ? labels.pickupAndDropoff : labels.arrival}</h2><p>${escapeHtml(airportArrivalNotes[slug][language])}</p>${alternativeLink}${aboutSection}${journeySection}${fleet}${faqSection}${relatedGuideLinks}<a href="${language === 'tr' ? '/tr' : ''}${booking}">${labels.booking}</a>${routeLink}${neighbourLink} ${languageLinks}</main></div>`)
    const folder = join('dist', path.slice(1))
    await mkdir(folder, { recursive: true })
    await writeFile(join(folder, 'index.html'), html)
  }
}
console.log(`Generated static route HTML pages (${production ? 'production' : 'noindex staging'})`)

// Generate crawlable initial HTML for the public landing pages.
// These pages remain client-rendered after JavaScript loads.
const destinationLinks = destinationRoutes
  .map(({ slug, name }) => `<a href="/routes/${slug}">${name}</a>`)
  .join(' ')
const guideLinks = '<a href="/guides">Explore local travel guides</a>'
const supportEmail = resolveSupportEmail(process.env.VITE_SUPPORT_EMAIL)
const email = escapeHtml(supportEmail)
const emailLink = `<a href="mailto:${email}">${email}</a>`
const payment = paymentCopy.en
const policySummary = `<h2>Payment</h2><p>${escapeHtml(payment.fixedFare)}</p><p>${escapeHtml(payment.cashSummary)}</p>
  <h2>Changing or cancelling a transfer</h2><p>${escapeHtml(payment.changeDeadline)}</p>
  <p>For a pickup less than 24 hours away, contact us as soon as possible. We will check availability and explain any applicable cost before you decide.</p>
  <p>${escapeHtml(payment.refundHandling)}</p><p>${emailLink}</p>`
const profileLinks = brandProfiles.map(({ name, url }) =>
  `<a href="${escapeHtml(url)}" rel="me noreferrer">${escapeHtml(name)}</a>`).join(' ')

function renderAbout(language) {
  const copy = about[language]
  const prefix = language === 'tr' ? '/tr' : ''
  const sections = copy.sections.map(([title, detail]) =>
    `<h2>${escapeHtml(title)}</h2><p>${escapeHtml(detail)}</p>`).join('')
  return `<p>${escapeHtml(copy.intro)}</p>${sections}
    <p><a href="${prefix}/routes">${copy.routes}</a></p>
    <h2><a href="${prefix}/contact">${copy.contact}</a></h2><p>${emailLink}</p>
    <h2>${copy.profiles}</h2>${profileLinks}`
}

const homeInformationLinks = '<nav aria-label="Transfer information"><a href="/about">About DalamanWay</a> <a href="/contact">Contact DalamanWay</a> <a href="/services">Transfer services</a> <a href="/faq">Frequently asked questions</a> <a href="/reviews">Customer reviews</a> <a href="/partners">Partner programme</a> <a href="/booking-policy">Booking and cancellation policy</a></nav>'
const landingPages = [
  { path: 'about', title: 'About DalamanWay | Private Airport Transfers', description: 'Find out how DalamanWay arranges private airport transfers in south-west Türkiye, who meets you and how to get in touch before you travel.', heading: about.en.heading, body: renderAbout('en'), links: '' },
  { path: 'partners', title: 'DalamanWay Partner Programme | Villa, Hotel & Travel Partners', description: 'Refer guests for private Dalaman airport transfers. Partner discount codes, reservation commissions, campaign bonuses and weekly performance reports.', heading: 'A better arrival for your guests. A rewarding partnership for you.', body: 'For villa hosts, hotels, travel advisors and local businesses. Refer guests to a private Dalaman Airport transfer with your own customer discount code. Applications are reviewed by our team.', links: '<a href="/partners#partner-application">Apply to become a partner</a> <a href="/contact">Contact us</a>' },
  { path: 'booking', title: 'Book a Dalaman Airport Transfer', description: 'Choose your route, vehicle and travel details to request a private Dalaman Airport transfer.', heading: 'Book a Dalaman Airport Transfer', body: 'Choose your route, vehicle and travel details to request a private Dalaman Airport transfer.', links: '<a href="/routes">Explore transfer routes</a>' },
  // Utility page for existing customers: reachable by link, but not meant for search results.
  { path: 'booking/lookup', indexable: false, title: 'Manage My Booking', description: 'Request a change or cancellation with your booking reference and email address.', heading: 'Manage My Booking', body: 'Request a change or cancellation with your booking reference and email address.', links: '<a href="/routes">Explore transfer routes</a>' },
  { path: 'booking-policy', title: 'Booking and Cancellation Policy', description: 'Read the conditions for changing or cancelling your Dalaman Airport transfer.', heading: 'Booking and Cancellation Policy', body: policySummary, links: '<a href="/booking/lookup">Manage my booking</a> <a href="/contact">Contact DalamanWay</a> <a href="/booking">Request a transfer</a> <a href="/routes">Explore transfer routes</a>' },
  { path: '', title: 'Private Dalaman Airport Transfers | DalamanWay', description: 'Private Dalaman Airport transfers to Marmaris, Fethiye, Ölüdeniz and nearby resorts. Compare vehicle fares in GBP, with flight tracking and free child seats on request.', heading: 'Private Dalaman Airport Transfers', body: 'Travel from Dalaman Airport to your hotel, villa or marina in a private vehicle. Compare one-way and return fares in GBP for Marmaris, Fethiye, Ölüdeniz and nearby resorts before booking. Flight tracking and 60 minutes of free waiting after landing.', links: `${destinationLinks} ${guideLinks} <a href="/routes">Explore all transfer routes</a> <a href="/booking">Request a transfer</a> ${homeInformationLinks} <p>${emailLink}</p> ${profileLinks}` },
  { path: 'guides', title: 'Travel Guides for the Turquoise Coast | DalamanWay', description: 'Explore original ideas for Marmaris, Fethiye, Kayaköy, Ölüdeniz and Dalyan, then plan a private airport pickup.', heading: 'Travel Guides for your time on the Turquoise Coast', body: 'Original ideas for history, coast and local character. Choose a place to explore, then plan your private airport pickup around the trip you want to have.', links: travelGuides.map(guide => `<a href="${guide.path}">${guide.title}</a>`).join(' ') + ' <a href="/booking">Plan your pickup</a>' },
  { path: 'vehicles', title: 'Airport Transfer Vehicles | DalamanWay', description: 'Explore vehicle categories for private Dalaman airport transfers and request the right option for your passengers and luggage.', heading: 'Private Airport Transfer Vehicles', body: 'Choose a vehicle category based on passenger count and luggage needs. Vehicle availability and details will be confirmed before travel.', links: '<a href="/booking">Choose a vehicle</a>' },
  { path: 'services', title: 'Private Dalaman Airport Transfer Services | DalamanWay', description: 'Arrange airport pickup, hotel transfers and return journeys from Dalaman Airport to nearby holiday destinations.', heading: 'Dalaman Airport Transfer Services', body: 'Request airport pickup, hotel transfers and return journeys. Add flight details and accommodation information in the booking form.', links: '<a href="/booking">Request a transfer</a>' },
  { path: 'contact', title: 'Contact DalamanWay | Airport Transfer Support', description: 'Contact DalamanWay about airport transfer booking requests, changes and cancellations.', heading: 'Contact DalamanWay', body: `<p>For new transfer requests, use the booking form. To request a change or cancellation, use your booking reference and email address in Manage my booking.</p><p>For help with your transfer, email ${emailLink}.</p>`, links: '<a href="/about">About DalamanWay</a> <a href="/booking">Make a booking request</a>' },
  { path: 'faq', title: 'Dalaman Airport Transfer FAQ | DalamanWay', description: 'Answers about Dalaman airport transfer bookings, return trips, flight details, child seats and changes.', heading: 'Frequently Asked Questions', body: siteFaq.en.map(([question, answer]) => `<h2>${escapeHtml(question)}</h2><p>${escapeHtml(answer)}</p>`).join(''), faq: siteFaq.en, links: '<a href="/booking">Book a transfer</a> <a href="/contact">Contact us</a>' },
  { path: 'reviews', title: 'Customer Reviews | DalamanWay', description: 'Read customer feedback and learn how to share your experience with DalamanWay.', heading: 'Customer Reviews', body: 'Share feedback about your Dalaman airport transfer experience. Genuine reviews are published with permission.', links: '<a href="/contact">Contact us</a> <a href="/booking">Book a transfer</a>' },
  { path: 'routes', title: 'Dalaman Airport Transfer Routes | DalamanWay', description: 'Explore private transfers from Dalaman Airport to Marmaris, Fethiye, Oludeniz, Gocek, Icmeler, Dalyan and Sarigerme.', heading: 'Dalaman Airport Transfer Routes', body: 'Explore popular destinations from Dalaman Airport.', links: destinationLinks },
]
for (const page of landingPages) {
  const indexable = production && page.indexable !== false
  const canonical = indexable ? `<link rel="canonical" href="${site}/${page.path}" />` : ''
  const robots = indexable ? 'index,follow' : 'noindex,nofollow'
  const organization = production && page.path === ''
    ? jsonLdScript(organizationData(site, destinationRoutes.map(({ slug }) => routeDestinationName(slug, 'en')), supportEmail), '/') + jsonLdScript(websiteData(site), '/')
    : ''
  const aboutSchema = production && page.path === 'about' ? jsonLdScript(aboutPageData(site, '/about', page.heading, 'en'), '/about') : ''
  const faqData = production && page.faq ? jsonLdScript(faqPageData(page.faq), `/${page.path}`) : ''
  const moreLinks = (Object.hasOwn(relatedLinks, page.path) ? relatedLinks[page.path] : [])
    .map(link => `<a href="${link.path}">${escapeHtml(link.en)}</a>`).join(' ')
  const fareNote = page.path === '' || page.path === 'routes' ? `<p>${escapeHtml(payment.fixedFare)}</p>` : ''
  const html = (page.path === 'booking' ? bookingTemplate : template)
    .replace(/<title>[^<]*<\/title>/, `<title>${page.title}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${page.description}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/>/, `<meta name="robots" content="${robots}" />`)
    .replace('</head>', `${canonical}${alternateTags('/' + page.path)}<meta property="og:type" content="website" /><meta property="og:title" content="${page.title}" /><meta property="og:description" content="${page.description}" />${indexable ? `<meta property="og:url" content="${site}/${page.path}" />` : ''}<meta name="twitter:card" content="summary" /><meta property="og:site_name" content="DalamanWay" />${organization}${aboutSchema}${faqData}</head>`)
    .replace('<div id="root"></div>', `<div id="root"><main data-prerender-fallback><h1>${page.heading}</h1><section>${page.body}${fareNote}</section>${page.links} ${moreLinks}</main></div>`)
  const folder = join('dist', page.path)
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'index.html'), html)
  if (['partners', 'booking', 'booking/lookup', 'booking-policy'].includes(page.path)) {
    await writeFile(join('dist', `${page.path}.html`), html)
  }
}
console.log(`Generated ${landingPages.length} landing HTML pages`)

function renderSections(sections) {
  return sections.map((section) => {
    let content = `<h2>${escapeHtml(section.heading)}</h2>`
    if ('paragraphs' in section) content += section.paragraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('')
    if ('bullets' in section) content += `<ul>${section.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`
    if ('faqs' in section) content += section.faqs.map((faq) => `<div><h3>${escapeHtml(faq.question)}</h3><p>${escapeHtml(faq.answer)}</p></div>`).join('')
    return `<section>${content}</section>`
  }).join('')
}

for (const guide of travelGuides) {
  const guideSections = renderSections(guide.sections)
  const guideTitle = `${guide.title} | DalamanWay`
  const guideCanonical = production ? `<link rel="canonical" href="${site}${guide.path}" />` : ''
  const guideRobots = production ? 'index,follow' : 'noindex,nofollow'
  const guideStructuredData = production
    ? jsonLdScript(guideArticleData(site, guide), guide.path) + jsonLdScript(breadcrumbData(site, [
      { name: 'Home', path: '/' }, { name: 'Travel Guides', path: '/guides' }, { name: guide.title, path: guide.path },
    ]), guide.path)
    : ''
  const guideSources = guide.sources.map((source) => `<li><a href="${escapeHtml(source.url)}">${escapeHtml(source.label)}</a></li>`).join('')
  const guideBody = `<main data-prerender-fallback><article><nav aria-label="Breadcrumb"><a href="/">Home</a> / <a href="/guides">Travel Guides</a> / ${escapeHtml(guide.destination)}</nav><p>${escapeHtml(guide.category)}</p><h1>${escapeHtml(guide.title)}</h1><p>${escapeHtml(guide.intro)}</p><p>Updated: ${escapeHtml(guide.reviewed)} · Check current opening information and local notices before visiting.</p>${guideSections}<aside><h2>Make more time for your ${escapeHtml(guide.destination)} plans</h2><p>Arrange a private Dalaman Airport pickup and plan your first day around the places you want to see.</p><a href="/routes/${guide.destinationSlug}">View private transfers to ${escapeHtml(guide.transferDestination)}</a> <a href="/booking?destination=${encodeURIComponent(guide.transferDestination)}">Plan your pickup</a></aside><section><h2>Further reading</h2><ul>${guideSources}</ul></section><nav aria-label="Related pages"><a href="/guides">Explore all travel guides</a> <a href="/routes/${guide.destinationSlug}">${escapeHtml(guide.transferDestination)} transfer details</a> <a href="/vehicles">Compare private vehicles</a></nav></article></main>`
  const guideHtml = template
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtml(guideTitle)}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${escapeHtml(guide.description)}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/>/, `<meta name="robots" content="${guideRobots}" />`)
    .replace('</head>', `${guideCanonical}${alternateTags(guide.path)}<meta property="og:type" content="article" /><meta property="og:title" content="${escapeHtml(guideTitle)}" /><meta property="og:description" content="${escapeHtml(guide.description)}" />${production ? `<meta property="og:url" content="${site}${guide.path}" />` : ''}<meta name="twitter:card" content="summary" />${guideStructuredData}</head>`)
    .replace('<div id="root"></div>', `<div id="root">${guideBody}</div>`)
  const guideFolder = join('dist', guide.path.slice(1))
  await mkdir(guideFolder, { recursive: true })
  await writeFile(join(guideFolder, 'index.html'), guideHtml)
}
console.log(`Generated ${travelGuides.length} travel guide pages (${production ? 'indexable production' : 'noindex staging'})`)

// Use the same path list, metadata and article copy as the client.
const navigation = turkishPublicPaths.filter(path => !path.startsWith('/guides/')).map(path =>
  `<a href="${turkishPath(path)}">${escapeHtml(turkishPage(path).heading)}</a>`).join(' ')
for (const base of [...turkishPublicPaths, '/booking/lookup']) {
  const path = turkishPath(base)
  const page = turkishPage(path)
  const guide = turkishGuides[base]
  const indexable = production && page.indexable
  const title = escapeHtml(page.title)
  const description = escapeHtml(page.description)
  const canonical = indexable ? `<link rel="canonical" href="${site}${path}" /><meta property="og:url" content="${site}${path}" />` : ''
  let body = `<p>${description}</p>`
  let schema = ''
  if (guide) {
    const original = travelGuides.find(record => record.path === base)
    body = `<article><p>${escapeHtml(guide.intro)}</p>${renderSections(guide.sections)}<a href="/tr/routes/${original.destinationSlug}">Transfer seçenekleri</a></article>`
    if (indexable) schema = jsonLdScript({ ...guideArticleData(site, { ...original, ...guide, path }), inLanguage: 'tr' }, path)
  } else if (base === '/about') {
    body = renderAbout('tr')
    if (indexable) schema = jsonLdScript(aboutPageData(site, path, page.heading, 'tr'), path)
  } else if (base === '/guides') {
    body += Object.entries(turkishGuides).map(([url, article]) => `<h2><a href="${turkishPath(url)}">${escapeHtml(article.title)}</a></h2><p>${escapeHtml(article.cardDescription)}</p>`).join('')
  } else if (base === '/' || base === '/routes') {
    body += `<p>${escapeHtml(paymentCopy.tr.fixedFare)}</p>`
    body += Object.entries(localizedRouteCopy).map(([slug, variants]) => `<p><a href="/tr/routes/${slug}">${escapeHtml(variants.tr.heading)}</a></p>`).join('')
  } else if (base === '/faq') {
    body += siteFaq.tr.map(([q, a]) => `<h2>${escapeHtml(q)}</h2><p>${escapeHtml(a)}</p>`).join('')
    if (indexable) schema = jsonLdScript(faqPageData(siteFaq.tr), path)
  } else if (base === '/vehicles') {
    body += fleetCatalogue.map(vehicle => `<h2>${escapeHtml(vehicle.name)}</h2><p>Yolcu kapasitesi: ${vehicle.maxPassengers}</p>`).join('')
  } else if (base === '/booking-policy') {
    body += [paymentCopy.tr.fixedFare, paymentCopy.tr.cashSummary, paymentCopy.tr.eurTerms, paymentCopy.tr.earlyCancellation].map(text => `<p>${escapeHtml(text)}</p>`).join('')
  }
  if (base === '/') body += `<p>${emailLink}</p>${profileLinks}`
  if (base === '/contact' || base === '/booking-policy') {
    body += `<p>Transferinizle ilgili destek için ${emailLink} adresine yazabilirsiniz.</p>
      <p>Değişiklik veya iptal talebi için <a href="${turkishPath('/booking/lookup')}">Rezervasyonumu Yönet</a> sayfasını kullanın.</p>`
  }
  const html = (base === '/booking' ? bookingTemplate : template)
    .replace('<html lang="en">', '<html lang="tr">')
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"\s*\/>/, `<meta name="description" content="${description}" />`)
    .replace(/<meta name="robots" content="[^"]*"\s*\/>/, `<meta name="robots" content="${indexable ? 'index,follow' : 'noindex,nofollow'}" />`)
    .replace('</head>', `${canonical}${alternateTags(base)}<meta property="og:type" content="${guide ? 'article' : 'website'}" /><meta property="og:locale" content="tr_TR" /><meta property="og:title" content="${title}" /><meta property="og:description" content="${description}" /><meta property="og:site_name" content="DalamanWay" />${schema}</head>`)
    .replace('<div id="root"></div>', `<div id="root"><main data-prerender-fallback><h1>${escapeHtml(page.heading)}</h1>${body}<nav aria-label="Ana menü">${navigation}</nav></main></div>`)
  const folder = join('dist', path.slice(1))
  await mkdir(folder, { recursive: true })
  await writeFile(join(folder, 'index.html'), html)
}
