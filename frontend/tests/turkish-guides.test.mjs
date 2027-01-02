import test from 'node:test'
import assert from 'node:assert/strict'
import { travelGuides } from '../src/content/guides/index.ts'
import { turkishGuides, turkishGuideUi } from '../src/content/guides/turkishGuides.ts'

test('all six existing travel guides have Turkish equivalents', () => {
  assert.equal(travelGuides.length, 6)
  assert.deepEqual(Object.keys(turkishGuides).sort(), travelGuides.map(guide=>guide.path).sort())
})
for (const guide of travelGuides) {
  test(`Turkish guide preserves the content structure and source identity of ${guide.path}`, () => {
    const source = 'translations' in guide ? guide.translations.en : guide
    const tr = turkishGuides[guide.path]
    for (const key of ['category', 'cardDescription', 'title', 'description', 'intro']) {
      assert.ok(tr[key].trim().length > 0, key)
      assert.notEqual(tr[key], source[key], key)
    }
    assert.equal(tr.sections.length, source.sections.length)
    for (const [i, section] of tr.sections.entries()) {
      assert.ok(section.heading.trim())
      for (const key of ['paragraphs','bullets','faqs']) assert.equal(section[key]?.length ?? 0, source.sections[i][key]?.length ?? 0, `section ${i} ${key}`)
      for (const p of [...(section.paragraphs ?? []), ...(section.bullets ?? [])]) assert.ok(p.trim())
      for (const faq of section.faqs ?? []) { assert.ok(faq.question.trim()); assert.ok(faq.answer.trim()) }
    }
    assert.ok(guide.sources.length > 0)
  })
}
test('Turkish guide UI has non-empty native strings', () => {
  assert.ok(Object.values(turkishGuideUi).every(s => typeof s === 'string' && s.trim()))
  assert.equal(turkishGuideUi.guides, 'Seyahat rehberleri')
})
