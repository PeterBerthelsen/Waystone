import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { template, packs } from '../core/catalog.js'
import { validate, manifest, hash } from '../core/contract.js'
import {
  arcadeGame,
  campaign,
  atLevel,
  progress,
  openLevel,
} from '../core/campaign.js'
import {
  separate,
  assemble,
  reviseLevel,
  rebase,
  checkpoints,
  difference,
  replayReport,
} from '../core/projects.js'
import {
  command,
  step,
  create,
  restore,
  record,
  project,
} from '../core/runtime.js'
import { solve } from '../tools/verify-packs.js'
import { createContent } from '../tools/author.js'
import { predictor } from '../core/prediction.js'
import { rollback } from '../core/services.js'
import { compileHTML } from '../tools/bundle.js'

test('All 333 campaign stages can be cleared with legal solo commands and grant progress once', () => {
  for (const { id } of packs)
    for (const game of [
      arcadeGame(id),
      JSON.parse(readFileSync('content/compact/' + id + '.json')),
      JSON.parse(readFileSync('content/tour/' + id + '.json')),
    ]) {
      let book = {}
      validate(game)
      for (let i = 0; i < 3; i++) {
        assert.equal(openLevel(game, book), i)
        const g = atLevel(game, i),
          r = solve(g)
        assert.equal(r.winner, 0, id + ' stage ' + i)
        const s = restore(JSON.parse(JSON.stringify(r.replay))).s
        book = progress(game, book, i, s)
        assert.deepEqual(progress(game, book, i, s), book)
      }
      assert.equal(openLevel(game, book), -1)
    }
})
test('Qwen regeneration is limited to one named stage and room edits retain all neighbors', async () => {
  const base = arcadeGame('farm')
  const updated = await createContent(
    'Rewrite only stage 2 around autumn',
    base,
    async () =>
      JSON.stringify({
        levels: [{ name: 'Apples', brief: 'The orchard is ready.' }],
      }),
  )
  assert.equal(updated.stages[1].name, 'Apples')
  const expected = structuredClone(base)
  Object.assign(expected.stages[1], {
    name: 'Apples',
    brief: 'The orchard is ready.',
  })
  assert.deepEqual(updated, expected)
  const g = JSON.parse(readFileSync('content/showcase/lanterns.json'))
  const v = await createContent('Regenerate room 3', g)
  assert.equal(v.rooms.length, 6)
  assert.notEqual(v.rooms[2].seed, g.rooms[2].seed)
  v.rooms[2] = g.rooms[2]
  assert.deepEqual(v, g)
})
test('Room traversal and restoration do not duplicate enemies, keys, apples or entry rewards', () => {
  const g = JSON.parse(readFileSync('content/showcase/lanterns.json')),
    r = record(g),
    s = r.s
  const solved = solve(g)
  for (const [, k, c] of solved.replay.log) {
    r.send(k, c)
    if (s.chamber === 1) break
  }
  const score = s.scores[0],
    cleared = structuredClone(s.rooms[0])
  assert.ok(r.send(0, { action: 0 }))
  assert.equal(s.chamber, 0)
  assert.deepEqual(s.board, cleared.board)
  assert.deepEqual(s.units, cleared.units)
  assert.equal(s.inventory.key, true)
  assert.ok(r.send(0, { cell: 63 }))
  assert.equal(s.scores[0], score)
  assert.deepEqual(restore(r.save()).s, s)
  assert.equal(solved.winner, 0)
})
test('Stage files merge disjoint edits, detect conflicting revisions and reject blocked routes', () => {
  const original = campaign(template('rogue'), 6)
  assert.deepEqual(assemble(separate(original)), original)
  const patch = (i, name) => {
    const l = original.stages[i]
    return { id: l.id, base: hash(l), after: { ...l, name } }
  }
  const first = reviseLevel(original, patch(2, 'Third'))
  assert.throws(() => reviseLevel(first, patch(2, 'Changed')), /Conflicting/)
  assert.equal(reviseLevel(first, patch(4, 'Fifth')).stages[4].name, 'Fifth')
  const layout = Array(64).fill(0)
  layout[8] = layout[1] = 1
  assert.throws(
    () =>
      validate({
        ...first,
        stages: first.stages.map((l, i) => (i === 4 ? { ...l, layout } : l)),
      }),
    /level-5/,
  )
  const variant = { pack: original.pack, overrides: { theme: 'orchard' } }
  assert.equal(
    rebase(variant, { ...original, settings: { foes: 6 } }).settings.foes,
    6,
  )
  assert.equal(rebase(variant, original).theme, 'orchard')
})
test('Debug report returns to the right level and identifies the first divergent command', () => {
  const g = arcadeGame('lines'),
    game = atLevel(g, 1)
  const trace = (cell) => {
    const r = record(game)
    r.send(0, { cell })
    return r.save()
  }
  const a = trace(12),
    b = trace(13)
  assert.equal(difference(checkpoints(a), checkpoints(b)).sample, 0)
  const report = { session: a, version: 1, level: 1, design: hash(g) }
  assert.equal(replayReport(g, report).s.board[12], 0)
  assert.throws(() => replayReport(g, { ...report, level: 0 }))
})
test('Live projection excludes distant scouts, rivals, and inactive world zones', () => {
  for (const id of ['moba', 'tactics', 'world']) {
    const s = create(template(id, { profile: 'room', players: 2 })),
      v = project(s, 0)
    if (id === 'moba') {
      assert.equal(v.actors[1].hidden, true)
      assert.equal(v.inputs.length, 0)
    }
    if (id === 'tactics') assert.ok(v.units.every((u) => u.seat === 0))
    if (id === 'world') assert.equal(v.zones, undefined)
  }
})
test('Time expiration, overtime and new sports matches separate outcomes and possession', () => {
  const g = template('sport', { profile: 'couch', players: 2 })
  const s = create(g)
  step(s, 5400)
  assert.equal(s.overtime, true)
  s.ball.x = 6.99
  s.ball.dx = 0.12
  step(s)
  assert.equal(s.winner, 0)
  const r = create(g)
  assert.equal(r.ball.dx, 0)
  assert.equal(r.ball.x, 3.5)
  assert.equal(command(r, 0, { action: 0 }), true)
  assert.equal(command(r, 0, { action: 0 }), false)
  const w = create(template('expedition'))
  w.tick = 5399
  step(w)
  assert.equal(w.winner, null)
})
test('Stealth patrol investigates a sound and resumes patrol after losing the target', () => {
  const s = create(template('stealth'))
  s.foes[0].x = 1
  s.foes[0].y = 6
  command(s, 0, { axis: { x: 0, y: 0, a: true, b: true } })
  step(s)
  assert.equal(s.foes[0].mode, 'investigate')
  command(s, 0, { axis: { x: 1, y: 0, a: false, b: true } })
  step(s, 300)
  assert.equal(s.foes[0].mode, 'patrol')
})
test('Factory backlog is conserved, and crafting does not spend twice', () => {
  const f = create(template('factory')),
    move = (c) => command(f, 0, c)
  for (const i of [1, 2, 3, 4, 5, 6, 7, 15, 23, 31, 39, 47, 55])
    move({ cell: i })
  move({ action: 1 })
  move({ action: 0 })
  move({ action: 0 })
  assert.equal(f.stock, 4)
  move({ action: 1 })
  move({ action: 0 })
  assert.equal(f.stock + f.scores[0], 6)
  const s = create(template('survival'))
  command(s, 0, { cell: 1 })
  command(s, 0, { cell: 2 })
  assert.ok(command(s, 0, { action: 1 }))
  assert.equal(s.inventory.wood, 0)
  assert.equal(command(s, 0, { action: 1 }), false)
})
test('Network smoothing is bounded and late input resimulation matches original play', () => {
  const p = predictor(),
    axis = { x: 1, y: 0, a: true, b: false }
  p.receive({ x: 3, y: 4 }, axis, 0, 100)
  p.sent(1, axis, 120)
  for (let i = 0; i < 60; i++) p.sample(120 + i * 7)
  assert.ok(p.sample(550).x <= 3.48)
  p.receive({ x: 3.5, y: 4 }, axis, 1, 560)
  assert.equal(p.stats().pending, 0)
  const g = template('duel', { profile: 'couch', players: 2 })
  const a = rollback(g),
    b = rollback(g)
  a.input(5, 0, axis)
  for (let t = 0; t < 35; t++) {
    a.advance()
    b.advance()
  }
  b.input(5, 0, axis)
  assert.equal(a.checksum(), b.checksum())
})
test('Each 3D pack declares and bundles only the art it uses', async () => {
  for (const [id, asset] of [
    ['race', 'gull'],
    ['flight', 'courier'],
    ['dungeon', 'moon_gate'],
  ]) {
    const g = arcadeGame(id),
      html = await compileHTML(g)
    assert.ok(manifest(g).assets.includes(asset + '.glb'))
    for (const name of ['courier', 'gull', 'moon_gate', 'bramble']) {
      const sample = readFileSync('assets/' + name + '.glb')
        .toString('base64')
        .slice(200, 340)
      assert.equal(html.includes(sample), name === asset, id + ' ' + name)
    }
  }
})
