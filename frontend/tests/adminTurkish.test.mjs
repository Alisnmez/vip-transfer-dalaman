import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { adminText, adminTranslations } from '../src/shared/localization/adminTranslations.ts'

test('admin translations preserve all placeholders and leave English labels unchanged', () => {
  const tokens = value => (value.match(/\[\d+\]/g) || []).sort()
  for (const [label, translated] of adminTranslations) {
    assert.ok(translated.trim().length, label)
    assert.deepEqual(tokens(translated), tokens(label), label)
    assert.equal(adminText('en', label), label)
  }
  assert.equal(adminText('tr', 'Admin sign in'), 'Yönetici girişi')
  assert.equal(adminText('tr', 'Route Prices'), 'Güzergâh fiyatları')
  assert.equal(adminText('tr', 'Cancelled'), 'İptal edildi')
  assert.equal(adminText('tr', 'Monday'), 'Pazartesi')
  assert.equal(adminText('tr', 'Partner management'), 'İş ortağı yönetimi')
})

test('interpolated customer and offer data is not retranslated or treated as a formatter', () => {
  assert.equal(adminText('tr', 'Enable [0]', 'Paid $& [0]'), 'Paid $& [0] teklifini etkinleştir')
  assert.equal(adminText('tr', 'Return · [0] → [1]', 'Customer', 'Home'), 'Dönüş · Customer → Home')
  assert.equal(adminText('en', 'Update booking fare from £[0] to £[1]?[2]', '30', '50', ' OK'), 'Update booking fare from £30 to £50? OK')
})

test('all admin page components use localised labels and preserve raw driver and application values', () => {
  const dir = new URL('../src/pages/admin/', import.meta.url)
  for (const file of readdirSync(dir).filter(file => file.endsWith('.tsx'))) {
    const source = readFileSync(new URL(file, dir), 'utf8')
    assert.match(source, /useAdminCopy\(\)/, file)
    for (const [, label] of source.matchAll(/\bt\("([^"]+)"[),]/g)) {
      assert.ok(adminTranslations.has(label), file + ': ' + label)
    }
  }
  const dispatch = readFileSync(new URL('DispatchPanel.tsx', dir), 'utf8')
  const campaigns = readFileSync(new URL('PartnerCampaigns.tsx', dir), 'utf8')
  assert.match(dispatch, /value=\{v\}>\{t\(v\)\}/)
  assert.match(campaigns, /value=\{value\}>\{t\(value\)\}/)
})
