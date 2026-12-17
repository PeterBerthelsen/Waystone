// Replay a conservative input policy through the actual fixed-tick movement code.
// A successful trace is a witness. A missed trace does not prove impossibility.
import { start, tick } from './simulation.js'
export function probe(L) {
  const s = start(L)
  if (L.arena)
    return {
      status: 'manual',
      reason: 'Arena patterns require a reflex playtest',
    }
  for (let i = 0; i < 60 * 75 && !s.result; i++) {
    const next = s.items.find((o) => !o.taken && o.z > s.z - 0.25)
    const dx = next ? next.x - s.x : 0
    const upcoming = L.hazards.find(
      (h) => h.kind !== 'weave' && h.z > s.z && h.z - s.z < 2.2,
    )
    const gap = L.gaps.some((g) => g > s.z && g - s.z < 2.2)
    tick(s, {
      x: Math.abs(dx) > 0.1 ? Math.sign(dx) : 0,
      z: 1,
      jump: !!upcoming || gap,
    })
  }
  return {
    status: s.result === 'win' ? 'passed' : 'manual',
    reason: s.result || 'Stalled',
    time: +s.time.toFixed(2),
    shards: s.score,
    hearts: s.health,
  }
}
