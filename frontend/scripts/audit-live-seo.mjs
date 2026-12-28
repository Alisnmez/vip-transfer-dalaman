// Read-only SEO audit. Run: node frontend/scripts/audit-live-seo.mjs
// GET requests only; no Search Console, booking, database, or deployment writes.
import { destinationRoutes } from './destination-routes.mjs'
import { paymentCopy } from '../src/shared/localization/paymentCopy.ts'
import { readFile } from 'node:fs/promises'
import { crc32, inflateSync } from 'node:zlib'

const origin = new URL(process.env.SEO_AUDIT_ORIGIN || 'https://dalamanway.com')
if (origin.protocol !== 'https:' || !['dalamanway.com', 'www.dalamanway.com'].includes(origin.hostname) ||
    origin.pathname !== '/' || origin.search || origin.hash || origin.username || origin.password) {
  throw new Error('SEO audit origin must be an approved DalamanWay HTTPS origin')
}

let failures = 0
const report = (item) => {
  if (!item.ok) failures++
  console.log(JSON.stringify(item))
}
const fetchPage = async (path) => {
  const response = await fetch(new URL(path, origin), {
    redirect: 'follow',
    signal: AbortSignal.timeout(15000),
    headers: { 'user-agent': 'DalamanWay-ReadOnly-SEO-Audit/1.0' },
  })
  const url = new URL(response.url)
  if (url.hostname !== origin.hostname || url.protocol !== 'https:') {
    throw new Error('Unexpected redirect outside approved HTTPS host')
  }
  return { response, body: await response.text() }
}
const attribute = (tag, name) => {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return tag.match(new RegExp("(?:^|\\s)" + escaped + "\\s*=\\s*([\\\"'])(.*?)\\1", 'i'))?.[2] || ''
}
const tags = (html, name) => [...html.matchAll(new RegExp('<' + name + '\\b[^>]*>', 'gi'))].map(m => m[0])
const canonicalHref = (html) => tags(html, 'link')
  .filter(tag => attribute(tag, 'rel').toLowerCase().split(/\s+/).includes('canonical'))
  .map(tag => attribute(tag, 'href'))
const robotsContent = (html) => tags(html, 'meta')
  .filter(tag => attribute(tag, 'name').toLowerCase() === 'robots')
  .map(tag => attribute(tag, 'content').toLowerCase())


const hreflangLinks = (html) => tags(html, 'link')
  .filter(tag => attribute(tag, 'rel').toLowerCase().split(/\s+/).includes('alternate') && attribute(tag, 'hreflang'))
  .map(tag => ({ language: attribute(tag, 'hreflang').toLowerCase(), href: attribute(tag, 'href') }))
const localizedSlugs = new Set(['marmaris', 'fethiye', 'oludeniz', 'icmeler', 'dalyan', 'sarigerme', 'gocek', 'kalkan'])
function checkHreflang(path, body) {
  const match = path.match(/^\/(?:de\/|ru\/|tr\/)?routes\/([^/]+)$/)
  const base = match ? '/routes/' + match[1] : path.replace(/^\/tr(?=\/|$)/, '') || '/'
  const tr = base === '/' ? '/tr' : '/tr' + base
  if (match ? !localizedSlugs.has(match[1]) : !hasTurkish) return
  const expected = { en: base, 'x-default': base }
  if (match) Object.assign(expected, { de: '/de' + base, ru: '/ru' + base })
  if (hasTurkish) expected.tr = tr
  const links = hreflangLinks(body)
  const ok = links.length === Object.keys(expected).length &&
    Object.entries(expected).every(([language, target]) =>
      links.filter(link => link.language === language && link.href === new URL(target, origin).href).length === 1 &&
      sitemapPaths.includes(target))
  report({ path, kind: 'hreflang', links, ok })
}

