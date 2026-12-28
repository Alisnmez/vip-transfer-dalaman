import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8')
const approved = read('public/favicon.svg')
const paths = svg => svg.match(/<path\b[^>]+>/g)

test('both wordmarks use the same DW artwork as the tab icon', () => {
  assert.equal(paths(approved).length, 3)
  for (const name of ['dalamanway-logo', 'dalamanway-logo-light']) {
    const svg = read('public/' + name + '.svg')
    assert.deepEqual(paths(svg), paths(approved), name)
    assert.match(svg.replace(/<[^>]+>/g, ''), /DalamanWay\s+PRIVATE AIRPORT TRANSFERS/)
  }
})

test('the booking and legacy icon URLs serve the current DW mark', () => {
  for (const name of ['dalamanway-mark', 'vip-transfer-logo']) {
    assert.equal(read('public/' + name + '.svg'), approved, name)
  }
})
