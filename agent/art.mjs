import { readFileSync } from 'node:fs'
import { idOf } from '../core/catalog.js'

// Only these local illustrations can enter an export. Neither the model nor a
// project file supplies paths. Keep every campaign on one small set of images.
const scenes = {
  orchard: 'wild-orchard',
  lagoon: 'harbor-valley',
  alpine: 'rime-peak',
  ember: 'dragon-valley',
}
const emblems = {
  match3: 'treasury/jewel-box',
  lines: 'games-night/marbles',
  cards: 'games-night/card-hand',
  quiz: 'delivery/recipe-book',
  push: 'farm-road/blue-cart',
  party: 'delivery/compass',
  story: 'delivery/letter',
  escape: 'treasury/treasure-map',
  rhythm: 'common-room/record-player',
  tactics: 'games-night/knight',
  rpg: 'pocket-dragons/moss-dragon',
  rogue: 'camp-packs/nocturne-pack',
  survival: 'camp-packs/root-pack',
  builder: 'cliffside/harbor-house',
  factory: 'clockwork-kit/pocket-dynamo',
  farm: 'garden-shed/watering-can',
  sandbox: 'cliffside/watchtower',
  empire: 'treasury/crown',
  defense: 'cliffside/lighthouse',
  rts: 'armory/knight-shield',
  moba: 'pocket-dragons/crystal-drake',
  platform: 'delivery/wing-star',
  explore: 'pocket-dragons/cloud-serpent',
  runner: 'delivery/wing-star',
  arena: 'arcade/boomerang',
  dungeon: 'camp-packs/ember-pack',
  expedition: 'adventurer-gems/amethyst-nodule',
  loot: 'treasury/coin-pouch',
  duel: 'clockwork-kit/steam-fist',
  stealth: 'camp-packs/storm-pack',
  scroll: 'astral/tucker-robot',
  capture: 'sports-club/archery-target',
  race: 'pit-lane/formula',
  flight: 'sky-festival/glider',
  sport: 'sports-club/netball',
  royale: 'treasury/tiara',
  world: 'delivery/route-map',
}
const pieces = {
  fruit: [
    'orchard/pear',
    'orchard/yellow-banana',
    'orchard/red-apple',
    'pocket-farm/blueberry',
    'orchard/grape-cluster',
    'orchard/pineapple',
  ],
  gems: [
    'adventurer-gems/emerald-drop',
    'adventurer-gems/citrine-cut',
    'adventurer-gems/rose-quartz',
    'adventurer-gems/blue-heart',
    'adventurer-gems/amethyst-nodule',
    'adventurer-gems/ivory-moon',
  ],
  treats: [
    'patisserie/mint-macaron',
    'patisserie/croissant',
    'patisserie/pink-doughnut',
    'patisserie/blueberry-cupcake',
    'patisserie/pretzel',
    'patisserie/ice-cream',
  ],
}
const tools = [
  'board-boosters/glove',
  'board-boosters/shuffle',
  'board-boosters/disco-wheel',
  'board-boosters/wand',
]
const dungeon = {
  gem1: 'wanderer/brass-key',
  gate: 'lost-causeway/ruin-door',
  orb: 'orchard/red-apple',
  pine: 'whisper-pines/pine',
  tower: 'cliffside/watchtower',
  gem4: 'lost-causeway/broken-column',
}

function mapArt(game, id) {
  if (game.view !== '2d' || !['rogue', 'rpg', 'survival'].includes(id)) return
  const walls = [game, ...(game.stages || []), ...(game.rooms || [])].flatMap(
    (r) => r.layout || [],
  )
  const used = new Set(
    id === 'survival' ? ['pine', 'orb'] : ['gem1', 'gate', 'orb'],
  )
  for (const n of walls) if (n >= 2) used.add(['pine', 'tower', 'gem4'][n - 2])
  return Object.fromEntries([...used].map((key) => [key, dungeon[key]]))
}

export function pieceHint(text) {
  if (
    /\b(fruits?|orchard fruit|apples?|pears?|berries|berry|bananas?|grapes?)\b/i.test(
      text,
    )
  )
    return 'fruit'
  if (
    /\b(treats?|sweets?|cand(?:y|ies)|pastr(?:y|ies)|patisserie|desserts?|bakery|do(?:ugh)?nuts?|cakes?|macarons?|cupcakes?)\b/i.test(
      text,
    )
  )
    return 'treats'
  if (/\b(gems?|jewels?|crystals?|diamonds?)\b/i.test(text)) return 'gems'
}

export const pieceNames = Object.keys(pieces)

function selection(game, hint) {
  const id = idOf(game)
  const theme = game.theme
  const scene =
    theme === 'orchard' && id === 'farm'
      ? 'appleacre-valley'
      : theme === 'orchard' && id === 'escape'
        ? 'last-lantern'
        : theme === 'lagoon' && id === 'race'
          ? 'lap-of-honor'
          : scenes[theme]
  const type = ['race', 'flight', 'runner', 'scroll'].includes(id)
    ? 'comet-relay'
    : 'mallow-post'
  if (id !== 'match3')
    return { type, scene, emblem: emblems[id], icons: mapArt(game, id) }
  const motif = pieceNames.includes(hint) ? hint : 'gems'
  const emblem =
    motif === 'fruit'
      ? 'pocket-farm/basket'
      : motif === 'treats'
        ? 'patisserie/berry-slice'
        : emblems.match3
  return {
    type,
    scene,
    emblem,
    motif,
    pieces: pieces[motif].slice(0, game.settings.colors),
    tools,
  }
}

export function sources() {
  const images = [
    ...Object.values(scenes),
    'appleacre-valley',
    'last-lantern',
    'lap-of-honor',
    ...Object.values(emblems),
    'pocket-farm/basket',
    'patisserie/berry-slice',
    ...Object.values(pieces).flat(),
    ...tools,
    ...Object.values(dungeon),
  ]
  return [
    ...new Set(images.map(imagePath)),
    fontPath('mallow-post'),
    fontPath('comet-relay'),
  ]
}

const imagePath = (name) =>
  'bright/' + name + (name.includes('/') ? '' : '/' + name) + '.webp'
const fontPath = (name) => 'type/' + name + '/' + name + '.woff2'
function inline(path, mime) {
  const url = new URL('../assets/fieldwork/' + path, import.meta.url)
  return 'data:' + mime + ';base64,' + readFileSync(url).toString('base64')
}
const image = (name) => inline(imagePath(name), 'image/webp')

export function artwork(game, style, hint) {
  if (style === 'compact') return { summary: { style } }
  const { type, scene, emblem, motif, pieces, tools, icons } = selection(
    game,
    hint,
  )
  return {
    summary: { style: 'painted', scene, motif },
    media: {
      type: inline(fontPath(type), 'font/woff2'),
      scene: scene && image(scene),
      emblem: image(emblem),
      motif,
      pieces: pieces?.map(image),
      tools: tools?.map(image),
      icons:
        icons &&
        Object.fromEntries(
          Object.entries(icons).map(([key, path]) => [key, image(path)]),
        ),
    },
  }
}
