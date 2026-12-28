import { directMotion, requestedMotion } from './motion-author.js'
import { compact } from './compact.js'
import { finishDesign } from './finish.js'
import { direct, countLevels } from './director.js'
import { compose } from './compose.js'
import { packs, template, packOf, idOf } from '../core/catalog.js'
import { schema, validate } from '../core/contract.js'
import { model, request, generateLegacy } from './model.js'

const normalize = (t) =>
  t.toLowerCase().replaceAll('-', ' ').replace(/\s+/g, ' ')
const has = (t, w) =>
  (' ' + t.replace(/[^a-z0-9 ]/g, ' ') + ' ').includes(' ' + normalize(w) + ' ')
const aliases = packs
  .flatMap((p) => [p.id, ...p.aliases].map((a) => [p.id, a]))
  .sort((a, b) => b[1].length - a[1].length)
const classic =
  /\b(fox|hare|panda|sprint|mist|wisps?|shards?|runner|surviv(e|al)|trail|scarf|platform game)\b/

// Extract unambiguous tuning instructions before asking the model for creative decisions.
const numerals =
  'zero one two three four five six seven eight nine ten eleven twelve'.split(
    ' ',
  )
export function settingAlias(field, id) {
  return field === 'rounds'
    ? id === 'cards'
      ? 'rounds?|tricks?'
      : id === 'quiz'
        ? 'rounds?|questions?'
        : 'rounds?'
    : field === 'target'
      ? 'target|points?'
      : field === 'colors'
        ? 'colou?rs?'
        : field.replace(/s$/, 's?')
}
export function requestedSettings(id, prompt) {
  const text = normalize(prompt).replace(/\b[a-z]+\b/g, (w) =>
    numerals.includes(w) ? String(numerals.indexOf(w)) : w,
  )
  const settings = {}
  for (const [field, [min, max]] of Object.entries(
    packOf(template(id)).options,
  )) {
    const alias = settingAlias(field, id)
    const suffix = new RegExp('\\b(\\d+) (?:' + alias + ')\\b')
    const prefix = new RegExp(
      '\\b(?:' + alias + ') (?:of |to |is |at |to exactly )?(\\d+)\\b',
    )
    const value = (text.match(suffix) || text.match(prefix))?.[1]
    if (value == null) continue
    if (+value < min || +value > max)
      throw Error(field + ' for ' + id + ' must be ' + min + '–' + max + '.')
    settings[field] = +value
  }
  return settings
}
export function route(
  prompt,
  prior,
  { soloCampaign = false, crawl = false } = {},
) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1800)
    throw Error('Describe a game in 1–1800 characters.')
  const text = normalize(prompt)
  const multi =
    /\b(online|co op|coop|multiplayer|players|two player|friends|2p|4p|ghost race|hotseat|couch)\b/.test(
      text,
    )
  const number = text.match(
    /\b(\d+|two|three|four|five|six|eight|ten) ?(?:players?|friends|seats|people|p)\b/,
  )
  const count = number
    ? Number(number[1]) ||
      { two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10 }[
        number[1]
      ]
    : null
  if (
    /\b(chess|checkers|baseball|volleyball|basketball|tennis|poker|blackjack|hangman|sudoku|mmorpg|vr|virtual reality)\b/.test(
      text,
    )
  )
    throw Error(
      'No compatible rules are installed for that request. Choose a game from the library.',
    )
  let id = prior ? idOf(prior) : aliases.find(([, a]) => has(text, a))?.[0]
  if (
    !prior &&
    /\b(?:quest|dungeon)\b/.test(text) &&
    countLevels(prompt) &&
    /\brooms?\b/.test(text)
  )
    id = 'rogue'
  if (!prior && /\b(ghost race|ghosts? racing|race.*ghosts?)\b/.test(text))
    id = 'runner'
  if (
    !prior &&
    /\b(co op|online|friends)\b.*\b(cave|rpg|expedition|dungeon)|\b(cave|rpg|dungeon)\b.*\b(co op|friends|online)\b/.test(
      text,
    )
  )
    id = 'expedition'
  if (
    !prior &&
    (!id || ['runner', 'arena', 'survival'].includes(id)) &&
    !soloCampaign &&
    classic.test(text) &&
    !multi &&
    !/\b2d\b|craft|hunger|endless|campaign|levels?|stages?|chapters?/.test(text)
  )
    id = 'legacy'
  if (!id && soloCampaign && /\bharvest(?:ing)? (?:game|crops?)\b/.test(text))
    id = 'farm'
  if (!id && /\brace\b/.test(text)) id = soloCampaign ? 'race' : 'legacy'
  if (crawl && (!id || id === 'dungeon')) id = 'rogue'
  if (!id)
    throw Error(
      'No matching pack. Include a genre from the game library, for example “match three”, “tactics” or “farm”.',
    )
  const named = text.match(/^create a ([a-z0-9]+) game[. ]/)
  if (!prior && named && packs.some((p) => p.id === named[1])) id = named[1]
  if (id === 'legacy') {
    if (multi || text.includes('2d'))
      throw Error(
        'Legacy trails are solo 3D. Start a new 2D runner or ghost race instead.',
      )
    return { id, view: '3d', profile: 'solo', players: 1 }
  }
  const p = packOf(template(id))
  const view = text.includes('3d')
    ? '3d'
    : text.includes('2d')
      ? '2d'
      : prior?.view || '2d'
  const profile =
    soloCampaign || text.includes('solo')
      ? 'solo'
      : /\bhub\b/.test(text)
        ? 'hub'
        : /hotseat|couch|one screen|local multiplayer|pass the|shared screen/.test(
              text,
            )
          ? p.clock === 'turn'
            ? 'local'
            : 'couch'
          : multi || count > 1
            ? 'room'
            : prior?.profile || 'solo'
  const players =
    profile === 'solo' ? 1 : count || Math.max(2, prior?.players || 2)
  validate(template(id, { view, profile, players }))
  if ((countLevels(prompt) || /\bcampaign\b/.test(text)) && profile !== 'solo')
    throw Error('Campaigns use solo play. Choose one level for a room.')
  if (!soloCampaign) requestedSettings(id, prompt)
  return { id, view, profile, players }
}
export function designBrief(id) {
  const p = packOf(template(id))
  return (
    'Return only the fields in the example JSON for the game. No levels, plot, puzzles or content. No prose. ' +
    p.description +
    ' Example ' +
    JSON.stringify(template(id)) +
    '. Allowed themes lagoon, orchard, alpine, ember. Copy required keys. Keep all unrelated values in edits. Settings bounds ' +
    JSON.stringify(p.options) +
    ' in [min,max,default] order. New titles are original, 1 to 40 characters. Seed is an integer 0 to 99999.'
  )
}
export async function author(prompt, prior, transport) {
  if (prior) prior = validate(prior)
  const { id, view, profile, players } = route(prompt, prior)
  if (id === 'legacy') return generateLegacy(prompt, prior, transport)
  const base = prior || template(id)
  const required = requestedSettings(id, prompt)
  const spec = schema(id, false)
  const pinned = { format: 2, pack: id + '@1', view, profile, players }
  const messages = [
    {
      role: 'system',
      content: designBrief(id).replace(
        JSON.stringify(template(id)),
        JSON.stringify({
          ...template(id),
          ...pinned,
          settings: { ...base.settings, ...required },
        }),
      ),
    },
    {
      role: 'user',
      content:
        (prior
          ? 'Current ' +
            JSON.stringify(
              Object.fromEntries(
                Object.keys(template(id)).map((k) => [k, prior[k]]),
              ),
            ) +
            '\n'
          : '') +
        prompt +
        '\nFixed choices ' +
        JSON.stringify(pinned) +
        ' Required settings ' +
        JSON.stringify(required) +
        '. Keep other numeric defaults unless explicitly asked.',
    },
  ]
  const mid = transport ? null : await model()
  let strict = process.env.WAYSTONE_SCHEMA === '1'
  for (let i = 0; i < 3; i++) {
    let reply = ''
    try {
      if (transport) reply = await transport(messages)
      else {
        const opts = {
          model: mid,
          messages,
          max_tokens: 650,
          temperature: 0.25,
        }
        if (!process.env.WAYSTONE_PLAIN)
          Object.assign(opts, {
            chat_template_kwargs: { enable_thinking: false },
            response_format: strict
              ? {
                  type: 'json_schema',
                  json_schema: { name: 'game', schema: spec, strict: true },
                }
              : { type: 'json_object' },
          })
        reply = (await request('/chat/completions', opts)).choices[0].message
          .content
      }
      const raw = JSON.parse(
        reply
          .split('</think>')
          .pop()
          .trim()
          .replace(/^```(?:json)?\s*|\s*```$/gi, ''),
      )
      if (
        !raw ||
        Array.isArray(raw) ||
        typeof raw !== 'object' ||
        Object.keys(raw).some((k) => !Object.hasOwn(spec.properties, k))
      )
        throw Error('Use only keys in the example')
      if (
        raw.settings !== undefined &&
        (!raw.settings ||
          typeof raw.settings !== 'object' ||
          Array.isArray(raw.settings))
      )
        throw Error('Provide settings as an object')
      const game = {
        ...base,
        ...raw,
        ...pinned,
        settings: { ...base.settings, ...raw.settings, ...required },
      }
      if (
        prior &&
        id === 'quiz' &&
        game.questions &&
        game.settings.rounds > game.questions.length &&
        /questions?|rewrite/i.test(prompt)
      )
        delete game.questions
      if (profile !== 'solo') {
        delete game.stages
        delete game.talent
      }
      if (profile !== 'room') {
        delete game.private
        delete game.mute
      } else {
        if (/private|invite.only/i.test(prompt)) game.private = true
        if (/no chat|mute|quiet room/i.test(prompt)) game.mute = true
      }
      if (view === '2d') delete game.avatar
      const avatar = prompt
        .toLowerCase()
        .match(/\b(bramble|stag|deer|hare|panda|fox)\b/)
      if (view === '3d' && avatar && schema(id).properties.avatar)
        game.avatar = ['stag', 'deer'].includes(avatar[1])
          ? 'bramble'
          : avatar[1]
      if (!game.avatar || game.avatar === 'bramble') delete game.motion
      const seed = prompt.match(/\bseed(?: of| is| =)? (\d+)\b/i)
      if (seed) game.seed = Number(seed[1])
      else if (prior && !/random|shuffle/i.test(prompt)) game.seed = prior.seed
      const only = prompt
        .match(/only (?:the )?(title|seed|theme|view|[a-z]+)/i)?.[1]
        .toLowerCase()
      if (prior && only && Object.hasOwn(game.settings, only))
        return validate({
          ...prior,
          settings: { ...prior.settings, [only]: game.settings[only] },
        })
      if (prior && ['title', 'seed', 'theme', 'view'].includes(only)) {
        const copy = { ...prior, [only]: game[only] }
        if (copy.view === '2d') {
          delete copy.avatar
          delete copy.motion
        }
        return validate(copy)
      }
      return compose(validate(game), prompt)
    } catch (e) {
      if (strict && e.message.includes('HTTP 4')) {
        strict = false
        continue
      }
      if (i === 2 || e.message.includes('Cannot reach')) throw e
      if (!prior && i === 1) {
        messages.splice(
          0,
          messages.length,
          {
            role: 'system',
            content:
              'Return only JSON with three fields, title (original short title), theme (lagoon or orchard or alpine or ember), seed (integer 1 to 99999). No levels, plot, settings or choices.',
          },
          { role: 'user', content: prompt },
        )
        continue
      }
      messages.push(
        { role: 'assistant', content: reply.slice(0, 1000) },
        {
          role: 'user',
          content: 'Repair the game. ' + e.message.slice(0, 350),
        },
      )
    }
  }
  throw Error('Generation failed')
}

