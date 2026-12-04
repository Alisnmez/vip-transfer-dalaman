import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { routeJourneyContent } from '../src/features/route-price/routeJourney.ts'
import { transferPrices } from '../src/features/booking/pricing.ts'

const source = readFileSync(new URL('../src/pages/public/RoutesPage.tsx', import.meta.url), 'utf8')
const mappings = [...source.matchAll(/\{ name: '([^']+)', slug: '([^']+)' \}/g)].map(([, name, slug]) => ({ name, slug }))

test('featured route cards map exactly to eight existing booking destinations', () => {
  assert.deepEqual(mappings.map(({ name }) => name), [
    'Marmaris(Any Hotel)', 'Fethiye City Center(Any Hotel)', 'Oludeniz(Any Hotel)',
    'Gocek', 'Icmeler(Any Hotel)', 'Dalyan', 'Sarigerme', 'Kalkan',
  ])
  for (const { name, slug } of mappings) {
    assert.ok(transferPrices.some(row => row.destination === name), name)
    for (const language of ['en', 'de', 'ru']) assert.ok(routeJourneyContent(slug, language)?.minutes, slug)
  }
  assert.ok(source.includes('minimums.get(name)'))
  assert.ok(source.includes('routeJourneyContent(slug, language)'))
  assert.ok(!source.includes('destination.toLowerCase().includes(name.toLowerCase())'))
})