// The CDN can recompress a PNG and remove an opaque alpha channel.
// Compare decoded pixels for the site's non-interlaced RGB/RGBA artwork.
function iconPixels(png, size) {
  const channels = png[25] === 6 ? 4 : png[25] === 2 ? 3 : 0
  if (!channels || png[24] !== 8 || png[28] !== 0 ||
      png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size) {
    throw new Error('Unexpected search icon PNG format, colour type ' + png[25])
  }
  const chunks = []
  for (let i = 8; i + 12 <= png.length;) {
    const length = png.readUInt32BE(i)
    if (png.toString('ascii', i + 4, i + 8) === 'IDAT') chunks.push(png.subarray(i + 8, i + 8 + length))
    i += 12 + length
  }
  const stride = size * channels + 1
  const rows = inflateSync(Buffer.concat(chunks), { maxOutputLength: stride * size })
  if (rows.length !== stride * size) throw new Error('Incomplete search icon')
  const rgba = Buffer.alloc(size * size * 4, 255)
  for (let row = 0; row < rows.length; row += stride) {
    const filter = rows[row]
    if (filter > 4) throw new Error('Unknown PNG filter')
    for (let x = 1; x < stride; x++) {
      const i = row + x
      const left = x > channels ? rows[i - channels] : 0
      const up = row ? rows[i - stride] : 0
      const corner = row && x > channels ? rows[i - stride - channels] : 0
      const a = Math.abs(up - corner), b = Math.abs(left - corner)
      const c = Math.abs(left + up - 2 * corner)
      const paeth = a <= b && a <= c ? left : b <= c ? up : corner
      rows[i] += [0, left, up, (left + up) >> 1, paeth][filter]
      const pixel = row / stride * size + Math.floor((x - 1) / channels)
      rgba[pixel * 4 + (x - 1) % channels] = rows[i]
    }
  }
  return rgba
}

// Search uses the home page icon. Verify the served image as well as the link.
async function checkSearchIcon(html) {
  const links = tags(html, 'link').filter(tag => /\bicon\b/i.test(attribute(tag, 'rel')))
  const path = '/favicon.png'
  const organization = [...html.matchAll(/(<script\b[^>]*>)([\s\S]*?)<\/script>/gi)]
    .filter(match => attribute(match[1], 'type').toLowerCase() === 'application/ld+json')
    .map(match => JSON.parse(match[2])).find(entry => entry?.['@type'] === 'Organization')
  const logo = organization?.logo || ''
  const expected = await readFile(new URL('../public/favicon.png', import.meta.url))
  const declared = links.length === 1 && attribute(links[0], 'href') === path &&
    attribute(links[0], 'type') === 'image/png'
  const res = await fetch(new URL(path, origin), {
    redirect: 'error',
    signal: AbortSignal.timeout(15000),
    headers: { 'user-agent': 'DalamanWay-ReadOnly-SEO-Audit/1.0' },
  })
  const bytes = Buffer.from(await res.arrayBuffer())
  const png = bytes.length >= 24 && bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
  const width = png ? bytes.readUInt32BE(16) : 0
  const height = png ? bytes.readUInt32BE(20) : 0
  const mime = res.headers.get('content-type')?.split(';')[0].trim().toLowerCase()
  const xRobots = res.headers.get('x-robots-tag') || ''
  const pixelData = width === 1024 && height === 1024 ? iconPixels(bytes, width) : null
  const pixelCrc = pixelData ? crc32(pixelData) : null
  // Both npm test (including Render's build) and the initial CI run check the
  // previous release before deploy. Standalone audits and rechecks stay strict.
  const building = process.env.npm_lifecycle_event === 'test' ||
    (['push', 'pull_request'].includes(process.env.GITHUB_EVENT_NAME) && process.env.GITHUB_RUN_ATTEMPT === '1')
  const logoMatches = logo === new URL(path, origin).href
  const exactMatch = logoMatches && pixelData !== null && pixelData.equals(iconPixels(expected, 1024))
  // Only the outgoing 1024px navy emblem may still be served before deployment.
  const preDeploy = building && logoMatches && pixelCrc === 1921648790
  const ok = declared && res.status === 200 && mime === 'image/png' && (preDeploy || exactMatch) &&
    attribute(links[0], 'sizes') === width + 'x' + height &&
    !/\b(?:noindex|none|noimageindex)\b/i.test(xRobots)
  report({ path, kind: 'search-icon', declared, status: res.status, mime, width, height,
    bytes: bytes.length, pixelCrc, byteMatch: bytes.equals(expected), logo, preDeploy, exactMatch, xRobots, ok })
}

// Record non-sensitive HTML evidence on both sides of a release. The initial CI
// run reads the previous live version, so these observations are separate from SEO assertions.
function transferDetails(path, body) {
  const language = path.match(/^\/(de|ru|tr)(?:\/|$)/)?.[1] || 'en'
  const main = body.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] || ''
  const links = tags(main, 'a').map(tag => attribute(tag, 'href'))
  const copy = paymentCopy[language]
  const route = destinationRoutes.find(({ slug }) => path === '/routes/' + slug)
  const contact = links.find(href => href.startsWith('mailto:'))?.slice(7)
  const organisation = path === '/' && [...body.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
    .map(match => JSON.parse(match[1])).find(item => item?.['@type'] === 'Organization')
  return {
    language,
    ...(route && { routeIntro: main.includes(route.intro) }),
    ...(path === '/' && {
      brandedTitle: body.includes('<title>Private Dalaman Airport Transfers | DalamanWay</title>'),
      matchingContact: Boolean(contact && organisation?.contactPoint?.email === contact),
    }),
    fareNotes: main.split(paymentCopy[language].fixedFare).length - 1,
    support: links.some(href => /^mailto:[^@\s]+@[^@\s]+$/i.test(href)),
    manage: links.includes(language === 'tr' ? '/tr/booking/lookup' : '/booking/lookup'),
    cash: main.includes(copy.cashSummary),
    cancellation: main.includes(copy.earlyCancellation) ||
      (main.includes(copy.changeDeadline) && main.includes(copy.refundHandling)),
  }
}

