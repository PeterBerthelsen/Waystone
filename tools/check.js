import { compile } from '../engine/simulation.js'
import { probe } from '../engine/probe.js'
import { probeGame } from '../core/runtime.js'
export function check(g) {
  return g.format === 2 ? probeGame(g) : probe(compile(g))
}
