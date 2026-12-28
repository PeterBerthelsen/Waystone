import { rnd, seq, award, finish, clamp, motionValue } from '../core/math.js'
export function init(s) {
  s.actors = seq(s.n).map((k) => ({
    x: 0.35 + k * 0.4,
    y: 6.52,
    v: 0,
    ground: true,
    grace: 7,
    used: 0,
    dist: 0,
    buffer: 0,
    held: false,
    shape: 'hero',
    color: k ? 4 : 2,
    label: 'P' + (k + 1),
  }))
  s.platforms = [{ x: -0.5, y: 7.05, w: 8 }]
  s.stars = []
  if (s.id === 'runner') {
    s.hurdles = []
    for (let d = 5; d < s.opt.distance; d += s.tier ? 4.5 + rnd(s, 27) / 10 : 6)
      s.hurdles.push({ d, high: !!(s.tier && rnd(s, 3) === 0) })
    for (const a of s.actors) a.badges = []
  }
  if (s.id === 'platform' && s.tier)
    s.switches = [
      { x: 6, y: 5.5 },
      ...(s.tier === 2 ? [{ x: 1, y: 2.44 }] : []),
    ]
  if (s.id === 'explore' && s.tier) s.shrine = { x: 1, y: 4.48 }
  if (s.id !== 'runner') {
    for (let i = 0; i < 6; i++) {
      const p = { x: i % 2 === 0 ? 3 : -0.25, y: 6 - i * 1.02, w: 4.1 }
      s.platforms.push(p)
      if (i < (s.opt.stars || 1))
        s.stars.push({
          x: i % 2 === 0 ? 6 : 1,
          y: p.y - 0.55,
          shape: 'star',
          color: 3,
        })
    }
    if (s.id === 'explore') {
      s.stars[0].x = 6
      s.stars[0].y = 4.45
      s.platforms.splice(5, 1)
    }
  }
}
export function act(s, k, c) {
  if (c.cell !== undefined) {
    s.actors[k].aim = c.cell % 8
    s.actors[k].buffer = 8
    return true
  }
  return false
}
export function update(s) {
  const run = s.id === 'runner'
  s.platforms.forEach((a, i) => {
    if (i === 3) {
      const prev = a.x
      a.x = motionValue(
        s,
        3 + (0.38 + 0.11 * s.tier) * Math.sin(s.tick / (60 - s.tier * 8)),
      )
      for (const p of s.actors)
        if (p.ground && p.surface === i) p.x = clamp(p.x + a.x - prev, 0, 7)
    }
  })
  for (const [k, p] of s.actors.entries()) {
    if (s.hp[k] <= 0) continue
    const input = s.inputs[k]
    if (input.a && !p.held) p.buffer = 8
    p.held = input.a
    if (p.buffer > 0 && (p.grace > 0 || (s.wing && p.used < 2))) {
      p.v = -0.215
      p.buffer = 0
      p.grace = 0
      p.used++
      p.ground = false
    }
    if (input.x) delete p.aim
    const vx = p.aim == null ? input.x : clamp((p.aim - p.x) * 5, -1, 1)
    p.x = run ? 1 : clamp(p.x + vx * 0.078, 0, 7)
    p.buffer--
    p.grace--
    const prev = p.y
    p.v = Math.min(s.tick < p.float ? 0.044 : 0.31, p.v + 0.014)
    p.y += p.v
    if (p.y < 0.05) {
      p.y = 0.05
      p.v = 0
    }
    p.ground = false
    for (const [idx, a] of s.platforms.entries())
      if (
        p.v >= 0 &&
        p.x >= a.x - 0.12 &&
        p.x <= a.x + a.w + 0.12 &&
        prev <= a.y - 0.5 &&
        p.y >= a.y - 0.5
      ) {
        p.y = a.y - 0.5
        p.v = 0
        p.ground = true
        p.surface = idx
        if (idx === 3 && !s.checkpoint) {
          s.checkpoint = { x: 3.7, y: a.y - 0.5 }
          s.note = 'Checkpoint reached'
        }
        p.used = 0
        p.grace = 7
      }
    if (run) {
      p.dist += 0.062
      if (p.dist >= ((p.splits?.length || 0) + 1) * 15)
        (p.splits ??= []).push(s.tick)
      if (p.dist >= s.opt.distance) {
        s.scores[k] = s.opt.distance
        finish(s, k, 'Player ' + (k + 1) + ' finishes')
        return
      }
      const hit = s.hurdles.find((h) => Math.abs(h.d - p.dist) < 0.44)
      if (hit && p.y < 5.18 && !p.badges.includes(hit.d)) {
        p.badges.push(hit.d)
        if (p.badges.length % 3 === 0) s.hp[k] = Math.min(5, s.hp[k] + 1)
        s.note = 'Sky tokens · ' + p.badges.length
        s.spark = 10
      }
      if (
        hit &&
        !(s.tick < p.phase) &&
        p.y > (hit.high ? 5.45 : 5.85) &&
        p.dist > (p.last || 0)
      ) {
        p.last = p.dist + 2
        s.hp[k]--
        p.dist = Math.max(0, p.dist - 1.4)
      }
      s.scores[k] = Math.floor(p.dist)
    } else {
      s.stars = s.stars.filter((star) => {
        if (Math.hypot(p.x - star.x, p.y - star.y) > 0.7) return true
        award(s, k, 1, 'pickup')
        if (s.id === 'explore') s.wing = true
        return false
      })
      if (
        s.checkpoint &&
        p.y > 6.2 &&
        !s.stars.some((st) => st.y > s.checkpoint.y + 0.1)
      ) {
        p.x = s.checkpoint.x
        p.y = s.checkpoint.y
        p.v = 0
        p.grace = 7
        p.used = 0
        delete p.aim
        s.note = 'Back at the flag'
      }
      if (s.switches)
        for (const plate of s.switches)
          if (!plate.on && Math.hypot(plate.x - p.x, plate.y - p.y) < 0.65) {
            plate.on = true
            s.spark = 14
            s.note = 'Switch lit'
          }
      if (
        s.shrine &&
        s.wing &&
        !s.shrine.on &&
        Math.hypot(p.x - 1, p.y - 4.48) < 0.64
      ) {
        s.shrine.on = true
        s.note = 'Wing attuned · Gate open'
      }
      if (unlocked(s) && p.y < 0.75 && p.x < 1.6) finish(s, k)
    }
  }
  if (s.id === 'runner' && s.hp.every((x) => x <= 0))
    finish(s, null, 'Run over')
}
function unlocked(s) {
  return (
    !s.stars.length &&
    (!s.switches || s.switches.every((p) => p.on)) &&
    (!s.shrine || s.shrine.on)
  )
}
export function display(s, seat) {
  const items = [...s.stars]
  if (s.checkpoint)
    items.push({ ...s.checkpoint, shape: 'ring', color: 2, label: '✓' })
  if (s.id === 'runner') {
    const p = s.actors[seat]
    for (const { d, high } of s.hurdles)
      if (d > p.dist - 1.6 && d < p.dist + 7) {
        const x = d - p.dist + 1
        items.push({ x, y: 6.61, shape: 'crate', color: 4 })
        if (high) items.push({ x, y: 6.15, shape: 'crate', color: 4 })
        if (!p.badges.includes(d))
          items.push({ x, y: 4.88, shape: 'star', color: 3 })
      }
    for (const a of s.actors)
      if (Math.abs(p.dist - a.dist) < 7)
        items.push({ ...a, x: 1 + a.dist - p.dist })
  } else
    items.push(
      ...[...(s.switches || []), ...(s.shrine ? [s.shrine] : [])].map((t) => ({
        ...t,
        shape: 'ring',
        color: t.on ? 2 : 4,
        label: t.on ? '✓' : '+',
      })),
      { x: 1, y: 0.42, shape: 'gate', color: unlocked(s) ? 2 : 4 },
      ...s.actors,
    )
  return {
    items,
    actions: [],
    info:
      s.id === 'runner'
        ? Math.floor(s.actors[seat].dist) +
          ' / ' +
          s.opt.distance +
          ' m · ' +
          s.actors[seat].badges.length +
          ' tokens'
        : s.shrine && s.wing && !s.shrine.on
          ? 'Return to the left shrine'
          : s.switches
            ? s.stars.length +
              ' stars · ' +
              s.switches.filter((p) => !p.on).length +
              ' switches left'
            : s.wing
              ? 'Double jump active'
              : s.stars.length + ' stars left',
  }
}
