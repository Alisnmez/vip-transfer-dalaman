import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import ts from 'typescript'

const pages = ["HomePage","PublicNavbar","BookingLookupPage","BookingPolicyPage","BookingPolicyLinks","InfoPages","RoutesPage","TransferJourneyGuide","HomeReviewStrip","GuestPhotos","ReviewsPage","VehiclePhoto","RouteDetailPage"]
const key = prop => prop.name?.text

for (const page of pages) {
  test(page + ' has complete Turkish copy for its existing locale dictionary', () => {
    const filename = page + '.tsx'
    const source = readFileSync(new URL('../src/pages/public/' + filename, import.meta.url), 'utf8')
    const ast = ts.createSourceFile(filename, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    assert.equal(ast.parseDiagnostics.length, 0)
    const candidates = []
    function visit(node) {
      if (ts.isObjectLiteralExpression(node)) {
        const keys = node.properties.map(key)
        if (['en', 'de', 'ru', 'tr'].every(k => keys.includes(k)) && node.properties.every(prop => prop.initializer && ts.isObjectLiteralExpression(prop.initializer))) candidates.push(node)
      }
      ts.forEachChild(node, visit)
    }
    visit(ast)
    assert.ok(candidates.length, 'Expected multilingual page dictionary')
    const dictionary = candidates[0]
    const locale = lang => dictionary.properties.find(prop => key(prop) === lang).initializer
    assert.ok(ts.isObjectLiteralExpression(locale('tr')))
    const keys = lang => locale(lang).properties.map(key).sort()
    assert.deepEqual(keys('tr'), keys('en'))
    for (const prop of locale('tr').properties) {
      assert.ok(prop.initializer && prop.initializer.getText(ast).length > 2, key(prop))
      assert.doesNotMatch(prop.initializer.getText(ast), /__\w+__/)
    }
    if (page === 'TransferJourneyGuide') {
      const steps = locale('tr').properties.find(p => key(p) === 'steps').initializer.elements
      assert.equal(steps.length, 6)
      assert.ok(steps.every(s => s.elements.length === 2))
    }
  })
}
