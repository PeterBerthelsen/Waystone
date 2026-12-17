import { record, restore } from '../../core/runtime.js'
import { path, range } from '../../core/math.js'
import { validate, hash } from '../../core/contract.js'
import { template } from '../../core/catalog.js'
import assert from 'node:assert/strict'

export function vault(plan, wisp, seed = 42, foes = 2) {
  const layout = Array(64).fill(0)
  for (const i of [...plan.north, ...plan.south]) {
    assert(Number.isInteger(i) && i > 0 && i < 63 && !layout[i])
    layout[i] = plan.tile
  }
  const game = template('rogue', {
    view: '3d',
    avatar: 'owl',
    title: 'Pip and the Moon Vault',
    seed,
    layout,
    wisp,
    theme: 'alpine',
  })
  game.settings.foes = foes
  return validate(game)
}

export function playtest(game, plan) {
  const session = record(game),
    s = session.s
  const checks = []
  function input(cell, accept) {
    const before = hash(s)
    assert.equal(
      session.send(0, { cell }),
      accept,
      'Unexpected result for cell ' + cell,
    )
    if (!accept) assert.equal(hash(s), before, 'Invalid command mutated state')
  }
  for (const probe of plan.probe) {
    const bad = { wall: s.walls.findIndex(Boolean), range: 64, skip: 63 }
    assert(Object.hasOwn(bad, probe))
    input(bad[probe], false)
    checks.push(probe)
  }
  for (const action of plan.route) {
    const avoidKey = action === 'locked' || action === 'fruit'
    const accessible = (i) => !s.walls[i] && !(avoidKey && s.board[i] === 'key')
    const fruit =
      action === 'fruit'
        ? s.board.findIndex(
            (v, i) =>
              v === 'fruit' &&
              path(s.hero, i, (j) => j !== 63 && accessible(j)),
          )
        : null
    const target = {
      start: 0,
      fruit,
      key: s.board.indexOf('key'),
      gate: 63,
      locked: 63,
    }[action]
    assert(
      Number.isInteger(target) && target >= 0,
      'Missing landmark ' + action,
    )
    const steps = path(
      s.hero,
      target,
      (i) => accessible(i) && (i !== 63 || target === 63),
    )
    assert(steps, 'No route to ' + action)
    const food = s.inventory.food
    for (const i of steps) input(i, true)
    if (action === 'locked')
      assert(
        !s.inventory.key &&
          !s.result &&
          s.hero !== 63 &&
          range(s.hero, 63) === 1,
      )
    if (action === 'key') assert(s.inventory.key)
    if (action === 'start') assert.equal(s.hero, 0)
    if (action === 'fruit') assert(s.inventory.food > food && !s.inventory.key)
    if (action === 'gate') assert(s.result && s.winner === 0)
    checks.push(action)
  }
  assert(s.result && s.winner === 0, 'No verified win')
  const replay = session.save()
  for (const action of plan.checks) {
    switch (action) {
      case 'restore':
        assert.deepEqual(restore(JSON.parse(JSON.stringify(replay))).s, s)
        break
      case 'repeat': {
        const run = record(game)
        for (const [, seat, c] of replay.log) assert(run.send(seat, c))
        assert.deepEqual(run.s, s)
        break
      }
      case 'corrupt':
        assert.throws(
          () => restore({ ...replay, checksum: 'broken' }),
          /checksum mismatch/,
        )
        break
      default:
        throw Error('Unknown check')
    }
    checks.push(action)
  }
  assert(checks.includes('restore'))
  return {
    checks,
    commands: s.seq,
    hp: s.hp[0],
    checksum: replay.checksum,
    replay,
  }
}
