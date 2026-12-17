import { rank } from './router.mjs'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const report = {}
const all = []
for (const f of ['test', 'challenge']) {
  const rows = JSON.parse(readFileSync('foundry/router/trained/' + f + '.json'))
  let exact = 0,
    accepted = 0,
    correct = 0
  for (const r of rows) {
    const [a, b] = rank(r.prompt)
    assert.equal(a.id, r.choice)
    assert(Math.abs(a.score - r.confidence) < 0.0001)
    exact += Number(a.id === r.target)
    if (a.score >= 0.8 && a.score - b.score >= 0.14) {
      accepted++
      correct += Number(a.id === r.target)
    }
    all.push(r)
  }
  report[f] = { total: rows.length, exact, accepted, correct }
}
const times = []
for (let epoch = 0; epoch < 20; epoch++)
  for (const r of all) {
    const start = performance.now()
    rank(r.prompt)
    times.push(performance.now() - start)
  }
times.sort((a, b) => a - b)
report.warmMs = {
  median: times[Math.floor(times.length / 2)],
  p95: times[Math.floor(times.length * 0.95)],
  queries: times.length,
}
console.log(report)
mkdirSync('agent/results', { recursive: true })
writeFileSync(
  'agent/results/router.json',
  JSON.stringify(report, null, 2) + '\n',
)
