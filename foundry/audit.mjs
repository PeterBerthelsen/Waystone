import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { deepStrictEqual, ok, equal } from 'node:assert/strict'
import { checkClip } from '../core/motion.js'
import { packs } from '../core/catalog.js'
import { talents } from '../core/talents.js'
import { finishDesign } from '../tools/finish.js'
import { isDeepStrictEqual } from 'node:util'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const read = (p) => JSON.parse(readFileSync(p))
const hash = (p) => createHash('sha256').update(readFileSync(p)).digest('hex')
const reports = []
const catalog = read('catalog.json')
for (const p of packs) {
  deepStrictEqual(catalog[p.id].moves, talents[p.id])
  equal(catalog[p.id].description, p.description)
  deepStrictEqual(catalog[p.id].aliases, p.aliases)
  ok(read('data/power_' + p.id + '.json'))
}
for (const file of readdirSync('data')
  .filter((x) => x.endsWith('.json'))
  .sort()) {
  const t = file.slice(0, -5),
    path = 'adapters/' + t + '/'
  const r = read(path + 'report.json'),
    d = read('data/' + file)
  equal(r.training_data_sha256, hash('data/' + file))
  equal(r.weights_sha256, hash(path + 'adapter_model.safetensors'))
  const pred = read(path + 'predictions.json')
  deepStrictEqual(
    pred.map((p) => [p.text, p.target]),
    d.rows
      .filter((row) => row.split === 'test')
      .map((row) => [row.text, row.label]),
  )
  equal(
    d.rows.length,
    new Set(d.rows.map((row) => row.text.toLowerCase())).size,
  )
  for (const k of ['baseline', 'trained']) {
    equal(pred.filter((p) => p.target === p[k]).length, r[k].correct)
    equal(pred.length, r[k].total)
  }
  reports.push(r)
}
const sum = (group, fn) => group.reduce((a, r) => a + fn(r), 0)
function stats(g) {
  return {
    tasks: g.length,
    train: sum(g, (r) => r.train),
    validation: sum(g, (r) => r.validation),
    tests: sum(g, (r) => r.trained.total),
    base: sum(g, (r) => r.baseline.correct),
    tuned: sum(g, (r) => r.trained.correct),
    improved: g.filter((r) => r.trained.correct > r.baseline.correct).length,
    tied: g.filter((r) => r.trained.correct === r.baseline.correct).length,
    regressed: g
      .filter((r) => r.trained.correct < r.baseline.correct)
      .map((r) => r.task),
    eligible: g.filter(
      (r) =>
        r.trained.correct > r.baseline.correct && r.trained.accuracy >= 0.6666,
    ).length,
    parameters: sum(g, (r) => r.parameters),
  }
}
const motion = {}
const hist = read('motion_adapter/history.json')
equal(hist.weights_sha256, hash('motion_adapter/adapter_model.safetensors'))
const pairs = read('motion_adapter/motion_data.json')
const key = (r) => r.action + '/' + r.style
const seen = new Set(pairs.filter((x) => x.split !== 'test').map(key))
const tests = read('motion_adapter/predictions.json')
deepStrictEqual(
  tests.map(key),
  pairs.filter((x) => x.split === 'test').map(key),
)
for (const k of ['baseline', 'trained']) {
  const totals = (motion[k] = {
    total: tests.length,
    parseable: 0,
    valid: 0,
    exact: 0,
    styleControls: 0,
    within10pctDuration: 0,
  })
  for (const r of tests) {
    ok(!seen.has(key(r)))
    checkClip(r.action, r.target)
    try {
      const obj = JSON.parse(r[k])
      totals.parseable++
      if (isDeepStrictEqual(obj, r.target)) totals.exact++
      if (
        ['energy', 'weight', 'follow', 'accents'].every((x) =>
          isDeepStrictEqual(obj[x], r.target[x]),
        )
      )
        totals.styleControls++
      if (Math.abs(obj.seconds / r.target.seconds - 1) <= 0.1)
        totals.within10pctDuration++
      checkClip(r.action, obj)
      totals.valid++
    } catch {}
  }
}
const demos = {}
for (const name of readdirSync('examples').filter((s) => !s.startsWith('.'))) {
  const g = read('examples/' + name + '/game.json'),
    proof = read('examples/' + name + '/proof.json')
  const { reports: levels } = finishDesign(g, proof.prompt, true)
  ok(levels.length > 0 && levels.every((r) => r.won))
  deepStrictEqual(
    levels.map((l) => l.checksum),
    proof.reports.map((r) => r.checksum),
  )
  demos[name] = levels.length
}
const result = {
  all: stats(reports),
  powers: stats(reports.filter((r) => r.task.startsWith('power_'))),
  motion,
  demos,
}
console.log(result)
writeFileSync(
  'results.json',
  JSON.stringify({ ...result, reports }, null, 2) + '\n',
)
