// Pure gameplay extensions. The same hooks run in a playtest and in a headless probe.
export const abilities = {
  standard: { hint: '' },
  spring: { hint: 'Jump twice in the air', canJump: (s) => s.jumps < 2 },
  magnet: { hint: 'Nearby shards fly to you', radius: 2.85 },
  ward: {
    hint: 'Block the first hit',
    onHit(s) {
      if (s.wardSpent) return false
      s.wardSpent = true
      s.events.push('ward')
      return true
    },
  },
  gust: { hint: 'Dash twice as often', cooldown: 0.675 },
}
