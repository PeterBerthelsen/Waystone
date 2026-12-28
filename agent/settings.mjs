import { catalog } from '../core/catalog.js'
import { settingAlias } from '../tools/author.js'

const words =
  'zero one two three four five six seven eight nine ten eleven twelve'.split(
    ' ',
  )
const digits = String.raw`([+-]?\d+(?:\.\d+)?)`
const prefix = String.raw`(?:\s+(?:(?:to exactly|of|to|is|at)\s+)?|\s*[:=#]\s*)`

// Consume the value with its label. "5 colors 20 moves" assigns 5 only to
// colors. Leading signs and decimal points must survive range validation.
function numbers(text, suffix, label) {
  const left = suffix && '(?<![\\w.+-])' + digits + '[ -]+(?:' + suffix + ')\\b'
  const right = label && '\\b(?:' + label + ')' + prefix + digits + '\\b'
  const pattern = new RegExp([left, right].filter(Boolean).join('|'), 'g')
  return [...text.matchAll(pattern)].map((m) => Number(m[1] ?? m[2]))
}

function one(values, key, min, max, fail) {
  const value = values[0]
  if (
    values.some(
      (n) => n !== value || !Number.isInteger(n) || n < min || n > max,
    )
  )
    fail(
      key === 'seed' ? 'SEED' : 'SETTINGS',
      'Invalid or conflicting ' + key + '.',
      'Use a single integer from ' + min + ' to ' + max + ' for ' + key + '.',
    )
  return value
}

export function tuning(id, prompt, fail) {
  // In "match three target 250", three is part of the genre name.
  const plain =
    id === 'match3'
      ? prompt.replace(/\bmatch[ -](?:three|3)\b/gi, 'match3')
      : prompt
  const text = plain
    .toLowerCase()
    .replace(/\b[a-z]+\b/g, (w) =>
      words.includes(w) ? String(words.indexOf(w)) : w,
    )
  const settings = {}
  const seed = one(numbers(text, null, 'seed'), 'seed', 0, 99999, fail)
  const levels = one(
    numbers(text, 'stages?|levels?|chapters?', null),
    'stages',
    1,
    12,
    fail,
  )
  for (const [key, [min, max]] of Object.entries(catalog[id].options)) {
    const label = settingAlias(key, id)
    let units = label
    if (key === 'distance') units += '|metres?|meters?'
    if (key === 'quota') units += '|ore'
    if (key === 'target' && id === 'farm') units += '|crops?'
    if (key === 'line') units += '|in a row'
    const normalized =
      key === 'distance' ? text.replace(/(\d)\s*m\b/g, '$1 metres') : text
    const value = one(numbers(normalized, units, label), key, min, max, fail)
    if (value !== undefined) settings[key] = value
  }
  return { seed: seed ?? null, settings, levels }
}
