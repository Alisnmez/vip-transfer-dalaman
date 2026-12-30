import test from 'node:test'
import assert from 'node:assert/strict'
import { requestedAirport, regionalRoute, catalogueHost, regionalBookingHost, previewHost, regionalStops } from '../src/features/booking/airportSelection.ts'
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

test('airport catalogues are public and booking previews remain isolated, contain distinct place names and do not alter DLM', () => {
  for (const host of ['dalamanway.com', 'www.dalamanway.com', 'test.up.railway.app']) assert.equal(previewHost(host), false)
  assert.equal(previewHost('dw-test-web-test.up.railway.app'), true)
  for (const host of ['dalamanway.com', 'www.dalamanway.com', 'dw-test-web-test.up.railway.app']) assert.equal(catalogueHost(host), true)
  for (const host of ['dalamanway.com.example.com', 'vip-transfer-dalaman-test.onrender.com', 'test.up.railway.app']) assert.equal(catalogueHost(host), false)
  for (const host of ['dalamanway.com', 'www.dalamanway.com']) assert.equal(regionalBookingHost(host), true)
  for (const host of ['dw-test-web-test.up.railway.app', 'dalamanway.com.example.com', 'other']) assert.equal(regionalBookingHost(host), false)
  for (const stops of Object.values(regionalStops)) {
    assert.equal(new Set(stops).size, 16)
    assert.ok(stops.every(stop => typeof stop === 'string'))
  }
  assert.ok(regionalStops.AYT.includes('Kaş'))
  assert.ok(regionalStops.BJV.includes('Bodrum Town Centre'))
  assert.equal(keys.includes('Bodrum'), false)
})

test('changing airports clears the old draft and keeps directions only for matching endpoints', () => {
  assert.deepEqual(regionalRoute('AYT', null, draft), { pickUpLocation: 'Antalya Airport', dropOffLocation: '' })
  const inbound = { pickUpLocation: 'Side', dropOffLocation: 'Antalya Airport' }
  assert.deepEqual(regionalRoute('AYT', null, inbound), inbound)
  assert.deepEqual(regionalRoute('BJV', 'Side', inbound), { pickUpLocation: 'Milas-Bodrum Airport', dropOffLocation: '' })
  assert.equal(regionalRoute('BJV', 'Bodrum', inbound).dropOffLocation, 'Bodrum Town Centre')
  assert.equal(regionalRoute('AYT', 'Kalkan', inbound).dropOffLocation, 'Kalkan')
})
