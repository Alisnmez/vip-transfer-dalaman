import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const source = resolve('scripts/generate-seo.mjs')

async function generate(domain) {
  const directory = await mkdtemp(join(tmpdir(), 'vip-seo-'))
  const result = spawnSync(process.execPath, [source], {
    cwd: directory,
    encoding: 'utf8',
    env: { ...process.env, VITE_PUBLIC_SITE_URL: domain },
  })
  assert.equal(result.status, 0, result.stderr)
  const robots = await readFile(join(directory, 'public/robots.txt'), 'utf8')
  const sitemap = await readFile(join(directory, 'public/sitemap.xml'), 'utf8')
  await rm(directory, { recursive: true, force: true })
  return { robots, sitemap }
}

test('staging and missing domain remain blocked', async () => {
  for (const domain of ['', 'https://vip-transfer-dalaman-test.onrender.com', 'https://dw-test-web-test.up.railway.app', 'https://preview.dalamanway.com', 'https://dalamanway.com.example.com']) {
    const { robots, sitemap } = await generate(domain)
    assert.match(robots, /Disallow: \/\s/)
    assert.doesNotMatch(sitemap, /<loc>/)
  }
})

test('production sitemap includes public routes and excludes private booking/admin', async () => {
  const { robots, sitemap } = await generate('https://dalamanway.com/')
  assert.match(robots, /Sitemap: https:\/\/dalamanway.com\/sitemap.xml/)
  assert.ok(sitemap.includes('<loc>https://dalamanway.com/routes/kas</loc>'))
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/routes\/marmaris<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/routes\/fethiye<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/guides<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/guides\/dalaman-airport-to-marmaris<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/guides\/dalaman-airport-to-fethiye<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/guides\/kayakoy-oludeniz-day-plan<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/guides\/dalyan-kaunos-iztuzu<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/faq<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/reviews<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/partners<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/de\/routes\/marmaris<\/loc>/)
  assert.match(sitemap, /<loc>https:\/\/dalamanway.com\/ru\/routes\/gocek<\/loc>/)
  for (const path of ['/booking', '/booking-policy', '/about', '/tr/about']) assert.ok(sitemap.includes('https://dalamanway.com' + path + '</loc>'))
  assert.doesNotMatch(sitemap, /\/booking\/lookup/)
  assert.doesNotMatch(sitemap, /\/(?:admin|booking\/(?:passenger|confirmation))|token|reference/i)
})

test('live SEO audit verifies all public pages and reciprocal language links', { timeout: 540000, skip: process.env.GITHUB_REF !== 'refs/heads/feature/booking-integration' && process.env.DW_RUN_LIVE_SEO_AUDIT !== '1' }, () => {
  const result = spawnSync(process.execPath, [resolve('scripts/audit-live-seo.mjs')], {
    encoding: 'utf8',
    timeout: 520000,
    env: { ...process.env, SEO_AUDIT_ORIGIN: 'https://dalamanway.com' },
  })
  console.log(result.stdout)
  assert.equal(result.status, 0, result.error?.message || result.stderr || result.stdout)
})

test('booking prerender produces correct HTML for production and staging', async () => {
  const script = resolve('scripts/prerender-routes.mjs')
  const { mkdir, writeFile } = await import('node:fs/promises')
  for (const domain of ['https://dalamanway.com', 'https://vip-transfer-dalaman-test.onrender.com']) {
    const directory = await mkdtemp(join(tmpdir(), 'vip-prerender-'))
    try {
      await mkdir(join(directory, 'dist'))
      await writeFile(join(directory, 'dist/index.html'), '<html><head><title>Template</title><meta name="description" content="Template" /><meta name="robots" content="noindex,nofollow" /></head><body><div id="root"></div></body></html>')
      const result = spawnSync(process.execPath, [script], { cwd: directory, encoding: 'utf8', env: { ...process.env, VITE_PUBLIC_SITE_URL: domain } })
      assert.equal(result.status, 0, result.stderr)
      const production = domain === 'https://dalamanway.com'
      for (const path of ['booking', 'booking/lookup', 'booking-policy']) {
        const html = await readFile(join(directory, 'dist', path, 'index.html'), 'utf8')
        assert.equal(await readFile(join(directory, 'dist', path + '.html'), 'utf8'), html)
        // The lookup page is a customer utility page and stays out of search results everywhere.
        const indexable = production && path !== 'booking/lookup'
        assert.ok(html.includes(indexable ? 'content="index,follow"' : 'content="noindex,nofollow"'), path)
        if (indexable) assert.ok(html.includes('href="' + domain + '/' + path + '"'))
        else assert.doesNotMatch(html, /rel="canonical"/)
      }
      assert.match(await readFile(join(directory, 'dist/app-shell.html'), 'utf8'), /content="noindex,nofollow"/)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  }
})

test('Render staging serves distinct booking HTML before JavaScript', { timeout: 90000 }, async () => {
  const origin = 'https://vip-transfer-dalaman-test.onrender.com'
  for (const [path, title] of [
    ['/booking', 'Book a Dalaman Airport Transfer'],
    ['/booking/lookup', 'Manage My Booking'],
    ['/booking-policy', 'Booking and Cancellation Policy'],
  ]) {
    const response = await fetch(origin + path, { signal: AbortSignal.timeout(20000) })
    const html = await response.text()
    assert.equal(response.status, 200, path)
    assert.ok(html.includes('<title>' + title), path + ': incorrect initial HTML title')
    assert.ok(html.includes('data-prerender-fallback'), path + ': missing prerendered content')
    assert.match(html, /<meta name="robots" content="noindex,nofollow"/)
    console.log(path + ': verified staging prerender HTML and noindex')
  }
})
