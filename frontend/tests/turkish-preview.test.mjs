import test from 'node:test'
import assert from 'node:assert/strict'
import { isTurkishPreviewHost } from '../src/shared/localization/turkishPreview.ts'
import { matchLocalizedRoute, routeAlternates, routeLanguagePath, routeLanguages } from '../src/shared/localization/route-locales.ts'

test('Turkish preview activates only on existing Railway TEST or local fixture hosts', () => {
  for (const host of ['dw-test-web-test.up.railway.app','localhost','127.0.0.1']) assert.equal(isTurkishPreviewHost(host), true)
  for (const host of ['dalamanway.com','www.dalamanway.com','vip-transfer-dalaman-test.onrender.com','dw-test-web-test.up.railway.app.attacker.example','']) assert.equal(isTurkishPreviewHost(host), false)
})
test('nine Turkish preview pages resolve without changing existing indexed alternates', () => {
  for (const slug of ['marmaris','fethiye','oludeniz','icmeler','gocek','dalyan','sarigerme','kas','kalkan']) {
    assert.equal(routeLanguagePath(slug,'tr'), '/tr/routes/' + slug)
    assert.equal(matchLocalizedRoute('/tr/routes/' + slug), null)
    const result = matchLocalizedRoute('/tr/routes/' + slug, true)
    assert.equal(result.language,'tr')
    assert.equal(result.slug,slug)
    assert.match(result.copy.heading,/Dalaman Havalimanı/)
    assert.deepEqual(routeAlternates(slug).map(x=>x.language), ['en','de','ru','x-default'])
  }
  assert.deepEqual(routeLanguages,['en','de','ru'])
  assert.equal(matchLocalizedRoute('/tr/routes/unknown'),null)
})
