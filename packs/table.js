import {
  seq,
  rnd,
  shuffle,
  range,
  piece,
  award,
  finish,
  standings,
  next,
} from '../core/math.js'
import { neighbors } from '../core/contract.js'
export const questions = [
  ['Which animal makes a lodge?', 'Beaver', 'Otter', 'Moose', 'Rabbit'],
  ['Which planet is closest to the sun?', 'Mercury', 'Mars', 'Saturn', 'Venus'],
  ['What is a baby fox called?', 'Kit', 'Foal', 'Calf', 'Chick'],
  ['Which tree grows acorns?', 'Oak', 'Pine', 'Palm', 'Cherry'],
  ['Which animal has three hearts?', 'Octopus', 'Wolf', 'Snail', 'Cow'],
  ['What is the largest ocean?', 'Pacific', 'Arctic', 'Atlantic', 'Indian'],
  ['Which of these is a mammal?', 'Dolphin', 'Shark', 'Trout', 'Skate'],
  [
    'Which shape has eight sides?',
    'Octagon',
    'Pentagon',
    'Hexagon',
    'Triangle',
  ],
  ['Which bird is flightless?', 'Penguin', 'Finch', 'Crow', 'Hawk'],
  ['Where do monarchs begin life?', 'Egg', 'Nestling', 'Seed', 'Chrysalis'],
].map(([prompt, ...answers]) => ({ prompt, answers, correct: 0 }))
export const story = [
  {
    text: 'Fog covers the crossing. A bell rings on the empty ferry.',
    choices: [
      ['Board the ferry', 1],
      ['Follow the lights', 2],
    ],
  },
  {
    text: 'A keeper holds out a map with one island missing.',
    choices: [
      ['Draw the island', 3],
      ['Return to shore', 2],
    ],
  },
  {
    text: 'The lanterns lead up a winding cliff. A tiny boat is moored below.',
    choices: [
      ['Climb the cliff', 4],
      ['Take the boat', 1],
      ['Wait for the tide', 5],
    ],
  },
  {
    text: 'The lost island glows into view. A thousand lanterns welcome you home.',
    choices: [],
  },
  {
    text: 'At dawn you light the lighthouse and the ferry sails safely home.',
    choices: [],
  },
  {
    text: 'A silver path rises from the ebbing tide. You walk to the far shore as the last bell falls silent.',
    choices: [],
  },
]
const suits = ['☀', '☽', '♧', '◇'],
  directions = ['North', 'East', 'South', 'West']
