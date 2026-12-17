import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { resolve, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { optimize } from './optimize.mjs'
import { inspect } from './inspect.mjs'
import { vault, playtest } from './playtest.mjs'
import { campaign, atLevel } from '../../core/campaign.js'
import { validate } from '../../core/contract.js'
import { compileHTML } from '../../tools/bundle.js'
import { finishDesign } from '../../tools/finish.js'
import assert from 'node:assert/strict'
const root = fileURLToPath(new URL('.', import.meta.url))
const local = resolve(root, '../../../../work/foundry')
const python =
  process.env.PY ||
  (existsSync(local + '/venv/bin/python')
    ? local + '/venv/bin/python'
    : 'python3')
const env = {
  ...(existsSync(local + '/base/model.safetensors')
    ? { QWEN_DIR: local + '/base' }
    : {}),
  ...process.env,
  TOKENIZERS_PARALLELISM: 'false',
}
const [file, dir] = process.argv.slice(2)
if (!file || !dir)
  throw Error('Expected the brief JSON path and a fresh export directory')
const out = resolve(dir),
  brief = resolve(file),
  models = resolve(process.env.WAVE_MODELS || root + 'models')
process.chdir(resolve(root, '../..'))
if (existsSync(out)) throw Error('Choose a new directory')
mkdirSync(out, { recursive: true })
const save = (name, val) =>
  writeFileSync(join(out, name), JSON.stringify(val, null, 2) + '\n')
const report = join(out, 'generations.json')
execFileSync(
  python,
  [
    root + 'wave.py',
    'infer',
    '--out',
    models,
    '--brief',
    brief,
    '--write',
    report,
  ],
  { env, stdio: 'inherit' },
)
const raw = JSON.parse(readFileSync(report))
const plans = {}
for (const k of ['model', 'rig', 'level', 'enemy', 'test']) {
  const rows = raw[k]
  if (!rows?.length || rows.some((r) => !r.value))
    throw Error('Rejected ' + k + ' output. See generations.json.')
  const list = ['level', 'test'].includes(k)
  if (rows.length > (list ? 12 : 1))
    throw Error('Check number of ' + k + ' plans')
  plans[k] = list ? rows.map((r) => r.value) : rows[0].value
}
save('plans.json', plans)
const game = campaign(
  vault(plans.level[0], plans.enemy, 42, 2),
  plans.level.length,
)
const proofs = []
for (const [i, stage] of game.stages.entries()) {
  stage.name = ['Pine Hollow', 'The Causeway', 'Last Light'][i] || stage.name
  stage.layout = vault(plans.level[i], plans.enemy).layout
  stage.settings.foes = Math.min(2 + i, 5)
  stage.theme = ['orchard', 'alpine', 'ember'][i % 3]
  stage.seed = i * 3271 + 42
  const failures = []
  let solved = false
  for (let trial = 0; trial < 30; trial++) {
    if (trial) stage.seed += 73
    if (!i) game.seed = stage.seed
    try {
      const active = atLevel(game, i)
      const scenarios = plans.test.map((plan) => playtest(active, plan))
      proofs.push({ stage: i + 1, seed: stage.seed, failures, scenarios })
      solved = true
      break
    } catch (e) {
      failures.push({ seed: stage.seed, error: e.message })
    }
  }
  if (!solved)
    throw Error(
      'Could not complete every test in ' +
        stage.name +
        ' — ' +
        failures[0].error,
    )
}
const { reports } = finishDesign(validate(game), '', true)
assert(reports.length === game.stages.length && reports.every((r) => r.won))
save('game.json', game)
save('tests.json', { reports, proofs })
execFileSync(
  process.env.BLENDER || 'blender',
  [
    '--background',
    '--factory-startup',
    '-t',
    '6',
    '--python-exit-code',
    '1',
    '--python',
    root + 'owl.py',
    '--',
    out + '/plans.json',
    out,
  ],
  { env: { ...env, OWL_PREVIEW: '1' }, stdio: 'inherit' },
)
const glb = await optimize(readFileSync(out + '/owl.glb'))
writeFileSync(out + '/owl.glb', glb)
const measured = await inspect(glb, plans)
save('measurements.json', measured)
writeFileSync(out + '/index.html', await compileHTML(game, glb))
console.log(
  'Exported',
  out,
  proofs.length,
  'stages,',
  plans.test.length * proofs.length,
  'playtests.',
)
