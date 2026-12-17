import { medals } from './medals.js'
import { idOf, packOf, template } from './catalog.js'

// Names and tactics are content. The simulation owns the rules and win conditions.
const chapters = {
  match3: [
    'First harvest',
    'Glass orchard',
    'Festival lights',
    'Tap two neighboring gems. A row of four earns a shuffle. Cascades multiply the score without spending more moves.',
    'target',
    150,
  ],
  lines: [
    'Sandbar',
    'Pearl beds',
    'Coral crown',
    'Place one stone per turn. Diagonals count. Build two possible lines so the rival cannot block both.',
    'line',
    1,
  ],
  cards: [
    'Low tide',
    'Trade winds',
    'Crown regatta',
    'The crown suit beats every other suit. Save a high card for a late trick. The crown rotates between tricks on later stages.',
    'rounds',
    1,
  ],
  quiz: [
    'Warm up',
    'Second thoughts',
    'Perfect round',
    'Read all four answers. You need half right in the first round, then two thirds, then a perfect score.',
  ],
  push: [
    'At the quay',
    'Twin cranes',
    'Last shipment',
    'Move next to a crate and push it toward a gold ring. Undo a move if a corner traps you.',
    'crates',
    1,
  ],
  party: [
    'Compass rose',
    'After sunset',
    'Beyond the pole',
    'Read the clue, then choose a direction. Later rounds use indirect clues. Votes stay sealed until everyone answers.',
    'rounds',
    1,
  ],
  story: [
    'First crossing',
    'Road less taken',
    'A different fate',
    'Reach an ending, then take a different branch. The paths menu remembers which endings you have discovered.',
  ],
  escape: [
    'Star chart',
    'The eclipse',
    'Hidden meridian',
    'Inspect the blue cabinets. Collect three artifacts and visit the gold door. Later locks require a sequence from your journal.',
  ],
  rhythm: [
    'Sound check',
    'Night session',
    'Encore',
    'Use 1–4 or tap the lanes as each gem touches the line. An early wrong press breaks the streak. Adjust timing in Design.',
    'bpm',
    12,
  ],
  tactics: [
    'First watch',
    'Hold the ford',
    'High citadel',
    'Select your scout and move it up to two cells. Wardens move one. Occupy the gold beacon or outlast the rival squad.',
    'hold',
    1,
  ],
  rpg: [
    'The first pact',
    'Lantern woods',
    'Keeper summit',
    'Collect every spirit and the key. Use a snack to train your leader and swap to a stronger companion before meeting the keeper.',
    'spirits',
    1,
  ],
  rogue: [
    'Outer court',
    'Silent galleries',
    'The vault',
    'Find a key and reach the far corner. Step onto a foe to clear it. An adjacent foe costs a heart. Apples restore two hearts.',
    'foes',
    1,
  ],
  survival: [
    'Kindling',
    'Rain season',
    'Long winter',
    'Each six actions bring nightfall. Gather three wood for shelter, then craft a basket to double the food from fruit.',
    'days',
    1,
  ],
  builder: [
    'Dockside',
    'Market quarter',
    'Winter accounts',
    'Place homes and shops beside roads. A matched pair generates four coins a month. Finish with at least 30 coins and positive income.',
    'months',
    3,
  ],
  factory: [
    'First batch',
    'Freight yard',
    'Night shift',
    'Connect the top-left mine to the bottom-right mill. Run a shift to ship ore. Disconnect a belt to stockpile ore for later.',
    'quota',
    3,
  ],
  farm: [
    'Spring sowing',
    'Rain garden',
    'Harvest moon',
    'Tap empty soil to plant and tap again to water. Water the next day too. Harvest the gold crop on day three.',
    'target',
    2,
  ],
  sandbox: [
    'Foundations',
    'The high street',
    'Cloud city',
    'Match the number on each tower. Build adds one floor, Remove takes one away. A green tower has the right height.',
    'towers',
    2,
  ],
  empire: [
    'Home waters',
    'The archipelago',
    'Open ocean',
    'Research increases your reach. Claim open land near your flags. Research is worth two points and each new tile earns one.',
    'rounds',
    3,
  ],
  defense: [
    'Bridge watch',
    'Two bends',
    'Final convoy',
    'Tap beside the path to build a tower for three coins. Spend two to upgrade its range. Protect the gate through every wave.',
    'waves',
    1,
  ],
  rts: [
    'Outpost',
    'Supply lanes',
    'Citadel',
    'Queue scouts for two supplies. Click a rally point near the rival base. Invest three in a workshop to improve new scouts.',
  ],
  moba: [
    'First tide',
    'Countercurrent',
    'Last crossing',
    'Advance with your wave. Use Space to pulse nearby rivals. Escort your orbs across the lane until the opposing crystal falls.',
    'waves',
    1,
  ],
  platform: [
    'Orchard trail',
    'Swaying boughs',
    'The canopy',
    'Use arrows and Space or tap a ledge. Collect every star and reach the upper-left gate. The glowing flag marks your checkpoint.',
    'stars',
    1,
  ],
  explore: [
    'The wing shrine',
    'Hollow bridge',
    'Upper sanctuary',
    'Find the wing charm on the right. Use a second jump in midair to cross the missing ledge and reach the gate on the left.',
  ],
  runner: [
    'Quayside',
    'Lantern street',
    'Sky parade',
    'Press Space or tap to jump before each crate. Milestones record your splits. Race the translucent ghost of your best clear.',
    'distance',
    20,
  ],
  arena: [
    'Firefly meadow',
    'Whirling lights',
    'Moonfall',
    'Gather stars before time runs out. Space repels nearby wisps. Collect several stars in quick succession for a streak bonus.',
    'target',
    5,
  ],
  dungeon: [
    'Two seals',
    'The flooded lock',
    'Sunken gateway',
    'Light every switch by walking over it. The exit turns green when the last seal opens. Bring everyone to the gate.',
  ],
  expedition: [
    'Crystal descent',
    'Lost passage',
    'The ascent',
    'Gather enough crystals together. Space near a fallen teammate revives them. Everyone must reach the green gate.',
    'target',
    3,
  ],
  loot: [
    'Trail of amber',
    'Sun fragments',
    'The old shrine',
    'Every charm raises your level. Choose a permanent boon at level three. Recover enough charms and reach the shrine.',
    'target',
    3,
  ],
  duel: [
    'Garden ring',
    'Petal flurry',
    'Blossom final',
    'Approach the rival and use Space to pulse. Hold Shift to guard briefly. Watch your stamina, then counter when the guard drops.',
    'health',
    1,
  ],
  stealth: [
    'The courtyard',
    'Echo hall',
    'The silent keep',
    'Collect the key and escape at the far right. Hold Shift to sneak. Space makes a sound that draws nearby guards to your last position.',
    'guards',
    1,
  ],
  scroll: [
    'Meteor belt',
    'Drift field',
    'Aurora storm',
    'Collect energy and dodge falling debris. Space clears a small area. Keep moving as new hazards arrive.',
    'target',
    4,
  ],
  capture: [
    'Lowland relay',
    'The ridge',
    'Signal peak',
    'Walk through every marked ring once. A secured point turns green. Use Space to push away wisps.',
  ],
  race: [
    'Sundown',
    'Hairpin loop',
    'Midnight cup',
    'Pass numbered gates in order. Tap a gate for steering assist or accelerate with Up and steer with Left and Right. Shift brakes.',
    'laps',
    1,
  ],
  flight: [
    'First delivery',
    'Cloud mail',
    'Polar express',
    'Follow the numbered gates. The second number is altitude. Space cycles heights 0, 1 and 2. Tap a gate to steer toward it.',
    'gates',
    2,
  ],
  sport: [
    'Kickoff',
    'Rivals',
    'Golden goal',
    'Move the ball into the right goal. Use Space near the ball for a stronger pass. A tie at full time starts sudden death.',
    'goals',
    1,
  ],
  royale: [
    'The clearing',
    'Closing circle',
    'Last light',
    'Stay inside the contracting ring. Pulse at close range. The last surviving runner wins.',
  ],
  world: [
    'Old port',
    'Northern passage',
    'Home voyage',
    'Pick up relics, choose a compass heading to sail between islands and bring the collection to the gate. Later stages require visits to more islands.',
    'target',
    5,
  ],
}
export function objective(s, description) {
  if (s.id === 'runner')
    return (
      'Jump over the crates with Space or A. Catch three sky tokens to recover a heart. Reach ' +
      s.opt.distance +
      ' metres.'
    )
  if (s.switches)
    return 'Light the ring switches as you gather stars, then reach the top-left gate.'
  if (s.shrine)
    return 'Find the wing on the right. Double jump back to the left shrine to unlock the high gate.'
  if (s.id === 'builder')
    return (
      'Connect ' +
      (s.tier + 1) +
      ' pairs of homes and shops to roads. Finish with a profit and at least 30 coins.'
    )
  if (s.id === 'farm')
    return (
      'Harvest ' +
      s.opt.target +
      ' crops before day ' +
      (s.opt.days + 1) +
      '. Tap to plant, then water twice on different days.' +
      (s.capacity
        ? ' Water up to ' + s.capacity + ' crops a day or collect rain.'
        : '')
    )
  if (s.id === 'factory' && s.stops)
    return (
      'Lay belts from the mine through every numbered depot to the mill, then ship ' +
      s.opt.quota +
      ' crates.'
    )
  if (s.id === 'sandbox' && s.tier)
    return 'Some towers are too tall. Switch between Build and Remove until each matches its target.'
  if (s.id === 'lines')
    return (
      'Connect ' +
      s.opt.line +
      ' stones in a straight line before your rival. Diagonals count.'
    )
  if (s.id === 'capture')
    return (
      'Secure all ' +
      s.pads.length +
      ' control points before time runs out.' +
      (s.tier
        ? ' Stay on each point until its countdown ends.'
        : ' Each marked point counts once.')
    )
  if (s.id === 'dungeon')
    return (
      'Light all ' +
      s.pads.length +
      ' switches and lead everyone to the green gate.'
    )
  if (s.id === 'quiz')
    return (
      'Answer ' +
      Math.ceil(s.opt.rounds * [0.5, 2 / 3, 1][s.tier]) +
      ' of ' +
      s.opt.rounds +
      ' questions correctly.'
    )
  if (s.id === 'party')
    return s.n > 1
      ? 'Cast one private vote per round. Most correct answers wins.'
      : 'Decode at least ' +
          Math.ceil(s.opt.rounds * 0.6) +
          ' of ' +
          s.opt.rounds +
          ' compass clues.'
  if (s.id === 'rhythm')
    return (
      'Hit ' +
      Math.ceil(s.opt.beats * (0.5 + 0.15 * s.tier)) +
      ' of ' +
      s.opt.beats +
      ' notes at ' +
      s.opt.bpm +
      ' BPM. Tap the lanes or use 1–4.'
    )
  if (s.id === 'world')
    return (
      'Recover ' +
      s.opt.target +
      ' relics across at least ' +
      (s.tier + 1) +
      ' islands. Return together to the green gate.'
    )
  if (s.id === 'rogue' && s.game.rooms)
    return (
      'Find each key and cross ' +
      s.game.rooms.length +
      ' connected rooms. Return through earlier rooms to collect missed apples.'
    )
  if (s.id === 'story' && s.tier)
    return 'Find the marked ending. Follow the numbered hints at each fork.'
  return description
}
export function guide(id) {
  return chapters[id][3]
}
export function plan(game, count = 3) {
  const id = idOf(game),
    [a, b, c, , key, delta] = chapters[id],
    p = packOf(game)
  return Array.from({ length: count }, (_, i) => {
    const rank = count === 1 ? 0 : Math.round((2 * i) / (count - 1))
    const settings = {}
    if (i && key)
      settings[key] = Math.min(
        p.options[key][1],
        game.settings[key] + rank * delta,
      )
    if (id === 'match3' && i)
      settings.moves = Math.min(60, game.settings.moves + rank * 4)
    if (id === 'world' && i)
      settings.target = Math.max(settings.target, rank * 6 + 2)
    return {
      id: 'level-' + (i + 1),
      name: [a, b, c][rank] + (count > 3 ? ' · ' + (i + 1) : ''),
      tier: rank,
      talent: ['first', 'second', 'draft'][i % 3],
      seed: i ? (game.seed + 7919 * i) % 100000 : game.seed,
      settings,
    }
  })
}
export function arcadeGame(id) {
  const g = template(id)
  if (['lines', 'expedition', 'flight', 'race', 'dungeon'].includes(id))
    g.view = '3d'
  if (['expedition', 'world'].includes(id)) {
    g.view = '3d'
    g.avatar = 'bramble'
  }
  return campaign(g)
}
export function campaign(game, count = 3) {
  if (game.format !== 2 || game.profile !== 'solo') return game
  return { ...game, stages: plan(game, count) }
}
export function atLevel(game, i) {
  if (!game.stages) return game
  const { stages, ...base } = game,
    level = stages[i]
  if (!level) throw Error('Missing campaign level')
  return {
    ...base,
    seed: i ? level.seed : game.seed,
    tier: level.tier,
    ...(level.talent ? { talent: level.talent } : {}),
    ...(level.theme ? { theme: level.theme } : {}),
    settings: { ...game.settings, ...level.settings },
    ...(level.layout ? { layout: level.layout } : {}),
  }
}
export function progress(game, record, position, s) {
  if (!s.result || s.winner !== 0 || s.game.profile !== 'solo') return record
  const next = structuredClone(record)
  const id = game.stages?.[position]?.id || 'single'
  const points = s.scores[0]
  const time = s.tick || s.seq
  const rating = 1 + medals(s).filter(([, ok]) => ok).length
  const prev = next[id]
  const endings = Array.from(
    new Set([...(prev?.endings || []), ...(s.id === 'story' ? [s.node] : [])]),
  )
  next[id] = {
    stars: Math.max(rating, prev?.stars || 0),
    points: Math.max(points, prev?.points || 0),
    best: Math.min(time, prev?.best ?? Infinity),
    endings,
  }
  return next
}
export function won(game, records, i) {
  return !!records[game.stages?.[i]?.id || 'single']
}
export function openLevel(game, records) {
  return game.stages?.findIndex((level, i) => !won(game, records, i)) ?? 0
}