async function check(path, kind) {
  try {
    const { response, body } = await fetchPage(path)
    const canonical = canonicalHref(body)
    const robots = robotsContent(body)
    const expectedUrl = new URL(path, origin).href
    const noindex = robots.some(value => /(?:^|[,\s])noindex(?:[,\s]|$)/i.test(value))
    const xRobots = response.headers.get('x-robots-tag') || ''
    const blocked = /(?:^|[:,\s])(?:noindex|none)(?:[,\s]|$)/i.test(xRobots)
    if (path === '/guides/dalaman-airport-to-marmaris' || /^\/routes\/(marmaris|fethiye|oludeniz|kas|kalkan)$/.test(path)) {
      const title = body.match(/<title>([^<]+)<\/title>/i)?.[1] || ''
      const headings = [...body.matchAll(/<h1\b[^>]*>([^<]+)<\/h1>/gi)].map(match => match[1])
      const icons = tags(body, 'link').filter(tag => /\bicon\b/i.test(attribute(tag, 'rel'))).map(tag => attribute(tag, 'href'))
      report({ path, kind: 'landing-html', title, headings, icons, xRobots, redirected: response.redirected,
        ok: !blocked && !response.redirected && Boolean(title) && headings.length === 1 })
    }
    const ok = kind === 'public'
      ? response.status === 200 && canonical.length === 1 && canonical[0] === expectedUrl && !noindex && !blocked
      : kind === 'private'
        ? response.status === 200 && noindex
        : kind === 'missing'
          ? response.status === 404
          : response.status === 200
    report({ path, kind, status: response.status, canonical, robots, ok })
    if (kind === 'public') {
      checkHreflang(path, body)
      if (/^\/(?:routes(?:\/|$)|(?:tr|ru|de)(?:\/|$)|booking-policy$|contact$|faq$|$)/.test(path)) {
        console.log(JSON.stringify({ path, transferDetails: transferDetails(path, body) }))
      }
    }
    if (path === '/' && kind === 'public') await checkSearchIcon(body)
  } catch (error) {
    report({ path, kind, ok: false, error: String(error) })
  }
}

let sitemapPaths = []
try {
  const { response, body } = await fetchPage('/sitemap.xml')
  const locations = [...body.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)].map(m => m[1].trim())
  const urls = locations.map(loc => new URL(loc))
  const valid = response.status === 200 && urls.length > 0 &&
    urls.every(url => url.origin === origin.origin && !url.search && !url.hash) &&
    new Set(urls.map(url => url.pathname)).size === urls.length
  sitemapPaths = valid ? urls.map(url => url.pathname) : []
  report({ path: '/sitemap.xml', kind: 'sitemap', status: response.status, urlCount: urls.length, unique: new Set(urls.map(url => url.pathname)).size, ok: valid })
} catch (error) {
  report({ path: '/sitemap.xml', kind: 'sitemap', ok: false, error: String(error) })
}
const hasTurkish = sitemapPaths.some(path => path === '/tr' || path.startsWith('/tr/'))
// The candidate is tested before it is released. Once Kaş is present, require all its languages.
if (sitemapPaths.some(path => path.endsWith('/routes/kas'))) localizedSlugs.add('kas')
for (const slug of localizedSlugs) {
  for (const prefix of ['', '/de', '/ru', ...(hasTurkish ? ['/tr'] : [])]) {
    const path = prefix + '/routes/' + slug
    if (!sitemapPaths.includes(path)) report({ path, kind: 'hreflang-sitemap', ok: false })
  }
}
for (const path of sitemapPaths) await check(path, 'public')
await check('/robots.txt', 'resource')
for (const path of ['/booking/passenger', '/booking/confirmation', '/admin']) await check(path, 'private')
for (const path of ['/routes/not-a-real-destination', '/not-a-real-page']) await check(path, 'missing')
console.log(JSON.stringify({ summary: { sitemapUrlsChecked: sitemapPaths.length, failures, passed: failures === 0 } }))
if (failures) process.exitCode = 1
