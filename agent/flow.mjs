import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
} from 'node:fs'
import { join } from 'node:path'
import { rank } from './router.mjs'
import { template, propFor, idOf, themes } from '../core/catalog.js'
import { kit } from '../core/talents.js'
import { schema, validate } from '../core/contract.js'
import { route, requestedSettings } from '../tools/author.js'
import { campaign, atLevel, guide } from '../core/campaign.js'
import { countLevels } from '../tools/director.js'
import { compose } from '../tools/compose.js'
import { hash } from '../core/contract.js'
import { restore } from '../core/runtime.js'
import { finishDesign } from '../tools/finish.js'
import { bundle } from '../tools/bundle.js'
const renderers = new Map()
async function compileHTML(g) {
  const options = [false, g.avatar, g.view, propFor(g)],
    key = JSON.stringify(options)
  if (!renderers.has(key)) {
    if (renderers.size >= 4) renderers.delete(renderers.keys().next().value)
    renderers.set(key, await bundle(...options))
  }
  return renderers.get(key)(g)
}
import { bank, fable } from '../tools/fragments.js'
const generated = JSON.parse(
  readFileSync(new URL('../foundry/wave3/release/games.json', import.meta.url)),
)
const titleOK = (x) =>
  typeof x === 'string' && /^[^<>\x00-\x1f]{1,40}$/.test(x) && !!x.trim()
