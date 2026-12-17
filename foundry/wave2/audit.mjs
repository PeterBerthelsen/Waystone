import { readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import assert from 'node:assert/strict'
import { vault, playtest } from './playtest.mjs'
import { inspect } from './inspect.mjs'
import { fileURLToPath } from 'node:url'
const external = process.argv[2]
process.chdir(external || fileURLToPath(new URL('.', import.meta.url)))
const read = (p) => JSON.parse(readFileSync(p))
const models = {},
  report = { tasks: {} }
const natural = read('transfer.json')
for (const task of ['model', 'rig', 'level', 'enemy', 'test']) {
  const dir = (external ? 'wave2/' : '') + 'models/' + task + '/'
  const meta = read(dir + 'history.json')
  assert.equal(
    createHash('sha256')
      .update(readFileSync(dir + 'adapter_model.safetensors'))
      .digest('hex'),
    meta.weights_sha256,
  )
  const r = read(dir + 'report.json')
  const rows = read(dir + 'predictions.json')
  const train = read(dir + 'data.json').filter((e) => e.split === 'train')
  assert(
    rows.every(
      (x) => !train.some((y) => isDeepStrictEqual(y.target, x.target)),
    ),
  )
  models[task] = rows.map((p) => JSON.parse(p.tuned))
  assert.equal(
    r.tuned.exact,
    rows.filter((x, i) => isDeepStrictEqual(x.target, models[task][i])).length,
  )
  const transfer = natural[task]
  assert.equal(transfer.length, 4)
  report.tasks[task] = {
    train: meta.train,
    validation: meta.val,
    parameters: meta.parameters,
    ...r,
    freeform: {
      exact: transfer.filter((x) => isDeepStrictEqual(x.expected, x.value))
        .length,
      n: transfer.length,
    },
  }
}
report.matrix = { attempts: 0, wins: 0, failures: [], byTest: {} }
const matrix = report.matrix
for (const [i, layout] of models.level.entries())
  for (const [j, enemy] of models.enemy.entries()) {
    const game = vault(layout, enemy, 42 + 10 * i + j, 3)
    for (const [k, test] of models.test.entries()) {
      matrix.attempts++
      const key = test.route.join(' ')
      const group = (matrix.byTest[key] ??= { wins: 0, total: 0 })
      group.total++
      try {
        playtest(game, test)
        matrix.wins++
        group.wins++
      } catch (e) {
        matrix.failures.push({
          layout: i,
          enemy: j,
          test: k,
          seed: game.seed,
          issue: e.message,
        })
      }
    }
  }
report.character = await inspect(
  readFileSync('demo/owl.glb'),
  read('demo/plans.json'),
)
console.log(report.tasks, matrix.attempts, matrix.wins, matrix.byTest)
writeFileSync('evaluation.json', JSON.stringify(report, null, 2) + '\n')
