import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { destinationLabel, destinationGroupLabel, turkishDestinationLabels, turkishDestinationGroupLabels } from '../src/shared/localization/destinationLabels.ts'
import { destinationGroups } from '../src/features/booking/destinationGroups.ts'
const rows=JSON.parse(readFileSync(new URL('../../src/main/resources/transfer-prices.json',import.meta.url),'utf8'))
test('all 59 current DLM destination keys have a Turkish display label; original API values stay unchanged',()=>{
  const names=[...new Set(rows.map(row=>row.destination))]
  assert.equal(names.length,59)
  assert.deepEqual([...turkishDestinationLabels.keys()].sort(),[...names,'Dalaman Airport'].sort())
  for(const name of names){ assert.ok(destinationLabel(name,'tr').trim()); for(const locale of ['en','de','ru']) assert.equal(destinationLabel(name,locale),name) }
  assert.equal(destinationLabel('Icmeler(Any Hotel)','tr'),'İçmeler (Herhangi bir otel)')
  assert.equal(destinationLabel('Marmaris(Any Hotel)','tr'),'Marmaris (Herhangi bir otel)')
  assert.equal(destinationLabel('New destination','tr'),'New destination')
})
test('all nine group labels are translated without mutating destination keys',()=>{
  assert.deepEqual([...turkishDestinationGroupLabels.keys()].sort(),destinationGroups.map(g=>g.label).sort())
  for (const group of destinationGroups){assert.notEqual(destinationGroupLabel(group.label,'tr'),group.label);assert.equal(destinationGroupLabel(group.label,'en'),group.label)}
})
