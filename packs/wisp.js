import { neighbors } from '../core/contract.js'
import { range, path } from '../core/math.js'
export function moveWisp(s, u) {
  const policy = s.game.wisp
  const sequence =
    range(u.i, s.hero) <= policy.radius ? policy.alert : policy.idle
  const cmd = sequence[s.round % sequence.length]
  const open = (j) =>
    !s.walls[j] && j !== 63 && !s.units.some((v) => v.i === j && v.hp > 0)
  const options = neighbors(u.i, 8).filter((j) => j !== s.hero && open(j))
  let next
  if (cmd === 'seek') next = path(u.i, s.hero, open)?.[0]
  else if (cmd === 'flee')
    next = options.find((j) => range(j, s.hero) > range(u.i, s.hero))
  else next = u.i + { east: 1, west: -1, north: -8, south: 8, wait: 0 }[cmd]
  if (options.includes(next)) u.i = next
}
