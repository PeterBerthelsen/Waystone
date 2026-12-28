// Run against a real configured endpoint from an unmodified checkout.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { packs } from '../core/catalog.js'
import { restore } from '../core/runtime.js'
const name = process.argv[2]
const openChoices = process.argv.includes('--choices')
const recipes = process.argv.includes('--recipes')
if (!name || !/^[a-z0-9-]+$/.test(name)) throw Error('Supply a new run slug')
const dir = resolve(process.env.WAYSTONE_PROJECTS || 'projects', name)
mkdirSync(dir, { recursive: true })
if (
  process.argv.includes('--fresh') &&
  (await import('node:fs')).existsSync(resolve(dir, 'bench.json'))
)
  throw Error('Choose an unused run slug.')
const rows = []
for (const [i, p] of packs.entries()) {
  const theme = ['orchard', 'alpine', 'ember', 'lagoon'][i % 4]
  const view = ['table', 'grid'].includes(p.family) ? '2d' : '3d'
  const brief =
    'Create a ' +
    p.id +
    ' game. Solo ' +
    (p.id === 'expedition' ? 'cave exploration' : p.aliases[0]) +
    ' in ' +
    view +
    (openChoices
      ? ' with three stages.'
      : ' with three stages, the ' + theme + ' theme and first skill.')
  const call = (...args) => {
    const start = performance.now()
    const r = spawnSync(
      process.execPath,
      ['waystone.mjs', ...args, ...(recipes ? ['--model', 'off'] : [])],
      {
        env: { ...process.env, WAYSTONE_PROJECTS: dir },
        encoding: 'utf8',
        timeout: 85000,
      },
    )
    if (r.error) return { ok: false, error: r.error.message }
    return {
      ...JSON.parse(r.stdout),
      wallMs: Math.round(performance.now() - start),
    }
  }
  const first = call('build', brief, '--project', p.id)
  const row = { id: p.id, brief, ms: first.ms, wallMs: first.wallMs }
  if (first.ok) {
    const g = JSON.parse(readFileSync(resolve(dir, p.id, 'game.json')))
    const proof = JSON.parse(readFileSync(resolve(dir, p.id, 'proof.json')))
    const resume = call('resume', p.id)
    const html = readFileSync(resolve(dir, p.id, 'index.html'), 'utf8')
    Object.assign(row, {
      model: first.result.model,
      attempts: first.result.modelAttempts,
      title: first.result.title,
      theme: g.theme,
      talent: g.stages[0].talent,
      warnings: first.result.warnings,
      art: first.result.art,
      accepted: Object.keys(first.result.fields),
      repairs: first.result.repairs.length,
      verified: proof.replays.filter((r) => restore(r).s.winner === 0).length,
      pinned:
        g.pack === p.id + '@1' &&
        g.view === view &&
        g.stages.length === 3 &&
        (openChoices ||
          (g.stages.every((s) => s.talent === 'first') && g.theme === theme)),
      bytes: Buffer.byteLength(html),
      offline: !/<script[^>]+src=|<link[^>]+href=["']https?:/i.test(html),
      cache: resume.result?.cached,
      resumeMs: resume.ms,
      resumeWallMs: resume.wallMs,
    })
  } else row.error = first.error
  console.log(p.id, row.error || row.verified, first.ms)
  rows.push(row)
  writeFileSync(
    resolve(dir, 'bench.json'),
    JSON.stringify(rows, null, 2) + '\n',
  )
}
