import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { catalog, packs, template } from '../core/catalog.js'
import { campaign } from '../core/campaign.js'
import { opening, padLabels } from '../core/opening.js'
import { validate } from '../core/contract.js'
import { constraints } from '../agent/brief.mjs'
import { direct } from '../agent/direct.mjs'
import { artwork, sources, pieceNames } from '../agent/art.mjs'
import { linkedRooms } from '../agent/rooms.mjs'
import { record, restore } from '../core/runtime.js'
import { finishDesign } from '../tools/finish.js'
import { roomPositions, roomStep, roomView } from '../host/room-step.js'
import { display } from '../core/runtime.js'

const brief = (text, low = false) =>
  constraints(text, low, (code, message) => {
    throw Object.assign(Error(message), { code })
  })

test('A quoted title never routes the game, sets a pin or paints its layout', () => {
  for (const label of [
    '“Bramble Basket”',
    "'Bramble Basket'",
    '"Bramble Basket"',
  ]) {
    const p = brief(
      '2D orchard match three called ' + label + ' with pear pieces, seed 0',
    )
    assert.equal(p.named, 'Bramble Basket')
    assert.equal(p.hero, undefined)
    assert.equal(p.seed, 0)
    assert.equal(p.motif, 'fruit')
  }
  const p = brief(
    '3D runner called “Owl’s 2D Farm Seed 8 Four Rooms” through snow with a fox',
  )
  assert.equal(p.id, 'runner')
  assert.equal(p.view, '3d')
  assert.equal(p.theme, 'alpine')
  assert.equal(p.seed, null)
  assert.equal(p.rooms, undefined)
  assert.equal(p.hero, 'fox')
  const x = brief(
    'A match three puzzle called ‘The Owl’s Orchard’ with a tray of cupcakes.',
  )
  assert.equal(x.named, 'The Owl’s Orchard')
  assert.equal(x.theme, null)
  assert.equal(x.motif, 'treats')
  assert.equal(brief('A runner. Call it "Sky Vault".').named, 'Sky Vault')
})

test('The helper understands numbers, units, spelling variants and ranges', () => {
  for (const unit of [
    '65m',
    '65 metres',
    '65-meter',
    '65-metre',
    '65 meters',
    'distance of 65',
  ])
    assert.equal(
      brief('A runner with a ' + unit + ' course').settings.distance,
      65,
    )
  const p = brief(
    'Match-three with six colours 24 moves, target 320, 2 levels, seed 42.',
  )
  assert.deepEqual(p.settings, { colors: 6, moves: 24, target: 320 })
  assert.equal(p.levels, 2)
  assert.equal(p.seed, 42)
  assert.deepEqual(brief('Harvest game with 8 crops over 12 days').settings, {
    target: 8,
    days: 12,
  })
  assert.equal(
    brief('Lay belts between a mine and a mill. Ship 9 ore in a shift.')
      .settings.quota,
    9,
  )
  assert.equal(brief('Rhythm game, 88 bpm, offset -60').settings.offset, -60)
  assert.equal(brief('A farm with three levels', true).view, '2d')
  assert.equal(brief('A runner with a fox named "Bird"', true).view, '3d')
  for (const [id, pack] of Object.entries(catalog)) {
    if (id === 'legacy') continue
    for (const [field, [min, max]] of Object.entries(pack.options)) {
      for (const n of [min, max]) {
        const value = brief(
          'Create a ' + id + ' game. Set ' + field + ' to ' + n + '.',
        ).settings[field]
        assert.equal(value, n, id + ' ' + field)
      }
    }
  }
})

test('Genre names, rooms and numeric settings stay independent', () => {
  for (const name of ['match three', 'match-3', 'match 3']) {
    assert.equal(brief('A 2D ' + name + ' target 250').settings.target, 250)
  }
  assert.equal(brief('3 linked rooms with an owl').id, 'rogue')
  assert.equal(brief('A dungeon with one room').levels, 1)
  const p = brief(
    'A dungeon with three rooms. Give it 2 stages of 3 connected rooms.',
  )
  assert.equal(p.rooms, 3)
  assert.equal(p.levels, 2)
})

test('Contradictory and unsupported requests stop with an actionable error', () => {
  for (const [text, code] of [
    ['A runner in 2D and 3D', 'VIEW'],
    ['A 2D owl roguelike', 'VIEW'],
    ['A match three with 5 colors and 6 colors', 'SETTINGS'],
    ['Swap fruit into rows of three, target -100', 'SETTINGS'],
    ['An endless runner, 66.5 metres', 'SETTINGS'],
    ['Runner with two levels and four stages', 'SETTINGS'],
    ['Runner, 65m and 30m course', 'SETTINGS'],
    ['Runner seed 4 seed 5', 'SEED'],
    ['A puzzle match-three. Set the seed to 999999.', 'SEED'],
    ['A roguelike with 9 connected rooms', 'ROOMS'],
    ['A dungeon with 3.5 connected rooms', 'ROOMS'],
    ['A dungeon with -2 rooms', 'ROOMS'],
    ['A dungeon with three connected rooms and 4 rooms', 'ROOMS'],
    ['A racing game inside a dungeon with three linked rooms', 'ROOMS'],
    ['A racing game with 3 linked rooms', 'ROOMS'],
    ['An online platformer for two players', 'MODE'],
    ['Give me chess with magic pawns', 'UNSUPPORTED'],
    ['A game called “Fire and Ice”', 'GENRE_UNCLEAR'],
    ['Runner called "<script>"', 'TITLE'],
  ])
    assert.throws(() => brief(text), { code }, text)
})

