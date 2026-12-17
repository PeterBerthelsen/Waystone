import { abilities } from './abilities.js'
import { validate } from './blueprint.js'
export const stepTime = 1 / 60
export function random(seed) {
  let state = seed >>> 0
  return () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
}
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n))
export const section = 10
export function compile(input) {
  const game = validate(input),
    arena = game.mode === 'survive',
    rng = random(game.seed)
  const rank = ['easy', 'normal', 'hard'].indexOf(game.difficulty)
  const length = game.course.length * section + 6
  const bends = [0],
    items = [],
    hazards = [],
    gaps = [],
    pads = []
  game.course.forEach((kind, i) => {
    const start = i * section
    bends.push(bends.at(-1) + (kind === 'left' ? -4 : kind === 'right' ? 4 : 0))
    if (arena) return
    const lane = (Math.floor(rng() * 3) - 1) * 1.8
    for (const offset of [2.5, 7.5])
      items.push({
        x: kind === 'weave' ? (offset < 5 ? -1.8 : 1.8) : i ? lane : 0,
        z: start + offset,
      })
    if (kind === 'gap') gaps.push(start + 5)
    if (kind === 'hurdle')
      hazards.push({ kind, x: 0, z: start + 5, w: 4, h: 0.82 })
    if (kind === 'patrol')
      hazards.push({
        kind,
        x: 0,
        z: start + 5,
        w: 0.78,
        h: 1.33,
        phase: rng() * 6,
      })
    if (kind === 'boost') pads.push({ x: lane, z: start + 5 })
    if (kind === 'weave')
      for (const s of [-1, 1])
        hazards.push({
          kind,
          x: -s * 1.8,
          z: start + 5 + s * 2,
          w: 1.74,
          h: 2.5,
        })
  })
  function center(z) {
    const t = clamp(z / section, 0, bends.length - 1),
      i = Math.floor(t)
    return (
      bends[i] +
      ((bends[i + 1] ?? bends[i]) - bends[i]) *
        (0.5 - 0.5 * Math.cos(Math.PI * (t - i)))
    )
  }
  return {
    game,
    arena,
    rank,
    length,
    center,
    items,
    hazards,
    gaps,
    pads,
    goal: Math.ceil(items.length * [0.4, 0.6, 0.8][rank]),
    limit: arena
      ? game.course.length * 5
      : Math.ceil(length / [3.5, 4.5, 5.5][rank]),
  }
}
export function start(level) {
  return {
    level,
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    time: 0,
    ticks: 0,
    jumps: 0,
    health: 4 - level.rank,
    score: 0,
    inv: 0,
    boost: 0,
    storm: -10,
    jumpHeld: false,
    dashHeld: false,
    dash: 0,
    cool: 0,
    dx: 0,
    dz: 1,
    running: false,
    wave: -1,
    items: structuredClone(level.items),
    hazards: structuredClone(level.hazards),
    pads: structuredClone(level.pads),
    result: '',
    events: [],
  }
}
function wave(s) {
  const n = Math.floor(s.time / 5)
  if (n === s.wave || n >= s.level.game.course.length) return
  s.wave = n
  const { rank, game } = s.level,
    kind = game.course[n]
  const rng = random(game.seed + n * 79)
  s.pads = kind === 'boost' ? [{ x: 0, z: 0 }] : []
  s.hazards = []
  for (
    let j = 0;
    j < (kind === 'weave' ? 5 : kind === 'patrol' ? 3 : 1) + rank;
    j++
  ) {
    const t = j * 2.4 + rng(),
      speed = 2.6 + rank * 0.7
    s.hazards.push({
      kind: 'patrol',
      x: Math.cos(t) * 7,
      z: Math.sin(t) * 6,
      vx: -speed * Math.cos(t),
      vz: -speed * Math.sin(t),
      w: 0.8,
      h: 1.33,
    })
  }
  s.events.push('wave')
}
function hit(s) {
  if (s.inv > 0) return
  s.inv = 1.4
  if (abilities[s.level.game.ability].onHit?.(s)) return
  s.health--
  s.events.push('hit')
  if (s.health <= 0) s.result = 'Out of hearts'
}
export function tick(s, input = {}) {
  s.events = []
  if (s.result) return
  const dt = stepTime,
    L = s.level,
    { arena, game, rank } = L
  s.time = ++s.ticks * dt
  if (arena) wave(s)
  for (const k of ['inv', 'boost', 'dash', 'cool'])
    s[k] = Math.max(0, s[k] - dt)
  let x = input.x || 0,
    z = input.z || 0
  const norm = Math.max(1, Math.hypot(x, z))
  x /= norm
  z /= norm
  const ability = abilities[game.ability]
  if (input.jump && !s.jumpHeld && (s.y === 0 || ability.canJump?.(s))) {
    s.jumps++
    s.vy = 9
    s.events.push('jump')
  }
  if (input.dash && !s.dashHeld && !s.cool) {
    s.cool = ability.cooldown ?? 1.35
    s.dash = 0.2
    s.dx = x
    s.dz = x || z ? z : 1
    s.events.push('dash')
  }
  s.jumpHeld = !!input.jump
  s.dashHeld = !!input.dash
  if (s.dash) {
    x = s.dx
    z = s.dz
  }
  s.running = !!(x || z)
  s.moveX = x
  s.moveZ = z
  const speed = s.dash ? 16 : s.boost ? 10 : 6.4,
    old = s.z
  s.x = clamp(s.x + x * dt * speed, arena ? -7 : -3.5, arena ? 7 : 3.5)
  s.z = clamp(s.z + z * dt * speed, arena ? -6 : 0, arena ? 6 : L.length)
  s.vy -= 24 * dt
  s.y = Math.max(0, s.y + s.vy * dt)
  if (!s.y) {
    s.vy = 0
    s.jumps = 0
  }
  for (const gap of L.gaps)
    if (Math.abs(gap - s.z) < 1.04 && !s.y && !s.dash) {
      s.z = gap + (old <= gap ? -2.3 : 2.3)
      s.boost = 0
      hit(s)
    }
  for (const h of s.hazards) {
    if (arena) {
      h.x += h.vx * dt
      h.z += h.vz * dt
      if (Math.abs(h.x) > 7 && h.x * h.vx > 0) h.vx *= -1
      if (Math.abs(h.z) > 6 && h.z * h.vz > 0) h.vz *= -1
    } else if (h.kind === 'patrol')
      h.x = 3 * Math.sin(h.phase + s.time * (1.4 + rank * 0.4))
    if (
      Math.abs(h.z - s.z) > (h.kind === 'weave' ? 1 : 0.58) ||
      Math.abs(h.x - s.x) > h.w ||
      s.y > h.h
    )
      continue
    if (h.kind === 'weave') {
      if (Math.abs(old - h.z) >= 1) s.z = old
      else s.x = h.x - Math.sign(h.x) * (h.w + 0.01)
    } else if (!s.dash) hit(s)
  }
  for (const p of s.pads)
    if (!p.used && Math.abs(p.x - s.x) < 1.3 && Math.abs(p.z - s.z) < 0.85) {
      p.used = true
      s.boost = 1.35
      s.events.push('boost')
    }
  for (const i of s.items)
    if (
      !i.taken &&
      Math.hypot(i.x - s.x, i.z - s.z) < (ability.radius ?? 1.2)
    ) {
      i.taken = true
      s.score++
      s.events.push('collect')
    }
  if (s.result) return
  if (game.mode === 'escape') {
    s.storm += dt * [3, 4.2, 5.2][rank]
    if (s.z <= s.storm) s.result = 'The mist caught you'
  }
  if (game.mode === 'sprint' && s.time > L.limit) s.result = 'Time ran out'
  if (
    arena
      ? s.time >= L.limit
      : s.z >= L.length && (game.mode !== 'collect' || s.score >= L.goal)
  )
    s.result = 'win'
}
export function objective(L) {
  return {
    survive: 'Dodge the wisps for ' + L.limit + ' seconds',
    collect: 'Gather ' + L.goal + ' shards and reach the gate',
    sprint: 'Reach the gate in ' + L.limit + ' seconds',
    escape: 'Stay ahead of the mist to the gate',
  }[L.game.mode]
}
