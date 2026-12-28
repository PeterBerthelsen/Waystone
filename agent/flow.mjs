import { constraints } from './brief.mjs'
import { artwork } from './art.mjs'
import { linkedRooms } from './rooms.mjs'
import { opening } from '../core/opening.js'
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  renameSync,
} from 'node:fs'
import { join } from 'node:path'
import { template, propFor, idOf } from '../core/catalog.js'
import { direct } from './direct.mjs'
import { schema, validate, hash } from '../core/contract.js'
import { campaign, atLevel, guide } from '../core/campaign.js'
import { compose } from '../tools/compose.js'
import { restore } from '../core/runtime.js'
import { finishDesign } from '../tools/finish.js'
import { bundle } from '../tools/bundle.js'
import { bank, fable } from '../tools/fragments.js'
import metadata from '../package.json' with { type: 'json' }

const buildID = 'waystone-' + metadata.version
const renderers = new Map()
async function compileHTML(g, media) {
  const options = [false, g.avatar, g.view, propFor(g)],
    key = JSON.stringify(options)
  if (!renderers.has(key)) {
    if (renderers.size >= 4) renderers.delete(renderers.keys().next().value)
    renderers.set(key, await bundle(...options))
  }
  return renderers.get(key)(g, media)
}
function design(p, fields, seed) {
  const base = template(p.id, {
    view: p.view,
    theme: p.theme || fields.theme || p.pack.design.theme,
    title: p.named || fields.title || p.pack.design.title,
    seed,
  })
  Object.assign(base.settings, p.settings)
  if (p.view === '3d' && schema(p.id).properties.avatar)
    base.avatar = p.hero || 'fox'
  if (p.id === 'story')
    base.story = fable(p.prompt, {
      theme: base.theme,
      guide: 'sailor',
      relic: 'compass',
    })
  if (p.id === 'quiz') {
    const questions = bank(p.prompt, base.settings.rounds)
    if (questions) base.questions = questions
  }
  const g = campaign(p.rooms ? base : compose(base, p.prompt), p.levels)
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
  return p.rooms ? linkedRooms(g, p, fields.scenery) : validate(g)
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
          g.stages?.every((_, i) => atLevel(g, i).theme === value))
  if (p.diff != null) checks.difficulty = g.stages?.[0].tier === p.diff
  if (p.rooms) checks.rooms = g.rooms?.length === p.rooms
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
  const seed = p.seed ?? parseInt(sha(prompt).slice(0, 6), 16) % 100000
  const style =
    opt.art ?? state?.art ?? ((state?.low ?? low) ? 'compact' : 'painted')
  if (!['compact', 'painted'].includes(style))
    fail('ART', 'Unknown art option.', 'Use --art painted or --art compact.')
  const sameBuild =
    state?.version === buildID &&
    state.art === style &&
    state.step === 'complete' &&
    Object.keys(state.hashes || {}).length === 3 &&
    ['index.html', 'game.json', 'proof.json'].every(
      (k) =>
        existsSync(file(k)) && sha(readFileSync(file(k))) === state.hashes[k],
    )
  if (op === 'review') {
    const stale = () =>
      fail(
        'REVIEW_STALE',
        'The saved export is incomplete or differs from this engine.',
        'Run node waystone.mjs export ' + slug + ' before reviewing it.',
      )
    if (!sameBuild) stale()
    const game = validate(read(file('game.json')))
    check(game, p, fail)
    const proof = read(file('proof.json'))
    if (
      proof.replays?.length !== p.levels ||
      !proof.replays.every(
        (r, i) =>
          hash(atLevel(game, i)) === hash(r.game) && restore(r).s.winner === 0,
      )
    )
      stale()
    const { media, summary } = artwork(
      game,
      style,
      p.motif ||
        state.direction.fields.motif ||
        (game.theme === 'orchard' ? 'fruit' : 'gems'),
    )
    const html = await compileHTML(game, media)
    if (
      sha(html) !== state.hashes['index.html'] ||
      JSON.stringify(proof.art) !== JSON.stringify(summary)
    )
      stale()
    const { review } = await import('./browser/review.mjs')
    return review({ dir, slug, html, proof, browser: opt.browser, sha, fail })
  }
  if (sameBuild && ['resume', 'launch', 'play', 'build'].includes(op))
    return { ...state.result, html: file('index.html'), cached: true }
  if (!state) {
    mkdirSync(dir, { recursive: true })
    state = {
      version: buildID,
      step: 'planned',
      brief: prompt,
      low,
      art: style,
    }
    save('state.json', state)
  }
  if (!state.direction) {
    const model =
      p.theme && p.talent && p.named ? null : await findModel(opt.model)
    state.direction = await direct(model, prompt, p, style, seed)
    state.step = 'directed'
    save('state.json', state)
  }
  let game = existsSync(file('game.json'))
    ? validate(read(file('game.json')))
    : design(p, state.direction.fields, seed)
  const checks = check(game, p, fail)
  save('game.json', game)
  state.step = 'designed'
  save('state.json', state)
  const canRepair = !['verify', 'export', 'launch'].includes(op)
  let routes = []
  let { game: final, reports } = finishDesign(
    game,
    p.prompt,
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
    const test = finishDesign(
      retry,
      p.prompt,
      false,
      (i, r) => (retried[i] = r),
    )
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
      (p.rooms && end.visits?.length !== p.rooms) ||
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
  const { summary: art, media } = artwork(
    final,
    style,
    p.motif ||
      state.direction.fields.motif ||
      (final.theme === 'orchard' ? 'fruit' : 'gems'),
  )
  const firstPlay = opening(atLevel(final, 0))
  const warnings = [...(state.direction.warnings || [])]
  if (style === 'compact' && p.motif && p.motif !== 'gems')
    warnings.push(
      'Compact mode uses gems. Export with --art painted for ' + p.motif + '.',
    )
  save('proof.json', { checks, reports, replays, changes, firstPlay, art })
  const result = {
    project: slug,
    title: final.title,
    genre: p.id,
    ...(final.rooms && { rooms: final.rooms.map((room) => room.name) }),
    ...(p.inference ? { genreInference: p.inference } : {}),
    model: state.direction.via,
    ...(state.direction.attempted && {
      attemptedModel: state.direction.attempted,
    }),
    ...(state.direction.attempts && {
      modelAttempts: state.direction.attempts,
    }),
    fields: state.direction.fields,
    warnings,
    firstPlay,
    art,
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
  const html = await compileHTML(final, media)
  if (/<script[^>]*\ssrc=|<link[^>]*href=["']https?:/i.test(html))
    fail(
      'EXTERNAL',
      'Unexpected external dependencies.',
      'Check the bundle before distributing.',
    )
  save('index.html', html)
  state.step = 'complete'
  state.art = style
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
