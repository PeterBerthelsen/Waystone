import { packOf } from '../core/catalog.js'
import { validate } from '../core/contract.js'
import { seq, shuffle } from '../core/math.js'

// The local model names a theme. Enforce connectivity and legal tile counts in code.
export function compose(game, prompt) {
  if (packOf(game).family !== 'grid') return game
  const style = prompt.match(
    /\b(pines?|forest|woodland|towers?|boulders?|rocky|ruins|grove)\b/i,
  )?.[1]
  if (!style) return game
  const value = /tower|ruin/i.test(style)
    ? 3
    : /rock|boulder/i.test(style)
      ? 4
      : 2
  const rng = { r: game.seed }
  const layout = game.layout?.slice() ?? Array(64).fill(0)
  if (layout.some(Boolean))
    return validate({ ...game, layout: layout.map((x) => (x ? value : 0)) })
  const cells = shuffle(
    rng,
    seq(64).filter(
      (i) => i > 1 && i < 62 && ![8, 55, 27, 28, 35, 36].includes(i),
    ),
  )
  let remaining = /dense|thick|many/i.test(prompt)
    ? 16
    : /sparse|few/i.test(prompt)
      ? 4
      : 9
  for (const i of cells) {
    layout[i] = value
    try {
      validate({ ...game, layout })
      remaining--
    } catch {
      layout[i] = 0
    }
    if (!remaining) break
  }
  return validate({ ...game, layout })
}
