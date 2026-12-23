import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ukNationalNumber } from '../src/shared/utils/inputValidation.ts'
import { validateField, validateFields } from '../src/shared/validation/validateField.ts'

test('shared validation accepts valid names and rejects invalid characters', () => {
  assert.equal(validateField('personName', 'Ali Sönmez').valid, true)
  assert.equal(validateField('personName', 'Ali😊').valid, false)
})

test('shared validation checks email and phone formats', () => {
  assert.equal(validateField('email', 'a@example.com').valid, true)
  assert.equal(validateField('email', 'bad').valid, false)
  assert.equal(validateField('phone', '5551234567', { countryCode: '+90' }).valid, true)
  assert.equal(validateField('phone', '4551234567', { countryCode: '+90' }).valid, false)
})

test('shared validation checks integer bounds and booking references', () => {
  assert.equal(validateField('positiveInteger', 0).code, 'below_minimum')
  assert.equal(validateField('nonNegativeInteger', 3, { max: 2 }).code, 'above_maximum')
  assert.equal(validateField('bookingReference', '1042').valid, true)
  assert.equal(validateField('bookingReference', 'bad').valid, false)
})

test('shared validation localizes messages and collects field errors', () => {
  assert.match(validateField('email', 'bad', {}, 'de').message, /E-Mail/)
  const errors = validateFields(
    { name: 'Ali1', email: 'a@example.com' },
    { name: { kind: 'personName' }, email: { kind: 'email' } },
  )
  assert.equal(errors.name?.code, 'invalid_name')
  assert.equal(errors.email, undefined)
})

test('UK bookings accept local, copied international and national phone formats without a duplicate prefix', () => {
  for (const raw of ['07700 900982', '7700900982', '+44 7700 900982', '00447700900982', '447700900982', '+44 (0)7700-900982']) {
    assert.equal(ukNationalNumber(raw), '7700900982', raw)
  }
  assert.equal(ukNationalNumber('020 7946 0999'), '2079460999')
  for (const raw of ['07700', '07700 9009829', '+90 555 123 4567', '0049 12345678', '07700 90098', '+44', '07700x900982']) {
    assert.equal(ukNationalNumber(raw), null, raw)
  }
})
