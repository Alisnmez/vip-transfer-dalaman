import { turkishPublicPaths } from '../src/shared/localization/turkishPages.ts'
import { turkishPath } from '../src/shared/localization/turkishPreview.ts'
import { destinationRoutes } from './destination-routes.mjs'
import { mkdir, writeFile } from 'node:fs/promises'
import { localizedRouteCopy, routeLanguagePath, routeLanguages } from '../src/shared/localization/route-locales.ts'
import { travelGuides } from '../src/content/guides/index.ts'

import { publicSite } from '../src/shared/seo/publicSite.ts'

const siteUrl = publicSite(process.env.VITE_PUBLIC_SITE_URL)
const isProductionSite = Boolean(siteUrl)
// /booking/lookup is a noindex utility page, so it is intentionally not listed.
const routes = ['/', '/partners', '/booking', '/booking-policy', '/routes', ...destinationRoutes.map(({ slug }) => `/routes/${slug}`), '/vehicles', '/services', '/about', '/contact', '/faq', '/reviews', '/guides', ...travelGuides.map(({ path }) => path)]
routes.push(...turkishPublicPaths.map(turkishPath))
routes.push(...Object.keys(localizedRouteCopy).flatMap(slug =>
  routeLanguages.filter(language => language !== 'en').map(language => routeLanguagePath(slug, language)),
))

await mkdir('public', { recursive: true })
if (isProductionSite) {
  const escapeXml = (value) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
  const urls = routes.map((route) => '  <url><loc>' + escapeXml(siteUrl + route) + '</loc></url>').join('\n')
  await writeFile('public/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls + '\n</urlset>\n')
  // Crawlers need access to booking routes to read the app shell's noindex tag.
  await writeFile('public/robots.txt', 'User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ' + siteUrl + '/sitemap.xml\n')
} else {
  await writeFile('public/sitemap.xml', '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"></urlset>\n')
  await writeFile('public/robots.txt', 'User-agent: *\nDisallow: /\n')
}
console.log(isProductionSite ? 'SEO sitemap enabled for ' + siteUrl : 'SEO indexing disabled: production domain not configured')
