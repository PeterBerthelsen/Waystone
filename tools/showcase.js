import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { witness } from './verify-packs.js'
import assert from 'node:assert/strict'
for (const name of ['frostwood', 'story', 'quiz', 'lanterns']) {
  const path = 'content/showcase/' + name + '.json'
  const g = JSON.parse(readFileSync(path))
  execFileSync(
    process.execPath,
    ['tools/cli.js', 'build', path, 'dist/' + name],
    { stdio: 'inherit' },
  )
  const x = witness(g)
  assert.equal(x.winner, 0)
  writeFileSync('dist/' + name + '/trace.json', JSON.stringify(x.replay))
}
