import { createContent, route } from './author.js'
import { compileHTML } from './bundle.js'
import { finishDesign } from './finish.js'
import { model } from './model.js'
import { atLevel } from '../core/campaign.js'
import { writeFileSync, mkdirSync } from 'node:fs'
import { hash } from '../core/contract.js'
// Instrument only this standalone benchmark. Never record model prompts or credentials from Studio.
const fetchLocal = globalThis.fetch
let calls = []
globalThis.fetch = async (url, options) => {
  const response = await fetchLocal(url, options)
  if (options.body) {
    const opts = JSON.parse(options.body)
    const usage = (
      await response
        .clone()
        .json()
        .catch(() => ({}))
    ).usage
    calls.push({
      temperature: opts.temperature,
      mode: opts.response_format?.type || 'plain',
      input: usage?.prompt_tokens ?? null,
      output: usage?.completion_tokens ?? null,
    })
  }
  return response
}
const prompts = [
  [
    'Gather bells for a mountain carnival in a 2D gem swap puzzle with four colors and 26 moves.',
    'match3',
    { colors: 4, moves: 26 },
  ],
  [
    'A cozy rooftop farming game called "Rooftop Rain" with three stages and 14 days.',
    'farm',
    { days: 14 },
  ],
  [
    'A 3D kart race through a desert fair, two laps per level, seed 362.',
    'race',
    { laps: 2 },
  ],
  [
    'A single player 2D crate puzzle in a moonlit warehouse. Two crates.',
    'push',
    { crates: 2 },
  ],
  [
    'A visual novel about a mysterious bell on the last day of winter.',
    'story',
    {},
  ],
  [
    'A challenge for my class. Make a quiz about planets with four questions.',
    'quiz',
    { rounds: 4 },
  ],
  ['Build me an online volleyball league for six players.', null, {}],
]
const compact = process.env.WAYSTONE_COMPACT === '1'
const results = { model: await model(), compact, rows: [] }
mkdirSync('dist/metrics', { recursive: true })
for (let trial = 0; trial < 2; trial++)
  for (const [prompt, id, settings] of prompts) {
    calls = []
    const row = { trial, prompt, id, calls, passed: false },
      start = performance.now()
    try {
      const picked = route(prompt)
      row.routed = picked.id
      if (!id) throw Error('Unsupported genre was accepted')
      const g = await createContent(prompt)
      row.generationMs = Math.round(performance.now() - start)
      row.content = hash(g)
      row.title = g.title
      row.bytes = Buffer.byteLength(await compileHTML(g))
      row.wins = finishDesign(g, '', true).reports.map((r) => r.won)
      row.passed =
        g.pack === id + '@1' &&
        g.stages.length === 3 &&
        row.wins.every(Boolean) &&
        row.wins.length === 3 &&
        g.stages.every((_, i) =>
          Object.entries(settings).every(
            ([k, v]) => atLevel(g, i).settings[k] === v,
          ),
        ) &&
        (id !== 'farm' || g.title === 'Rooftop Rain') &&
        (id !== 'race' || (g.seed === 362 && g.view === '3d')) &&
        (id !== 'story' || /bell/i.test(JSON.stringify(g.story))) &&
        (id !== 'quiz' || g.questions?.length === 4)
    } catch (e) {
      row.error = e.message
      row.passed = id === null && !row.routed && /No compatible/.test(e.message)
    }
    row.ms = Math.round(performance.now() - start)
    console.log(trial, id, row.passed, row.ms, row.error || '')
    results.rows.push(row)
    writeFileSync(
      'dist/metrics/' + (compact ? 'compact' : 'qwen4') + '-benchmark.json',
      JSON.stringify(results, null, 2) + '\n',
    )
  }
if (results.rows.some((x) => !x.passed)) process.exitCode = 1
