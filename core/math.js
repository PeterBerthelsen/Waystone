import { neighbors } from './contract.js'
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
// Browsers can disagree on the last bit of a trigonometric result. Keep
// state at the same precision as the vehicle simulation.
export const motionValue = (s, n) =>
  s.motionV === 2 ? Math.round(n * 1e7) / 1e7 : n
export const seq = (n) => Array.from({ length: n }, (_, i) => i)
export function rnd(s, n) {
  s.r = (Math.imul(s.r, 1664525) + 1013904223) >>> 0
  return Math.floor((s.r / 4294967296) * n)
}
export function shuffle(s, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rnd(s, i + 1)
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}
export const range = (a, b) =>
  Math.abs((a % 8) - (b % 8)) + Math.abs((a >> 3) - (b >> 3))
export function path(a, b, open, w = 8, h = w) {
  const paths = new Map([[a, []]])
  for (const [i, steps] of paths) {
    if (i === b) return steps
    for (const j of neighbors(i, w, h))
      if (!paths.has(j) && open(j)) paths.set(j, [...steps, j])
  }
  return null
}
export function award(s, seat, amount = 1, event = 'point') {
  s.scores[seat] += amount
  fire(s, seat, event)
}
export function fire(s, seat, event) {
  const n = (s.counts[seat][event] = (s.counts[seat][event] || 0) + 1)
  for (const [i, r] of (s.game.rules || []).entries())
    if (event === r.event && n % r.every === 0) {
      if (r.effect === 'bonus') s.scores[seat] += r.amount
      if (r.effect === 'heal') s.hp[seat] = Math.min(12, s.hp[seat] + r.amount)
      if (r.effect === 'spark') s.spark = 24
      s.trace = [...s.trace.slice(-6), [s.tick, i, seat, event]]
    }
}
export function finish(s, seat = null, message = '') {
  s.result =
    message ||
    (seat === null
      ? 'Draw'
      : s.n === 1
        ? 'Stage clear'
        : 'Player ' + (seat + 1) + ' wins')
  s.winner = seat
}
export function standings(s) {
  const top = Math.max(...s.scores)
  finish(
    s,
    s.scores.filter((v) => v === top).length === 1
      ? s.scores.indexOf(top)
      : null,
  )
}
export function next(s) {
  fire(s, s.turn, 'round')
  s.turn = (s.turn + 1) % s.n
}
export const xy = (i, w = 8) => ({ x: i % w, y: Math.floor(i / w) })
export const piece = (i, shape, color, label = '', w = 8) => ({
  ...xy(i, w),
  shape,
  color,
  label: String(label),
})
