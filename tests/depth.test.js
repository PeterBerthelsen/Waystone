import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer, Vector3 } from 'three'
import { groundLegs, hinge } from '../render/ground.js'
import { template, packs } from '../core/catalog.js'
import { choices, talents } from '../core/talents.js'
import { medals } from '../core/medals.js'
import { validate, hash } from '../core/contract.js'
import { atLevel, arcadeGame } from '../core/campaign.js'
import {
  record,
  restore,
  step,
  project,
  display,
  create,
  command,
} from '../core/runtime.js'
import { solve } from '../tools/verify-packs.js'
import { finishDesign } from '../tools/finish.js'
import { createContent } from '../tools/author.js'
import { travel, enterRegion } from '../packs/world.js'

// Search the actual winning trace for a legal point to spend each charge.
// Some powers target situations that a winning route avoids. Provide separate playable openings for them.
test('Both special moves for every genre are reachable, single-use, replayable and confined to solo play', () => {
  const missed = []
  for (const { id } of packs) {
    const game = { ...atLevel(arcadeGame(id), 2), talent: 'draft' }
    assert.equal(talents[id].length, 2)
    assert.deepEqual(choices(id, game.talent), [0, 1])
    assert.throws(() => validate({ ...game, talent: 'cheat' }))
    assert.throws(() => validate({ ...game, profile: 'room', players: 2 }))
    const run = solve(game)
    for (const k of [0, 1]) {
      let hit = false
      const r = record(game),
        s = r.s
      function attempt() {
        if (s.result) return false
        const before = hash(s)
        if (!r.send(0, { action: 11 + k })) {
          assert.equal(hash(s), before, id + ' invalid charge changed state')
          return false
        }
        assert.equal(s.spent, talents[id][k][0])
        assert.equal(r.send(0, { action: 12 - k }), false)
        step(s, 4)
        assert.equal(medals(s).length, 2)
        assert.ok(display(s))
        assert.deepEqual(restore(JSON.parse(JSON.stringify(r.save()))).s, s)
        return true
      }
      const pre = id === 'push' && k === 0 ? [57, 58, 59, 60, 61, 62, 63] : []
      if (id === 'push' && !k) {
        const col = s.crates[0] % 8
        for (const i of pre.slice(0, col)) r.send(0, { cell: i })
        r.send(0, { cell: s.crates[0] + 8 })
      }
      if (id === 'royale' && k) step(s, 72)
      if (id === 'moba' && k) step(s, 3)
      hit = attempt()
      for (const [tick, seat, c] of run.replay.log) {
        if (hit || s.result) break
        if (tick > s.tick) step(s, tick - s.tick)
        hit = attempt()
        if (!hit) {
          r.send(seat, c)
          hit = attempt()
        }
      }
      if (!hit) missed.push(id + ' / ' + talents[id][k][0])
    }
  }
  assert.deepEqual(missed, [])
})
test('Streamed island masks survive unloading, local rewind and spectator projection', () => {
  const g = template('world'),
    r = record(g),
    s = r.s
  const star = s.drops[0],
    x = Math.round(star.x),
    y = Math.round(star.y)
  r.send(0, { cell: x + 8 * y })
  step(s, 220)
  assert.ok(s.loot[0].length)
  const slots = s.drops.map((d) => d.slot)
  for (let i = 0; i < 12; i++) assert.ok(r.send(0, { action: 0 }))
  for (let i = 0; i < 12; i++) assert.ok(r.send(0, { action: 2 }))
  assert.deepEqual(
    s.drops.map((d) => d.slot),
    slots,
  )
  assert.deepEqual(restore(r.save()).s, s)
  const v = project(s, 0)
  assert.equal(v.zones, undefined)
  assert.equal(v.changes, undefined)
  assert.equal(s.zones.length, 9)
  assert.ok(enterRegion(s, 32, 32))
  assert.equal(travel(s, 1, 0), false)
  assert.equal(s.zones.length, 4)
})
test('Bramble rig meets the ground on a slope and blends without changing simulation', async () => {
  const buf = Uint8Array.from(readFileSync('assets/bramble.glb'))
  const { scene, animations } = await new GLTFLoader().parseAsync(
    buf.buffer,
    '',
  )
  const joints = {}
  scene.traverse((o) => (joints[o.name] = o))
  const mixer = new AnimationMixer(scene)
  const clip = (name) =>
    mixer.clipAction(animations.find((c) => c.name === name))
  const idle = clip('Idle').play(),
    run = clip('Run')
  const sample = (x, z) => 0.12 + 0.08 * z + 0.025 * x
  for (let frame = 0; frame < 60; frame++) {
    if (frame === 12) run.reset().play().crossFadeFrom(idle, 0.21, false)
    mixer.update(1 / 60)
    scene.position.y = 0.12
    const restoreBones = groundLegs(scene, joints, sample)
    for (const leg of ['FrontL', 'FrontR', 'BackL', 'BackR']) {
      const foot = joints['Knee' + leg].localToWorld(
        new Vector3(0, -0.31, 0.018),
      )
      const height = foot.y - sample(foot.x, foot.z)
      assert.ok(
        Number.isFinite(height) &&
          height > -0.03 &&
          height < (frame < 12 ? 0.03 : 0.28),
        leg + ' ' + height,
      )
    }
    restoreBones()
  }
  for (const d of [0, 1, 3])
    assert.ok(Number.isFinite(hinge(d, 0, 0.33, 0.31, 1).hip))
})
test('Ordinary prompt receives stage direction and pinned settings survive every level', async () => {
  const prompts = []
  const g = await createContent(
    'Easy match three with 5 colors and 30 moves called "My Orchard"',
    null,
    async (messages) => {
      prompts.push(messages[0].content)
      return JSON.stringify(
        prompts.length === 1
          ? template('match3')
          : {
              levels: ['April', 'May', 'June'].map((name, i) => ({
                name,
                brief: 'Blossoms drift down.',
                talent: ['second', 'draft', 'first'][i],
              })),
            },
      )
    },
  )
  assert.equal(g.title, 'My Orchard')
  assert.equal(prompts.length, 2)
  assert.equal(g.stages[0].talent, 'second')
  assert.equal(atLevel(g, 2).settings.moves, 30)
  assert.ok(finishDesign(g).reports.every((r) => r.won))
  const impossible = {
    ...template('match3'),
    settings: { colors: 6, target: 5000, moves: 8 },
  }
  const test = finishDesign(impossible, 'seed 42')
  assert.equal(test.reports[0].attempts, 1)
  assert.equal(test.reports[0].won, false)
  assert.deepEqual(test.game, impossible)
})
test('Each edition offers unique stages, legible skill goals and a distinct design hash', () => {
  for (const { id } of packs) {
    const games = [
      arcadeGame(id),
      ...['tour', 'compact'].map((f) =>
        JSON.parse(readFileSync('content/' + f + '/' + id + '.json')),
      ),
    ]
    assert.equal(new Set(games.map(hash)).size, 3)
    for (const g of games) {
      assert.equal(new Set(g.stages.map((l) => l.name)).size, 3)
      assert.equal(new Set(g.stages.map((l) => l.talent)).size, 3)
      for (let j = 0; j < 3; j++)
        assert.ok(
          medals(create(atLevel(g, j))).every(
            ([label]) => typeof label === 'string',
          ),
        )
    }
  }
})
