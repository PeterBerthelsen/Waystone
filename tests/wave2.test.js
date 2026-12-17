import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validate, schema } from '../core/contract.js'
import { atLevel } from '../core/campaign.js'
import { template } from '../core/catalog.js'
import { moveWisp } from '../packs/wisp.js'
import { playtest } from '../foundry/wave2/playtest.mjs'
import { inspect } from '../foundry/wave2/inspect.mjs'
import { record } from '../core/runtime.js'

const read = (name) =>
  JSON.parse(
    readFileSync(
      new URL('../foundry/wave2/demo/' + name + '.json', import.meta.url),
    ),
  )
test('wisp commands are bounded and exclusive to the vault', () => {
  const policy = { radius: 3, idle: ['north'], alert: ['flee'] }
  assert(schema('rogue').properties.wisp)
  assert(!schema('farm').properties.wisp)
  assert.throws(() => validate({ ...template('farm'), wisp: policy }))
  for (const bad of [
    { radius: 10 },
    { alert: [] },
    { alert: ['warp'] },
    { idle: Array(7).fill('seek') },
    { code: 'x' },
  ])
    assert.throws(() =>
      validate({ ...template('rogue'), wisp: { ...policy, ...bad } }),
    )
})
test('wisps respect corners, distance, occupancy and walls', () => {
  const wisp = { radius: 3, idle: ['west'], alert: ['seek'] }
  const s = record({ ...template('rogue'), wisp, layout: Array(64).fill(0) }).s
  const u = { i: 8, hp: 1 }
  s.units = [u]
  s.hero = 60
  moveWisp(s, u)
  assert.equal(u.i, 8)
  s.hero = 10
  moveWisp(s, u)
  assert.equal(u.i, 9)
  s.hero = 11
  s.units.push({ i: 10, hp: 1 })
  moveWisp(s, u)
  assert.notEqual(u.i, 10)
  u.i = 9
  s.units.pop()
  s.walls[10] = 2
  moveWisp(s, u)
  assert.notEqual(u.i, 10)
})
test('all generated probes, routes and checks reproduce shipped checksums', () => {
  const g = read('game'),
    plans = read('plans'),
    proofs = read('tests').proofs
  assert.equal(proofs.length, 3)
  assert.equal(plans.test.length, 4)
  for (const [i, p] of proofs.entries()) {
    for (const [j, t] of plans.test.entries()) {
      const current = playtest(atLevel(g, i), t)
      assert.deepEqual(current, p.scenarios[j])
    }
  }
})
test('skinned GLB reproduces the generated head and wing rotations', async () => {
  const bytes = readFileSync(
    new URL('../foundry/wave2/demo/owl.glb', import.meta.url),
  )
  const result = await inspect(bytes, read('plans'))
  assert.equal(result.bones.length, 4)
  assert.deepEqual(
    bytes,
    readFileSync(new URL('../assets/owl.glb', import.meta.url)),
  )
})
