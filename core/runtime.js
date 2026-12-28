import { spend } from '../packs/talents.js'
import { idOf, packOf } from './catalog.js'
import { integer, hash, validate } from './contract.js'
import { path, seq, fire, finish } from './math.js'
import * as grid from '../packs/grid.js'
import * as table from '../packs/table.js'
import * as action from '../packs/action.js'
import * as platform from '../packs/platform.js'
const engines = { grid, table, action, platform }
const engine = (s) => engines[packOf(s.game).family]
export const neutral = () => ({ x: 0, y: 0, a: false, b: false })
export function create(input, secretSeed) {
  const game = validate(input),
    id = idOf(game)
  if (id === 'legacy') throw Error('Use the compatible trail player')
  const n =
    game.players === 1 && ['cards', 'lines', 'tactics', 'empire'].includes(id)
      ? 2
      : game.players
  const s = {
    game,
    id,
    opt: game.settings,
    r: secretSeed ?? game.seed,
    n,
    tier: game.tier || 0,
    turn: 0,
    tick: 0,
    seq: 0,
    selected: -1,
    hp: seq(n).map(() => 5),
    scores: seq(n).map(() => 0),
    inputs: seq(n).map(neutral),
    counts: seq(n).map(() => ({})),
    spark: 0,
    trace: [],
    walls: game.layout || seq(64).map(() => 0),
    note: '',
    result: '',
    winner: null,
  }
  // Only new solo sessions with free movement or moving platforms need the
  // portable arithmetic. Keep network state and other replay bytes intact.
  if (
    game.profile === 'solo' &&
    ((engine(s) === action && !['race', 'flight', 'defense'].includes(id)) ||
      (engine(s) === platform && id !== 'runner'))
  )
    s.motionV = 2
  engine(s).init(s)
  return s
}
function input(c) {
  return (
    c &&
    typeof c === 'object' &&
    Number.isFinite(c.x) &&
    Math.abs(c.x) <= 1 &&
    Number.isFinite(c.y) &&
    Math.abs(c.y) <= 1 &&
    typeof c.a === 'boolean' &&
    typeof c.b === 'boolean'
  )
}
// A local renderer may collect receipts. They never enter state or the replay.
export function command(s, seat, c, revision = s.seq, receipts) {
  if (
    s.result ||
    !integer(seat, 0, s.game.players - 1) ||
    !c ||
    revision !== s.seq ||
    typeof c !== 'object'
  )
    return false
  if (Array.isArray(c) || Object.keys(c).length !== 1) return false
  if (
    c.axis &&
    Object.keys(c.axis).some((k) => !['x', 'y', 'a', 'b'].includes(k))
  )
    return false
  const p = packOf(s.game)
  if (c.axis !== undefined) {
    if (p.clock !== 'fixed' || !input(c.axis)) return false
    const { x, y, a, b } = c.axis
    s.inputs[seat] = { x, y, a, b }
  } else {
    const cell = integer(c.cell, 0, 63),
      button = integer(c.action, 0, 12)
    if (
      cell === button ||
      !(button && c.action >= 11 && s.game.profile === 'solo'
        ? spend(s, c.action - 11, receipts)
        : engine(s).act(
            s,
            seat,
            cell ? { cell: c.cell } : { action: c.action },
            receipts,
          ))
    )
      return false
    fire(s, seat, 'move')
  }
  s.seq++
  if (s.game.profile === 'solo' && s.turn === 1 && !s.result) {
    let guard = 12
    while (s.turn === 1 && !s.result && guard-- > 0) {
      const moves =
        s.id === 'lines'
          ? [{ cell: table.lineBot(s) }]
          : s.id === 'cards'
            ? [{ action: 0 }]
            : grid.bot(s)
      if (!moves.length || !moves.every((m) => engine(s).act(s, 1, m))) {
        finish(s, 0, 'Opponent has no moves')
        break
      }
    }
  }
  return true
}
export function step(s, count = 1) {
  if (packOf(s.game).clock === 'turn') return
  if (!integer(count, 0, 36000)) throw Error('Invalid tick count')
  for (let i = 0; i < count && !s.result; i++) {
    s.tick++
    s.spark = Math.max(0, s.spark - 1)
    engine(s).update(s)
  }
}
export function project(s, seat) {
  const view = structuredClone(s)
  if (s.id === 'world') {
    delete view.zones
    delete view.changes
  }
  if (s.id === 'quiz') {
    delete view.correct
    delete view.order
  }
  if (packOf(s.game).secret) {
    delete view.r
    delete view.secret
    delete view.ballots
    delete view.correct
    if (s.hands)
      view.hands = s.hands.map((cards, k) => (k === seat ? cards : []))
    if (s.reserve)
      view.reserve = s.reserve.map((v, i) => (i === seat ? v : null))
    if (s.trick) view.trick = {}
  }
  if (s.game.profile === 'room' && s.id === 'tactics') {
    const mine = s.units.filter((x) => x.seat === seat)
    view.units = s.units.filter((u) =>
      mine.some(
        (a) =>
          Math.abs((a.i % 8) - (u.i % 8)) + Math.abs((a.i >> 3) - (u.i >> 3)) <=
          4,
      ),
    )
    if (s.turn !== seat) view.selected = -1
  }
  if (s.game.profile === 'room' && s.id === 'moba') {
    const mine = [
      s.actors[seat],
      ...s.mobs.filter((x) => x.team === seat),
    ].filter(Boolean)
    const seen = (u) => mine.some((x) => Math.hypot(x.x - u.x, x.y - u.y) < 3.3)
    view.actors = view.actors.map((u, i) =>
      seen(u) ? u : { hidden: true, x: -999, y: -999 },
    )
    view.mobs = view.mobs.filter(seen)
    delete view.target
    view.inputs = []
    view.funds = view.funds.map((n, i) => (i === seat ? n : 0))
  }
  return view
}
export function display(s, seat = 0) {
  const v = engine(s).display(s, seat)
  // A text panel replaces the board. Keep a revealed square in view.
  if (s.tip && s.id === 'escape') v.info = s.tip
  else if (s.tip) v.text = [v.text, s.tip].filter(Boolean).join(' · ')
  return v
}
export function record(g, replay) {
  const s = create(g),
    log = []
  // Old files have no motion version. Use their original math throughout,
  // including after resuming a save or seeking through a replay.
  if (replay && replay.motionV !== s.motionV) {
    if (replay.motionV !== undefined)
      throw Error('Unsupported replay motion version')
    delete s.motionV
  }
  return {
    s,
    log,
    send(k, c, receipts) {
      if (!command(s, k, c, s.seq, receipts)) return false
      log.push([s.tick, k, structuredClone(c)])
      return true
    },
    save() {
      return {
        v: 1,
        ...(s.motionV && { motionV: s.motionV }),
        game: g,
        tick: s.tick,
        log: structuredClone(log),
        checksum: hash(s),
      }
    },
  }
}
export function restore(r) {
  if (
    !r ||
    r.v !== 1 ||
    !Array.isArray(r.log) ||
    r.log.length > 50000 ||
    !integer(r.tick, 0, 216000)
  )
    throw Error('Unsupported or corrupt replay')
  const session = record(r.game, r)
  function advance(t) {
    if (!integer(t, session.s.tick, r.tick)) throw Error('Bad replay clock')
    let left = t - session.s.tick
    while (left > 0) {
      step(session.s, Math.min(36000, left))
      left -= 36000
    }
  }
  for (const [tick, k, c] of r.log) {
    advance(tick)
    if (!session.send(k, c)) throw Error('Illegal replay move')
  }
  advance(r.tick)
  if (session.s.tick !== r.tick || r.checksum !== hash(session.s))
    throw Error('Replay checksum mismatch')
  return session
}
export function probeGame(g) {
  const r = record(g),
    s = r.s
  if (s.id === 'match3') {
    for (let i = 0; i < s.opt.moves && !s.result; i++) {
      const move = table.legal(s.board)
      if (!move) return { status: 'failed', reason: 'No legal swap' }
      for (const cell of move) r.send(0, { cell })
    }
  } else if (s.id === 'story') {
    let i = 0
    for (const action of table.storyRoute(g.story || table.story, s.tier).path)
      r.send(0, { action })
  } else if (s.id === 'quiz')
    while (!s.result) r.send(s.turn, { action: s.correct })
  else if (s.id === 'push') {
    let row = 56
    for (let n = 0; n < s.opt.crates; n++) {
      const col = 2 + n * 2
      while (row < 56 + col) {
        row++
        r.send(0, { cell: row })
      }
      for (let j = 0; j < 5; j++) {
        row -= 8
        r.send(0, { cell: row })
      }
      for (let j = 0; j < 5; j++) {
        row += 8
        r.send(0, { cell: row })
      }
    }
  } else if (s.id === 'rogue' || s.id === 'rpg') {
    for (let j = 0; j < (g.rooms?.length || 1) && !s.result; j++)
      for (const goal of [
        'key',
        ...s.board.filter((x) => x === 'spirit'),
        'gate',
      ]) {
        const dest = s.board.indexOf(goal)
        if (dest < 0) continue
        for (const cell of path(
          s.hero,
          dest,
          (j) => !s.walls[j] && (dest === 63 || j !== 63),
        ) || [])
          r.send(0, { cell })
      }
    if (s.id === 'rpg') {
      r.send(0, { action: 1 })
      for (let i = 0; i < 5; i++) r.send(0, { action: 0 })
    }
  } else if (s.id === 'cards')
    while (!s.result && s.seq < 40) r.send(s.turn, { action: 0 })
  else if (s.id === 'lines' && g.players === 2)
    for (let i = 0; i < 12 && !s.result; i++)
      r.send(s.turn, { cell: (i % 2) * 8 + Math.floor(i / 2) })
  else return { status: 'manual', reason: 'Ready for a manual playtest' }
  restore(r.save())
  return s.result && s.winner !== null
    ? { status: 'passed', reason: 'Replayed ' + s.seq + ' commands' }
    : { status: 'manual', reason: 'No winning trace in this probe' }
}
