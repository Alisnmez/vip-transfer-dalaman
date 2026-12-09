import assert from 'node:assert/strict'
import test from 'node:test'
import { campaignThemePreviewHref, testCampaignTheme } from '../src/components/testCampaignTheme.ts'
import { homeCampaignScenes } from '../src/pages/public/homeCampaignMotifs.ts'

const host = 'vip-transfer-dalaman-test.onrender.com'

test('all 17 home scenes and Gold Line have TEST-only preview links', () => {
  for (const theme of [...Object.keys(homeCampaignScenes), 'GOLD_LINE']) {
    for (const route of ['/', '/vehicles', '/routes']) {
      assert.equal(testCampaignTheme(host, route, '?theme-preview=' + theme), theme)
      assert.equal(campaignThemePreviewHref(route, theme), route + '?theme-preview=' + theme)
    }
  }
})

test('normal campaigns, live-like domains and non-home routes cannot receive the override', () => {
  for (const other of ['dalamanway.com', 'www.dalamanway.com', '127.0.0.1', host + '.example', 'vip-transfer-dalaman.onrender.com']) {
    assert.equal(testCampaignTheme(other, '/', '?theme-preview=XMAS_CLASSIC'), null)
  }
  for (const search of ['', '?theme-preview=', '?theme-preview=MINIMAL', '?theme-preview=XMAS_CLASSIC&theme-preview=HALLOWEEN']) {
    assert.equal(testCampaignTheme(host, '/', search), null)
  }
  for (const isolated of ['/booking', '/routes/marmaris', '/partners', '/admin']) {
    assert.equal(testCampaignTheme(host, isolated, '?theme-preview=XMAS_CLASSIC'), null)
    assert.equal(campaignThemePreviewHref(isolated, 'XMAS_CLASSIC'), isolated)
  }
})