export async function createContent(prompt, prior, transport) {
  if (prior) prior = validate(prior)
  if (
    prior &&
    /\b(?:rewrite|regenerate|rename|edit) (?:only )?(?:level|stage|chapter|room) \d+\b/i.test(
      prompt,
    )
  )
    return direct(prior, prompt, prior, transport)
  const intent = route(prompt, prior)
  const small =
    process.env.WAYSTONE_COMPACT === '1' &&
    !transport &&
    !prior &&
    intent.id !== 'legacy'
  const out = small
    ? await compact(intent, prompt, requestedSettings(intent.id, prompt))
    : await direct(
        await generateDesign(prompt, prior, transport),
        prompt,
        prior,
        transport,
      )
  if (!prior && out.stages) {
    const pinned = requestedSettings(idOf(out), prompt)
    const title = prompt.match(
      /(?:named|called|titled)\s+["“]([^"”]{1,40})["”]/i,
    )?.[1]
    if (title) out.title = title
    const fixedSeed = prompt.match(/\bseed(?: of| is| =)? (\d+)\b/i)
    if (fixedSeed) {
      out.seed = Number(fixedSeed[1])
      out.stages[0].seed = out.seed
    }
    const easy = /\b(relaxed|easy|gentle|casual|beginner)\b/i.test(prompt)
    const hard = /\b(expert|brutal|hard|challenging)\b/i.test(prompt)
    for (const level of out.stages) {
      if (easy && !hard) level.tier = Math.max(0, level.tier - 1)
      if (hard && !easy) level.tier = Math.min(2, level.tier + 1)
    }
    for (const l of out.stages)
      for (const k of Object.keys(pinned)) delete l.settings[k]
  }
  if (
    out.format === 2 &&
    out.view === '3d' &&
    out.avatar !== 'bramble' &&
    schema(idOf(out)).properties.avatar &&
    (!prior || !/only (the )?(title|seed|theme|view)/i.test(prompt))
  ) {
    for (const action of requestedMotion(prompt)) {
      const { clip } = await directMotion({ action, prompt }, transport)
      out.avatar ??= 'fox'
      out.motion ??= {}
      out.motion[action] = clip
    }
  }
  return prior ? validate(out) : finishDesign(out, prompt).game
}
async function generateDesign(prompt, prior, transport) {
  if (prior) prior = validate(prior)
  const intent = route(prompt, prior)
  const newPlot =
    intent.id === 'story' &&
    (!prior || /rewrite|plot|ending|narrative/i.test(prompt))
  const game = newPlot
    ? { ...(prior || template('story')), view: intent.view }
    : await author(prompt, prior, transport)
  const id = idOf(game)
  if (
    !['story', 'quiz'].includes(id) ||
    (prior &&
      !/questions?|narrative|plot|ending|dialogue|rewrite|story/i.test(prompt))
  )
    return game
  const key = id === 'quiz' ? 'questions' : 'story'
  const mid = transport ? null : await model()
  const task =
    id === 'quiz'
      ? 'Return {"questions":[{"prompt":"...","answers":["a","b","c","d"],"correct":0}]}. Write exactly ' +
        game.settings.rounds +
        ' original short questions. Put the correct answer first, followed by three different incorrect answers. Each answer under 35 characters. Always set correct to integer 0. Use simple facts you know. Do not include levels or any other fields.'
      : 'Write a short original interactive story. EXACTLY these 14 string fields: title, opening, choiceA, choiceB, routeA, routeB, choiceAA, choiceAB, choiceBA, choiceBB, endAA, endAB, endBA, endBB. Opening branches into routes A and B. Each route has two choices leading to its two endings. Each scene and ending under 150 characters and each choice under 38 characters. No arrays.'
  const messages = [
    { role: 'system', content: task + ' JSON only. No extra keys.' },
    { role: 'user', content: (prior ? game.title + ' · ' : '') + prompt },
  ]
  for (let i = 0; i < 3; i++) {
    let answer = ''
    try {
      const opts = { model: mid, messages, temperature: 0.32, max_tokens: 1800 }
      if (!process.env.WAYSTONE_PLAIN)
        Object.assign(opts, {
          chat_template_kwargs: { enable_thinking: false },
          response_format: { type: 'json_object' },
        })
      answer = transport
        ? await transport(messages)
        : (await request('/chat/completions', opts)).choices[0].message.content
      const content = JSON.parse(
        answer
          .split('</think>')
          .pop()
          .trim()
          .replace(/^```(?:json)?\s*|\s*```$/gi, ''),
      )
      if (id === 'story') {
        for (const name of [
          'title',
          'opening',
          'choiceA',
          'choiceB',
          'routeA',
          'routeB',
          'choiceAA',
          'choiceAB',
          'choiceBA',
          'choiceBB',
          'endAA',
          'endAB',
          'endBA',
          'endBB',
        ])
          if (typeof content[name] !== 'string' || !content[name].trim())
            throw Error('Missing string ' + name)
        const nodes = ['', 'A', 'B', 'AA', 'AB', 'BA', 'BB'].map(
          (code, index) => {
            const text =
              content[
                !code ? 'opening' : (code.length === 1 ? 'route' : 'end') + code
              ]
            const choices =
              code.length === 2
                ? []
                : ['A', 'B'].map((letter, j) => [
                    content['choice' + code + letter] ||
                      (j ? 'Return' : 'Go on'),
                    2 * index + 1 + j,
                  ])
            return { text, choices }
          },
        )
        return validate({
          ...game,
          title: prior?.title || content.title || game.title,
          story: nodes,
        })
      }
      if (
        !Array.isArray(content[key]) ||
        content.questions.length !== game.settings.rounds
      )
        throw Error('Return the requested number of entries under ' + key)
      for (const q of content.questions) {
        if (typeof q.correct === 'string' && q.answers?.includes(q.correct))
          q.correct = q.answers.indexOf(q.correct)
        if (typeof q.correct === 'string' && /^[0-3]$/.test(q.correct))
          q.correct = Number(q.correct)
      }
      return validate({ ...game, [key]: content[key] })
    } catch (e) {
      if (i === 2) throw Error('Content generation failed. ' + e.message)
      messages.push(
        { role: 'assistant', content: answer.slice(-3000) },
        {
          role: 'user',
          content: 'Fix this content. ' + e.message.slice(0, 300),
        },
      )
    }
  }
}
