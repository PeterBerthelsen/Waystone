import { readFileSync } from 'node:fs'
import { schema } from '../core/contract.js'
import { pieceHint } from './art.mjs'
import { roomHints } from './rooms.mjs'
import { rank } from './router.mjs'
import { route } from '../tools/author.js'
import { tuning } from './settings.mjs'
import { countLevels } from '../tools/director.js'

const generated = JSON.parse(
  readFileSync(new URL('../foundry/wave3/release/games.json', import.meta.url)),
)
export const titleOK = (x) =>
  typeof x === 'string' && /^[^<>\x00-\x1f]{1,40}$/.test(x) && !!x.trim()

export function constraints(brief, low, fail) {
  // A title is display text. Never route, tune, or populate a map from it.
  const title =
    /\b(?:named|called|title[d]?|(?:call|name) it)\s*(?:["“]([^"”]*)["”]|['‘](.*?)['’](?![\p{L}\p{N}]))/iu
  const match = brief.match(title)
  const named = (match?.[1] ?? match?.[2])?.trim()
  if (match && !titleOK(named))
    fail(
      'TITLE',
      'Invalid title.',
      'Use 1 to 40 characters without angle brackets.',
    )
  const prompt = brief.replace(title, ' ')
  const text = prompt.toLowerCase()
  const roomRequest =
    /(?<![\w.+-])([+-]?\d+(?:\.\d+)?|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]+(?:(connected|linked|adjoining)[ -]+)?rooms?\b/gi
  const requested = [...prompt.matchAll(roomRequest)]
  const connected = requested.some((m) => m[2])
  const dungeon = /\b(?:dungeon|rogue[ -]?li[kt]e|rogue|vault|quest)\b/i.test(
    prompt,
  )
  let rooms
  if (requested.length && (connected || dungeon)) {
    const counts = requested.map(([, value]) =>
      /^[+-]?\d/.test(value)
        ? Number(value)
        : value.toLowerCase() === 'zero'
          ? 0
          : countLevels(value + ' levels'),
    )
    const count = counts[0]
    if (
      !Number.isInteger(count) ||
      count < (connected ? 2 : 1) ||
      count > 8 ||
      counts.some((n) => n !== count)
    )
      fail(
        'ROOMS',
        'Invalid or conflicting room counts.',
        'Use one count from 2 to 8 for linked rooms or ask for separate stages.',
      )
    if (count > 1) rooms = count
  }
  const stagesText = rooms ? prompt.replace(roomRequest, ' ') : prompt
  if (/\b2d\b/.test(text) && /\b3d\b/.test(text))
    fail(
      'VIEW',
      'The brief names both 2D and 3D.',
      'Choose one view for this export.',
    )
  let intent, inference
  try {
    intent = route(stagesText, undefined, {
      soloCampaign: true,
      crawl: !!rooms,
    })
  } catch (error) {
    if (error.message.startsWith('No compatible rules'))
      fail(
        'UNSUPPORTED',
        error.message,
        'Run node waystone.mjs list to choose an installed genre.',
      )
    if (
      error.message.includes(' must be ') ||
      error.message.includes('1 to 12 stages')
    )
      fail(
        'SETTINGS',
        error.message,
        'Check the numeric range in node waystone.mjs list.',
      )
    if (!error.message.startsWith('No matching pack')) throw error
    const candidates = rank(prompt)
    if (
      !candidates[0] ||
      candidates[0].score < 0.8 ||
      candidates[0].score - candidates[1].score < 0.14
    )
      fail(
        'GENRE_UNCLEAR',
        'No confident genre match. ' +
          candidates
            .slice(0, 3)
            .map((x) => x.id)
            .join(', '),
        'Use list, then name the closest genre in your brief.',
      )
    inference = candidates.slice(0, 3)
    intent = { id: candidates[0].id, profile: 'solo' }
  }
  const { id, profile } = intent
  if (rooms && id !== 'rogue')
    fail(
      'ROOMS',
      'Connected rooms need the roguelike rules.',
      'Ask for a roguelike with 2 to 8 linked rooms.',
    )
  if (
    profile !== 'solo' ||
    /\b(multiplayer|co[ -]?op|online|(?:two|three|four|[2-9])[ -]?players?|[24]p|hotseat|couch|shared screen|pass and play)\b/.test(
      text,
    )
  )
    fail(
      'MODE',
      'The automatic offline builder handles solo games.',
      'Use Studio for a network or multiplayer project.',
    )
  const pack = generated.find((x) => x.id === id)
  if (!pack)
    fail('PACK', 'Could not find a solo genre.', 'Choose a genre from list.')
  const character = text.match(
    /\b(fox|hare|panda|deer|stag|bramble|owl|rabbit|raccoon|bear|lynx|mouse)\b/,
  )?.[1]
  const hero = ['deer', 'stag'].includes(character) ? 'bramble' : character
  const can = !!schema(id).properties.avatar
  if (hero && (!can || (hero === 'owl' && id !== 'rogue')))
    fail(
      'AVATAR',
      id + ' cannot display that hero.',
      'Try a 3D runner or use the owl in a roguelike.',
    )
  const view =
    text.match(/\b([23]d)\b/)?.[1] ||
    (hero ? '3d' : low ? '2d' : pack.design.view)
  if (hero && view === '2d')
    fail(
      'VIEW',
      'Character meshes need 3D.',
      'Ask for 3D or omit the character.',
    )
  const theme =
    text.match(/\b(alpine|ember|orchard|lagoon)\b/)?.[1] ||
    (/snow|winter|icy|frost/.test(text)
      ? 'alpine'
      : /lava|volcan|fiery/.test(text)
        ? 'ember'
        : /ocean|beach|tropical/.test(text)
          ? 'lagoon'
          : /forest|garden|autumn|woodland|meadow/.test(text)
            ? 'orchard'
            : null)
  const diff = /\b(easy|beginner|casual|gentle)\b/.test(text)
    ? 0
    : /\b(hard|tough|expert|brutal)\b/.test(text)
      ? 2
      : /\b(normal|standard)\b/.test(text)
        ? 1
        : null
  const { seed, settings, levels } = tuning(id, stagesText, fail)
  const talent = /\bfirst (skill|power|talent)/.test(text)
    ? 'first'
    : /\bsecond (skill|power|talent)/.test(text)
      ? 'second'
      : /\bdraft\b/.test(text)
        ? 'draft'
        : null
  return {
    prompt,
    id,
    rooms,
    scenery: rooms ? roomHints(prompt) : [],
    motif: id === 'match3' ? pieceHint(prompt) : undefined,
    inference,
    view,
    hero,
    theme,
    diff,
    seed,
    named,
    talent,
    levels: levels || (rooms ? 1 : countLevels(stagesText) || 3),
    settings,
    pack,
  }
}
