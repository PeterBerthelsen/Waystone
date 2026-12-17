import { createContent, route } from './author.js'
import { validate } from '../core/contract.js'
import { packs } from '../core/catalog.js'
import { model } from './model.js'
import { existsSync, readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { atLevel } from '../core/campaign.js'
import { create, display } from '../core/runtime.js'
const folder = process.argv[2] || 'dist/tour',
  test = { model: await model(), rows: [] }
mkdirSync(folder, { recursive: true })
const previous =
  process.argv.includes('--resume') && existsSync(folder + '/results.json')
    ? JSON.parse(readFileSync(folder + '/results.json')).rows
    : []
const names = [
  'a cherry soda bottling contest',
  'a coral reef at low tide',
  'the royal night market',
  'an interplanetary school trip',
  'sorting parcels on an airship',
  'a compass that tells riddles',
  'a postmaster who delivers memories',
  'a clockmaker stranded in an observatory',
  'a firefly orchestra',
  'the last lighthouse',
  'a lantern parade of forest spirits',
  'a salt mine lost beneath the waves',
  'a winter camp in the north',
  'a harbour for migrating whales',
  'clockwork bees delivering pollen',
  'a rooftop vegetable garden',
  'skyline architects on floating islands',
  'a council of trading islands',
  'a hilltop bell tower at dusk',
  'a race to settle the copper frontier',
  'the three crossings at moonrise',
  'climbing a giant wind chime',
  'a moth recovering its wings',
  'a midnight train running late',
  'a falling star festival',
  'restoring a sunken temple',
  'a crystal cave rescue',
  'an amber collector in the dunes',
  'rivals at a spring dance',
  'a velvet thief in the snow',
  'sailing through drifting lanterns',
  'a relay through the salt flats',
  'a sunset canyon grand prix',
  'an alpine postal service',
  'a seaside cup final',
  'the last island above the tide',
  'a cartographer mapping the tides',
]
const prompts = [
  'match-three',
  'abstract board',
  'trick taking card game',
  'trivia quiz on planets',
  'crate puzzle',
  'party game',
  'visual novel with a lost key',
  'escape room',
  'rhythm game',
  'tactical RPG',
  'creature collection',
  'roguelike',
  'survival crafting',
  'city builder',
  'factory game',
  'farming game',
  'voxel sandbox',
  '4x',
  'tower defense',
  'real-time strategy',
  'MOBA',
  'precision platformer',
  'metroidvania',
  'endless runner',
  '2D arena',
  'action adventure',
  'cave expedition',
  'action RPG',
  'brawler',
  'stealth',
  'scrolling arcade',
  'capture points',
  'car racing',
  'flight simulator',
  'soccer',
  'battle royale',
  'shared world',
]
for (const [i, p] of packs.entries()) {
  const prev = previous.find((r) => r.id === p.id)
  if (
    prev?.intent &&
    prev?.initialized &&
    existsSync(folder + '/' + p.id + '.json')
  ) {
    test.rows.push(prev)
    continue
  }
  const view = i % 3 === 1 ? '3D' : '2D'
  const prompt =
    'Design a solo ' +
    view +
    ' ' +
    prompts[i] +
    ' campaign. Three stages inspired by ' +
    names[i] +
    '. Give it a fresh title.'
  const row = { id: p.id, prompt, ...(prev ? { priorError: prev.error } : {}) },
    start = Date.now()
  try {
    row.routed = route(prompt).id === p.id
    if (!row.routed) throw Error('routed to ' + route(prompt).id)
    const g = validate(await createContent(prompt))
    row.talents = g.stages.map((l) => l.talent)
    row.valid = true
    row.intent =
      g.pack === p.id + '@1' &&
      g.profile === 'solo' &&
      g.stages?.length === 3 &&
      g.view === view.toLowerCase()
    row.unique = new Set(g.stages.map((x) => x.name)).size === 3
    row.initialized = g.stages.every((l, j) => !!display(create(atLevel(g, j))))
    row.title = g.title
    writeFileSync(folder + '/' + p.id + '.json', JSON.stringify(g, null, 2))
  } catch (e) {
    row.error = e.message
  }
  row.ms = Date.now() - start
  test.rows.push(row)
  writeFileSync(folder + '/results.json', JSON.stringify(test, null, 2))
  console.log(row.id, row.ms, row.intent, row.error || row.title)
}
writeFileSync(folder + '/results.json', JSON.stringify(test, null, 2))
if (test.rows.some((x) => !x.intent || !x.initialized)) process.exitCode = 1
