import { abilities } from './abilities.js'
// This is the entire writable surface exposed to a model.
export const choices = {
  ability: Object.keys(abilities),
  hero: ['fox', 'hare', 'panda'],
  scarf: ['teal', 'red', 'gold', 'violet'],
  world: ['meadow', 'autumn', 'frost', 'twilight'],
  mode: ['collect', 'sprint', 'escape', 'survive'],
  difficulty: ['easy', 'normal', 'hard'],
  course: [
    'trail',
    'left',
    'right',
    'hurdle',
    'gap',
    'patrol',
    'weave',
    'boost',
  ],
}
export const sample = {
  title: 'Suncrest Run',
  ability: 'standard',
  hero: 'fox',
  scarf: 'teal',
  world: 'meadow',
  mode: 'collect',
  difficulty: 'normal',
  seed: 42,
  course: [
    'trail',
    'right',
    'hurdle',
    'left',
    'patrol',
    'boost',
    'gap',
    'trail',
  ],
}
export const examples = [
  {
    game: sample,
    prompt:
      'A fox with a teal scarf collects golden shards in a sunlit pine valley. Follow a winding trail, leap over logs and dodge the wisps.',
  },
  {
    game: {
      ...sample,
      title: 'Frostline',
      ability: 'spring',
      hero: 'hare',
      scarf: 'red',
      world: 'frost',
      mode: 'sprint',
      seed: 72,
      course: [
        'boost',
        'right',
        'weave',
        'gap',
        'left',
        'patrol',
        'boost',
        'hurdle',
        'trail',
      ],
    },
    prompt:
      'Race a white hare through a frosty pass against the clock. Add speed pads and a ravine.',
  },
  {
    game: {
      ...sample,
      title: 'Last Ember',
      ability: 'gust',
      hero: 'panda',
      scarf: 'gold',
      world: 'autumn',
      mode: 'escape',
      difficulty: 'hard',
      seed: 154,
      course: [
        'left',
        'right',
        'boost',
        'patrol',
        'weave',
        'left',
        'gap',
        'hurdle',
        'boost',
        'patrol',
      ],
    },
    prompt:
      'A red panda flees the mist in an autumn forest. Make it a challenging chase.',
  },
  {
    game: {
      ...sample,
      title: 'Wisp Watch',
      ability: 'ward',
      world: 'twilight',
      scarf: 'violet',
      mode: 'survive',
      difficulty: 'easy',
      seed: 273,
      course: ['patrol', 'weave', 'patrol', 'boost', 'patrol', 'weave'],
    },
    prompt:
      'Survive six waves in a moonlit clearing. Dodge the wisps and use speed pads.',
  },
]
export function validate(g) {
  if (!g || typeof g !== 'object' || Array.isArray(g))
    throw Error('Expected one JSON object.')
  g = { ability: 'standard', ...g }
  const errors = []
  for (const k of Object.keys(g))
    if (!Object.hasOwn(sample, k))
      errors.push('Remove unknown field ' + k.slice(0, 32))
  if (
    typeof g.title !== 'string' ||
    !g.title.trim() ||
    g.title.length > 40 ||
    /[\x00-\x1f<>]/.test(g.title)
  )
    errors.push('title needs 1–40 printable characters without angle brackets')
  if (!Number.isInteger(g.seed) || g.seed < 0 || g.seed > 99999)
    errors.push('seed must be an integer 0–99999')
  for (const [k, v] of Object.entries(choices))
    if (k !== 'course' && !v.includes(g[k]))
      errors.push(k + ' must be ' + v.join('/'))
  if (!Array.isArray(g.course) || g.course.length < 4 || g.course.length > 16)
    errors.push('course must contain 4–16 sections')
  else {
    const allowed =
      g.mode === 'survive' ? ['patrol', 'weave', 'boost'] : choices.course
    g.course.forEach((v, i) => {
      if (!allowed.includes(v))
        errors.push('course[' + i + '] must be ' + allowed.join('/'))
    })
    if (
      g.mode === 'survive' &&
      !g.course.includes('patrol') &&
      !g.course.includes('weave')
    )
      errors.push('Include at least one patrol or weave wave')
  }
  if (g.mode === 'survive' && g.ability === 'magnet')
    errors.push(
      'Use ward, spring, gust or standard in survival. There are no shards',
    )
  if (errors.length) throw Error(errors.join('. '))
  return { ...g, title: g.title.trim(), course: [...g.course] }
}
export const brief = `You design short original 3D animal platform games. Respond with ONLY one JSON object like
${JSON.stringify(sample)}
Include all 9 keys. Allowed values:
${Object.entries(choices)
  .map(([k, v]) => k + ' = ' + v.join(' | '))
  .join('\n')}
ability: standard = no perk, spring = double jump, magnet = collect at range (no survival), ward = one free hit, gust = faster dash recharge.
title: original name 1-40 characters. seed: integer 0-99999, vary this.
course: ordered array of 4-16 strings. Repeat sections for rhythm. Start gently, teach one move, combine, end with relief.
collect: gather golden shards then reach the gate. sprint: beat the clock. escape: outrun pursuing mist. All three use trail sections (hurdle = jump log, gap = ravine, patrol = moving wisp, weave = offset rocks, boost = speed pad, left/right = bends).
survive: dodge in a fixed arena. ONLY use patrol, weave and boost as waves in this mode, include patrol or weave.
Choose the closest supported design. Preserve an existing design unless changes are requested. Never emit code or descriptions.`
