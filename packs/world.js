import { rnd, shuffle, seq } from '../core/math.js'
// Each region has its own random stream. Only the nine nearby map tiles stay resident.
// Persistent edits are twelve-bit pickup masks stored separately from rendered objects.
const side = 65,
  edge = 32
const key = (x, y) => (y + edge) * side + x + edge
const inside = (x, y) => Math.max(Math.abs(x), Math.abs(y)) <= edge
function tile(s, x, y, full) {
  const id = key(x, y),
    rng = { r: (Math.imul(id + 1, 2654435761) ^ s.game.seed) >>> 0 }
  const biome = rnd(rng, 4),
    name =
      ['Pearl', 'Reed', 'Mist', 'Cinder'][biome] +
      ' ' +
      ['Cay', 'Harbor', 'Inlet', 'Bay', 'Rock'][rnd(rng, 5)]
  const patch = { x, y, id, biome, name }
  if (full) {
    patch.height = seq(81).map((i) => {
      const u = (i % 9) - 4,
        v = Math.floor(i / 9) - 4
      return Math.max(
        0,
        Math.round((17 - u * u - v * v) * (0.4 + biome * 0.22)) + rnd(rng, 5),
      )
    })
    const slots = shuffle(
      rng,
      seq(64).filter((i) => ![7, 48, 49, 56].includes(i)),
    ).slice(0, 12)
    patch.drops = slots
      .map((i, slot) => ({
        x: 0.28 + (i % 8) * 0.92,
        y: 0.28 + (i >> 3) * 0.92,
        slot,
        shape: 'star',
        color: 3,
      }))
      .filter((d) => !((s.changes[id] || 0) & (1 << d.slot)))
  }
  return patch
}
export function enterRegion(s, x, y) {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !inside(x, y))
    return false
  const { drops, ...region } = tile(s, x, y, true)
  s.region = region
  s.drops = drops
  s.zone = region.id
  if (!s.visited.includes(s.zone)) s.visited.push(s.zone)
  s.zones = []
  for (let j = y - 1; j <= y + 1; j++)
    for (let i = x - 1; i <= x + 1; i++)
      if (inside(i, j)) s.zones.push(tile(s, i, j, false))
  s.chart = s.zones.map((z) => [
    z.x - x,
    z.y - y,
    z.biome,
    s.visited.includes(z.id),
  ])
  return true
}
export function travel(s, dx, dy, explore = false) {
  if (s.game.profile === 'room' && s.tick < (s.ferry || 0)) return false
  const { x, y } = s.region
  if (explore) {
    const z = s.zones.find((z) => !s.visited.includes(z.id))
    if (!z) return false
    dx = z.x - x
    dy = z.y - y
  }
  if (!enterRegion(s, x + dx, y + dy)) return false
  s.ferry = s.tick + 45
  for (const a of s.actors) {
    a.x = dx > 0 ? 0 : dx < 0 ? 7 : 3.5
    a.y = dy > 0 ? 0 : dy < 0 ? 7 : 3.5
    delete a.aim
  }
  s.note = s.region.name + ' · ' + s.drops.length + ' relics left'
  return true
}
export function heightAt(region, x, y) {
  const u = Math.max(0, Math.min(7.999, x + 0.5)),
    v = Math.max(0, Math.min(7.999, y + 0.5))
  const i = Math.floor(u) + Math.floor(v) * 9,
    h = region.height
  const a = u % 1,
    b = v % 1
  return (
    ((h[i] * (1 - a) + h[i + 1] * a) * (1 - b) +
      (h[i + 9] * (1 - a) + h[i + 10] * a) * b) *
    0.022
  )
}
