import { test } from 'node:test'
import assert from 'node:assert/strict'
import { matchLocalizedRoute, routeAlternates, routeLanguagePath, localizedRouteCopy } from '../src/shared/localization/route-locales.ts'
import { turkishPath, basePath } from '../src/shared/localization/turkishPreview.ts'
import { turkishPublicPaths, turkishPage, pageAlternates } from '../src/shared/localization/turkishPages.ts'

test('Turkish pages have a stable public address, with private booking steps excluded', () => {
  assert.equal(turkishPublicPaths.length, 18)
  assert.ok(turkishPublicPaths.includes('/about'))
  assert.equal(turkishPath('/about'), '/tr/about')
  assert.equal(turkishPage('/tr/about').heading, 'DalamanWay hakkında')
  for (const path of turkishPublicPaths) {
    const tr = turkishPath(path)
    assert.equal(basePath(tr), path)
    assert.equal(turkishPath(tr), tr)
    assert.equal(turkishPage(tr).indexable, true)
    assert.deepEqual(pageAlternates(tr), pageAlternates(path))
    assert.deepEqual(pageAlternates(tr).map(link => link.path), [path, tr, path])
  }
  for (const path of ['/booking/lookup','/booking/passenger','/booking/confirmation']) {
    assert.equal(turkishPage(turkishPath(path)).indexable, false)
    assert.deepEqual(pageAlternates(path), [])
  }
})
test('all Turkish destination links resolve without an environment gate and retain the English default', () => {
  assert.equal(Object.keys(localizedRouteCopy).length, 9)
  for (const slug of Object.keys(localizedRouteCopy)) {
    const result = matchLocalizedRoute(routeLanguagePath(slug, 'tr'))
    assert.equal(result.language, 'tr')
    assert.match(result.copy.heading, /Dalaman Havalimanı/)
    assert.deepEqual(routeAlternates(slug).map(x => x.language), ['en','de','ru','tr','x-default'])
    assert.equal(routeAlternates(slug).at(-1).path, '/routes/' + slug)
  }
  assert.equal(matchLocalizedRoute('/tr/routes/unknown'), null)
})
