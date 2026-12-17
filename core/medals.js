// Each pair is checked against the finished simulation. Keep previews valid at tick zero.
export function medals(s) {
  const o = s.opt,
    n = s.seq,
    v = s.scores[0],
    a = s.actors?.[0],
    hp = s.hp[0]
  const time = (t) => ['Under ' + t + 's', s.tick < t * 60],
    moves = (t) => [t + ' actions or fewer', n <= t],
    hearts = (t) => ['Keep ' + t + ' hearts', hp >= t]
  const perfect = ['Perfect round', v === o.rounds]
  const lead = ['Win by 2+', v >= s.scores[1] + 2]
  switch (s.id) {
    case 'match3':
      return [
        ['Chain 3 cascades', s.longest >= 3],
        ['Save 5 moves', s.left >= 5],
      ]
    case 'lines':
      return [moves(o.line + 6), moves(o.line + 2)]
    case 'cards':
      return [lead, ['Keep the reserve', s.reserve[0] != null]]
    case 'quiz':
      return [
        perfect,
        ['No retries', n === o.rounds && s.right >= o.rounds - 1],
      ]
    case 'party':
      return [perfect, ['Miss at most once', v >= o.rounds - 1]]
    case 'push':
      return [moves(15 * o.crates), moves(11 * o.crates)]
    case 'story':
      return [
        [
          'Find the marked path',
          s.tier > 0 ? s.winner === 0 : s.history[1] === 1 || s.node === 1,
        ],
        ['No detours', n === s.history.length],
      ]
    case 'escape':
      return [moves(s.tier ? 11 : 7), moves(s.tier ? 8 : 5)]
    case 'rhythm':
      return [
        ['Half-chart combo', s.peak >= o.beats / 2],
        ['85 points per beat', v >= o.beats * 85],
      ]
    case 'tactics':
      return [
        ['Save both scouts', s.units.filter((u) => !u.seat).length === 2],
        moves(10 + o.hold * 2),
      ]
    case 'rpg':
      return [
        ['Train to level 3', s.party.some((u) => u.level >= 3)],
        hearts(5),
      ]
    case 'rogue':
      return [hearts(4), moves(24 * (s.game.rooms?.length || 1))]
    case 'survival':
      return [
        ['Craft the basket', !!s.inventory.basket],
        ['Save 4 food', s.inventory.food >= 4],
      ]
    case 'builder':
      return [
        ['Bank 70 coins', s.cash[0] >= 70],
        [
          'Employ 3 households',
          s.budgets?.at(-1)?.jobs >= 3 && s.budgets.at(-1).homes >= 3,
        ],
      ]
    case 'factory':
      return [['Leave no stock', !s.stock], moves(14 + Math.ceil(o.quota / 2))]
    case 'farm':
      return [['Before day 7', s.round < 6], moves(3 * o.target + 3)]
    case 'sandbox':
      return [
        moves(s.heights.reduce((a, b) => a + b, 0) + 2),
        ['Finish in build mode', s.mode === 0],
      ]
    case 'empire':
      return [lead, ['Research 3 upgrades', s.tech[0] >= 3]]
    case 'defense':
      return [hearts(6), ['Bank 5 coins', s.bank >= 5]]
    case 'rts':
      return [
        ['Build a workshop', s.workshop[0]],
        ['Keep 10 base health', s.base[0] >= 10],
      ]
    case 'moba':
      return [time(90), ['Keep 8 base health', s.base[0] >= 8]]
    case 'platform':
      return [time(28), time(15)]
    case 'explore':
      return [time(22), time(12)]
    case 'runner':
      return [
        [
          'Catch ' + Math.ceil(s.hurdles.length * 0.7) + ' sky tokens',
          a.badges.length >= s.hurdles.length * 0.7,
        ],
        hearts(5),
      ]
    case 'arena':
    case 'scroll':
      return [['Chain 4 stars', s.peak >= 4], hearts(4)]
    case 'dungeon':
      return [time(18), hearts(5)]
    case 'expedition':
      return [time(8 + o.target * 2), hearts(5)]
    case 'loot':
      return [['Choose a boon', !!a.boon], hearts(5 + o.target)]
    case 'duel':
      return [time(o.health * 2 + 3), hearts(o.health - 1)]
    case 'stealth':
      return [time(12), hearts(5)]
    case 'capture':
      return [time(14), hearts(5)]
    case 'race':
      return [time((10 + 2 * s.tier) * o.laps), time((7 + 2 * s.tier) * o.laps)]
    case 'flight':
      return [time(4 * o.gates), time(2 * o.gates)]
    case 'sport':
      return [['Clean sheet', s.scores[1] === 0], time(12 * o.goals)]
    case 'royale':
      return [hearts(4), ['Clear 3 rivals by pulse', s.knockouts >= 3]]
    case 'world':
      return [
        ['Chart 4 islands', s.visited.length >= 4],
        ['Gather 3 extra relics', v >= o.target + 3],
      ]
    default:
      return []
  }
}
