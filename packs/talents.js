import { choices, talents } from '../core/talents.js'
import { range, finish } from '../core/math.js'
import { neighbors } from '../core/contract.js'
import { sweep, story, card } from './table.js'
import { travel } from './world.js'
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const near = (s, p) =>
  s.pads.filter((x) => !x.on).sort((a, b) => dist(a, p) - dist(b, p))[0]
const warp = (a, b) => {
  a.x = b.x
  a.y = b.y
  delete a.aim
}
const setters = {
  match3(s, k, actor, receipts) {
    if (s.selected < 0) return false
    sweep(s, k, receipts)
  },
  lines(s, k) {
    if (!k) s.echo = true
    else {
      if (s.board[s.selected] !== 1) return false
      s.board[s.selected] = -1
      s.selected = -1
      s.flash = []
    }
  },
  cards(s, k) {
    if (!k) s.crownNext = true
    else {
      const v = s.trick[1] ?? s.hands[1][0]
      if (v == null) return false
      s.tip = 'Rival · ' + card(v)
    }
  },
  quiz(s, k) {
    if (k) s.retry = true
    else s.omit = [(s.correct + 1 + (s.round % 2)) % 4, (s.correct + 3) % 4]
  },
  push(s, k) {
    const h = s.hero,
      j = s.crates.indexOf(h - 8)
    if (
      k
        ? h === 56 || s.crates.includes(56)
        : j === -1 || h > 55 || s.walls[h + 8] || s.crates.includes(h + 8)
    )
      return false
    s.history.push([h, [...s.crates]])
    if (k) s.hero = 56
    else {
      s.crates[j] = h
      s.hero += 8
    }
    if (s.crates.every((i) => s.docks.includes(i))) finish(s, 0)
  },
  party(s, k) {
    s.tip = k
      ? 'Opposite · ' + ['South', 'West', 'North', 'East'][s.secret]
      : s.secret % 2
        ? 'East or west'
        : 'North or south'
  },
  story(s, k) {
    if (!k) {
      if (!s.history.length) return false
      s.node = s.history.pop()
    } else {
      const nodes = s.game.story || story
      s.tip = nodes[s.node].choices
        .map(([, i], j) => j + 1 + ' · ' + nodes[i].text.slice(0, 48))
        .join(' / ')
    }
  },
  escape(s, k) {
    if (!k) {
      const i = s.spots.find((x) => !s.clues.includes(x))
      if (i == null) return false
      s.tip = 'Row ' + (1 + (i >> 3)) + ' · Column ' + ((i % 8) + 1)
      s.selected = i
    } else {
      if (!s.unlocking) return false
      s.entered.push(s.order[s.entered.length])
      if (s.entered.length === 3) finish(s, 0, 'Observatory unlocked')
    }
  },
  rhythm(s, k) {
    s[k ? 'encore' : 'grace'] = s.tick + Math.ceil((8 * 3600) / s.opt.bpm)
  },
  tactics(s, k) {
    const u = s.units.find((v) => v.i === s.selected && v.seat === 0)
    if (!u) return false
    if (k) u.hp += 2
    else u.stride++
  },
  rpg(s, k) {
    if (k) {
      if (!s.inventory.food) return false
      s.hp[0] += s.inventory.food
      s.inventory.food = 0
    } else {
      if (!s.party.length) return false
      s.party.forEach((u) => u.level++)
    }
  },
  rogue(s, k) {
    if (!k) s.veil = s.round + 6
    else {
      const keep = s.units.filter((u) => range(s.hero, u.i) > 2)
      if (keep.length === s.units.length) return false
      s.units = keep
    }
  },
  survival(s, k) {
    if (s.inventory.wood < 2 - k) return false
    s.inventory.wood -= 2 - k
    if (k) s.hp[0] += 4
    else s.inventory.food += 5
  },
  builder(s, k) {
    if (k) s.grant = 2
    else {
      const count = Math.min(
        ...['house', 'shop'].map((t) => s.board.filter((x) => x === t).length),
      )
      if (!count) return false
      s.cash[0] += 3 * count
    }
  },
  factory(s, k) {
    if (k) s.express = true
    else s.overdrive = 3
  },
  farm(s, k) {
    if (!k) {
      if (!s.water.length) return false
      s.water.forEach((i) => (s.board[i] = 3))
      s.water = []
    } else {
      const plots = s.board.flatMap((v, i) =>
        v ? neighbors(i, 8).filter((j) => !s.walls[j] && !s.board[j]) : [],
      )
      if (!plots.length) return false
      plots.forEach((i) => (s.board[i] = 1))
    }
  },
  sandbox(s, k) {
    let n = 0
    s.sites.forEach((j, i) => {
      const h = +s.board[j],
        goal = s.heights[i]
      if (k ? h > goal : h < goal) {
        s.board[j] = k ? goal : h + 1
        s.owners[j] = 0
        n++
      }
    })
    if (!n) return false
    if (s.sites.every((j, i) => s.board[j] === s.heights[i]))
      finish(s, 0, 'Skyline complete')
  },
  empire(s, k) {
    if (k) {
      if (!s.tech[0]) return false
      s.cash[0] += 2 * s.tech[0]
    } else {
      if (s.cash[0] < 4) return false
      s.cash[0] -= 4
      s.treaty = true
    }
  },
  defense(s, k) {
    s[k ? 'surge' : 'frost'] = s.tick + (k ? 300 : 360)
  },
  rts(s, k) {
    if (!k) {
      if (!s.production[0].length) return false
      s.production[0].fill(s.tick)
    } else {
      const troops = s.mobs.filter((m) => !m.team)
      if (!troops.length) return false
      troops.forEach((m) => (m.hp += 3))
    }
  },
  moba(s, k, p) {
    if (!k) {
      warp(p, { x: 1, y: 3.5 })
      s.base[0] = Math.min(12, s.base[0] + 4)
    } else {
      p.cool = 0
      for (const m of s.mobs) if (!m.team && dist(m, p) < 3) m.hp += 3
    }
  },
  platform(s, k, p) {
    if (k) p.float = s.tick + 300
    else launch(p)
  },
  explore(s, k, p) {
    if (!k) {
      if (!s.checkpoint) return false
      warp(p, s.checkpoint)
      p.v = 0
    } else launch(p)
  },
  runner(s, k, p) {
    if (!k) p.phase = s.tick + 300
    else p.dist += 6
  },
  arena(s, k, p) {
    if (!k) p.magnet = s.tick + 300
    else
      for (const u of s.foes) {
        u.x = p.x > 3.5 ? 0 : 7
        u.y = p.y > 3.5 ? 0 : 7
      }
  },
  dungeon(s, k, p) {
    if (k) p.inv = 360
    else {
      const ring = near(s, p)
      if (!ring) return false
      ring.on = true
      ring.color = 2
      s.scores[0]++
    }
  },
  expedition(s, k, p) {
    if (k) pull(s, p)
    else {
      s.hp[0] += 4
      p.inv = 90
    }
  },
  loot(s, k, p) {
    if (k) {
      if (s.hp[0] <= 2) return false
      s.hp[0] -= 2
      p.boost = 300
    } else {
      if (p.level >= 3) return false
      p.level = 3
    }
  },
  duel(s, k, p) {
    if (k) {
      p.energy = 60
      p.inv = 180
    } else {
      const q = s.actors[1],
        a = { ...p }
      warp(p, q)
      warp(q, a)
      q.stun = s.tick + 60
    }
  },
  stealth(s, k, p) {
    if (k) p.cloak = s.tick + 300
    else
      for (const u of s.foes) {
        u.search = { x: p.x > 3.5 ? 0 : 7, y: p.y > 3.5 ? 0 : 7 }
        u.mode = 'investigate'
        u.until = s.tick + 180
      }
  },
  scroll(s, k, p) {
    if (k) p.magnet = s.tick + 360
    else
      s.foes.forEach((u) => {
        u.y = 0
        u.dy = Math.abs(u.dy)
      })
  },
  capture(s, k, p) {
    if (k) p.boost = 360
    else {
      const pad = near(s, p)
      if (!pad) return false
      warp(p, pad)
    }
  },
  race(s, k, p) {
    if (k) {
      p.aim = { ...s.pads[p.progress % s.pads.length] }
      p.speed = 0
      p.turbo = 0
    } else p.turbo = 120
  },
  flight(s, k, p) {
    const pad = s.pads[p.progress]
    if (!pad) return false
    p.alt = pad.alt
    p.cool = 18
    if (k) p.aim = { ...pad }
  },
  sport(s, k, p) {
    p.cool = 0
    if (k) p.boost = 180
    else {
      warp(p, s.ball)
      s.ball.dx = s.ball.dy = 0
    }
  },
  royale(s, k, p) {
    if (!k) {
      warp(p, { x: 3.5, y: 3.5 })
      p.inv = 135
    } else {
      const bots = s.bots.filter((u) => dist(u, p) < 2.6)
      if (!bots.length) return false
      for (const u of bots) {
        u.x = u.x > 3.5 ? 7 : 0
        u.y = u.y > 3.5 ? 7 : 0
        u.life--
      }
    }
  },
  world(s, k, p) {
    if (k) {
      if (!s.drops.length) return false
      pull(s, p)
    } else return travel(s, 0, 1, true)
  },
}
function launch(p) {
  p.ground = false
  p.grace = 0
  p.buffer = 0
  p.v = -0.29
}
function pull(s, p) {
  for (const u of s.drops) warp(u, p)
}
export function spend(s, k, receipts) {
  if (s.turn || s.spent || !choices(s.id, s.game.talent).includes(k))
    return false
  const before = s.note
  if (setters[s.id](s, k, s.actors?.[0], receipts) === false) return false
  s.spent = talents[s.id][k][0]
  if (before === s.note) s.note = s.spent + ' activated'
  s.spark = 30
  return true
}
