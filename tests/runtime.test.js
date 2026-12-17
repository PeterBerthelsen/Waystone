import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { packs, template, dependencyOrder } from '../core/catalog.js'
import { schema, hash, validate, manifest } from '../core/contract.js'
import {
  record,
  step,
  create,
  restore,
  display,
  command,
  project,
} from '../core/runtime.js'
import { matches, legal } from '../packs/table.js'
import {
  sceneGraph,
  gridToScreen,
  screenToGrid,
  prefab,
  importTiled,
  patch,
  animationFrame,
} from '../core/tools.js'
import { demo, witness } from '../tools/verify-packs.js'
import { physics } from '../core/physics.js'
import {
  inventory,
  modifiers,
  timeline,
  rollback,
  zoneCache,
} from '../core/services.js'
import { route, author } from '../tools/author.js'
import { compileHTML } from '../tools/bundle.js'
import Ajv from 'ajv'
const check = new Ajv()
test('37 playable examples reach an end state and restore from portable input traces', () => {
  assert.equal(packs.length, 37)
  for (const p of packs) {
    const g = demo(p.id)
    assert.ok(check.compile(schema(p.id))(g), p.id)
    const result = witness(g)
    assert.ok(result.commands > 0 && result.result, p.id)
    const saved = JSON.parse(JSON.stringify(result.replay))
    const replay = restore(saved)
    assert.equal(result.result, replay.s.result)
    assert.equal(replay.s.winner, result.winner)
    assert.ok(display(replay.s).items)
    assert.throws(() => restore({ ...saved, checksum: 'bad' }))
  }
})
test('pack schema, original designs, dependency checks, gates and bounded rules', () => {
  for (const f of readdirSync('games'))
    assert.match(manifest(JSON.parse(readFileSync('games/' + f))).pack, /v1/)
  assert.throws(() =>
    validate({
      ...template('story'),
      story: [
        { text: 'branch', choices: [['go', 0]] },
        { text: 'end', choices: [] },
      ],
    }),
  )
  for (const id of packs.map((p) => p.id)) {
    assert.throws(() =>
      validate({ ...template(id), settings: { script: 'bad' } }),
    )
    assert.throws(() => validate({ ...template(id), format: 3 }))
  }
  assert.throws(() => dependencyOrder({ a: { requires: ['b'] } }))
  assert.throws(() =>
    dependencyOrder({ a: { requires: ['b'] }, b: { requires: ['a'] } }),
  )
  assert.deepEqual(dependencyOrder({ a: { requires: ['b'] }, b: {} }), [
    'b',
    'a',
  ])
  const initial = create(
    template('quiz', {
      rules: [{ event: 'point', every: 1, effect: 'bonus', amount: 3 }],
    }),
  )
  command(initial, 0, { action: initial.correct })
  assert.equal(initial.scores[0], 4)
  assert.equal(command(initial, 0, { action: initial.correct }, 0), false)
})
test('new pack prompt, capability diagnostics, fixed choices and scoped edits', async () => {
  assert.equal(route('A 2D match-three game').id, 'match3')
  assert.equal(
    route('Create a four player online cave expedition').id,
    'expedition',
  )
  assert.equal(route('Two players in a card game with hidden hands').players, 2)
  assert.throws(() => route('6 players in an online arena'))
  assert.throws(() => route('Volleyball tournament'))
  assert.throws(() => route('online match three'))
  const base = template('lines')
  const edited = await author(
    'Change only the title to Library',
    base,
    async () =>
      JSON.stringify({ ...base, title: 'Library', seed: 1000, theme: 'ember' }),
  )
  assert.deepEqual(edited, { ...base, title: 'Library' })
  const locked = await author(
    'A 3D two player online card game',
    null,
    async () => JSON.stringify(template('cards')),
  )
  assert.deepEqual(
    [locked.players, locked.view, locked.profile],
    [2, '3d', 'room'],
  )
})
test('seeded matches, legal swap and refill across 128 seeds', () => {
  for (let seed = 0; seed < 128; seed++) {
    const s = create(template('match3', { seed }))
    assert.equal(matches(s.board).size, 0)
    for (let i = 0; i < 8 && !s.result; i++) {
      const pair = legal(s.board)
      assert.ok(pair)
      for (const cell of pair) command(s, 0, { cell })
      assert.equal(matches(s.board).size, 0)
    }
  }
})
test('2D and 3D presentations share gameplay, flat bundle omits GLBs and WebGL', async () => {
  const a = demo('lines'),
    b = { ...a, view: '2d' }
  const [spatial, flat] = await Promise.all([compileHTML(a), compileHTML(b)])
  assert.ok(spatial.length > flat.length * 2)
  assert.doesNotMatch(flat, /WebGLRenderer|GLTFLoader|BrambleRig/)
  assert.deepEqual(witness(a).replay.log, witness(b).replay.log)
  const { s } = record(template('cards', { profile: 'room', players: 4 }))
  for (let i = -1; i < 4; i++)
    assert.equal(project(s, i).hands.flat().length, i === -1 ? 0 : 6)
})
test('scene lifecycle, prefab revisions, atlas timing and Tiled map bounds', () => {
  const graph = sceneGraph(
    [
      { id: 'home', exits: ['cave'] },
      { id: 'cave', exits: ['home'], start: { stones: 3 } },
    ],
    'home',
  )
  assert.equal(graph.enter('cave', { gold: 5 }).stones, 3)
  assert.equal(graph.enter('home', {}).gold, 5)
  assert.throws(() => graph.enter('elsewhere', {}))
  const base = template('rpg')
  assert.equal(
    prefab(base, [{ id: 'red', edits: { theme: 'ember' } }])[0].game.theme,
    'ember',
  )
  assert.throws(() => patch(base, { title: 'Changed' }, 'stale'))
  const map = {
    width: 8,
    height: 8,
    orientation: 'orthogonal',
    tilewidth: 16,
    tileheight: 16,
    layers: [
      { name: 'Collision', type: 'tilelayer', data: Array(64).fill(0) },
      { type: 'objectgroup', objects: [{ x: 32, y: 16, name: 'spawn' }] },
    ],
  }
  assert.equal(importTiled(map).objects[0].x, 2)
  map.layers[0].data[2] = 0x80000000
  assert.throws(() => importTiled(map))
  assert.equal(
    animationFrame(
      {
        loop: true,
        frames: [
          { id: 1, ms: 50 },
          { id: 2, ms: 100 },
        ],
      },
      0.2,
    ).id,
    2,
  )
  for (const mode of ['iso', 'hex', 'orthogonal'])
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++)
        assert.deepEqual(
          screenToGrid(...gridToScreen(x, y, mode, 1.5), mode, 1.5),
          [x, y],
        )
})
test('bounded rollback accepts late input, converges and rejects stale packets', () => {
  const g = demo('duel'),
    a = rollback(g),
    b = rollback(g)
  const move = { axis: { x: 1, y: 0, a: true, b: false } }
  a.input(3, 0, move)
  for (let i = 0; i < 40; i++) {
    a.advance()
    b.advance()
  }
  assert.notEqual(a.checksum(), b.checksum())
  b.input(3, 0, move)
  assert.equal(a.checksum(), b.checksum())
  for (let i = 0; i < 100; i++) b.advance()
  assert.throws(() => b.input(1, 0, move))
})
test('transactional crafting, temporary attributes, zone persistence and skippable timeline', () => {
  const bag = inventory(4, { wood: 4 })
  assert.equal(bag.change('bad', { wood: 1 }, { coal: 2 }), false)
  assert.deepEqual(bag.read(), { wood: 4 })
  assert.ok(bag.change('craft', { wood: 2 }, { torch: 1 }))
  assert.equal(bag.change('craft', { wood: 2 }, { torch: 1 }), false)
  const stats = modifiers({ speed: 1 })
  stats.apply({ key: 'haste', stat: 'speed', delta: 2, until: 10 })
  assert.equal(stats.at(5).speed, 3)
  assert.equal(stats.at(10).speed, 1)
  const disk = new Map(),
    world = zoneCache(
      2,
      () => ({ gold: 1 }),
      (k) => disk.get(k),
      (k, v) => disk.set(k, v),
    )
  world.get('A').gold = 0
  world.get('B')
  world.get('C')
  assert.equal(world.size, 2)
  assert.equal(world.get('A').gold, 0)
  const done = []
  const scene = timeline([{ at: 0 }, { at: 1, required: true }], (e) =>
    done.push(e.at),
  )
  scene.skip()
  assert.deepEqual(done, [1])
})
for (const d of [2, 3])
  test('Rapier ' + d + 'D thin collider and snapshot recovery', async () => {
    const p = await physics(d)
    try {
      p.add('ground', { pos: [0, 0, 0], half: [4, 0.05, 4], fixed: true })
      const ball = p.add('ball', { pos: [0, 2, 0], radius: 0.1, ccd: true })
      ball.setLinvel({ x: 0, y: -140, z: 0 }, true)
      const stored = p.checkpoint()
      p.tick(5)
      const v = ball.translation().y
      assert.ok(v > 0.09 && v < 0.18)
      p.restore(stored)
      p.tick(5)
      assert.equal(p.get('ball').translation().y, v)
    } finally {
      p.dispose()
    }
  })

test('Settings written explicitly in a request override copied model defaults', async () => {
  const example = async () => JSON.stringify(template('match3'))
  const g = await author(
    'A match 3 game with six colors and 30 moves',
    null,
    example,
  )
  assert.equal(g.settings.colors, 6)
  assert.equal(g.settings.moves, 30)
  assert.throws(() => route('A match three game with 90 moves'), /moves/)
  assert.throws(() =>
    validate(
      template('quiz', {
        questions: Array(6).fill({
          prompt: 'Animal?',
          answers: ['cat', 'CAT', 'dog', 'fish'],
          correct: 0,
        }),
      }),
    ),
  )
})
test('Generated forests use bounded connected 2D and 3D maps', async () => {
  const forest = () =>
    author('3D roguelike set in a dense pine forest', null, async () =>
      JSON.stringify(template('rogue')),
    )
  const a = await forest()
  assert.equal(a.layout.filter((x) => x === 2).length, 16)
  assert.equal(a.view, '3d')
  assert.deepEqual(a, await forest())
  assert.equal(create(a).walls[63], 0)
})
