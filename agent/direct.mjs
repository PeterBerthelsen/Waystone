import { themes } from '../core/catalog.js'
import { kit } from '../core/talents.js'
import { opening } from '../core/opening.js'
import { titleOK } from './brief.mjs'
import { pieceNames } from './art.mjs'
import { scenery } from './rooms.mjs'

// Send a small model only the decisions still open in this brief. This same
// schema checks the reply even when the server lacks structured generation.
function options(pins, style, seed) {
  const properties = {}
  const pick = (values) => ({ type: 'string', enum: values })
  if (!pins.named)
    properties.title = { type: 'string', minLength: 1, maxLength: 40 }
  // Rotate defaults for underspecified briefs. Keep every valid option.
  function suggest(values, n) {
    const start = n % values.length
    return pick(values.slice(start).concat(values.slice(0, start)))
  }
  if (!pins.theme) properties.theme = suggest(Object.keys(themes), seed)
  if (!pins.talent)
    properties.talent = suggest(
      ['first', 'second', 'draft'],
      Math.floor(seed / 4),
    )
  if (!pins.theme || !pins.talent) {
    if (style === 'painted' && pins.id === 'match3' && !pins.motif)
      properties.motif = pick(pieceNames)
    if (pins.rooms && !pins.scenery.length) properties.scenery = pick(scenery)
  }
  return {
    type: 'object',
    properties,
    required: Object.keys(properties),
    additionalProperties: false,
  }
}

function instructions(pins, schema) {
  const { action, payoff } = opening(pins.pack.design)
  const setting = pins.theme || schema.properties.theme.enum[0]
  const guide =
    'First move and reward. ' +
    action +
    ' ' +
    payoff +
    (pins.theme
      ? ' Setting: ' + setting + '.'
      : ' Default setting: ' +
        setting +
        '. Change it if the brief suggests another.') +
    (pins.named
      ? ''
      : ' Name the game after a specific object or action. Avoid theme names and instructions in the title.')
  if (schema.required.length === 1 && schema.properties.title)
    return (
      'Return exactly one JSON object with a short original game title in the field "title". No other fields. ' +
      guide
    )
  const parts = Object.entries(schema.properties).map(
    ([k, spec]) => k + ' ' + (spec.enum?.join('|') || 'short original title'),
  )
  if (schema.properties.talent) {
    const [first, second] = kit(pins.id, 'draft')
    parts.push(
      'first = ' +
        first.join(' — ') +
        ' second = ' +
        second.join(' — ') +
        ' draft = let the player choose. When no power is requested, try ' +
        schema.properties.talent.enum[0],
    )
  }
  return (
    'Return only one JSON object for a ' +
    pins.id +
    ' game. Choose one value for each field. ' +
    parts.join('. ') +
    '. ' +
    guide
  )
}

export function directionFields(raw, schema) {
  if (typeof raw !== 'string') throw Error('Missing model text')
  const text = raw.split('</think>').pop()
  const start = text.indexOf('{'),
    end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw Error('Missing or incomplete JSON')
  let values
  try {
    values = JSON.parse(text.slice(start, end + 1))
  } catch {
    throw Error('Invalid JSON')
  }
  const fields = {}
  for (const [key, spec] of Object.entries(schema.properties)) {
    const v = values[key]
    if (key === 'title') {
      if (titleOK(v) && !/(:\/\/|[\\/]|\.(?:html?|js|png|glb|webp)\b)/i.test(v))
        fields.title = v.trim()
    } else if (spec.enum.includes(v)) fields[key] = v
  }
  if (!Object.keys(fields).length) throw Error('Unusable model fields')
  return fields
}

export async function direct(model, prompt, pins, style, seed) {
  const schema = options(pins, style, seed)
  if (!schema.required.length) return { via: 'explicit brief', fields: {} }
  if (!model) return { via: 'local recipes', fields: {} }
  const warnings = []
  const system = instructions(pins, schema)
  const simple = schema.required.length === 1 && schema.properties.title
  let format = {
    type: 'json_schema',
    json_schema: { name: 'direction', strict: true, schema },
  }
  for (let n = 0; n < 2; n++) {
    try {
      const res = await fetch(model.base + '/chat/completions', {
        method: 'POST',
        redirect: 'error',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.WAYSTONE_API && process.env.WAYSTONE_KEY
            ? { Authorization: 'Bearer ' + process.env.WAYSTONE_KEY }
            : {}),
        },
        body: JSON.stringify({
          model: model.id,
          temperature: 0,
          max_tokens: simple ? 48 : 100,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
          chat_template_kwargs: { enable_thinking: false },
          ...(format && { response_format: format }),
        }),
        signal: AbortSignal.timeout(n ? 16000 : 25000),
      })
      if (!res.ok) throw Error('HTTP ' + res.status)
      const data = await res.json()
      const fields = directionFields(
        data.choices?.[0]?.message?.content,
        schema,
      )
      return { via: model.id, fields, attempts: n + 1, warnings }
    } catch (e) {
      warnings.push(e.message)
      format = /^HTTP (400|422)$/.test(e.message)
        ? undefined
        : { type: 'json_object' }
    }
  }
  return {
    via: 'local recipes',
    fields: {},
    attempted: model.id,
    attempts: 2,
    warnings,
  }
}
