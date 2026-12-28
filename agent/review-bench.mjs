// Review an existing benchmark without regenerating its games or contacting a model.
import { spawnSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'

const [name, browser = 'chrome'] = process.argv.slice(2)
if (
  !name ||
  !/^[a-z0-9-]+$/.test(name) ||
  !['chrome', 'chromium', 'webkit'].includes(browser)
)
  throw Error('Use node agent/review-bench.mjs RUN chrome|chromium|webkit')
const dir = resolve(process.env.WAYSTONE_PROJECTS || 'projects', name)
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const builds = read(resolve(dir, 'bench.json'))
if (
  builds.length !== 37 ||
  builds.some((g) => g.verified !== 3 || !g.pinned || !g.offline)
)
  throw Error('Complete a 37-game benchmark with three wins per game first.')
const results = []
for (const { id } of builds) {
  const proc = spawnSync(
    process.execPath,
    ['waystone.mjs', 'review', id, '--browser', browser],
    {
      env: { ...process.env, WAYSTONE_PROJECTS: dir },
      encoding: 'utf8',
      timeout: 180000,
    },
  )
  if (proc.error) throw proc.error
  const data = JSON.parse(proc.stdout)
  const file = data.result?.report || data.error?.report
  const trials = file ? read(file).trials : []
  const row = {
    id,
    ok: data.ok,
    ms: data.ms,
    report: file && relative(dir, file),
    passed: trials.filter((t) => t.trace && t.retried && !t.issues.length)
      .length,
    issue: data.error?.message,
  }
  results.push(row)
  writeFileSync(
    resolve(dir, browser + '-matrix.json'),
    JSON.stringify(results, null, 2) + '\n',
  )
  if (!row.ok || row.passed !== 3) process.exitCode = 1
  console.log(id, row.issue || row.passed + '/3')
}
