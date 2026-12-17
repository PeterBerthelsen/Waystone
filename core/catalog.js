// Each pack declares the sessions its rules actually handle. New code is installed at build time.
export const themes = {
  lagoon: [
    '#061f30',
    '#104458',
    '#22d2b5',
    '#ffca66',
    '#ff766a',
    '#97baff',
    '#de88f8',
    '#f1f7fb',
  ],
  orchard: [
    '#1a1731',
    '#43385c',
    '#9ee974',
    '#ffc858',
    '#ff6d76',
    '#58d7ff',
    '#c689ff',
    '#fff5df',
  ],
  alpine: [
    '#101e3b',
    '#264670',
    '#5de5d2',
    '#ffe49b',
    '#ff897a',
    '#77adff',
    '#d3a5fd',
    '#f6ffff',
  ],
  ember: [
    '#270f1b',
    '#632d35',
    '#80dcbc',
    '#ffc366',
    '#fd665c',
    '#6bbaf8',
    '#ee91dd',
    '#fff0d7',
  ],
}
export const catalog = {}
function pack(
  id,
  name,
  family,
  description,
  aliases,
  options = {},
  flags = '',
) {
  const clock =
    family === 'action' || family === 'platform'
      ? 'fixed'
      : id === 'rhythm'
        ? 'audio'
        : 'turn'
  const multi = flags.includes('M'),
    secret = flags.includes('H')
  const profiles = ['solo']
  if (multi) profiles.push('room')
  if (multi && clock === 'turn' && !secret) profiles.push('local', 'hub')
  if (id === 'cards' || id === 'party') profiles.push('local')
  if (id === 'runner') profiles.push('hub')
  if (multi && clock === 'fixed' && !secret) profiles.push('couch')
  catalog[id] = {
    id,
    name,
    family,
    clock,
    description,
    aliases: aliases.split('|'),
    options,
    profiles,
    secret,
    version: 1,
    art: flags.includes('A')
      ? 'alpine'
      : flags.includes('E')
        ? 'ember'
        : flags.includes('O')
          ? 'orchard'
          : 'lagoon',
  }
}
pack(
  'match3',
  'Orchard Rush',
  'table',
  'Swap adjacent gems to match three or more. Reach the target before running out of moves.',
  'match-three|match 3|match-3|match three|jewel|gem swap|tile puzzle',
  { colors: [4, 6, 5], moves: [8, 60, 24], target: [100, 5000, 900] },
  'O',
)
pack(
  'lines',
  'Coral Lines',
  'table',
  'Place a stone to connect an unbroken line before your opponent.',
  'abstract board|board game|tabletop|connect four|four in a row|connect 4|tic tac toe|line game',
  { line: [3, 6, 4] },
  'M',
)
pack(
  'cards',
  'Crown & Current',
  'table',
  'Choose a card. Highest rank claims the trick. The crown suit beats other suits.',
  'card game|hidden hands|deckbuild|deck build|drafting|trick taking|playing cards',
  { rounds: [3, 9, 6] },
  'MH',
)
pack(
  'quiz',
  'Wild Wisdom',
  'table',
  'Choose the right answer. Take turns and build a lead.',
  'quiz|trivia|learning game|question bank|word game',
  { rounds: [2, 10, 6] },
  'MO',
)
pack(
  'push',
  'Lantern Freight',
  'table',
  'Tap a neighboring tile to push each crate onto a gold dock. Undo a mistake with the back arrow.',
  'sokoban|push puzzle|logic puzzle|spatial puzzle|crate puzzle',
  { crates: [1, 3, 2] },
  'A',
)
pack(
  'party',
  'Secret Compass',
  'table',
  'Decode the compass clue. Each player gets one sealed vote per round.',
  'party game|social deduction|secret roles|voting game',
  { rounds: [2, 8, 4] },
  'MH',
)
pack(
  'story',
  'The Last Ferry',
  'table',
  'Choose a path through the isles. Your decisions change the ending.',
  'visual novel|interactive fiction|branching story|dialogue game',
  {},
  'O',
)
pack(
  'escape',
  'Observatory',
  'table',
  'Investigate the room. Combine clues to unlock the observatory.',
  'escape room|point and click|hidden object|adventure puzzle',
  {},
  'MA',
)
pack(
  'rhythm',
  'Neon Pulse',
  'table',
  'Tap a lane as its note crosses the gold line. Use 1–4 or touch.',
  'rhythm|music game|beat map|beatmap',
  { bpm: [60, 180, 96], beats: [12, 96, 32], offset: [-200, 200, 0] },
  'O',
)
pack(
  'tactics',
  'Tidebound',
  'grid',
  'Select a scout, then move or challenge a nearby rival. Hold the beacon for three turns.',
  'tactical rpg|tactics|grid strategy|turn based strategy|turn-based strategy',
  { hold: [2, 8, 3] },
  'M',
)
pack(
  'rpg',
  'Willow League',
  'grid',
  'Recruit the spirits, train your team and defeat the keeper at the far gate.',
  'creature|turn based rpg|turn-based rpg|monster collection|monster taming|companion rpg',
  { spirits: [2, 5, 3] },
  'O',
)
pack(
  'rogue',
  'Moon Vault',
  'grid',
  'Explore the dark, find the key and reach the door. Enemies move when you do.',
  'roguelike|roguelite|rogue-like|rogue-lite|procedural dungeon',
  { foes: [1, 8, 3] },
  'E',
)
pack(
  'survival',
  'Pine & Flint',
  'grid',
  'Gather wood and fruit, craft a shelter and survive the nights.',
  'survival crafting|survival and crafting|survive the night|crafting game',
  { days: [2, 7, 3] },
  'A',
)
pack(
  'builder',
  'Harbor Works',
  'grid',
  'Connect houses and workshops to the main road. End each month with a balanced budget.',
  'city builder|city-builder|city building|city-building|tycoon|town simulator|management game',
  { months: [5, 24, 12] },
  'A',
)
pack(
  'factory',
  'Copper Valley',
  'grid',
  'Connect the mine on the left to the mill with belts. Sell finished goods to meet quota.',
  'factory|automation|production chain|conveyor',
  { quota: [3, 16, 6] },
  'E',
)
pack(
  'farm',
  'Honey Acre',
  'grid',
  'Plant crops, water them each day and harvest before winter.',
  'farming|farm sim|cozy|life sim|farm game',
  { days: [8, 32, 15], target: [3, 12, 6] },
  'O',
)
pack(
  'sandbox',
  'Cloud Mason',
  'grid',
  'Construct colored towers matching the numbered blueprints. Tap to build or remove a block.',
  'voxel|sandbox|building game|block world',
  { towers: [3, 12, 6] },
  'MA',
)
pack(
  'empire',
  'Island Council',
  'grid',
  'Expand from your capital, gather supplies and research navigation. Claim the largest territory.',
  '4x|grand strategy|civilization|empire builder',
  { rounds: [6, 32, 15] },
  'M',
)
pack(
  'defense',
  'Beacon Keep',
  'action',
  'Place sentries beside the trail. Protect the gate through the final wave.',
  'tower defense|tower defence|wave defense',
  { waves: [2, 8, 4] },
  'ME',
)
pack(
  'rts',
  'Frontier Guild',
  'action',
  'Choose a rally point. Gather income, train scouts and claim the opposing base.',
  'real-time strategy|real time strategy|rts game|rts',
  { income: [1, 4, 2] },
  'M',
)
pack(
  'moba',
  'Three Crossings',
  'action',
  'Lead your wave down the lane. Capture the opposing crystal with your allies.',
  'moba|battle arena|team objective',
  { waves: [2, 10, 5] },
  'M',
)
pack(
  'platform',
  'Leapwood',
  'platform',
  'Jump among the ledges, collect stars and reach the summit.',
  'platformer|platform game|precision traversal|side scroller|side-scroller',
  { stars: [2, 6, 4] },
  'O',
)
pack(
  'explore',
  'Echo Garden',
  'platform',
  'Find the wing charm, then double-jump back through the upper gate.',
  'metroidvania|backtracking|exploration platformer',
  {},
  'A',
)
pack(
  'runner',
  'Lantern Run',
  'platform',
  'Jump on the beat and clear the barriers. Race your ghost to the finish.',
  'endless runner|side scrolling runner|ghost race|2d runner|2d sprint',
  { distance: [30, 180, 65] },
  'M',
)
pack(
  'arena',
  'Wisp Hollow',
  'action',
  'Dodge the drifting wisps and collect all the stars before time runs out.',
  'score attack|2d arena|arcade arena|snake game',
  { target: [5, 35, 12] },
  'MO',
)
pack(
  'dungeon',
  'Twin Locks',
  'action',
  'Light both pressure plates, then cross the gate. Watch for moving wisps.',
  'action adventure|action-adventure|dungeon crawler|switch puzzle',
  {},
  'ME',
)
pack(
  'expedition',
  'Crystal Caverns',
  'action',
  'Recover the lost crystals, revive your friends and meet at the exit.',
  'co-op cave|coop cave|cooperative cave|expedition|cave exploration|co-op rpg|online co-op|cooperative dungeon',
  { target: [3, 20, 8] },
  'MA',
)
pack(
  'loot',
  'Amber Run',
  'action',
  'Collect charms and gain levels. Use a pulse to clear wisps and awaken the shrine.',
  'action rpg|action-rpg|loot game|arpg',
  { target: [3, 14, 7] },
  'ME',
)
pack(
  'duel',
  'Petal Clash',
  'action',
  'Face a rival in the ring. Time a pulse or guard to win the duel.',
  'fighting|brawler|brawling|duel game',
  { health: [3, 12, 6] },
  'ME',
)
pack(
  'stealth',
  'Quiet Steps',
  'action',
  'Move outside the sentries’ vision cones. Find the key and escape.',
  'stealth|horror|hide and seek',
  { guards: [2, 6, 3] },
  'A',
)
pack(
  'scroll',
  'Aurora Drift',
  'action',
  'Fly through falling debris. Gather energy and pulse to clear space.',
  'scrolling arcade|top-down action|arcade shooter|shoot em up|shmup',
  { target: [3, 20, 8] },
  'M',
)
pack(
  'capture',
  'Prism Relay',
  'action',
  'Move between the markers and secure the three control points.',
  'first person|first-person|third person|third-person|fps game|capture points',
  {},
  'M',
)
pack(
  'race',
  'Sunset Circuit',
  'action',
  'Steer around the track through numbered checkpoints. Complete every lap.',
  'kart|car race|car racing|racing game|vehicle race|motorsport',
  { laps: [1, 6, 2] },
  'ME',
)
pack(
  'flight',
  'Sky Post',
  'action',
  'Pilot the courier through numbered beacons. Adjust speed and altitude to dock.',
  'flight|space simulator|vehicle sim|airplane|spaceship',
  { gates: [3, 12, 6] },
  'A',
)
pack(
  'sport',
  'Tidal Cup',
  'action',
  'Rush the ball into the opposing goal. First to the target wins.',
  'soccer|football|sports|hockey|ball game',
  { goals: [1, 7, 3] },
  'M',
)
pack(
  'royale',
  'Last Light',
  'action',
  'Stay inside the shrinking ring and outlast the other runners.',
  'battle royale|shrinking arena',
  {},
  'ME',
)
pack(
  'world',
  'Port Meridian',
  'action',
  'Explore linked zones. Gather lost relics together and bring them home.',
  'persistent world|social world|mmo|shared world',
  { target: [4, 30, 10] },
  'M',
)
export function propFor(game) {
  if (game.view !== '3d') return
  const id = idOf(game)
  if (id === 'flight') return 'courier'
  if (id === 'race') return 'gull'
  if (
    [
      'rogue',
      'rpg',
      'dungeon',
      'expedition',
      'world',
      'platform',
      'explore',
      'stealth',
      'loot',
    ].includes(id)
  )
    return 'moon_gate'
}
export const packs = Object.values(catalog)
export function template(id, overrides = {}) {
  const p = catalog[id]
  if (!p) throw Error('Unknown pack')
  return {
    format: 2,
    pack: id + '@1',
    title: p.name,
    seed: 42,
    view: '2d',
    theme: p.art,
    profile: 'solo',
    players: 1,
    settings: Object.fromEntries(
      Object.entries(p.options).map(([k, a]) => [k, a[2]]),
    ),
    ...overrides,
  }
}
export const idOf = (g) =>
  g?.format === 2 ? String(g.pack).split('@')[0] : 'legacy'
export const packOf = (g) => catalog[idOf(g)]
export function dependencyOrder(entries) {
  const pending = new Set(),
    loaded = new Set()
  function visit(key) {
    if (loaded.has(key)) return
    if (pending.has(key)) throw Error('Dependency cycle at ' + key)
    if (!Object.hasOwn(entries, key)) throw Error('Missing dependency ' + key)
    pending.add(key)
    for (const dep of entries[key].requires || []) visit(dep)
    pending.delete(key)
    loaded.add(key)
  }
  Object.keys(entries).forEach(visit)
  return [...loaded]
}
