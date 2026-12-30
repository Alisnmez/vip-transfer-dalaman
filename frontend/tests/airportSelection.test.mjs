import test from 'node:test'
import assert from 'node:assert/strict'
import { requestedAirport, previewHost, previewStops } from '../src/features/booking/airportSelection.ts'
import { initialTransferRoute } from '../src/features/booking/initialTransferRoute.ts'
import { transferPrices } from '../src/features/booking/pricing.ts'
import { destinationLabel } from '../src/shared/localization/destinationLabels.ts'
import { matchesDestination, normalizeDestinationSearch } from '../src/shared/localization/destinationSearch.ts'

const keys = [...new Set(transferPrices.map(row => row.destination))]
const draft = { pickUpLocation: 'Side', dropOffLocation: 'Dalaman Airport' }

test('route searches accept Turkish accents and spacing in all five languages and keep original booking keys', () => {
  for (const language of ['en', 'de', 'ru', 'tr', 'lt']) {
    const find = value => keys.filter(key => matchesDestination(key, destinationLabel(key, language), normalizeDestinationSearch(value, language), language))
    for (const [value, key] of [['Kaş', 'Kas'], ['KALKAN', 'Kalkan'], ['Ölü Deniz', 'Oludeniz(Any Hotel)'], ['ÖLÜDENİZ', 'Oludeniz(Any Hotel)'], ['Ölü-deniz', 'Oludeniz(Any Hotel)'], ['Yalıkavak', 'Yalikavak']]) {
      assert.deepEqual(find(value), [key])
      assert.deepEqual(initialTransferRoute(value, draft), { pickUpLocation: 'Dalaman Airport', dropOffLocation: key })
    }
    assert.equal(find('').length, 59)
    assert.equal(find('Bodrum').length, 14)
    assert.deepEqual(find('Bodrum Gümbet'), ['Gumbet'])
    assert.deepEqual(find('Bodrum Merkez'), [])
  }
})

test('Bodrum alone or its town centre must never inherit a previous quote', () => {
  for (const value of ['Bodrum', 'Bodrum Merkez', 'Bodrum town centre']) {
    assert.deepEqual(initialTransferRoute(value, draft), { pickUpLocation: 'Dalaman Airport', dropOffLocation: '' })
  }
})

test('only absent or explicit Dalaman origins use the current tariff, duplicates fail closed', () => {
  for (const value of ['', '?destination=Kas', '?origin=dlm', '?origin=Dalaman+Airport']) assert.equal(requestedAirport(value), 'DLM')
  for (const value of ['?origin=', '?origin=XYZ', '?origin=DLM&origin=BJV', '?origin=AYT&origin=DLM', '?origin=DLM&origin=DLM']) assert.equal(requestedAirport(value), 'invalid')
  for (const value of ['?origin=ayt&destination=Side', '?origin=Antalya%20Airport']) assert.equal(requestedAirport(value), 'AYT')
  for (const value of ['?origin=BJV&destination=Bitez', '?origin=Milas-Bodrum+Airport']) assert.equal(requestedAirport(value), 'BJV')
})

test('airport previews are TEST only, contain distinct place names and do not add fare rows', () => {
  for (const host of ['dalamanway.com', 'www.dalamanway.com', 'test.up.railway.app']) assert.equal(previewHost(host), false)
  assert.equal(previewHost('dw-test-web-test.up.railway.app'), true)
  for (const stops of Object.values(previewStops)) {
    assert.equal(new Set(stops).size, 6)
    assert.ok(stops.every(stop => typeof stop === 'string'))
  }
  assert.ok(previewStops.AYT.includes('Kaş'))
  assert.ok(previewStops.BJV.includes('Bodrum'))
  assert.equal(keys.includes('Bodrum'), false)
})
