import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { sample, choices, validate } from '../engine/blueprint.js'
import { start, compile, tick, random } from '../engine/simulation.js'
import { probe } from '../engine/probe.js'
import { parse, generate } from '../tools/model.js'
import { requestedCount } from '../tools/intent.js'

test('model contract accepts fenced JSON and rejects extra behavior, malformed rules and unbounded content', () => {
  assert.deepEqual(
    parse('```json\n' + JSON.stringify(sample) + '\n```'),
    sample,
  )
  for (const edit of [
    { hero: 'dragon' },
    { script: 'hello' },
    { seed: -1 },
    { seed: 1.2 },
    { title: '</script>' },
    { course: ['trail'] },
    { mode: 'survive' },
    { course: Array(17).fill('left') },
    { course: ['left', 'left', 'gap', '?'] },
  ]) {
    assert.throws(() => validate({ ...sample, ...edit }))
  }
})
test('repair feedback catches both syntax and wrong wave count', async () => {
  const answers = [
    'broken',
    JSON.stringify(sample),
    JSON.stringify({ ...sample, course: sample.course.slice(0, 4) }),
  ]
  const game = await generate(
    'A four-section collection game',
    null,
    async (m) => {
      if (answers.length === 1) assert.match(m.at(-1).content, /exactly 4/)
      return answers.shift()
    },
  )
  assert.equal(game.course.length, 4)
  await assert.rejects(
    generate('new game', null, async () => 'null'),
    /3 attempts/,
  )
  assert.equal(requestedCount('add two waves'), undefined)
  assert.throws(() => requestedCount('22 sections'))
})
test('every included trail has a winning input trace', () => {
  for (const file of readdirSync('games')) {
    const l = compile(JSON.parse(readFileSync('games/' + file)))
    if (!l.arena) assert.equal(probe(l).status, 'passed', file)
  }
})
test('200 seeded hard courses finish using real fixed ticks', () => {
  const rng = random(42)
  for (let seed = 0; seed < 200; seed++) {
    const course = Array.from(
      { length: 12 },
      () => choices.course[Math.floor(rng() * choices.course.length)],
    )
    const l = compile({
      ...sample,
      mode: ['collect', 'escape', 'sprint'][seed % 3],
      difficulty: 'hard',
      seed,
      course,
    })
    assert.equal(probe(l).status, 'passed', 'seed ' + seed)
  }
})
test('sprint expires, mist catches, result freezes, collection requires enough shards', () => {
  for (const mode of ['escape', 'sprint']) {
    const s = start(compile({ ...sample, mode }))
    for (let i = 0; i < 3000; i++) tick(s)
    assert.equal(
      s.result,
      mode === 'escape' ? 'The mist caught you' : 'Time ran out',
    )
    const t = s.time
    tick(s, { z: 1 })
    assert.equal(s.time, t)
  }
  const s = start(compile(sample))
  s.z = s.level.length
  tick(s)
  assert.equal(s.result, '')
  s.score = s.level.goal
  tick(s)
  assert.equal(s.result, 'win')
})
test('arena has timed waves, repeatable movement, damage and a final win', () => {
  const l = compile({
    ...sample,
    mode: 'survive',
    course: ['weave', 'boost', 'patrol', 'weave'],
  })
  const a = start(l),
    b = start(l)
  for (let i = 0; i < 1200; i++) {
    const input = { x: Math.sin(i * 0.03), z: Math.cos(i * 0.03) }
    a.inv = b.inv = 1
    tick(a, input)
    tick(b, input)
  }
  assert.deepEqual(a, b)
  assert.equal(a.result, 'win')
  const c = start(l)
  for (let i = 0; i < 1200; i++) tick(c)
  assert.equal(c.result, 'Out of hearts')
})
test('gap recovery, shield charge, double jump and dash cooldown', () => {
  const s = start(
    compile({
      ...sample,
      course: ['gap', 'trail', 'trail', 'trail'],
      ability: 'ward',
    }),
  )
  s.z = 3.99
  tick(s)
  assert.ok(s.z < 3)
  assert.equal(s.health, 3)
  assert.ok(s.wardSpent)
  s.inv = 0
  s.z = 3.99
  tick(s)
  assert.equal(s.health, 2)
  const spring = start(compile({ ...sample, ability: 'spring' }))
  for (let n = 0; n < 3; n++) {
    tick(spring, { jump: true })
    tick(spring)
  }
  assert.equal(spring.jumps, 2)
  const gust = start(compile({ ...sample, ability: 'gust' }))
  tick(gust, { dash: true })
  assert.ok(gust.cool < 0.7)
  const magnet = start(compile({ ...sample, ability: 'magnet' }))
  tick(magnet)
  assert.equal(magnet.score, 1)
})
test('literal hero choices survive example copying and narrow edits cannot overwrite a course', async () => {
  const copy = async () => JSON.stringify(sample)
  const g = await generate('A red panda with a gold scarf', null, copy)
  assert.equal(g.hero, 'panda')
  assert.equal(g.scarf, 'gold')
  const edited = await generate('Change only the scarf to violet', g, copy)
  assert.deepEqual(edited, { ...g, scarf: 'violet' })
})
