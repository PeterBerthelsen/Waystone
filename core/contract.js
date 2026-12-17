import { checkWisp, wispSchema } from './wisp.js'
import { actions, rigid, checkSet, motionSchema } from './motion.js'
import { atLevel } from './campaign.js'
import { propFor, catalog, idOf, template, themes } from './catalog.js'
import { validate as legacy } from '../engine/blueprint.js'
const fail = (m) => {
  throw Error(m)
}
export const plain = (v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v)
export const integer = (n, min, max) =>
  Number.isInteger(n) && n >= min && n <= max
function keys(o, set, path) {
  if (!plain(o)) fail(path + ' must be an object')
  for (const k of Object.keys(o))
    if (!set.includes(k)) fail(path + ' has unknown field ' + k)
}
function label(value, max) {
  return (
    typeof value === 'string' &&
    value.trim() &&
    value.length <= max &&
    !/[<>\x00-\x1f]/.test(value)
  )
}
export function validate(g) {
  if (!plain(g)) fail('Expected a game object')
  if (!Object.hasOwn(g, 'format')) return legacy(g)
  if (g.format !== 2)
    fail(
      'Unsupported blueprint version. Open the original in a compatible editor.',
    )
  const id = idOf(g),
    p = catalog[id]
  if (!Object.hasOwn(catalog, id) || g.pack !== id + '@1')
    fail('Missing or incompatible pack ' + g.pack)
  keys(
    g,
    [
      ...Object.keys(template(id)),
      'talent',
      'rules',
      'questions',
      'story',
      'layout',
      'avatar',
      'motion',
      'tier',
      'stages',
      'private',
      'mute',
      'rooms',
      'wisp',
    ],
    'game',
  )
  if (!label(g.title, 40) || !integer(g.seed, 0, 99999))
    fail('Use a title of 1–40 characters and an integer seed from 0 to 99999')
  if (!Object.hasOwn(themes, g.theme) || !['2d', '3d'].includes(g.view))
    fail('Invalid theme or view')
  if (!p.profiles.includes(g.profile))
    fail('Available play modes for ' + id + ' are ' + p.profiles.join(', '))
  if (
    g.profile === 'solo'
      ? g.players !== 1
      : !integer(
          g.players,
          2,
          [
            'lines',
            'tactics',
            'duel',
            'sport',
            'moba',
            'rts',
            'empire',
          ].includes(id) || g.profile === 'couch'
            ? 2
            : 4,
        )
  )
    fail('Invalid seat count for ' + id + ' / ' + g.profile)
  keys(g.settings, Object.keys(p.options), 'settings')
  for (const [k, [lo, hi]] of Object.entries(p.options))
    if (!integer(g.settings[k], lo, hi))
      fail('settings.' + k + ' must be ' + lo + '–' + hi)
  if (
    g.avatar !== undefined &&
    ((!['bramble', 'fox', 'hare', 'panda','rabbit','raccoon','lynx','mouse','bear'].includes(g.avatar) &&
      !(g.avatar === 'owl' && id === 'rogue')) ||
      g.view !== '3d' ||
      ![
        'expedition',
        'platform',
        'runner',
        'arena',
        'dungeon',
        'loot',
        'world',
        'explore',
        'rpg',
        'rogue',
        'survival',
        'stealth',
        'capture',
      ].includes(id))
  )
    fail('Invalid 3D avatar for this pack')
  if (g.motion !== undefined) {
    if (!rigid.includes(g.avatar))
      fail('Motion requires a fox, hare or panda 3D avatar')
    checkSet(g.motion)
  }
  if (
    g.talent !== undefined &&
    (g.profile !== 'solo' || !['first', 'second', 'draft'].includes(g.talent))
  )
    fail('Use first, second or draft in solo play')
  if (g.tier !== undefined && !integer(g.tier, 0, 2))
    fail('Tier must be 0, 1 or 2')
  for (const key of ['private', 'mute'])
    if (
      g[key] !== undefined &&
      (typeof g[key] !== 'boolean' || g.profile !== 'room')
    )
      fail(key + ' requires a room and a boolean')
  if (g.wisp !== undefined) {
    if (id !== 'rogue') fail('Only vaults support wisp behavior')
    checkWisp(g.wisp)
  }
  if (g.rooms !== undefined) {
    if (
      id !== 'rogue' ||
      !Array.isArray(g.rooms) ||
      !integer(g.rooms.length, 2, 8)
    )
      fail('Use 2–8 connected roguelike rooms')
    const { rooms, stages, ...base } = g
    for (const [i, r] of rooms.entries()) {
      keys(r, ['name', 'seed', 'layout'], 'Room ' + (i + 1))
      if (!integer(r.seed, 0, 99999) || !label(r.name, 40))
        fail('Check the name and seed of room ' + (i + 1))
      if (r.layout)
        try {
          validate({ ...base, layout: r.layout })
        } catch (e) {
          fail('Room ' + (i + 1) + ' · ' + e.message)
        }
    }
  }
  if (g.stages !== undefined) {
    if (
      g.profile !== 'solo' ||
      !Array.isArray(g.stages) ||
      !integer(g.stages.length, 1, 12)
    )
      fail('Choose 1–12 levels for solo play.')
    const ids = new Set()
    for (const [i, level] of g.stages.entries()) {
      keys(
        level,
        [
          'id',
          'name',
          'tier',
          'brief',
          'seed',
          'settings',
          'layout',
          'talent',
          'theme',
        ],
        'level ' + (i + 1),
      )
      if (
        !label(level.id, 32) ||
        !/^level-[a-z0-9-]+$/.test(level.id) ||
        ids.has(level.id) ||
        !label(level.name, 48) ||
        (level.brief !== undefined && !label(level.brief, 160)) ||
        !integer(level.tier, 0, 2) ||
        !integer(level.seed, 0, 99999) ||
        !plain(level.settings)
      )
        fail('Invalid title, identifier, seed or settings on level ' + (i + 1))
      if (
        (level.talent !== undefined &&
          !['first', 'second', 'draft'].includes(level.talent)) ||
        (level.theme !== undefined && !Object.hasOwn(themes, level.theme))
      )
        fail('Invalid stage talent or theme')
      ids.add(level.id)
      try {
        validate(atLevel(g, i))
      } catch (e) {
        fail(level.id + ' · ' + e.message)
      }
    }
  }
  if (g.rules !== undefined) {
    if (!Array.isArray(g.rules) || g.rules.length > 12) fail('Maximum 12 rules')
    for (const r of g.rules) {
      keys(r, ['event', 'every', 'effect', 'amount'], 'rule')
      if (
        !['move', 'point', 'pickup', 'round'].includes(r.event) ||
        !['bonus', 'heal', 'spark'].includes(r.effect) ||
        !integer(r.every, 1, 100) ||
        !integer(r.amount, 1, 20)
      )
        fail(
          'Invalid rule. Choose an event, interval 1–100, effect and amount 1–20.',
        )
    }
  }
  if (g.questions !== undefined) {
    if (
      id !== 'quiz' ||
      !Array.isArray(g.questions) ||
      g.questions.length < g.settings.rounds ||
      g.questions.length > 50
    )
      fail('Add enough questions for all rounds')
    for (const q of g.questions) {
      keys(q, ['prompt', 'answers', 'correct'], 'question')
      if (
        !label(q.prompt, 150) ||
        !Array.isArray(q.answers) ||
        q.answers.length !== 4 ||
        !q.answers.every((a) => label(a, 50)) ||
        new Set(q.answers.map((a) => a.trim().toLowerCase())).size !== 4 ||
        !integer(q.correct, 0, 3)
      )
        fail('Each question requires four answers and correct index 0–3')
    }
  }
  if (g.story !== undefined) {
    if (
      id !== 'story' ||
      !Array.isArray(g.story) ||
      !integer(g.story.length, 2, 40)
    )
      fail('Use 2–40 story nodes')
    for (const n of g.story) {
      keys(n, ['text', 'choices'], 'node')
      if (
        !label(n.text, 240) ||
        !Array.isArray(n.choices) ||
        n.choices.length > 4 ||
        !n.choices.every(
          (a) =>
            Array.isArray(a) &&
            a.length === 2 &&
            label(a[0], 60) &&
            integer(a[1], 0, g.story.length - 1),
        )
      )
        fail('Invalid story text, choice or destination')
    }
    const reach = new Set([0]),
      end = new Set()
    for (const i of reach) for (const [, j] of g.story[i].choices) reach.add(j)
    for (let k = 0; k < g.story.length; k++)
      g.story.forEach((n, i) => {
        if (!n.choices.length || n.choices.some(([, j]) => end.has(j)))
          end.add(i)
      })
    if (reach.size !== g.story.length || end.size !== reach.size)
      fail('Every node must be reachable and have a way to an ending')
  }
  if (g.layout !== undefined) {
    if (
      ![
        'rogue',
        'rpg',
        'survival',
        'sandbox',
        'builder',
        'farm',
        'factory',
        'tactics',
        'empire',
        'push',
      ].includes(id) ||
      !Array.isArray(g.layout) ||
      g.layout.length !== 64 ||
      !g.layout.every((v) => integer(v, 0, 4))
    )
      fail('Expected an 8×8 obstacle map for a grid pack')
    if (id === 'push') {
      const boxes = Array.from(
        { length: g.settings.crates },
        (_, i) => 42 + 2 * i,
      )
      const blocked = [
        ...Array.from({ length: 7 }, (_, i) => 56 + i),
        ...boxes.flatMap((i) => [i + 8, i, i - 8, i - 16, i - 24, i - 32]),
      ].find((i) => g.layout[i])
      if (blocked !== undefined)
        fail('Tile ' + blocked + ' blocks the required pushing route')
    }
    if (['rpg', 'rogue'].includes(id)) {
      const open = new Set([0])
      for (const v of open)
        for (const j of neighbors(v, 8))
          if (j !== 63 && !g.layout[j]) open.add(j)
      if (open.size !== g.layout.filter((v) => !v).length - 1)
        fail(
          'Door 63 blocks a reachable key or companion. Give every tile a path from the start before the door opens.',
        )
    }
    const visited = new Set([0])
    for (const n of visited)
      for (const d of neighbors(n, 8)) if (!g.layout[d]) visited.add(d)
    if (
      g.layout[0] ||
      g.layout[63] ||
      visited.size !== g.layout.filter((x) => !x).length ||
      visited.size < 46
    )
      fail('Keep the corners open and connect at least 46 walkable tiles')
  }
  return structuredClone({ ...g, title: g.title.trim() })
}
export function neighbors(i, w, h = w) {
  return [
    i - w,
    i + w,
    i % w ? i - 1 : -1,
    i % w === w - 1 ? -1 : i + 1,
  ].filter((j) => j >= 0 && j < w * h)
}
export function hash(v) {
  let n = 2166136261
  for (const c of JSON.stringify(v, (_, o) =>
    plain(o)
      ? Object.fromEntries(
          Object.entries(o).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : o,
  ))
    n = Math.imul(n ^ c.codePointAt(0), 16777619)
  return (n >>> 0).toString(16).padStart(8, '0')
}
export function manifest(input) {
  const g = validate(input),
    id = idOf(g)
  return {
    format: 2,
    protocol: 2,
    pack:
      id === 'legacy'
        ? g.mode === 'survive'
          ? 'arena-v1'
          : 'trail-v1'
        : g.pack,
    content: hash(g),
    renderer: g.view || '3d',
    profile: g.profile || 'solo',
    players: g.players || 1,
    save: 1,
    actions:
      id === 'legacy' ? ['move', 'jump', 'dash'] : ['axis', 'cell', 'action'],
    assets:
      id === 'legacy'
        ? [g.hero + '.glb']
        : [
            g.theme,
            ...[g.avatar, propFor(g)].filter(Boolean).map((x) => x + '.glb'),
          ],
  }
}
export function schema(id, full = true) {
  const p = catalog[id],
    g = template(id)
  const extensions = {}
  if (full) {
    if (id === 'rogue') extensions.wisp = wispSchema
    if (id === 'rogue')
      extensions.rooms = {
        type: 'array',
        minItems: 2,
        maxItems: 8,
        items: {
          type: 'object',
          required: ['name', 'seed'],
          additionalProperties: false,
          properties: {
            name: { type: 'string', minLength: 1, maxLength: 40 },
            seed: { type: 'integer', minimum: 0, maximum: 99999 },
            layout: {
              type: 'array',
              minItems: 64,
              maxItems: 64,
              items: { enum: [0, 1, 2, 3, 4] },
            },
          },
        },
      }
    extensions.talent = { enum: ['first', 'second', 'draft'] }
    extensions.tier = { type: 'integer', minimum: 0, maximum: 2 }
    if (p.profiles.includes('room')) {
      extensions.private = { type: 'boolean' }
      extensions.mute = { type: 'boolean' }
    }
    extensions.stages = {
      type: 'array',
      minItems: 1,
      maxItems: 12,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'name', 'tier', 'seed', 'settings'],
        properties: {
          id: { type: 'string', pattern: '^level-[a-z0-9-]+$', maxLength: 32 },
          name: { type: 'string', minLength: 1, maxLength: 48 },
          tier: extensions.tier,
          talent: extensions.talent,
          theme: { enum: Object.keys(themes) },
          brief: { type: 'string', maxLength: 160, minLength: 1 },
          seed: { type: 'integer', minimum: 0, maximum: 99999 },
          settings: { ...schema(id, false).properties.settings, required: [] },
          layout: {
            type: 'array',
            minItems: 64,
            maxItems: 64,
            items: { enum: [0, 1, 2, 3, 4] },
          },
        },
      },
    }
    if (
      [
        'expedition',
        'platform',
        'runner',
        'arena',
        'dungeon',
        'loot',
        'world',
        'explore',
        'rpg',
        'rogue',
        'survival',
        'stealth',
        'capture',
      ].includes(id)
    )
      extensions.avatar = {
        enum: [
          'fox',
          'hare',
          'panda',
          'bramble', 'rabbit','raccoon','lynx','mouse','bear',
          ...(id === 'rogue' ? ['owl'] : []),
        ],
      }
    if (extensions.avatar)
      extensions.motion = {
        type: 'object',
        minProperties: 1,
        additionalProperties: false,
        properties: Object.fromEntries(
          actions.map((action) => [action, motionSchema(action)]),
        ),
      }
    extensions.rules = {
      type: 'array',
      maxItems: 12,
      items: {
        type: 'object',
        required: ['event', 'every', 'effect', 'amount'],
        additionalProperties: false,
        properties: {
          event: { enum: ['move', 'pickup', 'point', 'round'] },
          every: { type: 'integer', minimum: 1, maximum: 100 },
          effect: { enum: ['bonus', 'heal', 'spark'] },
          amount: { type: 'integer', minimum: 1, maximum: 20 },
        },
      },
    }
    if (id === 'quiz')
      extensions.questions = {
        type: 'array',
        maxItems: 50,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['prompt', 'answers', 'correct'],
          properties: {
            prompt: { type: 'string', maxLength: 150, minLength: 1 },
            answers: {
              type: 'array',
              minItems: 4,
              maxItems: 4,
              uniqueItems: true,
              items: { type: 'string', minLength: 1, maxLength: 50 },
            },
            correct: { type: 'integer', minimum: 0, maximum: 3 },
          },
        },
      }
    if (id === 'story')
      extensions.story = {
        type: 'array',
        minItems: 2,
        maxItems: 40,
        items: {
          type: 'object',
          additionalProperties: false,
          required: ['text', 'choices'],
          properties: {
            text: { type: 'string', minLength: 1, maxLength: 240 },
            choices: {
              type: 'array',
              maxItems: 4,
              items: {
                type: 'array',
                minItems: 2,
                maxItems: 2,
                items: [
                  { type: 'string', minLength: 1, maxLength: 60 },
                  { type: 'integer', minimum: 0, maximum: 39 },
                ],
              },
            },
          },
        },
      }
    if (p.family === 'grid' || id === 'push')
      extensions.layout = {
        type: 'array',
        minItems: 64,
        maxItems: 64,
        items: { enum: [0, 1, 2, 3, 4] },
      }
  }
  return {
    type: 'object',
    additionalProperties: false,
    required: Object.keys(g),
    properties: {
      ...extensions,
      format: { const: 2 },
      pack: { const: g.pack },
      title: { type: 'string', minLength: 1, maxLength: 40 },
      view: { enum: ['2d', '3d'] },
      seed: { type: 'integer', minimum: 0, maximum: 99999 },
      theme: { enum: Object.keys(themes) },
      profile: { enum: p.profiles },
      players: { type: 'integer', minimum: 1, maximum: 4 },
      settings: {
        type: 'object',
        additionalProperties: false,
        required: Object.keys(p.options),
        properties: Object.fromEntries(
          Object.entries(p.options).map(([key, [minimum, maximum]]) => [
            key,
            { type: 'integer', minimum, maximum },
          ]),
        ),
      },
    },
  }
}
