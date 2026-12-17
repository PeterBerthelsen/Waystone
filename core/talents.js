// Only these catalog entries can be selected by design data. Each stage spends one charge.
export const talents = {
  match3: [
    ['Prism', 'Select a gem then clear its entire colour.'],
    ['Crosswind', 'Select a gem then sweep its row and column.'],
  ],
  lines: [
    ['Echo', 'Keep the turn after your next stone.'],
    ['Erode', 'Lift the last rival stone.'],
  ],
  cards: [
    ['Coronation', 'Give the crown to the suit of your next play.'],
    ['Glimpse', 'See the next rival card before you play.'],
  ],
  quiz: [
    ['Narrow', 'Remove two wrong answers.'],
    ['Second chance', 'Retry the next wrong answer.'],
  ],
  push: [
    ['Winch', 'Face a crate from below to pull it back one tile.'],
    ['Home', 'Return to the bottom left without moving crates.'],
  ],
  party: [
    ['Compass', 'Learn whether the answer lies on the vertical axis.'],
    ['Mirror', 'Reveal the opposite direction.'],
  ],
  story: [
    ['Rewind', 'Go back one choice.'],
    ['Foresight', 'Read a glimpse of each next scene.'],
  ],
  escape: [
    ['Lens', 'Reveal the coordinates of a missing clue.'],
    ['Decoder', 'Fill the next lock symbol after finding all clues.'],
  ],
  rhythm: [
    ['Grace', 'Widen timing for the next eight beats.'],
    ['Encore', 'Double points for eight beats.'],
  ],
  tactics: [
    ['March', 'Give your selected unit one extra tile of reach.'],
    ['Rally', 'Restore two health to your selected unit.'],
  ],
  rpg: [
    ['Chorus', 'Train all collected spirits together.'],
    ['Feast', 'Turn spare food into hearts.'],
  ],
  rogue: [
    ['Veil', 'Freeze nearby creatures for six steps.'],
    ['Lantern', 'Clear all creatures within two tiles.'],
  ],
  survival: [
    ['Granary', 'Trade two wood for five food.'],
    ['Bonfire', 'Burn one wood for four hearts.'],
  ],
  builder: [
    ['Festival', 'Gain three coins for each pair of homes and shops.'],
    ['Grant', 'Build the next two structures for free.'],
  ],
  factory: [
    ['Overdrive', 'Double mine output for three cycles.'],
    ['Express', 'Move up to eight stored crates on the next connected cycle.'],
  ],
  farm: [
    ['Sunburst', 'Ripen all watered crops now.'],
    ['Bees', 'Plant empty neighbours around growing crops.'],
  ],
  sandbox: [
    ['Scaffold', 'Raise every unfinished site by one floor.'],
    ['Level', 'Trim all overbuilt sites to target.'],
  ],
  empire: [
    ['Treaty', 'Trade four coins for a turn without rival expansion.'],
    ['Guild', 'Collect two coins per technology.'],
  ],
  defense: [
    ['Frost', 'Slow the lane for six seconds.'],
    ['Surge', 'Triple tower speed for five seconds.'],
  ],
  rts: [
    ['Rush', 'Complete the active production queue.'],
    ['Fortify', 'Reinforce all deployed allies by three health.'],
  ],
  moba: [
    ['Recall', 'Return home and restore four base health.'],
    ['Rally', 'Reinforce nearby allies and reset your pulse.'],
  ],
  platform: [
    ['Spring', 'Launch straight up even while airborne.'],
    ['Float', 'Slow your fall for five seconds.'],
  ],
  explore: [
    ['Recall', 'Warp back to the checkpoint with your wing.'],
    ['Vault', 'Launch high enough to skip a ledge.'],
  ],
  runner: [
    ['Phase', 'Pass through crates for five seconds.'],
    ['Stride', 'Leap forward six metres.'],
  ],
  arena: [
    ['Magnet', 'Attract nearby stars for five seconds.'],
    ['Nova', 'Push every wisp to the far side of the field.'],
  ],
  dungeon: [
    ['Link', 'Activate the nearest unlit ring from a distance.'],
    ['Ward', 'Ignore wisps for six seconds.'],
  ],
  expedition: [
    ['Camp', 'Restore four hearts and gain a short shield.'],
    ['Tether', 'Pull every visible crystal to you.'],
  ],
  loot: [
    ['Forge', 'Unlock your boon choice immediately.'],
    ['Alchemist', 'Trade two hearts for a five-second sprint.'],
  ],
  duel: [
    ['Feint', 'Swap places and stun the rival for one second.'],
    ['Resolve', 'Refill guard and shield for three seconds.'],
  ],
  stealth: [
    ['Decoy', 'Lure the patrol to the opposite corner.'],
    ['Cloak', 'Walk undetected for five seconds.'],
  ],
  scroll: [
    ['Reverse', 'Send all drifters back to the top.'],
    ['Tractor', 'Pull in nearby stars for six seconds.'],
  ],
  capture: [
    ['Blink', 'Warp to the nearest open point.'],
    ['Haste', 'Sprint between points for six seconds.'],
  ],
  race: [
    ['Slingshot', 'Boost for two seconds.'],
    ['Apex', 'Aim at the next gate and brake into the turn.'],
  ],
  flight: [
    ['Trim', 'Match the altitude of the next ring.'],
    ['Autopilot', 'Steer to the next ring at its altitude.'],
  ],
  sport: [
    ['Interception', 'Move to the ball and stop it.'],
    ['Breakaway', 'Dash forward with a fresh kick.'],
  ],
  royale: [
    ['Refuge', 'Blink to the centre and shield briefly.'],
    ['Ring out', 'Push nearby rivals outside the safe circle.'],
  ],
  world: [
    ['Survey', 'Chart a neighbouring region with fresh relics.'],
    ['Caravan', 'Draw every local relic to your position.'],
  ],
}
export function choices(id, mode) {
  const list = talents[id]
  return mode === 'draft'
    ? [0, 1]
    : mode === 'first'
      ? [0]
      : mode === 'second'
        ? [1]
        : []
}
export const kit = (id, mode) => choices(id, mode).map((i) => talents[id][i])
