import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fleetCatalogue } from '../src/features/vehicle-type/fleetCatalogue.ts'

const script = resolve('scripts/optimize-vehicle-images.mjs')
const originals = fleetCatalogue.flatMap(vehicle => [vehicle.exteriorPhoto, vehicle.interiorPhoto]).map(path => path.split('/').pop())
const retainedLegacy = ['sprinter-exterior.webp', 'ultra-vip-vito-exterior.webp']

async function runInventory(files) {
  const directory = await mkdtemp(join(tmpdir(), 'vip-image-optimizer-'))
  try {
    const images = join(directory, 'public/images/vehicles')
    const bin = join(directory, 'bin')
    await mkdir(images, { recursive: true })
    await mkdir(bin)
    await mkdir(join(directory, 'src/features/vehicle-type'), { recursive: true })
    for (const file of files) await writeFile(join(images, file), 'synthetic original photo bytes; never overwrite')
    // Deterministic encoder fixture: no dependency on a machine's image tool installation.
    await writeFile(join(bin, 'cwebp'), '#!/usr/bin/env node\nconst fs = require("node:fs"); const args = process.argv.slice(2); if (args.includes("-version")) { console.log("test encoder"); } else { fs.writeFileSync(args[args.indexOf("-o") + 1], "x"); }\n', { mode: 0o755 })
    const result = spawnSync(process.execPath, [script], {
      cwd: directory,
      encoding: 'utf8',
      env: { ...process.env, PATH: bin + ':' + process.env.PATH },
    })
    for (const file of files) assert.equal(await readFile(join(images, file), 'utf8'), 'synthetic original photo bytes; never overwrite', file)
    const variants = result.status === 0 ? JSON.parse(await readFile(join(directory, 'src/features/vehicle-type/imageVariants.json'), 'utf8')) : null
    return { result, variants }
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}

test('optimizer accepts all 14 catalogue originals and preserves the two known legacy originals', async () => {
  const { result, variants } = await runInventory([...originals, ...retainedLegacy])
  assert.equal(result.status, 0, result.stderr)
  assert.deepEqual(Object.keys(variants).sort(), originals.map(file => '/images/vehicles/' + file).sort())
})

test('optimizer accepts catalogue-only inventory', async () => {
  const { result } = await runInventory(originals)
  assert.equal(result.status, 0, result.stderr)
})

test('optimizer rejects a missing catalogue original even when legacy originals are present', async () => {
  const { result } = await runInventory([...originals.slice(1), ...retainedLegacy])
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Fleet image inventory does not match original photos/)
})

test('optimizer rejects an unknown exterior or interior original', async () => {
  const { result } = await runInventory([...originals, ...retainedLegacy, 'unknown-exterior.webp'])
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /Fleet image inventory does not match original photos/)
})
