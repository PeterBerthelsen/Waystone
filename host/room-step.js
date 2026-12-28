import { neighbors } from '../core/contract.js'
import { range } from '../core/math.js'

// Keep object identity until the turn resolves. Equal enemies can move in
// opposite directions, and a defeated enemy disappears from the unit list.
export function roomPositions(s) {
  return {
    hero: s.hero,
    room: s.chamber,
    units: new Map(s.units.map((u) => [u, u.i])),
  }
}

export function roomStep(before, s, start, facing) {
  if (before.room !== s.chamber || range(before.hero, s.hero) !== 1) return
  const angle = Math.atan2(
    (s.hero >> 3) - (before.hero >> 3),
    (s.hero % 8) - (before.hero % 8),
  )
  const turn = Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing))
  const units = s.units.filter((u) => range(u.i, s.hero) <= 4)
  return {
    start,
    end: start + 165,
    facing,
    turn,
    angle,
    from: [...units.map((u) => before.units.get(u)), before.hero],
  }
}

export function roomView(v, s, motion, time, direction) {
  v.reach = neighbors(s.hero, 8).filter((i) => !s.walls[i])
  const actors = v.items.filter((m) => m.shape === 'hero')
  const hero = actors.at(-1)
  if (!hero) return
  hero.angle = direction
  if (!motion) return
  const t = Math.max(
    0,
    Math.min(1, (time - motion.start) / (motion.end - motion.start)),
  )
  const f = t * t * (3 - 2 * t)
  hero.angle = motion.facing + motion.turn * Math.min(1, t * 2)
  for (const [k, actor] of actors.entries()) {
    const i = motion.from[k]
    if (i === undefined) continue
    actor.x = (i % 8) + (actor.x - (i % 8)) * f
    actor.y = (i >> 3) + (actor.y - (i >> 3)) * f
  }
}
