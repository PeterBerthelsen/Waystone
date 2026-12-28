import { idOf } from './catalog.js'

// These cues ship with the rules. Use the same words in the agent reply and
// on the phone so the suggested first move uses a control the player can see.
const cues = {
  match3: [
    'Swap neighbors to line up three.',
    'Matches score points. A missed swap costs no moves.',
  ],
  lines: [
    'Place a stone on an empty square.',
    'Connect a line before your rival does.',
  ],
  cards: [
    'Choose a high card or play the crown suit.',
    'The winning card takes the trick.',
  ],
  quiz: [
    'Tap the answer you think is right.',
    'Each correct answer earns a point.',
  ],
  push: [
    'Tap a square beside you to push a crate.',
    'Park the crates on the gold rings.',
  ],
  party: [
    'Read the clue and pick a direction.',
    'A correct bearing earns a point.',
  ],
  story: [
    'Choose which path to follow.',
    'Your choice changes the next scene.',
  ],
  escape: [
    'Search the cabinets marked with a question mark.',
    'Gather three clues to open the gold exit.',
  ],
  rhythm: [
    'Tap a lane as a note reaches the line.',
    'Timed hits build a streak.',
  ],
  tactics: [
    'Select your scout, then a nearby square.',
    'Hold the gold beacon to win.',
  ],
  rpg: [
    'Step toward a spirit to recruit it.',
    'Build a team to challenge the keeper.',
  ],
  rogue: [
    'Tap a lit square next to your hero.',
    'Find the key and escape through the gate.',
  ],
  survival: [
    'Move to a tree to collect wood.',
    'Spend three wood to build a shelter.',
  ],
  builder: [
    'Choose Home and build beside a road.',
    'Pair each home with a shop for income.',
  ],
  factory: [
    'Lay a belt beside the mine marked IN.',
    'Connect it to OUT and run a shift to ship ore.',
  ],
  farm: [
    'Tap soil to plant. Tap again to water.',
    'Water on two days, then pick the gold crop.',
  ],
  sandbox: [
    'Tap a numbered site to add a floor.',
    'The tower turns green at the right height.',
  ],
  empire: [
    'Claim open land near your capital.',
    'Each new plot earns a point.',
  ],
  defense: [
    'Tap beside the path to build a tower.',
    'Your tower fires at the approaching wave.',
  ],
  rts: [
    'Train a scout, then tap a rally point.',
    'Your scouts attack the rival base.',
  ],
  moba: [
    'Follow your wave down the lane.',
    'Help your orbs reach the rival crystal.',
  ],
  platform: [
    'Tap a ledge to jump toward it.',
    'Collect the stars and reach the high gate.',
  ],
  explore: [
    'Jump toward the wing on the right.',
    'The wing unlocks a second jump.',
  ],
  runner: [
    'Tap to jump just before the crate.',
    'Catch three sky tokens to restore a heart.',
  ],
  arena: [
    'Steer toward a star and dodge the wisps.',
    'Each star adds to your score.',
  ],
  dungeon: [
    'Walk onto a switch.',
    'The exit turns green when all switches are lit.',
  ],
  expedition: [
    'Steer toward a crystal.',
    'Collect enough crystals to open the exit.',
  ],
  loot: [
    'Move toward the nearest charm.',
    'Collect charms to level up and choose a boon.',
  ],
  duel: [
    'Move close and pulse at your rival.',
    'An unguarded hit costs your rival a heart.',
  ],
  stealth: [
    'Sneak past the guards toward the key.',
    'The key opens the exit on the right.',
  ],
  scroll: [
    'Dodge debris and pick up energy.',
    'Each pickup adds to your score.',
  ],
  capture: ['Steer into a marked ring.', 'Captured rings turn green.'],
  race: [
    'Tap gate 1 to steer toward it.',
    'Cross each gate in order to finish a lap.',
  ],
  flight: [
    'Aim for gate 1 and match its altitude.',
    'Each gate you pass lights the next one.',
  ],
  sport: [
    'Drive the ball toward the right goal.',
    'Cross the goal line to score.',
  ],
  royale: ['Steer inside the shrinking ring.', 'Outlast every rival to win.'],
  world: [
    'Collect a relic or sail to another island.',
    'Bring your relics back to the gate.',
  ],
}

export function opening(game) {
  const id = idOf(game)
  const [action, payoff] = cues[id]
  const goal = {
    match3:
      'Score ' +
      game.settings.target +
      ' in ' +
      game.settings.moves +
      ' moves.',
    rogue:
      game.rooms &&
      'Find each key and escape through ' + game.rooms.length + ' rooms.',
    runner: 'Reach ' + game.settings.distance + ' metres.',
    farm:
      'Harvest ' +
      game.settings.target +
      ' crops in ' +
      game.settings.days +
      ' days.',
    lines: 'Connect ' + game.settings.line + ' stones in a row.',
    race:
      game.settings.laps === 1
        ? 'Finish one lap.'
        : 'Finish ' + game.settings.laps + ' laps.',
    defense:
      game.settings.waves === 1
        ? 'Survive one wave.'
        : 'Survive ' + game.settings.waves + ' waves.',
  }[id]
  return { action, payoff, goal: goal || payoff }
}

// A missing button means the pack has no corresponding action.
export function padLabels(id) {
  switch (id) {
    case 'platform':
    case 'explore':
    case 'runner':
      return ['Jump']
    case 'race':
      return ['Boost', 'Brake']
    case 'flight':
      return ['Height', 'Brake']
    case 'duel':
      return ['Pulse', 'Guard']
    case 'stealth':
      return ['Lure', 'Sneak']
    case 'sport':
      return ['Kick']
    default:
      return ['Pulse']
  }
}
