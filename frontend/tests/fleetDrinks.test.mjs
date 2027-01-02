import { test } from 'node:test'
import assert from 'node:assert/strict'
import { complimentaryDrinks, fleetCatalogue } from '../src/features/vehicle-type/fleetCatalogue.ts'

const expected = new Map([
  ['Standard Vito', false], ['VIP Vito', true], ['VIP Maybach', true],
  ['Standard Sprinter 1–9', false], ['Standard Sprinter 1–15', false],
  ['VIP Sprinter 1–9', true], ['VIP Sprinter 1–15', true],
])

test('all seven fleet entries follow the same VIP rule on public and admin cards', () => {
  assert.deepEqual(new Set(fleetCatalogue.map(v => v.name)), new Set(expected.keys()))
  for (const vehicle of fleetCatalogue) {
    const included = expected.get(vehicle.name)
    for (const language of ['en', 'de', 'tr', 'lt', 'ru']) {
      const label = complimentaryDrinks(vehicle, language)
      if (included) assert.ok(label?.length, vehicle.name + ' ' + language)
      else assert.equal(label, null)
    }
    assert.deepEqual(vehicle.amenities.filter(label => /water|drink/i.test(label)),
      included ? ['Complimentary water and soft drinks'] : [])
  }
  assert.equal(fleetCatalogue.find(v => v.bookingVehicleId === 'vip-minivan').includesDrinks, false)
})
