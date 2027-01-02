import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'

const script = resolve('scripts/prerender-routes.mjs')

for (const [label, domain, indexable] of [
  ['staging', 'https://vip-transfer-dalaman-test.onrender.com', false],
  ['production build only', 'https://dalamanway.com', true],
]) {
  test(`partner direct-link HTML and metadata: ${label}`, async () => {
    const directory = await mkdtemp(join(tmpdir(), 'vip-partner-prerender-'))
    try {
      await mkdir(join(directory, 'dist'))
      await writeFile(join(directory, 'dist/index.html'), '<html lang="en"><head><title>Template</title><meta name="description" content="Template" /><meta name="robots" content="noindex,nofollow" /><script type="module" src="/assets/app.js"></script></head><body><div id="root"></div></body></html>')
      const result = spawnSync(process.execPath, [script], {
        cwd: directory,
        encoding: 'utf8',
        env: { ...process.env, VITE_PUBLIC_SITE_URL: domain },
      })
      assert.equal(result.status, 0, result.stderr)
      const html = await readFile(join(directory, 'dist/partners/index.html'), 'utf8')
      assert.equal(await readFile(join(directory, 'dist/partners.html'), 'utf8'), html)
      assert.match(html, /<title>DalamanWay Partner Programme \| Villa, Hotel & Travel Partners<\/title>/)
      assert.match(html, /data-prerender-fallback/)
      assert.match(html, /A better arrival for your guests/)
      assert.match(html, /<script type="module" src="\/assets\/app\.js"><\/script>/)
      assert.ok(html.includes(`content="${indexable ? 'index,follow' : 'noindex,nofollow'}"`))
      if (indexable) assert.ok(html.includes(`rel="canonical" href="${domain}/partners"`))
      else assert.doesNotMatch(html, /rel="canonical"/)
    } finally {
      await rm(directory, { recursive: true, force: true })
    }
  })
}
