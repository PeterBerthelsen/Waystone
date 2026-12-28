import { validate } from '../core/contract.js'
import { atLevel } from '../core/campaign.js'
import { restore } from '../core/runtime.js'
import { compose } from '../tools/compose.js'
import { solve } from '../tools/verify-packs.js'

// Words are the entire interface to the layout builder. The host chooses all
// cells, keeps both entrances clear and checks the route before saving it.
const names = {
  pines: [
    'Pine walk',
    'Fern hollow',
    'Wild orchard',
    'Timber court',
    'Briar trail',
    'Fir bend',
    'Moss garden',
    'Oak grove',
  ],
  towers: [
    'Watchtower',
    'Lantern wall',
    'Clock court',
    'Old rampart',
    'Gatehouse',
    'West keep',
    'Great stair',
    'Citadel',
  ],
  boulders: [
    'Moon quarry',
    'Crystal cave',
    'Stone pass',
    'Slate court',
    'Sunken mine',
    'Deep ravine',
    'Echo gorge',
    'Star vault',
  ],
}
export const scenery = Object.keys(names)

export function roomHints(prompt) {
  const words =
    prompt.match(
      /\b(?:pines?|grove|forest|woodland|watchtowers?|towers?|ruins?|quarr(?:y|ies)|boulders?|rocky|caves?)\b/gi,
    ) || []
  return [
    ...new Set(
      words.map((word) =>
        /tower|ruin/i.test(word)
          ? 'towers'
          : /quarr|boulder|rock|cave/i.test(word)
            ? 'boulders'
            : 'pines',
      ),
    ),
  ]
}

export function linkedRooms(game, pins, hint) {
  const { stages, ...base } = game
  const chosen = pins.scenery.length
    ? pins.scenery
    : scenery.includes(hint)
      ? [hint, ...scenery.filter((x) => x !== hint)]
      : scenery
  const density = pins.prompt.match(/\b(dense|sparse|thick)\b/i)?.[0] || ''
  const tries = Array(pins.rooms).fill(0)
  function room(i) {
    const kind = chosen[i % chosen.length]
    const seed = (base.seed + i * 401) % 100000
    const pattern = (seed + tries[i] * 7919) % 100000
    const layout = compose(
      { ...base, seed: pattern },
      density + ' ' + kind,
    ).layout
    return { name: names[kind][Math.floor(i / chosen.length)], seed, layout }
  }
  const result = {
    ...game,
    rooms: Array.from({ length: pins.rooms }, (_, i) => room(i)),
  }
  // A connected map can still send the player into too many enemies. Vary
  // only the unsolved room's scenery. A brief's seed and rules stay fixed.
  for (;;) {
    const blocked = stages
      .map((_, i) => solve(atLevel(result, i)))
      .find((run) => run.winner !== 0)
    if (!blocked) break
    const index = restore(blocked.replay).s.chamber
    if (++tries[index] >= 16) break
    result.rooms[index] = room(index)
  }
  return validate(result)
}
