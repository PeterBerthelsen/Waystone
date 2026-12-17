// All sample traces use only the commands available to human players.
import { path, range, seq } from '../core/math.js'
import { record, restore, step, neutral, display } from '../core/runtime.js'
import { template, packs } from '../core/catalog.js'
import { legal, storyRoute, story, matches } from '../packs/table.js'
import { hash, manifest } from '../core/contract.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
export function demo(id) {
  const game = template(id)
  if (
    ['lines', 'tactics', 'empire', 'duel', 'moba', 'sport', 'rts'].includes(id)
  ) {
    game.players = 2
    game.profile = ['lines', 'tactics', 'empire'].includes(id)
      ? 'local'
      : 'couch'
  }
  if (id === 'rts') game.profile = 'room'
  if (id === 'expedition') {
    game.view = '3d'
    game.avatar = 'bramble'
  }
  if (id === 'lines') game.view = '3d'
  return game
}
export function witness(g, trial = 0) {
  const r = record(g),
    s = r.s,
    o = s.opt,
    id = s.id
  const move = (m, k = s.turn) => r.send(k, m)
  const cell = (i, k) => move({ cell: i }, k)
  const act = (n = 0, k) => move({ action: n }, k)
  const axis = (x, y, a = false, b = false, k = 0) => {
    const axis = { x, y, a, b }
    if (hash(s.inputs[k]) !== hash(axis)) move({ axis }, k)
  }
  function walk(dest) {
    for (const j of path(
      s.hero,
      dest,
      (i) => !s.walls[i] && (dest === 63 || i !== 63),
    ) || [])
      cell(j)
  }
  let seed = trial * 185 + 2
  function pick(n) {
    seed = (1664525 * seed + 1013904223) >>> 0
    return Math.floor((seed / 4294967296) * n)
  }
  if (id === 'match3') {
    while (!s.result && s.seq < 200) {
      const [a, b] = trial ? bestSwap(s.board) : legal(s.board)
      cell(a)
      cell(b)
    }
  } else if (id === 'lines') {
    if (g.profile !== 'solo')
      for (let i = 0; i < 16 && !s.result; i++) cell((i % 2) * 8 + (i >> 1))
    else
      for (let i = 0; i < 64 && !s.result; i++) {
        const moves = seq(64).filter((j) => s.board[j] === -1)
        function value(j) {
          const lines = [
            [1, 0],
            [0, 1],
            [1, 1],
            [1, -1],
          ]
          let v = 0
          for (const [dx, dy] of lines)
            for (let q = 0; q < o.line; q++) {
              const a = seq(o.line).map((t) => [
                (j % 8) + dx * (t - q),
                (j >> 3) + dy * (t - q),
              ])
              if (a.some(([x, y]) => x < 0 || x > 7 || y < 0 || y > 7)) continue
              const b = a.map(([x, y]) => s.board[x + 8 * y])
              const mine = b.filter((v) => v === 0).length,
                other = b.filter((v) => v === 1).length
              if (!other) v += mine === o.line - 1 ? 1e8 : 6 ** mine
              if (!mine) v += other === o.line - 1 ? 1e6 : 3 ** other
            }
          return v + pick(5 + trial * 2)
        }
        cell(moves.map((j) => [j, value(j)]).sort((a, b) => b[1] - a[1])[0][0])
      }
  } else if (id === 'quiz') {
    for (let i = 0; i < o.rounds; i++) act(s.correct)
  } else if (id === 'party') {
    for (let i = 0; i < o.rounds; i++) act(s.secret)
  } else if (id === 'cards') {
    if (trial % 2) act(9)
    for (let i = 0; i < o.rounds; i++) {
      const hand = s.hands[0]
      act(trial ? pick(hand.length) : hand.indexOf(Math.max(...hand)))
    }
  } else if (id === 'escape') {
    ;[...s.spots, 15].forEach((i) => cell(i))
    if (s.unlocking) s.order.forEach((i) => act(i))
  } else if (id === 'story') {
    for (const i of storyRoute(g.story || story, s.tier).path) act(i)
  } else if (id === 'push') {
    for (let i = 0; i < o.crates; i++) {
      const start = s.crates[i] + 16
      walk(start)
      for (let j = 1; j <= 5; j++) cell(start - j * 8)
      for (let j = 4; j >= 0; j--) cell(start - j * 8)
    }
  } else if (id === 'rpg' || id === 'rogue') {
    for (
      let room = 0;
      room < (s.game.rooms?.length || 1) && !s.result;
      room++
    ) {
      for (const item of ['spirit', 'key'])
        for (let n = 0; n < 6 && s.board.includes(item); n++)
          walk(s.board.indexOf(item))
      if (id === 'rpg') for (let i = 0; i < 3; i++) act(0)
      walk(63)
    }
    if (id === 'rpg') {
      if (!s.battle) act(1)
      for (let i = 0; i < 9; i++) act(0)
    }
  } else if (id === 'farm') {
    const plots = seq(64)
      .filter((i) => !s.walls[i])
      .slice(0, o.target)
    plots.forEach((i) => cell(i))
    for (let day = 0; day < o.days && !s.result; day++) {
      if (s.round % 3 === 1) act(1)
      else
        plots
          .filter((i) => s.board[i] === 1 || s.board[i] === 2)
          .slice(0, s.capacity || 64)
          .forEach((i) => cell(i))
      act()
      plots.filter((i) => s.board[i] === 3).forEach((i) => cell(i))
    }
  } else if (id === 'factory') {
    let from = 0
    for (const stop of [...(s.stops || []), 63]) {
      for (const i of path(from, stop, (j) => !s.walls[j]))
        if (!s.board[i]) cell(i)
      from = stop
    }
    for (let n = 0; n < o.quota; n++) act()
  } else if (id === 'builder') {
    // Expand along a road after the first pair earns enough to fund the next pair.
    for (let month = 0; month < o.months && !s.result; month++) {
      while (
        s.board.filter((x) => x === 'shop').length <= s.tier &&
        s.cash[0] >= 10
      ) {
        const empty = seq(64).filter(
          (j) =>
            !s.board[j] &&
            !s.walls[j] &&
            s.board.some((v, i) => v === 'road' && range(i, j) === 1),
        )
        if (empty.length < 2) break
        if (
          s.board.filter((x) => x === 'road').length < 1 + 2 * s.tier &&
          s.cash[0] >= 11
        ) {
          act(0)
          cell(empty[0])
          continue
        }
        act(1)
        cell(empty.at(-1))
        act(2)
        cell(empty.at(-2))
      }
      act(3)
    }
  } else if (id === 'survival') {
    for (let i = 0; i < 13 && !s.result; i++) {
      const goal = s.inventory.wood < 3 ? 'tree' : 'fruit'
      const dest = seq(64)
        .filter((j) => s.board[j] === goal)
        .sort((a, b) => range(s.hero, a) - range(s.hero, b))[0]
      if (dest == null) break
      walk(dest)
      if (!s.shelter && s.inventory.wood >= 3) act()
      if (s.shelter && s.inventory.food >= o.days) break
    }
    act()
    for (let i = 0; i < 50 && !s.result; i++) act()
  } else if (id === 'sandbox') {
    s.sites.forEach((j, k) => {
      act(+s.board[j] > s.heights[k] ? 1 : 0)
      for (let n = 0; n < 6 && s.board[j] !== s.heights[k]; n++) cell(j)
    })
  } else if (id === 'tactics') {
    if (g.profile === 'solo') {
      for (let i = 0; i < 55 && !s.result; i++) {
        const moves = []
        for (const u of s.units.filter((u) => u.seat === 0)) {
          for (let j = 0; j < 64; j++) {
            if (u.i === j || s.walls[j]) continue
            const other = s.units.find((x) => x.i === j)
            if (other?.seat === 0) continue
            const p = path(
              u.i,
              j,
              (k) =>
                !s.walls[k] && (!s.units.some((x) => x.i === k) || k === j),
            )
            if (!p || p.length > (other ? 1 : u.stride)) continue
            moves.push({
              from: u.i,
              to: j,
              cost:
                range(j, s.beacon) * 3 +
                (u.i === s.beacon ? 60 : 0) -
                (other ? 14 : 0) +
                pick(2 + trial),
            })
          }
        }
        const m = moves.sort((a, b) => a.cost - b.cost)[0]
        if (!m) break
        cell(m.from)
        cell(m.to)
      }
    } else
      for (const [from, to] of [
        [1, 17],
        [63, 55],
        [17, 19],
        [55, 63],
        [19, 27],
        [63, 55],
        [0, 1],
        [55, 63],
        [1, 0],
        [63, 55],
      ]) {
        cell(from)
        cell(to)
      }
  } else if (id === 'empire') {
    for (let i = 0; i < o.rounds; i++) {
      if (s.cash[0] >= 6) act()
      else {
        const j = s.board.findIndex(
          (x, k) =>
            x === '' &&
            !s.walls[k] &&
            s.board.some(
              (v, i) => v === 0 && range(k, i) <= 1 + Math.min(2, s.tech[0]),
            ),
        )
        if (j < 0) act(1)
        else cell(j)
      }
      if (g.profile !== 'solo') cell(62 - i)
    }
  } else if (id === 'rhythm') {
    for (let j = 0; j < o.beats; j++) {
      step(s, Math.round(((j + 3) * 3600) / o.bpm) - s.tick)
      act(s.chart[j])
    }
    step(s, 100)
  } else if (id === 'defense') {
    for (const i of [11, 21, 42, 44, 46, 35, 12, 38]) {
      cell(i)
      step(s, i === 11 ? 1 : 155)
    }
    step(s, 5000)
  } else if (id === 'rts' || id === 'moba') {
    if (id === 'rts') act(1)
    for (let n = 0; n < 155 && !s.result; n++) {
      if (id === 'rts') act(0, 0)
      else axis(1, 0, true)
      step(s, 60)
    }
  } else if (id === 'platform' || id === 'explore') {
    const p = s.actors[0]
    for (let k = 0; k < 6 && !s.result; k++) {
      if (id === 'explore' && k === 1) {
        axis(0, 0, true)
        step(s)
        axis(0, 0)
        step(s, 35)
      }
      const x = k % 2 ? 1 : 6
      let n = 0
      while (Math.abs(p.x - 3.5) > 0.085 && n++ < 110) {
        axis(Math.sign(3.5 - p.x), 0)
        step(s)
      }
      axis(Math.sign(x - p.x), 0, true)
      step(s, 1)
      axis(Math.sign(x - p.x), 0)
      if (id === 'explore' && k === 4) {
        step(s, 12)
        axis(-1, 0, true)
        step(s)
        axis(-1, 0)
        step(s, 10)
        k++
      }
      step(s, 31)
      axis(0, 0)
      step(s, 10)
    }
  } else if (id === 'runner') {
    for (let t = 0; t < 4200 && !s.result; t++) {
      axis(
        0,
        0,
        s.hurdles.some(
          (h) => h.d - s.actors[0].dist < 1.05 && h.d - s.actors[0].dist > 0.85,
        ),
      )
      step(s)
    }
  } else if (['race', 'flight'].includes(id)) {
    for (let j = 0; j < s.pads.length * (o.laps || 1) && !s.result; j++) {
      const pad = s.pads[j % s.pads.length]
      if (id === 'flight') {
        axis(0, 0, true)
        if (j === 0) axis(0, 0)
        step(s)
        axis(0, 0)
        if (j > 0) step(s, 20)
      }
      cell(Math.round(pad.x) + Math.round(pad.y) * 8)
      let n = 0
      while (!s.result && s.actors[0].progress === j && n++ < 280) step(s)
    }
  } else if (id === 'sport') {
    if (trial === 0 && g.profile !== 'solo') {
      axis(1, 0, true)
      step(s, 7400)
    } else {
      let start = 0,
        last = 0
      for (let t = 0; t < 7400 && !s.result; t++) {
        const total = s.scores[0] + s.scores[1]
        if (total !== last) {
          start = t
          last = total
        }
        const a = s.actors[0],
          b = s.ball
        if (t - start < 12) axis(1, (trial + 1) / 24, false)
        else if (t - start < 42) axis(1, 0, true)
        else axis(Math.sign(b.x - 0.5 - a.x), Math.sign(b.y - a.y), true)
        step(s)
      }
    }
  } else if (id === 'duel') {
    for (let i = 0; i < 500 && !s.result; i++) {
      axis(Math.sign(s.actors[1].x - s.actors[0].x), 0, true)
      step(s, 10)
    }
  } else if (id === 'royale') {
    axis(1, -1, true)
    step(s, 75)
    axis(0, 0, true)
    step(s, 2500)
  } else {
    for (let tick = 0; tick < 5400 && !s.result; tick++) {
      if (
        id === 'world' &&
        (!s.drops.length ||
          (s.scores[0] >= o.target && s.visited.length <= s.tier))
      )
        act()
      const a = s.actors[0]
      const target = s.open
        ? { x: 6.8, y: 0.2 }
        : s.pads.find((x) => !x.on) ||
          s.drops
            .slice()
            .sort(
              (a1, a2) =>
                Math.hypot(a1.x - a.x, a1.y - a.y) -
                Math.hypot(a2.x - a.x, a2.y - a.y),
            )[0]
      if (!target) {
        step(s)
        continue
      }
      axis(
        Math.abs(target.x - a.x) < 0.05 ? 0 : Math.sign(target.x - a.x),
        Math.abs(target.y - a.y) < 0.05 ? 0 : Math.sign(target.y - a.y),
        id !== 'stealth' || trial === 1,
        id === 'stealth' && trial !== 1,
      )
      step(s)
    }
  }
  const saved = r.save()
  restore(JSON.parse(JSON.stringify(saved)))
  return {
    id,
    commands: s.seq,
    result: s.result,
    winner: s.winner,
    scores: s.scores,
    tick: s.tick,
    replay: saved,
  }
}
function bestSwap(board) {
  let best = 0,
    pair
  for (let i = 0; i < 64; i++)
    for (const j of [i + 1, i + 8]) {
      if (j >= 64 || range(i, j) !== 1 || board[i] === board[j]) continue
      const b = board.slice()
      b[i] = board[j]
      b[j] = board[i]
      const score = matches(b).size
      if (score > best) {
        best = score
        pair = [i, j]
      }
    }
  return pair
}
export function solve(g) {
  let result
  const id = g.pack.split('@')[0]
  const limit =
    { lines: 18, cards: 320, sport: 22, tactics: 12, match3: 2, stealth: 2 }[
      id
    ] || 1
  for (let n = 0; n < limit; n++) {
    result = witness(g, n)
    if (result.result && result.winner === 0) break
  }
  return result
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const summary = []
  for (const p of packs) {
    const g = demo(p.id),
      dir = 'dist/traces/' + p.id
    try {
      const { replay, ...row } = witness(g)
      summary.push(row)
      mkdirSync(dir, { recursive: true })
      writeFileSync(dir + '/trace.json', JSON.stringify(replay))
      writeFileSync(dir + '/game.json', JSON.stringify(g, null, 2))
    } catch (e) {
      console.error(p.id, e.message)
      process.exitCode = 1
    }
  }
  console.table(summary)
  writeFileSync('dist/traces/results.json', JSON.stringify(summary, null, 2))
  if (summary.some((x) => !x.result)) process.exitCode = 1
}
