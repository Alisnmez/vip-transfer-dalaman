import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readReceiptFromStorages, saveReceiptToStorages, RECEIPT_KEY } from '../src/features/booking/receipt.ts'

function storage() {
  const values = new Map()
  return {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
}

function receipt(reference, savedAt = Date.now()) {
  return { id: 42, reference, savedAt, customerName: 'Test Passenger',
    pickUpLocation: 'Dalaman Airport', dropOffLocation: 'Marmaris', schedule: '2035-06-10 12:00' }
}

test('mixed alphanumeric booking reference survives receipt reload', () => {
  const store = storage()
  const value = receipt('T7K2MA8')
  saveReceiptToStorages(value, [store])
  assert.deepEqual(readReceiptFromStorages([store], value.savedAt), value)
})

test('legacy references remain readable', () => {
  const store = storage()
  const value = receipt('VJXJ756')
  saveReceiptToStorages(value, [store])
  assert.deepEqual(readReceiptFromStorages([store], value.savedAt), value)
})

test('invalid references are rejected and cleared', () => {
  const store = storage()
  saveReceiptToStorages(receipt('INVALID-REF'), [store])
  assert.equal(readReceiptFromStorages([store]), null)
  assert.equal(store.getItem(RECEIPT_KEY), null)
})

test('the server confirmed status survives a receipt reload', () => {
  const store = storage()
  const value = { ...receipt('T7K2MA8'), status: 'CONFIRMED' }
  saveReceiptToStorages(value, [store])
  assert.deepEqual(readReceiptFromStorages([store], value.savedAt), value)
})

test('legacy statusless and pending receipts never acquire a fabricated confirmed status', () => {
  for (const status of [undefined, null, 'PENDING', 'UNKNOWN']) {
    const store = storage()
    const value = { ...receipt('T7K2MA8'), ...(status !== undefined ? { status } : {}) }
    saveReceiptToStorages(value, [store])
    assert.deepEqual(readReceiptFromStorages([store], value.savedAt), value)
    assert.notEqual(readReceiptFromStorages([store], value.savedAt).status, 'CONFIRMED')
  }
})

test('malformed receipt status is rejected rather than shown as confirmed', () => {
  for (const status of [true, 42, {}, []]) {
    const store = storage()
    saveReceiptToStorages({ ...receipt('T7K2MA8'), status }, [store])
    assert.equal(readReceiptFromStorages([store]), null)
    assert.equal(store.getItem(RECEIPT_KEY), null)
  }
})