export const card = (n) => suits[n % 4] + ' ' + (1 + Math.floor(n / 4))
const swap = (a, i, j) => {
  ;[a[i], a[j]] = [a[j], a[i]]
}
export function matches(a) {
  const out = new Set()
  for (let i = 0; i < 64; i++)
    for (const d of [1, 8]) {
      if ((d === 1 && i % 8 > 5) || i + 2 * d >= 64 || a[i] < 0) continue
      if (a[i] === a[i + d] && a[i] === a[i + 2 * d]) {
        out.add(i)
        out.add(i + d)
        out.add(i + 2 * d)
      }
    }
  return out
}
export function legal(a) {
  for (let i = 0; i < 64; i++)
    for (const j of neighbors(i, 8)) {
      if (j < i || a[i] === a[j]) continue
      swap(a, i, j)
      const found = matches(a).size
      swap(a, i, j)
      if (found) return [i, j]
    }
  return null
}
function refill(s) {
  for (let n = 0; n < 32; n++) {
    s.board = []
    for (let i = 0; i < 64; i++) {
      let v = rnd(s, s.opt.colors)
      while (
        (i % 8 >= 2 && s.board[i - 2] === v && s.board[i - 1] === v) ||
        (i >= 16 && s.board[i - 16] === v && s.board[i - 8] === v)
      )
        v = (v + 1) % s.opt.colors
      s.board.push(v)
    }
    if (legal(s.board)) return
  }
  throw Error('No valid puzzle seed')
}
function match(s, i, receipts) {
  if (s.selected === -1 || range(s.selected, i) !== 1) {
    s.selected = i
    return true
  }
  const a = s.board,
    j = s.selected
  s.selected = -1
  const old = receipts && a.slice()
  swap(a, i, j)
  let group = matches(a)
  receipts?.push({ kind: 'swap', old, a: j, b: i, valid: !!group.size })
  if (!group.size) {
    swap(a, i, j)
    s.note = 'Try another pair'
    return true
  }
  s.left--
  settle(s, group, receipts)
  return true
}
export function sweep(s, k, receipts) {
  const j = s.selected,
    a = s.board
  s.selected = -1
  settle(
    s,
    new Set(
      seq(64).filter((i) =>
        k ? i % 8 === j % 8 || i >> 3 === j >> 3 : a[i] === a[j],
      ),
    ),
    receipts,
  )
}
function settle(s, group, receipts) {
  const a = s.board
  let chain = 0
  const before = s.scores[0]
  while (group.size && chain < 40) {
    if (group.size >= 4) s.shuffles = Math.min(3, s.shuffles + 1)
    s.flash = [...group]
    const old = receipts && a.slice(),
      score = s.scores[0]
    award(s, 0, 10 * group.size * ++chain)
    for (const index of group) a[index] = -1
    for (let x = 0; x < 8; x++) {
      let end = x + 56
      for (let k = end; k >= 0; k -= 8)
        if (a[k] >= 0) {
          a[end] = a[k]
          end -= 8
        }
      for (; end >= 0; end -= 8) a[end] = rnd(s, s.opt.colors)
    }
    receipts?.push({
      kind: 'clear',
      old,
      cells: s.flash.slice(),
      board: a.slice(),
      points: s.scores[0] - score,
      score,
      chain,
    })
    group = matches(a)
  }
  s.longest = Math.max(s.longest || 0, chain)
  s.note =
    '+' +
    (s.scores[0] - before) +
    ' points' +
    (chain > 1 ? ' · ' + chain + '× cascade' : '')
  if (group.size || !legal(a)) {
    refill(s)
    receipts?.push({ kind: 'mix', old: a.slice(), board: s.board.slice() })
    s.note += ' · Reshuffled'
  }
  if (s.scores[0] >= s.opt.target) finish(s, 0)
  else if (!s.left) finish(s, null, 'Out of moves')
  return true
}
function line(a, i) {
  const cells = [i]
  for (const [dx, dy] of [
    [1, 0],
    [0, 1],
    [1, 1],
    [1, -1],
  ]) {
    const run = [i]
    for (const sign of [-1, 1]) {
      let x = (i % 8) + dx * sign,
        y = (i >> 3) + dy * sign
      while (x >= 0 && x < 8 && y >= 0 && y < 8 && a[x + 8 * y] === a[i]) {
        run.push(x + 8 * y)
        x += dx * sign
        y += dy * sign
      }
    }
    if (run.length > cells.length) cells.splice(0, cells.length, ...run)
  }
  return cells
}
export function storyRoute(nodes, tier, from = 0) {
  const endings = nodes
    .map((n, i) => (n.choices.length ? -1 : i))
    .filter((i) => i >= 0)
  const goal = endings[Math.min(tier, endings.length - 1)]
  const queue = new Map([[from, []]])
  for (const [i, path] of queue) {
    if (i === goal) return { goal, path }
    nodes[i].choices.forEach(([, j], k) => {
      if (!queue.has(j)) queue.set(j, [...path, k])
    })
  }
  return { goal, path: null }
}
export function lineBot(s) {
  if (!s.tier && s.seq % 4 === 1) return s.board.findIndex((x) => x === -1)
  let best = -Infinity,
    cell = -1
  for (const i of seq(64))
    if (s.board[i] === -1) {
      s.board[i] = 1
      const a = line(s.board, i).length
      s.board[i] = 0
      const b = line(s.board, i).length
      s.board[i] = -1
      const score =
        (a >= s.opt.line ? 1000 : b >= s.opt.line ? 500 : 0) +
        a * 3 +
        b * 2 -
        range(i, 27) * 0.11
      if (score > best) {
        best = score
        cell = i
      }
    }
  return cell
}
function puzzle(s) {
  const n = s.opt.crates
  s.hero = 56
  s.crates = seq(n).map((i) => 42 + i * 2)
  if (s.tier && !s.game.layout) {
    const cols = shuffle(s, [1, 2, 3, 4, 5, 6])
      .slice(0, n)
      .sort((a, b) => a - b)
    s.crates = cols.map((i) => 40 + i)
    for (const c of seq(5 * s.tier)) {
      const col = rnd(s, 8)
      if (!cols.includes(col)) s.walls[col + 8 * (1 + rnd(s, 5))] = 1
    }
  }
  s.docks = s.crates.map((i) => i - 32)
  s.history = []
  if (
    [
      56,
      ...s.crates,
      ...s.docks,
      ...s.crates.flatMap((i) => [i + 8, i - 8, i - 16, i - 24]),
    ].some((i) => s.walls[i])
  )
    throw Error(
      'Blocked crate route. Keep rows clear above the crates and the last row open.',
    )
}
function playTrick(s, seat, i) {
  const hand = s.hands[seat]
  if (!hand || i < 0 || i >= hand.length || s.trick[seat] != null) return false
  if (seat === 0 && s.crownNext) {
    s.crown = hand[i] % 4
    s.crownNext = false
  }
  if (!seat) delete s.tip
  s.trick[seat] = hand.splice(i, 1)[0]
  if (Object.keys(s.trick).length < s.n) {
    next(s)
    return true
  }
  const power = (v) =>
    Math.floor(v / 4) * 4 + (v % 4) + (v % 4 === s.crown ? 100 : 0)
  const best = seq(s.n).sort((a, b) => power(s.trick[b]) - power(s.trick[a]))[0]
  award(s, best)
  s.note =
    Object.values(s.trick).map(card).join('  ·  ') + '   → P' + (best + 1)
  s.round++
  s.trick = {}
  s.recent = (s.recent || []).concat(s.note).slice(-3)
  if (s.tier && s.round % (3 - s.tier) === 0) s.crown = (s.crown + 1) % 4
  s.turn = best
  if (!s.hands[0].length) standings(s)
  return true
}
function clue(s) {
  s.secret = rnd(s, 4)
  s.hint = ['A pole star', 'The sunrise', 'A penguin colony', 'The sunset'][
    s.secret
  ]
  if (s.tier)
    s.hint = [
      [
        'The Arctic Circle',
        'The first light of dawn',
        'Cape Horn from the equator',
        'The evening sun',
      ],
      [
        'Turn left from sunrise',
        'Turn right from the pole star',
        'Turn left from sunset',
        'Turn right from Antarctica',
      ],
    ][s.tier - 1][s.secret]
  s.ballots = {}
  s.turn = 0
}
function quiz(s) {
  const bank = s.game.questions || questions
  const q = bank[s.order[s.round % s.order.length]]
  const order = shuffle(s, seq(4))
  s.question = q.prompt
  s.answers = order.map((i) => q.answers[i])
  s.correct = order.indexOf(q.correct)
}
export function init(s) {
  const { id, opt: o } = s
  s.board = seq(64).map(() => -1)
  s.round = 0
  s.right = 0
  if (id === 'match3') {
    s.left = o.moves
    s.shuffles = 1
    refill(s)
  }
  if (id === 'push') puzzle(s)
  if (id === 'quiz') {
    s.order = shuffle(s, seq((s.game.questions || questions).length))
    quiz(s)
  }
  if (id === 'cards') {
    s.n = Math.max(s.n, 2)
    const deck = shuffle(s, seq(52))
    s.hands = seq(s.n).map(() => deck.splice(0, o.rounds))
    s.reserve = seq(s.n).map(() => deck.pop())
    s.crown = rnd(s, 4)
    s.trick = {}
  }
  if (id === 'party') clue(s)
  if (id === 'story') {
    s.node = 0
    s.history = []
  }
  if (id === 'escape') {
    s.clues = []
    s.locked = true
    s.spots = s.tier
      ? shuffle(s, [9, 22, 52, 36, 31, 2, 47, 57]).slice(0, 3)
      : [9, 22, 52]
    s.order = shuffle(s, [0, 1, 2])
    s.entered = []
  }
  if (id === 'rhythm') {
    s.chart = seq(o.beats).map(() => rnd(s, 4))
    s.judged = {}
    s.combo = 0
  }
}
export function act(s, seat, c, receipts) {
  const { id, opt: o } = s,
    i = c.cell ?? c.action
  if (seat !== s.turn || !Number.isInteger(i) || i < 0 || i >= 64) return false
  if (
    ['quiz', 'story', 'cards', 'party', 'rhythm'].includes(id) &&
    c.action === undefined
  )
    return false
  if (id === 'rhythm' && c.action >= 4) return false
  if (id === 'match3') {
    if (c.action === 1) {
      if (!s.shuffles) return false
      s.shuffles--
      const old = s.board
      refill(s)
      receipts?.push({ kind: 'mix', old: old.slice(), board: s.board.slice() })
      s.selected = -1
      s.flash = []
      s.note = 'New board'
      return true
    }
    if (c.action === 0) {
      const cells = legal(s.board)
      s.selected = cells[0]
      receipts?.push({ kind: 'hint', cells })
      return true
    }
    return c.cell !== undefined && match(s, i, receipts)
  }
  if (id === 'lines') {
    if (c.cell === undefined) return false
    if (s.board[i] !== -1) return false
    s.board[i] = seat
    s.selected = i
    s.flash = line(s.board, i)
    if (s.flash.length >= o.line) {
      award(s, seat)
      finish(s, seat)
    } else if (!s.board.includes(-1)) finish(s)
    else if (s.echo && !seat) s.echo = false
    else next(s)
    return true
  }
  if (id === 'push') {
    if (c.action === 0) {
      const old = s.history.pop()
      if (!old) return false
      s.hero = old[0]
      s.crates = old[1]
      return true
    }
    if (c.cell === undefined) return false
    if (range(i, s.hero) !== 1 || s.walls[i]) return false
    const j = s.crates.indexOf(i),
      end = i * 2 - s.hero
    if (
      j !== -1 &&
      (end < 0 ||
        end >= 64 ||
        range(i, end) !== 1 ||
        s.walls[end] ||
        s.crates.includes(end))
    )
      return false
    s.history.push([s.hero, [...s.crates]])
    if (s.history.length > 100) s.history.shift()
    if (j !== -1) s.crates[j] = end
    s.hero = i
    if (s.crates.every((k) => s.docks.includes(k))) finish(s, 0)
    return true
  }
  if (id === 'cards') {
    if (i === 9 && s.reserve[seat] != null) {
      const hand = s.hands[seat]
      const discard = hand.reduce((a, b) => (a < b ? a : b))
      hand[hand.indexOf(discard)] = s.reserve[seat]
      s.reserve[seat] = null
      s.note = 'Reserve card drawn'
      return true
    }
    return playTrick(s, seat, i)
  }
  if (id === 'quiz' && i < 4) {
    if (s.omit?.includes(i)) return false
    if (s.retry && i !== s.correct) {
      s.retry = false
      s.omit = [i]
      s.note = 'One more chance'
      return true
    }
    delete s.omit
    if (i === s.correct) {
      award(s, seat)
      s.right++
      s.note = 'Correct!'
    } else s.note = 'Answer · ' + s.answers[s.correct]
    next(s)
    if (++s.round === o.rounds) {
      if (s.n > 1) standings(s)
      else {
        const pass = s.right >= Math.ceil(o.rounds * [0.5, 2 / 3, 1][s.tier])
        finish(s, pass ? 0 : null, s.right + ' / ' + o.rounds + ' correct')
      }
    } else quiz(s)
    return true
  }
  if (id === 'party' && i < 4) {
    if (Object.hasOwn(s.ballots, seat)) return false
    delete s.tip
    s.ballots[seat] = i
    next(s)
    if (s.turn === 0) {
      s.tally = directions.map(
        (_, j) => Object.values(s.ballots).filter((a) => a === j).length,
      )
      for (const [k, v] of Object.entries(s.ballots))
        if (v === s.secret) award(s, Number(k))
      s.note = directions[s.secret] + ' · ' + s.tally[s.secret] + ' correct'
      if (++s.round >= o.rounds) {
        if (s.n === 1)
          finish(
            s,
            s.scores[0] >= Math.ceil(o.rounds * 0.6) ? 0 : null,
            s.scores[0] + ' correct',
          )
        else standings(s)
      } else clue(s)
    }
    return true
  }
  if (id === 'story') {
    const nodes = s.game.story || story,
      choice = nodes[s.node].choices[i]
    if (!choice) return false
    delete s.tip
    s.history.push(s.node)
    s.node = choice[1]
    if (!nodes[s.node].choices.length) {
      const route = storyRoute(nodes, s.tier)
      finish(s, s.tier && s.node !== route.goal ? null : 0, nodes[s.node].text)
    }
    return true
  }
  if (id === 'escape') {
    if (c.action !== undefined) {
      if (!s.unlocking || i >= 3) return false
      if (s.order[s.entered.length] === i) s.entered.push(i)
      else {
        s.entered = []
        s.note = 'Lock reset. Check the sequence.'
      }
      if (s.entered.length === 3) finish(s, seat, 'Observatory unlocked')
      if (s.n > 1) next(s)
      return true
    }
    if (s.spots.includes(i) && !s.clues.includes(i)) {
      s.selected = -1
      delete s.tip
      s.clues.push(i)
      award(s, seat)
      s.note = ['A brass key', 'A lunar lens', 'A torn map'][s.spots.indexOf(i)]
    } else if (i === 15) {
      if (s.clues.length === 3) {
        if (s.tier) s.unlocking = true
        else finish(s, seat, 'Observatory unlocked')
      } else s.note = 'Find the key, lens and map'
    } else s.note = 'Dust and starlight…'
    if (s.n > 1) next(s)
    return true
  }
  if (id === 'rhythm' && i < 4) {
    const pos = ((s.tick - o.offset * 0.06) * o.bpm) / 3600 - 3,
      k = Math.round(pos),
      ms = (Math.abs(pos - k) * 60000) / o.bpm
    if (
      s.chart[k] === i &&
      ms < (s.tick < s.grace ? 240 : 175) &&
      !s.judged[k]
    ) {
      s.judged[k] = true
      s.combo++
      s.peak = Math.max(s.peak || 0, s.combo)
      award(s, 0, (ms < 75 ? 100 : 50) * (s.tick < s.encore ? 2 : 1))
      s.note = (ms < 75 ? 'Perfect' : 'Good') + ' · ' + s.combo + '×'
    } else {
      s.combo = 0
      s.note = 'Miss'
    }
    return true
  }
  return false
}
export function update(s) {
  if (s.id !== 'rhythm') return
  const pos = ((s.tick - s.opt.offset * 0.06) * s.opt.bpm) / 3600 - 3
  const k = Math.floor(pos - 0.51)
  if (k >= 0 && !s.judged[k]) s.combo = 0
  if (pos >= s.opt.beats) {
    const hits = Object.keys(s.judged).length
    finish(
      s,
      hits >= Math.ceil(s.opt.beats * (0.5 + 0.15 * s.tier)) ? 0 : null,
      hits + ' hits · ' + (s.peak || 0) + '× best',
    )
  }
}
export function display(s, seat) {
  const { id, opt: o } = s,
    items = [],
    actions = []
  let text = '',
    info = ''
  if (id === 'match3') {
    s.board.forEach((v, i) => items.push(piece(i, 'gem' + v, v + 2)))
    actions.push('Hint')
    if (s.shuffles) actions.push('Shuffle · ' + s.shuffles)
    info = s.left + ' moves · Goal ' + o.target
  }
  if (id === 'lines') {
    s.board.forEach((v, i) => {
      if (v !== -1) items.push(piece(i, v ? 'ring' : 'orb', v + 2))
    })
    info = o.line + ' in a row'
  }
  if (id === 'push') {
    for (const i of s.docks) items.push(piece(i, 'ring', 3))
    for (const i of s.crates)
      items.push(piece(i, 'crate', s.docks.includes(i) ? 2 : 4))
    items.push(piece(s.hero, 'hero', 5))
    actions.push('Undo')
    info = s.history.length + ' moves'
  }
  if (id === 'escape') {
    for (const [j, i] of [9, 22, 52, 15, 36, 31, 2, 47, 57].entries())
      if (!s.clues.includes(i))
        items.push(piece(i, 'crate', j === 3 ? 3 : 5, j === 3 ? 'EXIT' : '?'))
    info = s.clues.length + ' / 3 clues'
    if (s.unlocking) {
      const names = ['Key', 'Lens', 'Map']
      info =
        'Lock · ' +
        s.order.map((j) => names[j]).join(' → ') +
        ' · ' +
        s.entered.length +
        '/3'
      actions.push(...names)
    }
  }
  if (id === 'story') {
    const n = (s.game.story || story)[s.node]
    text = n.text
    info = 'Scene ' + (s.node + 1) + ' · ' + s.history.length + ' choices made'
    if (s.tier) {
      const route = storyRoute(s.game.story || story, s.tier, s.node)
      info = route.path
        ? 'Target ending ' +
          (route.goal + 1) +
          ' · Try choice ' +
          (1 + route.path[0])
        : 'Different path · Restart to seek the target'
    }
    actions.push(...n.choices.map((a) => a[0]))
  }
  if (id === 'quiz') {
    text = s.question
    actions.push(...s.answers.map((a, i) => (s.omit?.includes(i) ? '—' : a)))
    info =
      (s.n === 1
        ? 'Need ' + Math.ceil(o.rounds * [0.5, 2 / 3, 1][s.tier]) + ' · '
        : '') +
      'Question ' +
      Math.min(s.round + 1, o.rounds) +
      ' / ' +
      o.rounds
  }
  if (id === 'party') {
    text = s.hint
    actions.push(...directions)
    info =
      'Round ' +
      Math.min(o.rounds, s.round + 1) +
      ' / ' +
      o.rounds +
      (s.tally ? ' · Last votes ' + s.tally.join(' / ') : '')
  }
  if (id === 'cards') {
    text =
      'Crown suit  ' +
      suits[s.crown] +
      '     ·     Trick ' +
      Math.min(s.round + 1, o.rounds)
    actions.push(...(s.hands[seat] || []).map(card))
    if (s.reserve[seat] != null) actions.push('Trade lowest')
    info = 'P' + (s.turn + 1) + ' to play'
  }
  if (id === 'rhythm') {
    const pos = ((s.tick - o.offset * 0.06) * o.bpm) / 3600 - 3
    s.chart.forEach((v, i) => {
      if (!s.judged[i] && i - pos < 4 && i - pos > -0.5)
        items.push({
          x: v * 2 + 0.5,
          y: 6 - (i - pos) * 1.6,
          shape: 'gem' + v,
          color: v + 2,
        })
    })
    actions.push('1', '2', '3', '4')
    info = o.bpm + ' BPM · ' + s.combo + '×'
  }
  return { items, actions, text, info }
}