const buildID = 'waystone-3.4'
function constraints(prompt, low, fail) {
  const text = prompt.toLowerCase()
  let intent, inference
  try {
    intent = route(prompt + ' solo campaign')
  } catch (error) {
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
  if (
    profile !== 'solo' ||
    /\b(multiplayer|co[ -]?op|online|(?:two|three|four|[2-9])[ -]?players?|[24]p|hotseat|couch)\b/.test(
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
  const named = prompt.match(
    /\b(?:named|called|title[d]?)\s*["“]([^"”]+)["”]/i,
  )?.[1]
  if (named && !titleOK(named))
    fail(
      'TITLE',
      'Invalid title.',
      'Use 1 to 40 characters without angle brackets.',
    )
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
          : /forest|garden|autumn/.test(text)
            ? 'orchard'
            : null)
  const diff = /\b(easy|beginner|casual|gentle)\b/.test(text)
    ? 0
    : /\b(hard|tough|expert|brutal)\b/.test(text)
      ? 2
      : /\b(normal|standard)\b/.test(text)
        ? 1
        : null
  const seed = text.match(/\bseed\s*(?:of|is|=)?\s*(\d+)/)?.[1]
  const talent = /\bfirst (skill|power|talent)/.test(text)
    ? 'first'
    : /\bsecond (skill|power|talent)/.test(text)
      ? 'second'
      : /\bdraft\b/.test(text)
        ? 'draft'
        : null
  if (seed != null && Number(seed) > 99999)
    fail('SEED', 'Seed exceeds 99999.', 'Provide a seed from 0 through 99999.')
  return {
    id,
    inference,
    view,
    hero,
    theme,
    diff,
    seed: seed == null ? null : Number(seed),
    named,
    talent,
    levels: countLevels(prompt) || 3,
    settings: requestedSettings(
      id,
      prompt.replace(/(\d+)\s*(?:metres?|meters?|m)\b/gi, '$1 distance'),
    ),
    pack,
  }
}
async function direct(model, prompt, pins) {
  if (pins.theme && pins.talent && pins.named)
    return { via: 'explicit brief', fields: {} }
  if (!model) return { via: 'local recipes', fields: {} }
  const titleOnly = pins.theme && pins.talent
  const system = titleOnly
    ? 'Return exactly one JSON object with one short original game title. Example {"title":"Golden Hollow"}. No other fields.'
    : 'Return one JSON object only. You are naming a ' +
      pins.id +
      ' game. Invent a short original title and choose a palette and a power slot. Example {"title":"Night Orchard","theme":"orchard","talent":"second"}. Valid theme values are orchard, alpine, lagoon, ember. Talent values are first, second, draft. Powers ' +
      JSON.stringify(kit(pins.id, 'draft'))
  const warnings = []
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
          max_tokens: titleOnly || n ? 36 : 100,
          messages: [
            {
              role: 'system',
              content: n
                ? 'Give a two-word game title as plain text only.'
                : system,
            },
            { role: 'user', content: prompt },
          ],
          chat_template_kwargs: { enable_thinking: false },
          ...(n ? {} : { response_format: { type: 'json_object' } }),
        }),
        signal: AbortSignal.timeout(n ? 16000 : 25000),
      })
      if (!res.ok) throw Error('HTTP ' + res.status)
      const raw = (await res.json()).choices[0].message.content
        .split('</think>')
        .pop()
      const v =
        n && !raw.includes('{')
          ? { title: raw.trim().replace(/^"|"$/g, '') }
          : JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1))
      const fields = {}
      if (titleOK(v.title)) fields.title = v.title.trim()
      if (typeof v.theme === 'string' && Object.hasOwn(themes, v.theme))
        fields.theme = v.theme
      if (['first', 'second', 'draft'].includes(v.talent))
        fields.talent = v.talent
      if (!Object.keys(fields).length) throw Error('Unusable model fields')
      return { via: model.id, fields, attempts: n + 1, warnings }
    } catch (e) {
      warnings.push(e.message)
    }
  }
  return { via: 'local recipes', fields: {}, attempted: model.id, warnings }
}
function design(p, prompt, fields, sha) {
  const base = template(p.id, {
    view: p.view,
    theme: p.theme || fields.theme || p.pack.design.theme,
    title: p.named || fields.title || p.pack.design.title,
    seed: p.seed ?? parseInt(sha(prompt).slice(0, 6), 16) % 100000,
  })
  Object.assign(base.settings, p.settings)
  if (p.view === '3d' && schema(p.id).properties.avatar)
    base.avatar = p.hero || 'fox'
  if (p.id === 'story')
    base.story = fable(prompt, {
      theme: base.theme,
      guide: 'sailor',
      relic: 'compass',
    })
  if (p.id === 'quiz') {
    const questions = bank(prompt, base.settings.rounds)
    if (questions) base.questions = questions
  }
  const g = campaign(compose(base, prompt), p.levels)
  if (p.id === 'runner' && base.theme === 'alpine') {
    const peaks = ['Spruce Pass', 'Cloud Bridge', 'Summit Run']
    for (const [i, s] of g.stages.entries())
      s.name =
        peaks[Math.round((2 * i) / Math.max(1, p.levels - 1))] +
        (p.levels > 3 ? ' · ' + (i + 1) : '')
  }
  for (const [i, s] of g.stages.entries()) {
    s.talent =
      p.talent || (!i && fields.talent) || p.pack.design.stages[i % 3].talent
    if (p.diff != null)
      s.tier = Math.max(0, Math.min(2, i === 0 ? p.diff : s.tier + p.diff - 1))
    s.brief = guide(p.id).slice(0, 155)
    for (const k of Object.keys(p.settings)) delete s.settings[k]
  }
  return validate(g)
}
function check(g, p, fail) {
  const checks = {
    genre: idOf(g) === p.id,
    view: g.view === p.view,
    stages: g.stages?.length === p.levels,
    solo: g.profile === 'solo',
  }
  for (const [key, value] of Object.entries({
    theme: p.theme,
    title: p.named,
    avatar: p.hero,
    seed: p.seed,
  }))
    if (value != null)
      checks[key] =
        g[key] === value &&
        (key !== 'theme' ||
          g.stages.every((_, i) => atLevel(g, i).theme === value))
  if (p.diff != null) checks.difficulty = g.stages?.[0].tier === p.diff
  if (p.talent) checks.talent = g.stages?.every((s) => s.talent === p.talent)
  for (const [key, value] of Object.entries(p.settings))
    checks[key] = g.stages?.every(
      (_, i) => atLevel(g, i).settings[key] === value,
    )
  if (!Object.values(checks).every(Boolean))
    fail(
      'FIDELITY',
      'Unmet constraints ' +
        Object.keys(checks)
          .filter((k) => !checks[k])
          .join(', '),
      'Restore the requested properties in game.json and rerun repair.',
    )
  return checks
}
export async function workflow(
  op,
  opt,
  { dir, slug, findModel, fail, sha, read, low },
) {
  const file = (k) => join(dir, k)
  const stateFile = file('state.json')
  const save = (key, data) => {
    const path = file(key),
      tmp = path + '.' + crypto.randomUUID() + '.tmp'
    writeFileSync(
      tmp,
      typeof data === 'string' ? data : JSON.stringify(data, null, 2) + '\n',
      { flag: 'wx' },
    )
    renameSync(tmp, path)
  }
  let state = existsSync(stateFile) ? read(stateFile) : null
  if (state && opt.brief && state.brief !== opt.brief)
    fail(
      'DIFFERENT_BRIEF',
      'That project contains a different brief.',
      'Choose a new --project or resume the original.',
    )
  const prompt = state?.brief || opt.brief
  const p = constraints(prompt, state?.low ?? low, fail)
  const canCache =
    state?.version === buildID &&
    state.step === 'complete' &&
    ['resume', 'launch', 'play', 'build'].includes(op)
  if (
    canCache &&
    Object.entries(state.hashes).length === 3 &&
    ['index.html', 'game.json', 'proof.json'].every(
      (k) =>
        existsSync(file(k)) && sha(readFileSync(file(k))) === state.hashes[k],
    )
  )
    return { ...state.result, html: file('index.html'), cached: true }
  if (!state) {
    mkdirSync(dir, { recursive: true })
    state = { version: buildID, step: 'planned', brief: prompt, low }
    save('state.json', state)
  }
  if (!state.direction) {
    const model =
      p.theme && p.talent && p.named ? null : await findModel(opt.model)
    state.direction = await direct(model, prompt, p)
    state.step = 'directed'
    save('state.json', state)
  }
  let game = existsSync(file('game.json'))
    ? validate(read(file('game.json')))
    : design(p, prompt, state.direction.fields, sha)
  const checks = check(game, p, fail)
  save('game.json', game)
  state.step = 'designed'
  save('state.json', state)
  const canRepair = !['verify', 'export', 'launch'].includes(op)
  let routes = []
  let { game: final, reports } = finishDesign(
    game,
    prompt,
    !canRepair,
    (i, r) => (routes[i] = r),
  )
  const changes = []
  if (canRepair && reports.some((r) => !r.won)) {
    const retry = structuredClone(final)
    for (const r of reports.filter((r) => !r.won)) {
      const l = retry.stages[r.level - 1]
      if (p.diff == null) l.tier = 0
      l.settings = {}
      if (p.seed == null) {
        l.seed = 42 + (r.level - 1) * 7919
        if (r.level === 1) retry.seed = l.seed
      }
      changes.push({
        stage: r.level,
        reason: 'No solved route',
        reducedToBase: true,
      })
    }
    const retried = []
    const test = finishDesign(retry, prompt, false, (i, r) => (retried[i] = r))
    if (test.reports.every((r) => r.won)) {
      final = test.game
      reports = test.reports
      routes = retried
    }
  }
  if (reports.length !== p.levels || !reports.every((r) => r.won))
    fail(
      'UNSOLVED',
      'No verified path for stage ' + reports.find((r) => !r.won)?.level,
      'Change unpinned settings in game.json, then run repair ' + slug + '.',
    )
  for (const r of reports)
    if (game.stages[r.level - 1].seed !== r.seed)
      changes.push({
        stage: r.level,
        from: game.stages[r.level - 1].seed,
        to: r.seed,
      })
  check(final, p, fail)
  const replays = final.stages.map((s, i) => {
    const replay = JSON.parse(JSON.stringify(routes[i])),
      end = restore(replay).s
    if (
      hash(atLevel(final, i)) !== hash(replay.game) ||
      end.winner !== 0 ||
      !end.result ||
      replay.checksum !== reports[i].checksum
    )
      fail(
        'REPLAY',
        'Replay verification failed.',
        'Retry with a different seed.',
      )
    return replay
  })
  save('proof.json', { checks, reports, replays, changes })
  const result = {
    project: slug,
    title: final.title,
    genre: p.id,
    ...(p.inference ? { genreInference: p.inference } : {}),
    model: state.direction.via,
    fields: state.direction.fields,
    warnings: state.direction.warnings || [],
    checks,
    stages: replays.length,
    repairs: changes,
    cached: false,
  }
  if (op === 'verify') {
    const complete =
      state.hashes &&
      existsSync(file('index.html')) &&
      sha(readFileSync(file('index.html'))) === state.hashes['index.html'] &&
      sha(readFileSync(file('game.json'))) === state.hashes['game.json']
    state.step = complete ? 'complete' : 'verified'
    if (complete)
      state.hashes['proof.json'] = sha(readFileSync(file('proof.json')))
    save('state.json', state)
    return result
  }
  save('game.json', final)
  const html = await compileHTML(final)
  if (/<script[^>]*\ssrc=|<link[^>]*href=["']https?:/i.test(html))
    fail(
      'EXTERNAL',
      'Unexpected external dependencies.',
      'Check the bundle before distributing.',
    )
  save('index.html', html)
  state.step = 'complete'
  state.version = buildID
  state.result = result
  state.hashes = Object.fromEntries(
    ['game.json', 'index.html', 'proof.json'].map((k) => [
      k,
      sha(readFileSync(file(k))),
    ]),
  )
  save('state.json', state)
  return { ...result, html: file('index.html') }
}
