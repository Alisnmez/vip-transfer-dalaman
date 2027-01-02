import assert from 'node:assert/strict'
import { test } from 'node:test'
import { bookingScheduleLabel, bookingTripLabel } from '../src/features/booking/formatters.ts'

test('Turkish booking calendar labels keep the exact local date and time across midnight', () => {
  for (const [source, expected] of [
    ['2027-01-01T00:05:00', '01.01.2027 00:05'],
    ['2027-12-31 23:59:00.0', '31.12.2027 23:59'],
    ['2028-02-29 12:45', '29.02.2028 12:45'],
    ['Belirtilmedi', 'Belirtilmedi'], ['', ''],
  ]) {
    assert.equal(bookingScheduleLabel(source, 'tr'), expected)
    for (const locale of ['en', 'de', 'ru']) assert.equal(bookingScheduleLabel(source, locale), source)
  }
})

test('Turkish trip labels localise known journey types and do not infer missing values', () => {
  for (const [source, expected] of [
    ['one-way', 'Tek Yön'], ['ONE_WAY', 'Tek Yön'], ['round-trip', 'Gidiş-Dönüş'],
    ['Round Trip', 'Gidiş-Dönüş'], ['unrecognised', 'unrecognised'], [null, null], [undefined, undefined],
  ]) {
    assert.equal(bookingTripLabel(source, 'tr'), expected)
    for (const locale of ['en', 'de', 'ru']) assert.equal(bookingTripLabel(source, locale), source)
  }
})

test('Turkish travel guides use matching source labels and localised review dates', async () => {
  const { travelGuides } = await import('../src/content/guides/index.ts')
  const { turkishGuideDate, turkishGuideSources } = await import('../src/content/guides/turkishGuides.ts')
  for (const guide of travelGuides) {
    for (const { label } of guide.sources) assert.ok(turkishGuideSources[label]?.trim(), label)
    const [day, , year] = guide.reviewed.split(' ')
    const localised = turkishGuideDate(guide.reviewed)
    assert.notEqual(localised, guide.reviewed)
    assert.ok(localised.startsWith(day + ' ') && localised.endsWith(' ' + year))
  }
})
