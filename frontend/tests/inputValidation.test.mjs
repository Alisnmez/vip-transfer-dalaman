import assert from 'node:assert/strict'
import { test } from 'node:test'
import { passengerNationalNumber } from '../src/shared/utils/inputValidation.ts'

test('passenger numbers keep short or overlong input invalid and never drop extra characters', () => {
  for (const [code, raw] of [
    ['+44', '+4'], ['+44', '0044'], ['+44', '+4477009009821'], ['+44', '+44+447700900982'],
    ['+44', '07700x900982'], ['+90', '55512345678'], ['+90', '555a1234567'], ['+90', '00447700900982'],
    ['+1', '20255501129'], ['+7', '91234567890'], ['+49', '12345678901234'], ['+49', '+41123456789'],
  ]) {
    assert.equal(passengerNationalNumber(raw, code), null, code + ' / ' + raw)
  }
})

test('passenger numbers return national digits for the selected dialling code', () => {
  for (const [code, raw, expected] of [
    ['+44', '+44 7700 900982', '7700900982'], ['+44', '00447700900982', '7700900982'],
    ['+44', '07700 900982', '7700900982'], ['+90', '0555 123 4567', '5551234567'],
    ['+90', '5551234567', '5551234567'], ['+1', '202-555-0112', '2025550112'],
    ['+7', '8 (912) 345-67-89', '9123456789'], ['+7', '+7 9123456789', '9123456789'],
    ['+49', '1234567890123', '1234567890123'], ['+370', '61234567', '61234567'],
  ]) {
    assert.equal(passengerNationalNumber(raw, code), expected, code + ' / ' + raw)
  }
})
