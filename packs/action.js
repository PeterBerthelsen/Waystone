import { enterRegion, travel } from './world.js'
import {
  clamp,
  motionValue,
  seq,
  rnd,
  award,
  finish,
  standings,
  piece,
  xy,
} from '../core/math.js'
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const obj = (x, y, shape, color, label = '', extra = {}) => ({
  x,
  y,
  shape,
  color,
  label,
  ...extra,
})
const scatter = (s, shape = 'star', color = 3) =>
  obj(0.3 + rnd(s, 64) / 10, 0.3 + rnd(s, 64) / 10, shape, color)
function move(s, p, x, y, speed) {
  // Keep the same operation order across engines. A last-bit difference in
  // Math.hypot changes later steering and breaks exact touch replays.
  const d = Math.max(
    1,
    s.motionV === 2 ? Math.sqrt(x * x + y * y) : Math.hypot(x, y),
  )
  p.x = clamp(p.x + (x / d) * speed, 0, 7)
  p.y = clamp(p.y + (y / d) * speed, 0, 7)
}
function chase(s, p, target, v) {
  move(s, p, target.x - p.x, target.y - p.y, v)
}
const bearing = (p, d) => ({
  x: p.x + Math.cos(p.angle) * d,
  y: p.y + Math.sin(p.angle) * d,
})
function axis(p, k, v) {
  if ((p[k] < 0.15 && p[v] < 0) || (p[k] > 6.85 && p[v] > 0)) p[v] *= -1
  p[k] += p[v]
}
function enemies(s, count) {
  return seq(count).map((_, i) =>
    obj(1 + i, 1 + (i % 3), 'wisp', 4, '', {
      dx: 0.02 + 0.005 * i,
      dy: 0.014 + 0.002 * i,
      angle: i,
    }),
  )
}
function actor(i) {
  return obj(0.5 + i, 6.5, 'hero', [2, 4, 5, 6][i], 'P' + (i + 1), {
    angle: -Math.PI / 2,
    cool: 0,
    inv: 0,
    level: 1,
    progress: 0,
    alt: 0,
    speed: 0,
  })
}
export function init(s) {
  const { id, opt: o } = s
  s.actors = seq(s.n).map(actor)
  s.zones = []
  s.drops = []
  s.foes = []
  s.mobs = []
  s.pads = []
  s.timeLeft = 90
  s.bank = 8
  s.streaks = seq(s.n).map(() => 0)
  s.loot = seq(s.n).map(() => [])
  s.wave = 0
  if (['arena', 'expedition', 'loot', 'scroll', 'world'].includes(id)) {
    s.drops = seq(4).map(() => scatter(s))
    s.foes = enemies(s, id === 'scroll' ? 4 + 2 * s.tier : 3 + s.tier)
    if (id === 'world') {
      s.visited = []
      s.changes = {}
      enterRegion(s, 0, 0)
      s.foes = []
      s.timeLeft = 0
    }
  }
  if (id === 'dungeon') {
    s.pads = [obj(1, 1, 'ring', 5), obj(6, 5, 'ring', 5)]
    if (s.tier) s.pads.push(obj(4, 3, 'ring', 5))
    if (s.tier === 2) s.pads.push(obj(1, 6, 'ring', 5))
    s.foes = enemies(s, 4)
  }
  if (id === 'stealth') {
    s.foes = enemies(s, o.guards)
    for (const u of s.foes) {
      u.home = { x: u.x, y: u.y }
      u.mode = 'patrol'
    }
    s.drops = [obj(0.3, 0.2, 'gem1', 3)]
  }
  if (id === 'capture') {
    s.pads = [obj(1, 1, 'ring', 5), obj(6, 6, 'ring', 5), obj(5, 2, 'ring', 5)]
    for (let j = 0; j < s.tier; j++) s.pads.push(obj(1 + j * 4, 4, 'ring', 5))
    s.foes = enemies(s, 3)
  }
  if (id === 'royale') {
    s.radius = 5.1
    s.bots = seq(6 + 2 * s.tier).map((_, i) =>
      obj(1 + (i % 6), 2 + Math.floor(i / 6), 'hero', 4, '', { life: 3 }),
    )
    s.hp = s.hp.map(() => 6)
  }
  if (['duel', 'sport', 'race', 'rts', 'moba'].includes(id)) {
    if (s.n === 1) s.actors.push(actor(1))
    s.actors[0].x = 1
    s.actors[0].y = 3.5
    s.actors[1].x = 6
    s.actors[1].y = 3.5
    s.hp = s.actors.map(() => o.health || 8)
    s.scores = s.actors.map(() => 0)
    s.counts = s.actors.map(() => ({}))
  }
  if (id === 'sport') s.ball = obj(3.5, 3.5, 'orb', 7, '', { dx: 0, dy: 0 })
  if (id === 'race' || id === 'flight') {
    s.pads =
      id === 'race'
        ? [
            [1, 1],
            [6, 1],
            [6, 6],
            [1, 6],
          ].map(([x, y], i) => obj(x, y, 'ring', 3, i + 1))
        : seq(o.gates).map((_, i) =>
            obj(
              0.5 + rnd(s, 61) / 10,
              0.5 + rnd(s, 61) / 10,
              'ring',
              3,
              i + 1 + '↑' + (i % 3),
              { alt: i % 3 },
            ),
          )
    if (id === 'race' && s.tier) {
      const notch = 2 + rnd(s, 2)
      const course =
        s.tier === 1
          ? [
              [1, 1],
              [6, 1],
              [6, 6],
              [notch, 6],
              [notch, 4],
              [1, 4],
            ]
          : [
              [1, 1],
              [notch, 1],
              [notch, 3],
              [5, 3],
              [5, 1],
              [7, 1],
              [7, 6],
              [1, 6],
            ]
      s.pads = course.map(([x, y], i) => obj(x, y, 'ring', 3, i + 1))
    }
    s.actors.forEach((p, i) => {
      p.shape = id === 'race' ? 'car' : 'jet'
      p.x = 1 + i * 0.45
      p.y = 4.5
    })
  }
  if (id === 'defense') {
    s.lane = [
      0, 1, 2, 3, 4, 5, 6, 14, 22, 30, 29, 28, 27, 26, 25, 33, 41, 49, 50, 51,
      52, 53, 54, 55, 63,
    ]
    s.hp[0] = 6
    s.towers = []
    s.timeLeft = 0
  }
  if (['rts', 'moba'].includes(id)) {
    s.funds = [5, 5]
    s.production = [[], []]
    s.workshop = [false, false]
    s.trained = [0, 0]
    s.base = [12, 12]
    s.target = [
      { x: 6, y: 3.5 },
      { x: 1, y: 3.5 },
    ]
    s.timeLeft = 150
  }
}
export function act(s, seat, c) {
  if (c.cell !== undefined) {
    if (s.id === 'defense') {
      const upgrade = s.towers.find((t) => t.i === c.cell)
      if (upgrade) {
        if (s.bank < 2 || upgrade.level >= 3) return false
        s.bank -= 2
        upgrade.level++
        upgrade.label = String(upgrade.level)
        s.note = 'Tower upgraded'
        return true
      }
      if (
        s.lane.includes(c.cell) ||
        s.bank < 3 ||
        s.towers.some((t) => t.i === c.cell)
      )
        return false
      s.towers.push({
        ...piece(c.cell, 'tower', 2),
        i: c.cell,
        cool: 0,
        level: 1,
      })
      s.bank -= 3
      return true
    }
    if (s.id === 'rts') {
      s.target[seat] = xy(c.cell)
      return true
    }
    if (s.id === 'stealth' && s.inputs[seat].b) {
      signal(s, xy(c.cell))
      return true
    }
    s.actors[seat].aim = xy(c.cell)
    return true
  }
  if (s.id === 'rts') {
    if (c.action === 1 && !s.workshop[seat] && s.funds[seat] >= 3) {
      s.funds[seat] -= 3
      s.workshop[seat] = true
      return true
    }
    if (c.action === 0 && s.funds[seat] >= 2 && s.production[seat].length < 5) {
      s.funds[seat] -= 2
      const q = s.production[seat]
      q.push(Math.max(s.tick, q.at(-1) || 0) + 42)
      return true
    }
    return false
  }
  if (s.id === 'loot' && c.action <= 1) {
    const p = s.actors[seat]
    if (p.level < 3 || p.boon) return false
    p.boon = c.action ? 'wind' : 'heart'
    if (!c.action) s.hp[seat] += 4
    return true
  }
  if (s.id === 'sport' && c.action === 0 && !s.actors[seat].sub) {
    s.actors[seat].sub = true
    s.actors[seat].boost = 360
    s.actors[seat].cool = 0
    return true
  }
  if (s.id === 'world' && c.action < 4)
    return travel(
      s,
      ...[
        [1, 0],
        [0, -1],
        [-1, 0],
        [0, 1],
      ][c.action],
    )
  return false
}
function recruit(s, k, paid = false) {
  if ((!paid && s.funds[k] < 2) || s.mobs.length >= 36) return false
  if (!paid) s.funds[k] -= 2
  s.trained[k]++
  s.mobs.push(
    obj(k ? 6.8 : 0.2, 3.5, 'orb', k ? 4 : 2, '', {
      team: k,
      hp: s.workshop[k] ? 4 : 2,
      cool: 0,
    }),
  )
  return true
}
function defense(s) {
  const t = s.tick
  if (t >= 120 && (t - 120) % 55 === 0 && s.wave < s.opt.waves * 5) {
    s.wave++
    s.mobs.push(
      obj(0, 0, 'wisp', 4, '', { d: 0, hp: 2 + Math.floor((s.wave - 1) / 5) }),
    )
  }
  for (const m of s.mobs) {
    m.d += s.tick < s.frost ? 0.008 : 0.025
    const j = Math.floor(m.d)
    if (j >= s.lane.length - 1) {
      m.hp = 0
      s.hp[0]--
      continue
    }
    const a = xy(s.lane[j]),
      b = xy(s.lane[j + 1])
    m.x = a.x + (b.x - a.x) * (m.d - j)
    m.y = a.y + (b.y - a.y) * (m.d - j)
  }
  for (const t of s.towers) {
    if (--t.cool > 0) continue
    const target = s.mobs.find(
      (m) => m.hp > 0 && dist(m, t) < 1.85 + 0.3 * t.level,
    )
    if (target) {
      t.cool = Math.ceil((44 - 6 * t.level) / (s.tick < s.surge ? 3 : 1))
      target.hp--
      t.beam = { x: target.x, y: target.y }
      if (!target.hp) {
        s.bank++
        award(s, 0)
      }
    }
  }
  s.mobs = s.mobs.filter((m) => m.hp > 0)
  if (s.hp[0] <= 0) finish(s, null, 'Gate breached')
  else if (s.wave === s.opt.waves * 5 && !s.mobs.length)
    finish(s, 0, 'Gate defended')
}
function armies(s) {
  for (const [i, q] of s.production.entries())
    if (q[0] <= s.tick && recruit(s, i, true)) q.shift()
  if (s.tick >= s.timeLeft * 60) {
    if (s.base[0] === s.base[1]) finish(s, null, 'Bases tied')
    else finish(s, s.base[0] > s.base[1] ? 0 : 1, 'Base advantage')
    return
  }
  if (s.tick % (s.id === 'moba' ? Math.floor(480 / s.opt.waves) : 120) === 1) {
    for (let i = 0; i < 2; i++) {
      s.funds[i] += s.opt.income || 2
      if (s.id === 'moba' || (i >= s.n && s.tick % ((4 - s.tier) * 120) === 1))
        recruit(s, i)
    }
  }
  for (const m of s.mobs) {
    if (m.hp <= 0) continue
    const k = m.team
    const enemy = s.mobs.find(
      (e) => e.team !== k && e.hp > 0 && dist(m, e) < 0.65,
    )
    if (enemy) {
      if (--m.cool <= 0) {
        m.cool = 30
        enemy.hp--
      }
    } else chase(s, m, s.target[k], 0.025)
    if (Math.abs(m.x - (k ? 0.2 : 6.8)) < 0.9 && Math.abs(m.y - 3.5) < 1) {
      m.hp = 0
      s.base[1 - k]--
      award(s, k)
      if (!s.base[1 - k]) {
        finish(s, k, 'Team ' + (k + 1) + ' wins')
        return
      }
    }
  }
  s.mobs = s.mobs.filter((m) => m.hp > 0)
}
// Quantize vehicle motion before hashing. atan2 and trig functions can differ in the last bit across runtimes.
const fixedPoint = (n) => Math.round(n * 1e7) / 1e7
function drive(s, p, k, input) {
  const flight = s.id === 'flight',
    dest = s.pads[p.progress % s.pads.length]
  if (input.bot) {
    p.angle = Math.atan2(dest.y - p.y, dest.x - p.x)
    p.speed = 0.026 + s.tier * 0.005
  } else if (p.aim) {
    p.angle = Math.atan2(p.aim.y - p.y, p.aim.x - p.x)
    p.speed = 0.053
    if (dist(p, p.aim) < 0.22) delete p.aim
  } else {
    p.angle += input.x * 0.055
    p.speed = clamp(
      (p.speed - input.y * 0.003) * 0.975,
      -0.035,
      input.b ? 0.026 : 0.084,
    )
  }
  if (input.a && !p.cool && !flight && p.progress > 0) {
    p.cool = 140
    p.turbo = 32
  }
  if (p.turbo) {
    p.turbo--
    p.speed = Math.min(0.1, p.speed + 0.012)
  }
  if (input.a && !p.cool && flight) {
    p.alt = (p.alt + 1) % 3
    p.cool = 18
  }
  p.angle = fixedPoint(p.angle)
  p.speed = fixedPoint(p.speed)
  p.x = fixedPoint(clamp(p.x + Math.cos(p.angle) * p.speed, 0, 7))
  p.y = fixedPoint(clamp(p.y + Math.sin(p.angle) * p.speed, 0, 7))
  if (dist(p, dest) < 0.72 && (!flight || p.alt === dest.alt)) {
    award(s, k)
    p.progress++
    if (!k) {
      dest.color = 5
      s.pads[p.progress % s.pads.length].color = 2
    }
    ;(p.splits ??= []).push(s.tick)
    if (p.progress >= (s.opt.laps || 1) * s.pads.length)
      finish(s, k, 'Pilot ' + (k + 1) + ' finishes')
  }
}
function hurt(s, k) {
  const p = s.actors[k]
  if (p.inv || p.guard) return
  s.hp[k]--
  p.inv = 75
  if (s.hp[k] <= 0 && s.id === 'duel')
    finish(s, 1 - k, 'Player ' + (2 - k) + ' wins')
}
function signal(s, p) {
  s.noise = { x: p.x, y: p.y, until: s.tick + 90 }
  for (const e of s.foes)
    if (dist(p, e) < 4) {
      e.mode = 'investigate'
      e.search = { x: p.x, y: p.y }
      e.until = s.tick + 90
    }
}
function pulse(s, k) {
  const p = s.actors[k]
  if (p.cool) return
  p.cool = p.boon === 'wind' ? 23 : 47
  if (s.id === 'stealth') {
    signal(s, p)
    return
  }
  p.pulse = 14
  for (const e of s.foes)
    if (dist(e, p) < 1.65) {
      e.x = 7 - e.x
      e.y = 7 - e.y
    }
  if (s.id === 'duel') {
    const e = s.actors[1 - k]
    if (dist(e, p) < 1.55) {
      hurt(s, 1 - k)
      move(s, e, e.x - p.x, e.y - p.y, 1.4)
    }
  }
  if (s.id === 'moba') {
    const rival = s.actors[1 - k]
    if (
      dist(p, s.target[k]) < 1.25 &&
      s.mobs.some(
        (m) => m.team === k && m.hp > 0 && Math.abs(m.x - (k ? 1 : 6)) < 2.8,
      )
    ) {
      s.base[1 - k]--
      award(s, k)
      if (s.base[1 - k] === 0) finish(s, k, 'Team ' + (k + 1) + ' wins')
    }
    if (dist(rival, p) < 1.55) {
      rival.cool = Math.max(rival.cool, 32)
      move(s, rival, rival.x - p.x || 1, rival.y - p.y, 0.65)
    }
    s.mobs.forEach((e) => {
      if (e.team !== k && dist(e, p) < 1.7) e.hp--
    })
  }
  if (s.id === 'royale') {
    for (const b of s.bots)
      if (dist(b, p) < 1.8 && --b.life === 0 && k === 0)
        s.knockouts = (s.knockouts || 0) + 1
    s.actors.forEach((e, j) => {
      if (k !== j && dist(p, e) < 1.5) hurt(s, j)
    })
  }
  if (s.id === 'expedition')
    s.actors.forEach((e, j) => {
      if (s.hp[j] <= 0 && dist(p, e) < 1.4) {
        s.hp[j] = 3
        e.inv = 90
      }
    })
}
function sport(s) {
  if (s.tick === s.timeLeft * 60 && !s.overtime) {
    if (s.scores[0] !== s.scores[1]) {
      standings(s)
      return
    }
    s.overtime = true
    s.timeLeft += 30
    s.note = 'Overtime · Next goal wins'
  }
  const b = s.ball
  b.dx *= 0.985
  b.dy *= 0.985
  b.x += b.dx
  b.y += b.dy
  if (b.y <= 0 || b.y >= 7) {
    b.dy *= -1
    b.y = clamp(b.y, 0, 7)
  }
  if (b.x < 0 || b.x > 7) {
    if (Math.abs(b.y - 3.5) < 1.85) {
      const k = b.x > 7 ? 0 : 1
      award(s, k)
      if (s.overtime || s.scores[k] >= s.opt.goals)
        finish(s, k, 'Team ' + (k + 1) + ' wins')
      b.x = b.y = 3.5
      b.dx = b.dy = 0
      s.actors[0].x = 1
      s.actors[1].x = 6
      for (const a of s.actors) {
        a.y = 3.5
        delete a.aim
        a.pulse = 0
      }
    } else {
      b.dx *= -1
      b.x = clamp(b.x, 0, 7)
    }
  }
  s.actors.forEach((p, i) => {
    if (dist(b, p) < 0.7) {
      b.dx = (b.x - p.x) * 0.17 + (i ? -1 : 1) * (p.pulse ? 0.14 : 0.036)
      b.dy = (b.y - p.y) * 0.18
    }
  })
}
export function update(s) {
  const { id, actors, opt: o, tick: t } = s
  if (id === 'defense') {
    defense(s)
    return
  }
  if (id === 'arena' && s.tier && t % 300 === 0 && s.foes.length < 5 + s.tier) {
    const e = enemies(s, 1)[0]
    e.x = actors[0].x < 3.5 ? 6 : 1
    e.y = actors[0].y < 3.5 ? 6 : 1
    s.foes.push(e)
    s.note = 'A new wisp approaches'
  }
  if (id === 'moba' || id === 'rts') armies(s)
  if (id === 'rts') return
  for (const e of s.foes) {
    if (id === 'stealth' && e.mode !== 'patrol') {
      if (t > e.until) e.mode = 'return'
      const target = e.mode === 'return' ? e.home : e.search
      e.angle = motionValue(s, Math.atan2(target.y - e.y, target.x - e.x))
      chase(s, e, target, 0.035)
      if (e.mode === 'return' && dist(e, target) < 0.15) e.mode = 'patrol'
      continue
    }
    if (id === 'scroll' && s.tier && t % 160 === 1) {
      e.dx = (t % 320 === 1 ? -1 : 1) * (0.025 + 0.008 * s.tier)
      e.dy = 0.019 + 0.004 * s.tier
    }
    axis(e, 'x', 'dx')
    axis(e, 'y', 'dy')
    e.angle += 0.026
    if (id === 'scroll' && e.dy < 0) {
      e.y = 0
      e.dy = Math.abs(e.dy)
      e.x = rnd(s, 70) / 10
    }
  }
  if (id === 'royale') {
    s.radius = Math.max(0.32, 5.1 - t / 400)
    for (const [j, b] of s.bots.entries()) {
      const stalk = s.tier && (Math.floor(t / 150) + j) % 5 === 0
      chase(
        s,
        b,
        stalk
          ? actors[0]
          : {
              x: motionValue(s, 3.5 + Math.sin(t / 60 + j) * 2),
              y: motionValue(s, 3.5 + Math.cos(t / 70 + j) * 2),
            },
        0.025,
      )
      if (t % 45 === 0 && dist(b, { x: 3.5, y: 3.5 }) > s.radius) b.life--
    }
    s.bots = s.bots.filter((b) => b.life > 0)
  }
  for (const [k, p] of actors.entries()) {
    if (s.result) return
    if (s.hp[k] <= 0 || t < p.stun) continue
    const target = id === 'sport' ? s.ball : actors[0]
    const input = s.inputs[k] || {
      x: target.x - p.x,
      y: target.y - p.y,
      a: id === 'duel' ? t % (125 - s.tier * 12) === 0 : t % 75 === 0,
      bot: true,
    }
    p.cool = Math.max(0, p.cool - 1)
    p.inv = Math.max(0, p.inv - 1)
    p.pulse = Math.max(0, (p.pulse || 0) - 1)
    if (id === 'race' || id === 'flight') {
      drive(s, p, k, input)
      continue
    }
    if (id === 'duel' && input.bot && s.tier > 0)
      input.b = (t + 17) % 155 < 8 * s.tier
    if (id === 'duel') {
      p.energy ??= 60
      p.guard = input.b && p.energy > 0
      p.energy = p.guard
        ? Math.max(0, p.energy - 1)
        : input.b
          ? 0
          : Math.min(60, p.energy + 1)
    }
    if (p.boost) p.boost--
    const speed =
      p.guard || (id === 'stealth' && input.b)
        ? 0.022
        : input.bot
          ? 0.023 + 0.003 * s.tier
          : p.boost
            ? 0.072
            : 0.056
    if (input.x || input.y) {
      delete p.aim
      move(s, p, input.x, input.y, speed)
      p.angle = motionValue(s, Math.atan2(input.y, input.x))
    } else if (p.aim) chase(s, p, p.aim, speed)
    if (input.a && !p.guard) pulse(s, k)
    for (const e of s.foes) {
      const cone =
        id === 'stealth' && dist(p, e) < 2.2 && dist(p, bearing(e, 1)) < 1.24
      if (t < p.cloak) continue
      if (cone && !input.b) {
        e.mode = 'pursue'
        e.search = { x: p.x, y: p.y }
        e.until = t + 60
      }
      if (dist(p, e) < 0.5 || (cone && !input.b)) hurt(s, k)
    }
    if (t < p.magnet)
      for (const star of s.drops) if (dist(p, star) < 3) chase(s, star, p, 0.11)
    for (let i = s.drops.length - 1; i >= 0; i--)
      if (dist(s.drops[i], p) < 0.65) {
        if (id === 'world')
          s.changes[s.zone] = (s.changes[s.zone] || 0) | (1 << s.drops[i].slot)
        s.drops.splice(i, 1)
        award(s, k, 1, 'pickup')
        if (['arena', 'scroll'].includes(id)) {
          s.streaks[k] = t - (p.lastStar ?? -500) < 110 ? s.streaks[k] + 1 : 1
          s.peak = Math.max(s.peak || 0, s.streaks[k])
          p.lastStar = t
          if (s.streaks[k] % 4 === 0) award(s, k, 1)
        }
        if (id === 'loot' || id === 'expedition' || id === 'world') {
          s.loot[k].push([t, s.zone || 0, s.scores[k]])
        }
        if (id === 'loot') {
          p.level++
          s.hp[k]++
        }
        if (id !== 'stealth' && id !== 'world') s.drops.push(scatter(s))
      }
    if (id === 'royale') {
      if (
        dist(p, { x: 3.5, y: 3.5 }) > s.radius ||
        s.bots.some((b) => dist(p, b) < 0.5)
      )
        hurt(s, k)
      if (
        !s.bots.length &&
        s.hp.filter((h) => h > 0).length === 1 &&
        s.hp[k] > 0
      )
        finish(s, k)
    }
    if (id === 'dungeon' || id === 'capture')
      for (const pad of s.pads)
        if (dist(p, pad) < 0.7 && !pad.on) {
          if (id === 'capture' && s.tier) {
            if (pad.last !== t) {
              pad.hold = (pad.hold || 0) + 1
              pad.last = t
            }
            pad.label = String(Math.ceil((24 * s.tier - pad.hold) / 6))
            if (pad.hold < 24 * s.tier) continue
            pad.label = '✓'
          }
          pad.on = true
          pad.color = 2
          award(s, k)
        }
    if (['arena', 'scroll'].includes(id) && s.scores[k] >= o.target)
      finish(s, k)
    if (id === 'capture' && s.pads.every((a) => a.on))
      finish(s, k, 'Points secured')
  }
  if (id === 'sport') sport(s)
  if (['dungeon', 'expedition', 'loot', 'stealth', 'world'].includes(id)) {
    s.open =
      id === 'dungeon'
        ? s.pads.every((p) => p.on)
        : s.scores.reduce((a, b) => a + b, 0) >= (o.target || 1)
    if (id === 'world') s.open &&= s.visited.length >= 1 + s.tier
    if (s.open && actors.every((p) => dist(p, { x: 6.8, y: 0.2 }) < 1.2))
      finish(s, 0, 'Party home')
  }
  if (!s.result && s.hp.every((h) => h <= 0)) finish(s, null, 'Party exhausted')
  if (!s.result && s.timeLeft && t >= 60 * s.timeLeft) {
    if (
      [
        'arena',
        'scroll',
        'capture',
        'stealth',
        'loot',
        'expedition',
        'flight',
        'dungeon',
      ].includes(id)
    )
      finish(s, null, 'Time expired')
    else standings(s)
  }
}
export function display(s, seat) {
  const { id, opt: o } = s,
    items = [],
    actions = []
  let info = s.timeLeft ? Math.ceil(s.timeLeft - s.tick / 60) + ' s' : ''
  if (s.lane) {
    items.push(
      ...s.lane.map((i) => piece(i, 'road', 3)),
      ...s.towers,
      ...s.mobs,
    )
    info =
      'Gate ' +
      s.hp[0] +
      ' · ' +
      s.bank +
      ' coins · Wave ' +
      Math.max(1, Math.ceil(s.wave / 5)) +
      '/' +
      o.waves
    return { items, actions, info }
  }
  if (id === 'rts' || id === 'moba') {
    items.push(
      ...s.mobs,
      obj(0.2, 3.5, 'tower', 2, s.base[0]),
      obj(6.8, 3.5, 'tower', 4, s.base[1]),
    )
    if (id === 'rts') {
      actions.push('Train · 2')
      if (!s.workshop[seat]) actions.push('Workshop · 3')
      items.push({ ...s.target[seat], shape: 'ring', color: 3 })
      return {
        items,
        actions,
        info:
          'Supplies ' +
          s.funds[seat] +
          ' · Queue ' +
          s.production[seat].length +
          ' · Bases ' +
          s.base.join(' / '),
      }
    }
  }
  if (s.ball) items.push(s.ball, obj(0, 3.5, 'ring', 2), obj(7, 3.5, 'ring', 4))
  if (id === 'world') {
    actions.push('East', 'North', 'West', 'South')
    info =
      s.region.name +
      ' (' +
      s.region.x +
      ', ' +
      s.region.y +
      ') · Visited ' +
      s.visited.length +
      (s.visited.length > s.tier ? ' ✓' : ' / ' + (1 + s.tier))
  }
  if (id === 'loot' && s.actors[seat].level >= 3 && !s.actors[seat].boon)
    actions.push('Heart +4', 'Faster pulse')
  if (id === 'sport' && !s.actors[seat].sub) actions.push('Substitute')
  if (s.overtime) info = 'Overtime · ' + info
  if (id === 'duel') info += ' · Guard ' + (s.actors[seat]?.energy ?? 60)
  if (s.streaks?.[seat] > 1) info += ' · ' + s.streaks[seat] + '× chain'
  if (s.noise?.until > s.tick)
    items.push(obj(s.noise.x, s.noise.y, 'ring', 3, '!'))
  if (id === 'stealth' && s.foes.some((x) => x.mode === 'pursue'))
    info += ' · Spotted'
  if (s.bots) items.push(...s.bots)
  if (['dungeon', 'expedition', 'loot', 'stealth', 'world'].includes(id))
    items.push(obj(6.8, 0.2, 'gate', s.open ? 2 : 4))
  items.push(
    ...s.drops,
    ...s.pads,
    ...s.foes,
    ...s.actors.filter(
      (p, i) => !p.hidden && (s.hp[i] > 0 || id === 'expedition'),
    ),
  )
  if (o.target) info += ' · Goal ' + o.target
  if (id === 'flight') info += ' · Altitude ' + s.actors[seat].alt
  if (id === 'race')
    info +=
      ' · Gate ' +
      (1 + (s.actors[seat].progress % s.pads.length)) +
      ' · Lap ' +
      Math.min(
        o.laps,
        1 + Math.floor(s.actors[seat].progress / s.pads.length),
      ) +
      '/' +
      o.laps
  return { items, actions, info }
}
