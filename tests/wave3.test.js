import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { landscape, itinerary } from '../foundry/wave3/world.js'
import { packs } from '../core/catalog.js'
import { atLevel } from '../core/campaign.js'
import { validate, hash } from '../core/contract.js'
import { restore } from '../core/runtime.js'
import { medals } from '../core/medals.js'
const read = (p) =>
  JSON.parse(
    readFileSync(
      new URL('../foundry/wave3/release/' + p + '.json', import.meta.url),
    ),
  )
const games = read('games')
const plans = read('plans')
test('Atlas covers 37 packs, each with three reproducible clears and a real bonus objective', () => {
  assert.deepEqual(games.map((g) => g.id).sort(), packs.map((g) => g.id).sort())
  for (const g of games) {
    const records = read('proofs/' + g.id)
    assert.equal(records.length, 3)
    validate(g.design)
    for (const [i, proof] of records.entries()) {
      const level = atLevel(g.design, i)
      const round = restore(proof.replay).s
      assert.equal(round.winner, 0)
      assert(round.result)
      const [name, earned] = medals(round)[g.spec.medal]
      assert.equal(name, g.goals[i])
      assert.equal(earned, proof.earned)
      assert.equal(hash(level), hash(proof.replay.game))
    }
  }
})
test('Four procedural regions produce reachable gates across 200 seeds', () => {
  for (const [i, params] of plans.world.entries()) {
    const count = games.filter((g) => g.zone === i).length
    for (let seed = 1; seed <= 50; seed++) {
      const a = landscape(params, seed, count),
        b = landscape(params, seed, count)
      assert.deepEqual(a.nodes, b.nodes)
      assert(!params.river || a.bridges.length > 0)
      for (const node of a.nodes) {
        assert(a.walkable(node.x, node.z))
        const route = itinerary(a, a.nodes[0], node)
        assert(
          route,
          'No path to gate ' + node.id + ' in world ' + i + ' seed ' + seed,
        )
        for (const p of route) assert(Number.isFinite(a.surface(p.x, p.z)))
      }
    }
  }
})
test('Every courier has a complete foot-contact report and all props have geometry', () => {
  const assets = read('assets/measurements')
  for (const a of plans.cast) {
    assert.equal(assets[a.species].bones, 14)
    assert.equal(Object.keys(assets[a.species].clips).length, 6)
    for (const c of Object.values(assets[a.species].clips)) {
      assert(c.planted > 0)
      assert(c.slideMM < 0.5)
      assert(c.minHeightMM >= -1)
    }
  }
  for (const p of plans.prop) assert(assets[p.mesh].triangles > 0)
})
