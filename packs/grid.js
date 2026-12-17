import { moveWisp } from './wisp.js'
import { neighbors } from '../core/contract.js'
import {
  seq,
  range,
  shuffle,
  path,
  piece,
  award,
  finish,
  standings,
  next,
} from '../core/math.js'
const near = (i) => neighbors(i, 8)
function empty(s) {
  return seq(64).filter((i) => !s.walls[i] && s.board[i] === '')
}
const route = (s, a, b) => path(a, b, (j) => !s.walls[j])
export function init(s) {
  const { id, opt: o } = s
  s.board = seq(64).map(() => '')
  s.round = 0
  s.hero = 0
  s.cash = [18, 18]
  s.inventory = { wood: 0, food: 3, key: false }
  s.party = []
  s.units = []
  s.mode = 0
  if (s.game.rooms) {
    s.chamber = 0
    s.rooms = {}
    s.visits = [0]
    enter(s, 0)
    return
  }
  if (id === 'rogue' && !s.game.layout) {
    for (const i of shuffle(s, seq(62)).slice(0, 15)) {
      if (!i) continue
      s.walls[i] = 1
      if (
        empty(s).some(
          (j) => !path(0, j, (k) => !s.walls[k] && (k !== 63 || j === 63)),
        )
      )
        s.walls[i] = 0
    }
  }
  const spots = shuffle(
    s,
    empty(s).filter((i) => i && i !== 63 && range(0, i) > 2),
  )
  if (id === 'rogue' || id === 'rpg') {
    s.board[63] = 'gate'
    s.board[spots.pop()] = 'key'
    if (id === 'rpg')
      for (let n = 0; n < o.spirits; n++) s.board[spots.pop()] = 'spirit'
    else
      for (let n = 0; n < o.foes; n++) s.units.push({ i: spots.pop(), hp: 1 })
    for (let n = 0; n < 5; n++) s.board[spots.pop()] = 'fruit'
  }
  if (id === 'factory' && s.tier) {
    // Use two waypoints. Each segment of the belt has to carry cargo.
    s.stops = spots.slice(0, s.tier)
  }
  if (id === 'survival') {
    for (const i of empty(s)) if (i) s.board[i] = i % 3 ? 'tree' : 'fruit'
    s.inventory.food = 4
    s.shelter = false
  }
  if (id === 'builder') {
    s.board[0] = 'road'
    s.cash[0] = 30
  }
  if (id === 'factory') {
    s.board[0] = 'mine'
    s.board[63] = 'mill'
    s.stock = 0
    s.cargo = []
  }
  if (id === 'farm') {
    s.water = []
    s.people = 0
    if (s.tier) s.capacity = 6 - s.tier
  }
  if (id === 'sandbox') {
    s.owners = {}
    s.sites = spots.slice(0, o.towers)
    s.heights = s.sites.map((i) => (i % 3) + 1)
    if (s.tier)
      for (const i of s.sites.slice(0, s.tier)) {
        s.board[i] = 4
        s.owners[i] = 0
      }
  }
  if (id === 'empire') {
    s.board[0] = 0
    s.board[63] = 1
    s.tech = [0, 0]
  }
  if (id === 'tactics') {
    s.beacon = empty(s).sort((a, b) => range(a, 27) - range(b, 27))[0]
    const a = empty(s).sort((a, b) => range(a, 0) - range(b, 0))
    s.units = [a[0], a[1], a.at(-1), a.at(-2)].map((i, j) => ({
      i,
      seat: j >> 1,
      stride: j === 0 || j === 3 ? 1 : 2,
      hp: j === 0 || j === 3 ? 4 : 3,
    }))
    s.streak = [0, 0]
  }
}
function enter(s, index) {
  if (s.board?.some((x) => x === 'gate'))
    s.rooms[s.chamber] = {
      board: s.board,
      walls: s.walls,
      units: s.units,
      hero: s.hero,
      key: s.inventory.key,
    }
  let room = s.rooms[index]
  if (!room) {
    const { rooms, ...base } = s.game,
      def = rooms[index]
    const layout = def.layout || (index === 0 ? base.layout : undefined)
    const tmp = {
      game: { ...base, layout },
      id: s.id,
      opt: s.opt,
      walls: layout?.slice() || seq(64).map(() => 0),
      r: def.seed,
    }
    init(tmp)
    room = {
      board: tmp.board,
      walls: tmp.walls,
      units: tmp.units,
      hero: 0,
      key: false,
    }
    if (!s.visits.includes(index)) {
      s.visits.push(index)
      s.hp[0] = Math.max(s.hp[0], 5)
      award(s, 0, 10, 'pickup')
    }
  }
  s.board = room.board
  s.walls = room.walls
  s.hero = room.hero
  s.units = room.units
  s.inventory.key = room.key
  s.chamber = index
  s.note = s.game.rooms[index].name
}
function walk(s, i) {
  const { id, board: b } = s
  if (!near(s.hero).includes(i)) return false
  if (b[i] === 'gate') {
    if (!s.inventory.key || (id === 'rpg' && s.party.length < s.opt.spirits)) {
      s.note = 'Find the key and gather your party'
      return true
    }
    if (s.game.rooms && s.chamber < s.game.rooms.length - 1) {
      enter(s, s.chamber + 1)
      return true
    }
    if (id === 'rpg' && !s.battle) {
      s.battle = 5 + s.tier * 2
      s.note = 'Keeper encounter'
      return true
    }
    finish(s, 0)
    return true
  }
  s.hero = i
  if (b[i] === 'spirit') {
    s.party.push({
      name: ['Pip', 'Fern', 'Echo', 'Fenn', 'Lumi'][s.party.length],
      level: 1,
    })
    award(s, 0, 5, 'pickup')
    s.note = 'New companion · ' + s.party.at(-1).name
  }
  if (b[i] === 'fruit') {
    s.hp[0] += 2
    s.inventory.food += s.inventory.basket ? 2 : 1
    s.note = 'Restored two hearts'
  }
  if (b[i] === 'tree') {
    s.inventory.wood++
    s.note = 'Wood gathered'
  }
  if (b[i] === 'key') {
    s.inventory.key = true
    s.note = 'Key found'
  }
  b[i] = ''
  if (id === 'rogue' && !(s.round < s.veil))
    for (const u of s.units) {
      if (u.i === i) {
        u.hp = 0
        award(s, 0, 2)
        continue
      }
      if (range(i, u.i) === 1) {
        s.hp[0]--
        continue
      }
      if (s.game.wisp) moveWisp(s, u)
      else if (s.round % 2 === 0 && range(i, u.i) < 5)
        u.i = route(s, u.i, i)?.[0] ?? u.i
    }
  s.units = s.units.filter((u) => u.hp > 0)
  if (id === 'survival') night(s)
  else s.round++
  if (s.hp[0] <= 0) finish(s, null, 'Out of hearts')
  return true
}
function night(s) {
  if (++s.round % 6) return
  s.inventory.food--
  if (!s.shelter) s.hp[0] -= 2
  if (s.inventory.food < 0 || s.hp[0] <= 0)
    finish(s, null, 'The camp went dark')
  else if (s.round >= 6 * s.opt.days)
    finish(
      s,
      s.shelter ? 0 : null,
      s.shelter ? 'Shelter secure' : 'Shelter incomplete',
    )
}
export function act(s, seat, c) {
  const { id, opt: o, board: b } = s
  const i = c.cell,
    a = c.action
  if (s.turn !== seat || (i !== undefined && s.walls[i])) return false
  if (['rogue', 'rpg', 'survival'].includes(id)) {
    if (s.game.rooms && a === 0 && s.chamber > 0) {
      enter(s, s.chamber - 1)
      return true
    }
    if (id === 'rpg' && s.battle) {
      if (a === 1) {
        s.party.push(s.party.shift())
        s.party[0].level++
      } else if (a === 0) s.battle -= s.party[0].level
      else return false
      if (s.battle <= 0) {
        award(s, 0, 50)
        finish(s, 0, 'Keeper befriended')
      } else if (--s.hp[0] <= 0) finish(s, null, 'Retreat')
      return true
    }
    if (id === 'rpg' && s.party.length && a !== undefined) {
      if (a === 0 && s.inventory.food > 0) {
        s.inventory.food--
        s.party[0].level++
        s.note = s.party[0].name + ' trained to Lv ' + s.party[0].level
      } else if (a === 1 && s.party.length >= 2) {
        s.party.push(s.party.shift())
        s.note = s.party[0].name + ' takes the lead'
      } else return false
      return true
    }
    if (id === 'survival' && a === 1) {
      if (s.inventory.basket || s.inventory.wood < 2) return false
      s.inventory.wood -= 2
      s.inventory.basket = true
      s.note = 'Basket crafted · Double fruit'
      return true
    }
    if (id === 'survival' && a === 0) {
      if (s.inventory.wood >= 3 && !s.shelter) {
        s.shelter = true
        s.inventory.wood -= 3
        s.note = 'Shelter built'
      } else if (!s.shelter) s.note = 'Collect three wood'
      else night(s)
      return true
    }
    return i !== undefined && walk(s, i)
  }
  if (id === 'tactics') {
    if (i === undefined) return false
    const u = s.units.find((u) => u.i === i)
    if (u?.seat === seat) {
      s.selected = i
      return true
    }
    const own = s.units.find((u) => u.i === s.selected && u.seat === seat)
    if (!own) return false
    if (u) {
      if (range(i, own.i) > 1) return false
      u.hp--
      s.units = s.units.filter((k) => k.hp > 0)
    } else {
      const p = path(
        own.i,
        i,
        (j) => !s.walls[j] && !s.units.some((k) => k.i === j),
      )
      if (!p || p.length > own.stride) return false
      own.i = i
    }
    s.streak[seat] = s.units.some((k) => k.i === s.beacon && k.seat === seat)
      ? s.streak[seat] + 1
      : 0
    if (s.streak[seat] >= o.hold || !s.units.some((k) => k.seat !== seat))
      finish(s, seat)
    s.selected = -1
    next(s)
    return true
  }
  if (id === 'empire') {
    if (a === 1) {
      s.cash[seat] += 2
      s.note = 'Trade · +2 coins'
    } else if (a === 0 && s.cash[seat] >= 6) {
      s.cash[seat] -= 6
      s.tech[seat]++
      award(s, seat, 2)
    } else if (
      i !== undefined &&
      b[i] === '' &&
      b.some(
        (owner, j) =>
          owner === seat && range(i, j) <= 1 + Math.min(2, s.tech[seat]),
      )
    ) {
      b[i] = seat
      award(s, seat)
      s.cash[seat]++
    } else return false
    if (!seat && s.treaty) s.treaty = false
    else next(s)
    if (s.turn === 0 && ++s.round >= o.rounds) standings(s)
    return true
  }
  if (id === 'sandbox') {
    if (a !== undefined) {
      s.mode = a % 2
      return true
    }
    if (i === undefined) return false
    const h = Number(b[i]) || 0
    if ((s.mode === 1 && !h) || (!s.mode && h >= 5)) return false
    if (s.mode && s.owners[i] !== seat && s.game.profile === 'room')
      return false
    b[i] = h + (s.mode ? -1 : 1)
    if (b[i]) s.owners[i] = seat
    else delete s.owners[i]
    s.scores[seat]++
    if (s.sites.every((j, k) => b[j] === s.heights[k]))
      finish(s, seat, 'Skyline complete')
    else next(s)
    return true
  }
  if (id === 'farm') {
    if (a === 1) {
      if (s.rainUsed === s.round || s.round % 3 !== 1) return false
      s.rainUsed = s.round
      s.water = seq(64).filter((i) => b[i] && b[i] < 3)
      s.note = 'Rain watered the field'
      return true
    }
    if (a === 0) {
      for (let j of s.water) if (b[j] && b[j] < 3) b[j]++
      s.water = []
      s.round++
      if (s.round >= o.days) finish(s, null, 'Winter arrived')
    } else if (i !== undefined) {
      if (!b[i]) b[i] = 1
      else if (b[i] === 3) {
        b[i] = ''
        award(s, 0)
        if (s.scores[0] >= o.target) finish(s, 0, 'Harvest complete')
      } else if (!s.water.includes(i)) {
        if (s.water.length >= s.capacity) {
          s.note = 'Watering can empty · advance the day or collect rain'
          return true
        }
        s.water.push(i)
      } else return false
    } else return false
    return true
  }
  if (id === 'builder') {
    if (a === 3) {
      const homes = b.filter((t) => t === 'house').length,
        jobs = b.filter((t) => t === 'shop').length
      const income =
        Math.min(homes, jobs) * 6 -
        homes -
        jobs -
        (s.tier === 2 && s.round % 4 === 3 ? 2 : 0)
      s.budgets ??= []
      s.budgets.push({ homes, jobs, income, balance: s.cash[0] + income })
      s.cash[0] += income
      s.note = 'Month net ' + income
      if (s.cash[0] < 0) finish(s, null, 'Town insolvent')
      else if (++s.round >= o.months) {
        const ok =
          income > 0 && s.cash[0] >= 30 && Math.min(homes, jobs) >= 1 + s.tier
        finish(s, ok ? 0 : null, ok ? 'Town thriving' : 'Budget missed')
      }
    } else if (a !== undefined && a < 3) s.mode = a
    else if (i !== undefined && !b[i] && near(i).some((j) => b[j] === 'road')) {
      const price = s.grant ? 0 : [1, 4, 6][s.mode]
      if (s.grant) s.grant--
      if (s.cash[0] < price) return false
      s.cash[0] -= price
      b[i] = ['road', 'house', 'shop'][s.mode]
      award(s, 0)
    } else return false
    return true
  }
  if (id === 'factory') {
    if (a === 1) {
      s.pausedLine = !s.pausedLine
      s.note = s.pausedLine ? 'Belt stopped' : 'Belt running'
      return true
    }
    if (a === 0) {
      const stops = [0, ...(s.stops || []), 63]
      const legs = stops
        .slice(1)
        .map((end, k) =>
          path(stops[k], end, (j) => b[j] === 'belt' || j === 63 || j === 0),
        )
      const belt = legs.every(Boolean) ? legs.flat() : null
      s.stock += s.overdrive ? 4 : 2
      if (s.overdrive) s.overdrive--
      if (belt && !s.pausedLine) {
        s.flash = belt
        const n = Math.min(s.express ? 8 : 3, s.stock)
        s.express = false
        s.stock -= n
        award(s, 0, n)
        s.note = 'Delivered ' + n + ' crates'
      } else {
        s.flash = []
        s.note =
          (s.pausedLine ? 'Belt stopped' : 'Belt disconnected') +
          ' · stored in mine'
      }
      if (s.scores[0] >= o.quota) finish(s, 0)
    } else if (i !== undefined && i !== 0 && i !== 63) {
      b[i] = b[i] ? '' : 'belt'
      s.flash = []
    } else return false
    return true
  }
  return false
}
export function bot(s) {
  if (s.id === 'empire') {
    const i = s.board.findIndex(
      (v, j) =>
        v === '' && !s.walls[j] && near(j).some((k) => s.board[k] === 1),
    )
    return [i < 0 ? { action: s.cash[1] >= 6 ? 0 : 1 } : { cell: i }]
  }
  const moves = []
  for (const u of s.units.filter((k) => k.seat === 1)) {
    for (const i of near(u.i))
      if (!s.walls[i] && !s.units.some((k) => k.seat === 1 && i === k.i))
        moves.push({
          from: u.i,
          i,
          cost: s.units.some((k) => k.i === i) ? -10 : range(i, s.beacon),
        })
  }
  const m = moves.sort((a, b) => a.cost - b.cost)[0]
  return m ? [{ cell: m.from }, { cell: m.i }] : []
}
export function display(s) {
  const items = [],
    actions = [],
    { id, board: b, inventory: v, opt: o } = s
  let info = ''
  const art = {
    gate: ['gate', 3],
    spirit: ['star', 6],
    key: ['gem1', 3],
    tree: ['pine', 2],
    fruit: ['orb', 4],
    house: ['house', 4],
    shop: ['house', 3],
    road: ['road', 5],
    mine: ['crate', 3, 'IN'],
    mill: ['house', 2, 'OUT'],
    belt: ['road', 3],
  }
  b.forEach((t, i) => {
    if (id === 'rogue' && range(s.hero, i) > 4) {
      items.push(piece(i, 'mist', 1))
      return
    }
    if (art[t]) items.push(piece(i, ...art[t]))
    if (id === 'empire' && t !== '') items.push(piece(i, 'house', 2 + t))
    if (id === 'farm' && t)
      items.push(
        piece(
          i,
          t === 3 ? 'corn' : 'sprout',
          t === 3 ? 3 : s.water.includes(i) ? 5 : 2,
          t,
        ),
      )
    if (id === 'sandbox') {
      const n = s.sites.indexOf(i)
      if (n >= 0 || t)
        items.push(
          piece(
            i,
            'crate',
            n < 0 ? 5 : t === s.heights[n] ? 2 : 3,
            String(t || 0) + (n >= 0 ? '/' + s.heights[n] : ''),
          ),
        )
    }
  })
  if (id === 'tactics') {
    items.push(piece(s.beacon, 'ring', 3))
    const unit = s.units.find((u) => u.i === s.selected)
    info =
      'Hold ' +
      o.hold +
      ' turns · ' +
      s.streak.join(' / ') +
      (unit ? ' · Move ' + unit.stride : '')
    if (unit)
      for (const j of seq(64)) {
        if (s.walls[j] || s.units.some((u) => u.i === j)) continue
        const route = path(
          unit.i,
          j,
          (i) => !s.walls[i] && !s.units.some((u) => u.i === i),
        )
        if (route?.length <= unit.stride) items.push(piece(j, 'ring', 2))
      }
  }
  for (const u of s.units)
    if (id !== 'rogue' || range(u.i, s.hero) <= 4)
      items.push(piece(u.i, 'hero', id === 'rogue' ? 4 : 2 + u.seat, u.hp))
  if (['rpg', 'rogue', 'survival'].includes(id)) {
    items.push(piece(s.hero, 'hero', 5))
    info = '♥ ' + s.hp[0] + ' · ' + (v.key ? 'Key found' : 'Find key')
    if (s.game.rooms) {
      info +=
        ' · ' +
        (s.chamber + 1) +
        '/' +
        s.game.rooms.length +
        ' ' +
        s.game.rooms[s.chamber].name
      if (s.chamber) actions.push('Previous room')
    }
    if (id === 'survival') {
      info =
        '♥ ' +
        s.hp[0] +
        ' · Wood ' +
        v.wood +
        ' · Food ' +
        v.food +
        ' · Night ' +
        Math.floor(s.round / 6) +
        '/' +
        o.days
      actions.push(s.shelter ? 'Rest' : 'Build · 3 wood')
      if (!v.basket) actions.push('Basket · 2 wood')
      else info += ' · Basket'
    }
    if (id === 'rpg') {
      info += ' · Party ' + s.party.length + '/' + o.spirits
      if (!s.battle && s.party.length) {
        actions.push('Train · ' + v.food + ' food left', 'Swap leader')
        info += ' · ' + s.party[0].name + ' Lv ' + s.party[0].level
      }
      if (s.battle) {
        actions.push('Challenge', 'Swap & train')
        info =
          'Keeper ' +
          s.battle +
          ' · ' +
          s.party[0].name +
          ' Lv ' +
          s.party[0].level +
          ' · ♥ ' +
          s.hp[0]
      }
    }
  }
  if (id === 'builder') {
    info = 'Month ' + (s.round + 1) + ' · ' + s.cash[0] + ' coins'
    info +=
      ' · ' +
      b.filter((v) => v === 'house').length +
      ' homes / ' +
      b.filter((v) => v === 'shop').length +
      ' jobs'
    info += ' · Need ' + (1 + s.tier) + ' pairs'
    actions.push('Road 1', 'Home 4', 'Shop 6', 'Next month')
  }
  if (id === 'factory') {
    info = 'Ore ' + s.stock + ' · Delivered ' + s.scores[0] + '/' + o.quota
    if (s.stops) {
      s.stops.forEach((i, k) =>
        items.push(piece(i, 'ring', b[i] ? 2 : 4, k + 1)),
      )
      info += ' · Link ' + s.stops.length + ' depots'
    }
    actions.push('Run shift', s.pausedLine ? 'Start belt' : 'Stop belt')
  }
  if (id === 'farm') {
    info =
      'Day ' +
      (s.round + 1) +
      '/' +
      o.days +
      ' · Harvest ' +
      s.scores[0] +
      '/' +
      o.target
    if (s.capacity)
      info += ' · Water ' + Math.max(0, s.capacity - s.water.length)
    actions.push('Next day')
    if (s.round % 3 === 1 && s.rainUsed !== s.round)
      actions.push('Collect rain')
  }
  if (id === 'sandbox') {
    actions.push('Build', 'Remove')
    info = s.tier ? 'Trim excess floors · Height / target' : 'Height / target'
  }
  if (id === 'empire') {
    actions.push('Research · 6', 'Trade +2')
    info =
      'Round ' +
      (s.round + 1) +
      ' · Coins ' +
      s.cash[s.turn] +
      ' · Tech ' +
      s.tech[s.turn]
  }
  return { items, actions, info }
}
