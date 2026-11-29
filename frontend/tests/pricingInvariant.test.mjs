import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { findTransferPrice, transferPrices, transferVehicles } from '../src/features/booking/pricing.ts'

const backendPrices = JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json', import.meta.url), 'utf8'))

test('all 531 backend fares and their exact frontend mirror use roundTrip = 2 * oneWay', () => {
  assert.deepEqual(transferPrices, backendPrices)
  assert.equal(transferPrices.length, 531)
  assert.equal(new Set(transferPrices.map(row => `${row.destination}\0${row.vehicleId}`)).size, 531)
  assert.equal(new Set(transferPrices.map(row => row.destination)).size, 59)
  for (const row of transferPrices) {
    const key = `${row.destination} / ${row.vehicleId}`
    assert.ok(Number.isFinite(row.oneWay) && row.oneWay > 0, key)
    assert.equal(row.roundTrip, row.oneWay * 2, key)
    assert.equal(findTransferPrice(row.destination, row.vehicleId, 'one-way'), row.oneWay, key)
    assert.equal(findTransferPrice(row.destination, row.vehicleId, 'round-trip'), row.oneWay * 2, key)
  }
  for (const destination of new Set(transferPrices.map(row => row.destination))) {
    assert.deepEqual(new Set(transferPrices.filter(row => row.destination === destination).map(row => row.vehicleId)),
      new Set(transferVehicles.map(vehicle => vehicle.id)))
  }
})

test('all 531 existing route/vehicle one-way fares remain exactly unchanged', () => {
  // Captured from the current catalog before the double-fare change, not the
  // historical competitor snapshot (which differs from today's one-way fares).
  const oneWaySnapshot = transferPrices.map(({ destination, vehicleId, oneWay }) => ({ destination, vehicleId, oneWay }))
  const digest = createHash('sha256').update(JSON.stringify(oneWaySnapshot)).digest('hex')
  assert.equal(digest, 'bfa161283890b3195dc76d1af065e43c714c4020c7ee2809af24789fecd8fd57')
})

test('catalog regeneration retains all existing one-way prices and cannot revive independent round trips', () => {
  const root = mkdtempSync(join(tmpdir(), 'vip-pricing-catalog-'))
  try {
    for (const relative of ['scripts/pricing/extend-catalogue.py', 'docs/pricing/original-catalogue-2026-11-18.json',
      'docs/pricing/distance-inputs-2026-11-18.json', 'src/main/resources/transfer-prices.json', 'frontend/src/features/booking/pricing.ts']) {
      const target = join(root, relative)
      mkdirSync(join(target, '..'), { recursive: true })
      copyFileSync(new URL('../../' + relative, import.meta.url), target)
    }
    const path = join(root, 'src/main/resources/transfer-prices.json')
    const regenerate = () => execFileSync('python3', [join(root, 'scripts/pricing/extend-catalogue.py')], { encoding: 'utf8' })
    regenerate()
    assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), backendPrices)
    const changed = structuredClone(backendPrices)
    changed[0].oneWay = 60.25
    changed[0].roundTrip = 1
    writeFileSync(path, JSON.stringify(changed))
    regenerate()
    const regenerated = JSON.parse(readFileSync(path, 'utf8'))
    assert.equal(regenerated.length, 531)
    for (let index = 0; index < regenerated.length; index++) {
      assert.equal(regenerated[index].oneWay, changed[index].oneWay)
      assert.equal(regenerated[index].roundTrip, changed[index].oneWay * 2)
    }
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('frontend lookup derives round-trip even if a cached round-trip field is stale or missing', () => {
  const row = transferPrices.find(row => row.destination === 'Marmaris(Any Hotel)' && row.vehicleId === 'vip-minivan')
  const original = { oneWay: row.oneWay, roundTrip: row.roundTrip }
  try {
    row.oneWay = 60.25
    for (const stale of [115.5, 0, undefined, null, NaN]) {
      row.roundTrip = stale
      assert.equal(findTransferPrice(row.destination, row.vehicleId, 'one-way'), 60.25)
      assert.equal(findTransferPrice(row.destination, row.vehicleId, 'round-trip'), 120.5)
    }
  } finally {
    Object.assign(row, original)
  }
})

test('unknown routes or vehicles do not acquire an invented derived fare', () => {
  for (const trip of ['one-way', 'round-trip']) {
    assert.equal(findTransferPrice('Unknown destination', 'vip-minivan', trip), null)
    assert.equal(findTransferPrice('Marmaris(Any Hotel)', 'unknown-vehicle', trip), null)
  }
})