test('A local server can decline structured output without overriding the brief', async (t) => {
  const prompt =
    '2D orchard match-three called “Seed 12” with five colors, seed 0'
  const pins = brief(prompt),
    calls = []
  t.mock.method(globalThis, 'fetch', async (_u, options) => {
    const body = JSON.parse(options.body)
    calls.push(body)
    if (calls.length === 1) return new Response('', { status: 422 })
    const content = JSON.stringify({
      theme: 'lagoon',
      title: 'Ignored',
      motif: 'treats',
      talent: 'second',
      url: 'file:///secret',
    })
    return Response.json({ choices: [{ message: { content } }] })
  })
  const data = await direct(
    { base: 'http://localhost/v1', id: 'local' },
    prompt,
    pins,
    'painted',
    0,
  )
  assert.equal(calls.length, 2)
  assert.deepEqual(calls[0].response_format.json_schema.schema.required, [
    'talent',
    'motif',
  ])
  assert.equal(calls[1].response_format, undefined)
  assert.deepEqual(calls[1].messages, calls[0].messages)
  assert.deepEqual(data, {
    via: 'local',
    attempts: 2,
    warnings: ['HTTP 422'],
    fields: { talent: 'second', motif: 'treats' },
  })
})

test('Every genre offers a first action and a small, self-contained cover', () => {
  assert.equal(packs.length, 37)
  for (const pack of packs) {
    const g = template(pack.id),
      first = opening(g)
    assert(first.action && first.payoff && first.goal, pack.id)
    assert(!JSON.stringify(first).includes('undefined'), pack.id)
    const { media, summary } = artwork(g, 'painted')
    assert(summary.scene)
    assert(media.type.startsWith('data:font/woff2;base64,'))
    for (const f of [media.scene, media.emblem])
      assert(f.startsWith('data:image/webp;base64,'))
    assert(JSON.stringify(media).length < 1600000)
    assert.deepEqual(artwork(g, 'compact'), { summary: { style: 'compact' } })
  }
  assert.deepEqual(padLabels('runner'), ['Jump'])
  for (const name of pieceNames) {
    for (const colors of [4, 5, 6]) {
      const g = template('match3', { settings: { colors } })
      const a = artwork(g, 'painted', name)
      assert.equal(a.summary.motif, name)
      assert.equal(new Set(a.media.pieces).size, colors)
      assert.equal(a.media.tools.length, 4)
    }
  }
  assert.equal(
    artwork(template('match3'), 'painted', '../../nope').summary.motif,
    'gems',
  )
})

test('The complete Fieldwork selection matches its source inventory', () => {
  const folder = 'assets/fieldwork/'
  const index = JSON.parse(readFileSync(folder + 'index.json'))
  assert.deepEqual(index.map((row) => row.file).sort(), sources().sort())
  for (const row of index) {
    const file = readFileSync(folder + row.file)
    assert.equal(file.length, row.bytes)
    assert.equal(createHash('sha256').update(file).digest('hex'), row.sha256)
    assert.equal(
      file.toString('ascii', 0, 4),
      row.file.endsWith('.webp') ? 'RIFF' : 'wOF2',
    )
  }
})

test('Each connected room has a validated board and a replayed exit', () => {
  const pins = brief(
    'A 3D dungeon with an owl, two levels and four connected rooms. Pinetrees, pines, old towers and rocky ground.',
  )
  assert.equal(pins.id, 'rogue')
  assert.equal(pins.levels, 2)
  assert.equal(pins.rooms, 4)
  assert.deepEqual(pins.scenery, ['pines', 'towers', 'boulders'])
  for (const seed of [0, 17, 41, 512, 99999]) {
    const start = campaign(
      template('rogue', { seed, avatar: 'owl', view: '3d' }),
      pins.levels,
    )
    const game = linkedRooms(start, pins)
    assert.deepEqual(linkedRooms(start, pins), game)
    assert.equal(game.seed, seed)
    assert.equal(game.rooms[0].seed, seed)
    assert.equal(new Set(game.rooms.map((room) => room.name)).size, 4)
    assert.equal(
      new Set(game.rooms.map((room) => room.layout.join(''))).size,
      4,
    )
    const reports = []
    finishDesign(game, '', true, (i, r) => reports.push(restore(r).s))
    assert.equal(reports.length, pins.levels)
    for (const s of reports) {
      assert.deepEqual(s.visits, [0, 1, 2, 3])
      assert.equal(s.winner, 0)
    }
    game.rooms[1].layout[63] = 1
    assert.throws(() => validate(game), /Room 2/)
  }
})

test('Visual steps move along the commanded edge and leave the simulation intact', () => {
  const g = template('rogue', { layout: Array(64).fill(0) })
  const session = record(g),
    s = session.s
  const old = roomPositions(s)
  assert(session.send(0, { cell: 8 }))
  const before = structuredClone(s)
  const motion = roomStep(old, s, 0, Math.PI / 2)
  const v = display(s)
  roomView(v, s, motion, motion.end / 2, 0)
  assert.equal(v.items.at(-1).x, 0)
  assert.equal(v.items.at(-1).y, 0.5)
  assert(!v.reach.includes(8))
  assert.deepEqual(s, before)
  assert.deepEqual(restore(session.save()).s, s)
})
