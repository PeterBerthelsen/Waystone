import { packs, template } from '../core/catalog.js'
import { validate, hash } from '../core/contract.js'
import { campaign, atLevel, arcadeGame } from '../core/campaign.js'
import { solve } from './verify-packs.js'
import { restore } from '../core/runtime.js'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const source = process.argv[2],
  out = process.argv[3] || 'dist/campaigns',
  results = []
mkdirSync(out, { recursive: true })
for (const { id } of packs) {
  const path = source + '/' + id + '.json'
  if (source && !existsSync(path)) {
    console.error('missing', id)
    process.exitCode = 1
    continue
  }
  const game = validate(
    source ? JSON.parse(readFileSync(path)) : arcadeGame(id),
  )
  const records = []
  for (let j = 0; j < game.stages.length; j++) {
    const g = validate(atLevel(game, j))
    try {
      const { replay, ...summary } = solve(g)
      const s = restore(JSON.parse(JSON.stringify(replay))).s
      if (!summary.result || s.winner !== 0)
        throw Error(
          'winner ' +
            summary.winner +
            ' ' +
            summary.result +
            ' ' +
            summary.scores +
            ' ' +
            s.seq +
            ' cmds ' +
            s.tick +
            ' ticks',
        )
      records.push(replay)
      results.push({ id, level: j + 1, hash: hash(g), ...summary })
    } catch (e) {
      console.error('FAIL', id, j + 1, e.message)
      process.exitCode = 1
    }
  }
  writeFileSync(out + '/' + id + '.json', JSON.stringify(records))
}
writeFileSync(out + '/results.json', JSON.stringify(results, null, 2))
console.log(results.length + ' verified solo wins')
