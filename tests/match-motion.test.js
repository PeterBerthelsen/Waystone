import { test } from 'node:test'
import assert from 'node:assert/strict'
import { template } from '../core/catalog.js'
import { record, restore } from '../core/runtime.js'
import { legal } from '../packs/table.js'
import { timeline, motionAt, drops } from '../host/match-motion.js'

const game = (seed) => template('match3', { seed, talent: 'draft' })
test('Match receipts describe each cleared column without changing a replay', () => {
  let cascades = 0
  for (let seed = 0; seed < 80; seed++) {
    const a = record(game(seed)),
      b = record(game(seed))
    const original = a.s.board.slice(),
      pair = legal(a.s.board)
    const receipts = []
    for (const cell of pair) {
      assert(a.send(0, { cell }, receipts))
      assert(b.send(0, { cell }))
    }
    assert.deepEqual(a.s, b.s)
    assert.deepEqual(a.save(), b.save())
    assert.deepEqual(restore(a.save()).s, b.s)
    assert.equal(receipts[0].kind, 'swap')
    assert.deepEqual(receipts[0].old, original)
    assert(receipts[0].valid)
    const waves = receipts.filter((e) => e.kind === 'clear')
    if (waves.length > 1) cascades++
    assert.equal(
      waves.reduce((sum, r) => sum + r.points, 0),
      a.s.scores[0],
    )
    for (const [i, wave] of waves.entries()) {
      if (i) assert.deepEqual(wave.old, waves[i - 1].board)
      assert.equal(wave.points, 10 * (i + 1) * wave.cells.length)
      const origins = drops(wave.cells).map((n, j) => j - 8 * n)
      assert.deepEqual(
        origins.filter((j) => j >= 0).sort((x, y) => x - y),
        original.map((_, j) => j).filter((j) => !wave.cells.includes(j)),
      )
      for (const [j, from] of origins.entries())
        if (from >= 0) assert.equal(wave.board[j], wave.old[from])
    }
    assert.deepEqual(receipts.at(-1).board, a.s.board)
    const plan = timeline(receipts, 0, 5)
    assert.equal(motionAt(plan, 5).kind, 'swap')
    for (const wave of plan.phases.filter((e) => e.kind === 'clear')) {
      const at = (t) => motionAt(plan, wave.start + wave.duration * t)
      assert.deepEqual(at(0.2).cells, wave.cells)
      assert.equal(at(0.4).kind, 'fall')
      assert.equal(at(0.4).score, wave.score)
      assert.equal(at(0.97).score, wave.score + wave.points)
      assert.deepEqual(
        at(0.97).items.map((m) => m.color - 2),
        wave.board,
      )
    }
    assert.equal(motionAt(plan, plan.end), null)
    assert.equal(motionAt(plan, plan.end + 5000), null)
    receipts[0].old.fill(10)
    waves[0].cells.length = 0
    waves.at(-1).board.fill(8)
    assert.deepEqual(a.s, b.s)
  }
  assert(cascades > 0)
})

test('Invalid swaps return both pieces and spend no move', () => {
  const a = record(game(41)),
    before = a.s.board.slice(),
    left = a.s.left
  const receipts = []
  const i = before.findIndex((value, i) => i % 8 < 7 && value === before[i + 1])
  assert(i >= 0)
  a.send(0, { cell: i }, receipts)
  a.send(0, { cell: i + 1 }, receipts)
  assert.deepEqual(a.s.board, before)
  assert.equal(a.s.left, left)
  assert.equal(receipts.length, 1)
  assert.equal(receipts[0].valid, false)
  const plan = timeline(receipts, 0, 0)
  assert.equal(motionAt(plan, plan.end / 2).items[i].x, (i % 8) + 1)
  assert(motionAt(plan, plan.end - 1).items[i].x < (i % 8) + 0.01)
  assert.equal(motionAt(plan, plan.end), null)
})

test('Hints, shuffles and both powers return independent receipts', () => {
  for (const action of [11, 12]) {
    const a = record(game(12))
    const hint = [],
      sweep = []
    assert(a.send(0, { action: 0 }, hint))
    assert.deepEqual(hint, [{ kind: 'hint', cells: legal(a.s.board) }])
    assert(a.send(0, { action }, sweep))
    assert.equal(sweep[0].kind, 'clear')
    if (action === 12) assert.equal(sweep[0].cells.length, 15)
    assert.deepEqual(restore(a.save()).s, a.s)
    assert.equal(a.send(0, { action }, []), false)
  }
  const a = record(game(3)),
    receipts = []
  const old = a.s.board.slice()
  assert(a.send(0, { action: 1 }, receipts))
  assert.deepEqual(receipts, [{ kind: 'mix', old, board: a.s.board }])
})
