import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const script = resolve('scripts/prerender-routes.mjs')
const publicPaths = ['', 'about', 'routes', 'routes/marmaris', 'routes/fethiye', 'routes/oludeniz',
  'routes/gocek', 'routes/icmeler', 'routes/dalyan', 'routes/sarigerme', 'routes/kas', 'de/routes/kas', 'ru/routes/kas', 'routes/kalkan', 'de/routes/kalkan', 'ru/routes/kalkan', 'vehicles', 'services', 'contact', 'booking-policy', 'faq', 'reviews',
  'de/routes/marmaris', 'ru/routes/marmaris', 'de/routes/gocek', 'ru/routes/gocek',
  'de/routes/fethiye', 'ru/routes/fethiye', 'de/routes/oludeniz', 'ru/routes/oludeniz',
  'de/routes/icmeler', 'ru/routes/icmeler', 'de/routes/dalyan', 'ru/routes/dalyan', 'de/routes/sarigerme', 'ru/routes/sarigerme',
  'guides', 'guides/dalaman-airport-to-kalkan', 'guides/dalaman-airport-to-marmaris', 'guides/dalaman-airport-to-fethiye', 'guides/kayakoy-oludeniz-day-plan', 'guides/dalyan-kaunos-iztuzu']
const turkishPaths = ['marmaris', 'fethiye', 'oludeniz', 'gocek', 'icmeler', 'dalyan', 'sarigerme', 'kas', 'kalkan'].map(slug => `tr/routes/${slug}`)
const template = '<!doctype html><html lang="en"><head><title>Template</title><meta name="description" content="Template" /><meta name="robots" content="noindex,nofollow" /></head><body><div id="root"></div><script type="module" src="/assets/app.js"></script></body></html>'

async function render(siteUrl, supportEmail = '') {
  const dir = await mkdtemp(join(tmpdir(), 'vip-prerender-seo-'))
  try {
    await mkdir(join(dir, 'dist'))
    await writeFile(join(dir, 'dist/index.html'), template)
    const result = spawnSync(process.execPath, [script], {
      cwd: dir, encoding: 'utf8',
      env: { ...process.env, VITE_PUBLIC_SITE_URL: siteUrl, VITE_SUPPORT_EMAIL: supportEmail },
    })
    assert.equal(result.status, 0, result.stderr)
    const pages = new Map(await Promise.all(publicPaths.map(async path => [
      path, await readFile(join(dir, 'dist', path, 'index.html'), 'utf8'),
    ])))
    const lookup = await readFile(join(dir, 'dist/booking/lookup/index.html'), 'utf8')
    const turkishPages = new Map()
    for (const path of turkishPaths) {
      try { turkishPages.set(path, await readFile(join(dir, 'dist', path, 'index.html'), 'utf8')) }
      catch (err) { if (err.code !== 'ENOENT') throw err }
    }
    const turkishSupport = new Map()
    for (const path of ['tr/about', 'tr/contact', 'tr/booking-policy', 'tr/booking/lookup']) {
      turkishSupport.set(path, await readFile(join(dir, 'dist', path, 'index.html'), 'utf8'))
    }
    return { pages, lookup, turkishPages, turkishSupport, shell: await readFile(join(dir, 'dist/app-shell.html'), 'utf8') }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('production prerendered route has crawlable title, description, canonical and content', async () => {
  const origin = 'https://dalamanway.com'
  const { pages } = await render(origin)
  for (const path of ['about', 'contact', 'services', 'faq', 'reviews', 'partners', 'booking-policy']) {
    assert.ok(pages.get('').includes(`<a href="/${path}">`), `Missing homepage link to /${path}`)
  }
  const titles = new Set()
  for (const [path, html] of pages) {
    const canonical = origin + '/' + path
    const [title] = [...html.matchAll(/<title>([^<]+)<\/title>/g)].map(match => match[1])
    assert.ok(title && !titles.has(title), path)
    titles.add(title)
    assert.equal([...html.matchAll(/<h1(?:\s|>)/g)].length, 1, path)
    assert.equal([...html.matchAll(/rel="canonical"/g)].length, 1, path)
    assert.ok(html.includes(`<link rel="canonical" href="${canonical}"`), path)
    assert.ok(html.includes(`<meta property="og:url" content="${canonical}"`), path)
    assert.ok(html.includes(`<meta property="og:title" content="${title}"`), path)
    assert.match(html, /<meta property="og:description" content="[^"]+"/)
    assert.match(html, /<meta name="twitter:card" content="summary"/)
    assert.match(html, /<meta name="robots" content="index,follow"/)
    assert.match(html, /data-prerender-fallback/)
  }
  assert.match(pages.get('routes/marmaris'), /<h1>Dalaman Airport to Marmaris Private Transfer/)
  assert.match(pages.get('routes/marmaris'), /include the marina name and the entrance/)
  for (const [from, to] of [['marmaris', 'icmeler'], ['icmeler', 'marmaris'], ['oludeniz', 'fethiye'], ['fethiye', 'oludeniz']]) {
    for (const prefix of ['', 'de/', 'ru/']) {
      assert.ok(pages.get(prefix + 'routes/' + from).includes('href="/' + prefix + 'routes/' + to + '"'))
    }
  }
  assert.match(pages.get('routes/oludeniz'), /Dalaman Airport Taxi Cooperative/)
  assert.match(pages.get('routes/fethiye'), /For Çalış Beach or an address you cannot find, contact us/)
  assert.match(pages.get('routes/gocek'), /For a yacht handover/)
  assert.match(pages.get('routes/dalyan'), /Use the full address for your riverside hotel/)
  assert.match(pages.get('routes/sarigerme'), /hotel confirmation gives a resort entrance/)
  const organization = pages.get('').match(/<script type="application\/ld\+json" data-prerender-path="[^"]+">(.*?)<\/script>/)?.[1]
  const organizationData = JSON.parse(organization)
  assert.equal(organizationData['@type'], 'Organization')
  assert.equal(organizationData.url, origin + '/')
  assert.equal(organizationData.logo, origin + '/favicon.png')
  assert.deepEqual(organizationData.areaServed.map(place => place.name),
    ['Kaş', 'Kalkan', 'Marmaris', 'Fethiye', 'Ölüdeniz', 'Göcek', 'İçmeler', 'Dalyan', 'Sarıgerme'])
  assert.doesNotMatch(organization, /"(?:telephone|address|aggregateRating)"/)
  assert.match(pages.get('faq'), /<h1>Frequently Asked Questions<\/h1>/)
  const guide = pages.get('guides/dalaman-airport-to-marmaris')
  assert.match(guide, /<title>Dalaman Airport to Marmaris: Bus, Taxi or Private Transfer \| DalamanWay<\/title>/)
  assert.match(guide, /<h1>Dalaman Airport to Marmaris: Bus, Taxi or Private Transfer<\/h1>/)
  assert.match(guide, /Marmaris Museum/)
  assert.match(guide, /MUTTAŞ route 48-26/)
  assert.match(guide, /Havaş/)
  assert.match(guide, /href="\/guides\/marmaris-beyond-the-beach"/)
  assert.match(guide, /href="\/booking\?destination=Marmaris"/)
  assert.match(guide, /href="https:\/\/ulasim\.muttas\.com\.tr\/hat\/48-26-marmaris-otogar-dalaman-havalimani-440"/)
  const [marmarisArticle] = structuredData(guide)
  assert.equal(marmarisArticle.headline, 'Dalaman Airport to Marmaris: Bus, Taxi or Private Transfer')
  assert.equal(marmarisArticle.dateModified, '2026-12-22')
  assert.equal(marmarisArticle.mainEntityOfPage, origin + '/guides/dalaman-airport-to-marmaris')
  assert.match(guide, /href="\/routes\/marmaris"/)
  assert.match(guide, /name="robots" content="index,follow"/)
  const fethiyeGuide = pages.get('guides/dalaman-airport-to-fethiye')
  assert.match(fethiyeGuide, /<title>Dalaman Airport to Fethiye: Getting to Your Hotel \| DalamanWay<\/title>/)
  assert.match(fethiyeGuide, /<h1>Dalaman Airport to Fethiye: Getting to Your Hotel<\/h1>/)
  assert.match(fethiyeGuide, /Amyntas Tomb/)
  assert.match(fethiyeGuide, /MUTTAŞ/)
  assert.match(fethiyeGuide, /href="\/routes\/fethiye"/)
  assert.match(fethiyeGuide, /href="\/guides"/)
  assert.match(pages.get('guides/kayakoy-oludeniz-day-plan'), /heritage-and-coast/i)
  assert.match(pages.get('guides/dalyan-kaunos-iztuzu'), /loggerhead sea turtles/i)
})

test('all staging pages remain noindex without production canonicals', async () => {
  for (const url of ['', 'https://dalamanway-staging.onrender.com', 'https://dw-test-web-test.up.railway.app', 'https://preview.dalamanway.com']) {
    const { pages } = await render(url)
    for (const [path, html] of pages) {
      assert.match(html, /<meta name="robots" content="noindex,nofollow"/, path)
      assert.doesNotMatch(html, /rel="canonical"|<link rel="alternate"|property="og:url"|application\/ld\+json/, path)
    }
  }
})

test('Turkish initial HTML is public only on production and noindex on TEST', async () => {
  for (const url of ['', 'https://dw-test-web-test.up.railway.app']) {
    const { turkishPages, pages } = await render(url)
    assert.equal(turkishPages.size, 9)
    for (const [path, html] of turkishPages) {
      assert.match(html, /<html lang="tr">/, path)
      assert.match(html, /<h1>Dalaman Havalimanı – .+ Özel Transfer<\/h1>/, path)
      assert.match(html, /İnişten sonra 60 dakika ücretsiz bekleme/, path)
      assert.match(html, /<meta name="robots" content="noindex,nofollow"/, path)
      assert.doesNotMatch(html, /rel="canonical"|<link rel="alternate"|property="og:url"|application\/ld\+json|undefined/, path)
      assert.match(html, /<a href="\/tr\/booking\?destination=/, path)
    }
    assert.match(pages.get('routes/marmaris'), /href="\/tr\/routes\/marmaris"/)
  }
  for (const url of ['https://dalamanway.com', 'https://preview.dalamanway.com']) {
    const { turkishPages, pages } = await render(url)
    assert.equal(turkishPages.size, 9)
    assert.match(pages.get('routes/marmaris'), /href="[^"]*\/tr\/routes\/marmaris"/)
    for (const [path, html] of turkishPages) {
      assert.equal(html.includes('rel="canonical" href="' + url + '/' + path + '"'), url === 'https://dalamanway.com')
      assert.equal(html.includes('hreflang="tr" href="' + url + '/' + path + '"'), url === 'https://dalamanway.com')
    }
  }
})

test('homepage and travel guide hub discover all original destination guides', async () => {
  const { pages } = await render('https://dalamanway.com')
  assert.match(pages.get(''), /href="\/guides"/)
  const hub = pages.get('guides')
  for (const path of ['dalaman-airport-to-kalkan', 'dalaman-airport-to-marmaris', 'dalaman-airport-to-fethiye', 'kayakoy-oludeniz-day-plan', 'dalyan-kaunos-iztuzu']) {
    assert.match(hub, new RegExp(`href="/guides/${path}"`))
  }
  const { robots, sitemap } = await (async () => {
    const script = resolve('scripts/generate-seo.mjs')
    const dir = await mkdtemp(join(tmpdir(), 'vip-guide-sitemap-'))
    try {
      const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8', env: { ...process.env, VITE_PUBLIC_SITE_URL: 'https://dalamanway.com' } })
      assert.equal(result.status, 0, result.stderr)
      return { robots: await readFile(join(dir, 'public/robots.txt'), 'utf8'), sitemap: await readFile(join(dir, 'public/sitemap.xml'), 'utf8') }
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  })()
  assert.ok(sitemap.includes('<loc>https://dalamanway.com/routes/kalkan</loc>'))
  assert.ok(sitemap.includes('<loc>https://dalamanway.com/guides/dalaman-airport-to-kalkan</loc>'))
  assert.match(robots, /Sitemap: https:\/\/dalamanway\.com\/sitemap\.xml/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway\.com\/guides<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway\.com\/guides\/dalaman-airport-to-marmaris<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway\.com\/guides\/dalaman-airport-to-fethiye<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway\.com\/guides\/kayakoy-oludeniz-day-plan<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway\.com\/guides\/dalyan-kaunos-iztuzu<\/loc>/)
})

test('pilot route languages have reciprocal alternates and localized initial HTML', async () => {
  const origin = 'https://dalamanway.com'
  const { pages } = await render(origin)
  for (const slug of ['marmaris', 'gocek', 'fethiye', 'oludeniz', 'icmeler', 'dalyan', 'sarigerme', 'kalkan', 'kas']) {
    const variants = { en: `routes/${slug}`, de: `de/routes/${slug}`, ru: `ru/routes/${slug}` }
    for (const [language, path] of Object.entries(variants)) {
      const html = pages.get(path)
      assert.ok(html.includes(`<html lang="${language}">`), path)
      for (const [locale, target] of Object.entries({ ...variants, 'x-default': variants.en })) {
        assert.ok(html.includes(`<link rel="alternate" hreflang="${locale}" href="${origin}/${target}" />`), path)
      }
    }
  }
  assert.match(pages.get('de/routes/marmaris'), /<h1>Privater Transfer vom Flughafen Dalaman nach Marmaris<\/h1>/)
  assert.match(pages.get('ru/routes/gocek'), /<h1>Индивидуальный трансфер из аэропорта Даламан в Гёджек<\/h1>/)
})

test('SPA fallback keeps the application entry point and excludes homepage SEO metadata', async () => {
  for (const origin of ['https://dalamanway.com', '']) {
    const { shell } = await render(origin)
    assert.match(shell, /<meta name="robots" content="noindex,nofollow"/)
    assert.match(shell, /<div id="root"><\/div>/)
    assert.match(shell, /src="\/assets\/app\.js"/)
    assert.doesNotMatch(shell, /rel="canonical"|property="og:|name="twitter:|data-prerender-fallback/)
  }
})

const structuredData = html => [...html.matchAll(/<script type="application\/ld\+json" data-prerender-path="[^"]+">(.*?)<\/script>/g)].map(match => JSON.parse(match[1]))
test('production route pages describe the transfer service and breadcrumbs without prices or ratings', async () => {
  const origin = 'https://dalamanway.com'
  const { pages } = await render(origin)
  const [service, breadcrumbs] = structuredData(pages.get('routes/dalyan'))
  assert.equal(service['@type'], 'Service')
  assert.equal(service.url, origin + '/routes/dalyan')
  assert.equal(service.inLanguage, 'en')
  assert.equal(service.areaServed.name, 'Dalyan')
  assert.equal(service.provider.name, 'DalamanWay')
  assert.deepEqual(breadcrumbs.itemListElement.map(item => item.item), [origin + '/', origin + '/routes', origin + '/routes/dalyan'])
  assert.doesNotMatch(pages.get('routes/dalyan'), /"(?:offers|price|aggregateRating|telephone|address)"/)
  const [german] = structuredData(pages.get('de/routes/marmaris'))
  assert.equal(german.inLanguage, 'de')
  assert.equal(german.url, origin + '/de/routes/marmaris')
})
test('production guides carry Article and breadcrumb data with an ISO review date', async () => {
  const origin = 'https://dalamanway.com'
  const { pages } = await render(origin)
  const [article, breadcrumbs] = structuredData(pages.get('guides/dalaman-airport-to-fethiye'))
  assert.equal(article['@type'], 'Article')
  assert.equal(article.headline, 'Dalaman Airport to Fethiye: Getting to Your Hotel')
  assert.equal(article.dateModified, '2026-12-02')
  assert.equal(article.mainEntityOfPage, origin + '/guides/dalaman-airport-to-fethiye')
  assert.deepEqual(breadcrumbs.itemListElement.map(item => item.position), [1, 2, 3])
})
test('English route pages link to their related travel guides', async () => {
  const { pages } = await render('https://dalamanway.com')
  assert.match(pages.get('routes/fethiye'), /<h2>Related travel guides<\/h2>.*href="\/guides\/dalaman-airport-to-fethiye"/)
  assert.doesNotMatch(pages.get('de/routes/fethiye'), /Related travel guides/)
})
test('the booking lookup page stays noindex in production and has no canonical or social URL', async () => {
  const { lookup } = await render('https://dalamanway.com')
  assert.match(lookup, /<meta name="robots" content="noindex,nofollow"/)
  assert.doesNotMatch(lookup, /rel="canonical"|property="og:url"|application\/ld\+json/)
})

const textOf = html => html.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const faqPage = html => structuredData(html).find(item => item['@type'] === 'FAQPage')
test('route pages carry about, journey and FAQ content in the first HTML, matching their FAQPage data', async () => {
  const { pages } = await render('https://dalamanway.com')
  for (const path of publicPaths.filter(path => /routes\/[a-z]+$/.test(path) && path.includes('/'))) {
    const html = pages.get(path)
    const visible = textOf(html)
    assert.ok(!/\{(?:name|minutes)\}/.test(visible), path + ': unreplaced placeholder')
    const faq = faqPage(html)
    assert.ok(faq.mainEntity.length >= 4, path)
    // Structured data must only describe content that is visible on the page.
    for (const question of faq.mainEntity) {
      assert.ok(visible.includes(question.name), path + ': ' + question.name)
      assert.ok(visible.includes(question.acceptedAnswer.text), path + ': answer for ' + question.name)
    }
    assert.ok(visible.split(' ').length > 300, path + ': prerender text is too thin')
  }
  assert.match(pages.get('routes/fethiye'), /<h2>About Fethiye<\/h2>/)
  assert.match(pages.get('routes/fethiye'), /Approximate drive time from Dalaman Airport: 50 minutes/)
  assert.match(pages.get('routes/marmaris'), /about 90–115 minutes by road/)
  assert.doesNotMatch(pages.get('de/routes/fethiye'), /<h2>About /)
  assert.match(pages.get('de/routes/fethiye'), /Ungefähre Fahrzeit vom Flughafen Dalaman: 50 Minuten/)
})
test('the FAQ page uses the shared site FAQ and publishes matching FAQPage data', async () => {
  const { siteFaq } = await import('../src/features/info/siteFaq.ts')
  const { pages } = await render('https://dalamanway.com')
  const html = pages.get('faq')
  const faq = faqPage(html)
  assert.deepEqual(faq.mainEntity.map(item => [item.name, item.acceptedAnswer.text]), siteFaq.en.map(([question, answer]) => [question, answer]))
  for (const [question, answer] of siteFaq.en) assert.ok(textOf(html).includes(answer), question)
  // The earlier prerendered answer contradicted the rendered page.
  assert.doesNotMatch(html, /Pickup arrangements will be confirmed by the operator/)
  const infoPages = await readFile(resolve('src/pages/public/InfoPages.tsx'), 'utf8')
  assert.match(infoPages, /siteFaq\[language\]/)
})
test('staging builds publish no FAQPage data', async () => {
  const { pages } = await render('https://vip-transfer-dalaman-test.onrender.com')
  for (const path of ['faq', 'routes/fethiye']) assert.doesNotMatch(pages.get(path), /application\/ld\+json/)
})

test('declares one stable square search favicon and keeps small browser fallback sizes', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8')
  const iconTags = [...html.matchAll(/<link\b[^>]*\brel="(?:shortcut )?icon"[^>]*>/gi)].map(([tag]) => tag)
  assert.deepEqual(iconTags, ['<link rel="icon" type="image/png" sizes="1024x1024" href="/favicon.png" />'])

  const png = await readFile(new URL('../public/favicon.png', import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1024)
  assert.equal(png.readUInt32BE(20), 1024)

  const ico = await readFile(new URL('../public/favicon.ico', import.meta.url))
  assert.equal(ico.readUInt16LE(2), 1)
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, index) => {
    const offset = 6 + 16 * index
    const start = ico.readUInt32LE(offset + 12)
    const length = ico.readUInt32LE(offset + 8)
    const layer = ico.subarray(start, start + length)
    assert.equal(layer.length, length)
    assert.equal(layer.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(layer.readUInt32BE(16), ico.readUInt8(offset))
    assert.equal(layer.readUInt32BE(20), ico.readUInt8(offset + 1))
    return [ico.readUInt8(offset), ico.readUInt8(offset + 1)]
  })
  for (const size of [16, 24, 32, 48, 64]) assert.ok(sizes.some(([width, height]) => width === size && height === size))
})

test('Kaş uses the exact Kas booking key and Kalkan has a separate route', async () => {
  const { pages } = await render('https://dalamanway.com')
  assert.match(pages.get('routes/kas'), /href="\/booking\?destination=Kas"/)
  assert.match(pages.get('routes/kas'), /135–165 minutes/)
  assert.match(pages.get('routes/kas'), /Çukurbağ/)
  assert.match(pages.get('routes/kalkan'), /href="\/booking\?destination=Kalkan"/)
  for (const prefix of ['', 'de/', 'ru/']) {
    for (const [source, target] of [['kalkan', 'kas'], ['kas', 'kalkan']]) {
      assert.ok(pages.get(prefix + 'routes/' + source).includes('href="/' + prefix + 'routes/' + target + '"'))
    }
  }
  for (const [target, source] of [['faq', 'services'], ['reviews', 'services'], ['services', 'faq'], ['booking-policy', 'faq'], ['partners', 'contact']]) {
    for (const path of ['', source]) assert.ok(pages.get(path).includes('href="/' + target + '"'), path + ' → ' + target)
  }
})

test('the client retains indexable metadata on every English and translated route, including Kalkan', async () => {
  const { default: ts } = await import('typescript')
  const locales = await import('../src/shared/localization/route-locales.ts')
  const { publicSite } = await import('../src/shared/seo/publicSite.ts')
  const source = await readFile('src/shared/seo/config.ts', 'utf8')
  const js = ts.transpileModule(source.replaceAll('import.meta.env', 'env'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023 },
  }).outputText
  const mocks = { '../localization/turkishPages': await import('../src/shared/localization/turkishPages.ts'), './publicSite': { publicSite }, '../localization/route-locales': locales, '../../content/guides': { travelGuides: [] } }
  for (const origin of ['https://dalamanway.com', 'https://dw-test-web-test.up.railway.app']) {
    const seo = {}
    new Function('require', 'exports', 'env', js)(key => mocks[key], seo, { VITE_PUBLIC_SITE_URL: origin })
    const { pages } = await render(origin)
    const home = pages.get('')
    const about = seo.getSeoPage('/about')
    assert.ok(pages.get('about').includes('<title>' + about.title + '</title>'))
    assert.ok(pages.get('about').includes('name="description" content="' + about.description + '"'))
    assert.equal(seo.seoConfig.brandName, 'DalamanWay')
    assert.equal(seo.getSeoPage('/tr/about').indexable, true)
    const { title, description } = seo.getSeoPage('/')
    assert.match(title, /DalamanWay/)
    assert.ok(home.includes(`<title>${title}</title>`))
    assert.ok(home.includes(`<meta name="description" content="${description}"`))
    assert.ok(home.includes(`<meta property="og:title" content="${title}"`))
    assert.ok(home.includes(`<meta property="og:description" content="${description}"`))
    for (const slug of Object.keys(locales.localizedRouteCopy)) {
      for (const language of locales.routeLanguages) {
        const path = locales.routeLanguagePath(slug, language)
        assert.notEqual(seo.getSeoPage(path).indexable, false, path)
        assert.equal(seo.getCanonicalUrl(path), origin === 'https://dalamanway.com' ? origin + path : null, path)
      }
    }
    assert.equal(seo.getSeoPage('/routes/unknown-destination').indexable, false)
  }
})

test('production JSON-LD belongs to the page that declares it', async () => {
  const { pages } = await render('https://dalamanway.com')
  for (const path of ['', 'routes/marmaris', 'de/routes/marmaris', 'routes/kas', 'faq', 'guides/dalaman-airport-to-marmaris']) {
    const html = pages.get(path)
    const owners = [...html.matchAll(/<script type="application\/ld\+json" data-prerender-path="([^"]+)">/g)]
    assert.ok(owners.length > 0, path)
    assert.ok(owners.every(match => match[1] === '/' + path), path)
  }
})

test('contact details and existing transfer terms are available before JavaScript runs', async () => {
  for (const [site, email] of [['https://dalamanway.com', 'help+uk@example.com'], ['', '']]) {
    const { pages, turkishSupport } = await render(site, email)
    const address = email || 'dalamanway.booking@gmail.com'
    for (const path of ['', 'contact', 'booking-policy']) {
      const html = pages.get(path)
      assert.ok(html.includes(`<a href="mailto:${address}">${address}</a>`), path)
      if (path !== '') assert.ok(html.includes('href="/booking/lookup"'), path)
    }
    const organisation = structuredData(pages.get('')).find(item => item['@type'] === 'Organization')
    if (site) {
      assert.deepEqual(organisation.contactPoint, {
        '@type': 'ContactPoint', contactType: 'customer service', email: address,
      })
    } else {
      assert.equal(organisation, undefined)
    }
    for (const path of ['tr/contact', 'tr/booking-policy']) {
      const html = turkishSupport.get(path)
      assert.ok(html.includes(`<a href="mailto:${address}">${address}</a>`), path)
      assert.ok(html.includes('href="/tr/booking/lookup"'), path)
      if (!site) assert.match(html, /noindex,nofollow/)
    }
    assert.match(turkishSupport.get('tr/booking-policy'), /24 saat/)
    assert.match(turkishSupport.get('tr/booking-policy'), /nakit/i)
    assert.match(turkishSupport.get('tr/booking/lookup'), /noindex,nofollow/)
    assert.ok(pages.get('contact').includes('href="/booking-policy"'))
    const terms = pages.get('booking-policy')
    assert.match(terms, /No online payment. Pay the driver in cash/)
    assert.match(terms, /at least 24 hours before the affected pickup/)
    assert.match(terms, /less than 24 hours away/)
    assert.match(terms, /remains unchanged until our team confirms/)
  }
})

test('first HTML shows the correct fare condition on each localised route and English pricing pages', async () => {
  const { paymentCopy } = await import('../src/shared/localization/paymentCopy.ts')
  const { pages, turkishPages } = await render('https://dalamanway.com')
  for (const [path, html] of [...pages, ...turkishPages]) {
    if (!path.includes('routes/') && !['', 'routes', 'booking-policy', 'faq'].includes(path)) continue
    const language = html.match(/<html lang="([a-z]+)"/)[1]
    assert.equal(textOf(html).split(paymentCopy[language].fixedFare).length, 2, path)
  }
})

test('one website and organisation connect the visible profiles, routes, guides and both about pages', async () => {
  const origin = 'https://dalamanway.com'
  const { pages, turkishSupport } = await render(origin)
  const links = [
    'https://facebook.com/1589531010915307',
    'https://tiktok.com/@dalamanway',
    'https://www.trustpilot.com/review/dalamanway.com',
  ]
  const home = pages.get('')
  const entries = structuredData(home)
  assert.deepEqual(entries.map(row => row['@type']), ['Organization', 'WebSite'])
  const [brand, web] = entries
  assert.equal(brand['@id'], origin + '/#organization')
  assert.deepEqual(brand.sameAs, links)
  assert.equal(web.name, 'DalamanWay')
  assert.equal(web.url, origin + '/')
  assert.equal(web.publisher['@id'], brand['@id'])
  assert.equal(web['@id'], origin + '/#website')
  assert.match(home, /property="og:site_name" content="DalamanWay"/)
  assert.doesNotMatch(JSON.stringify(entries), /"(?:address|telephone|founder|aggregateRating|ratingValue|review|taxID|legalName)"/)
  assert.equal(structuredData(pages.get('routes/dalyan'))[0].provider['@id'], brand['@id'])
  assert.equal(structuredData(pages.get('guides/dalaman-airport-to-fethiye'))[0].publisher['@id'], brand['@id'])
  for (const [lang, prefix, html] of [['en', '', pages.get('about')], ['tr', '/tr', turkishSupport.get('tr/about')]]) {
    const [page] = structuredData(html)
    assert.equal(page['@type'], 'AboutPage')
    assert.equal(page.inLanguage, lang)
    assert.equal(page.url, origin + prefix + '/about')
    assert.equal(page.mainEntity['@id'], brand['@id'])
    assert.equal(page.isPartOf['@id'], web['@id'])
    assert.ok(html.includes('rel="canonical" href="' + page.url + '"'))
    assert.ok(html.includes('hreflang="en" href="' + origin + '/about"'))
    assert.ok(html.includes('hreflang="tr" href="' + origin + '/tr/about"'))
    assert.ok(html.includes('href="' + prefix + '/contact"'))
    assert.ok(html.includes('href="mailto:' + brand.contactPoint.email + '"'))
    for (const link of links) {
      assert.ok(html.includes('href="' + link + '"'))
      assert.ok(home.includes('href="' + link + '"'))
    }
  }
  const preview = await render('https://dw-test-web-test.up.railway.app')
  for (const html of [preview.pages.get(''), preview.pages.get('about'), preview.turkishSupport.get('tr/about')]) {
    assert.match(html, /noindex,nofollow/)
    assert.doesNotMatch(html, /application\/ld\+json|rel="canonical"|hreflang=/)
  }
})
