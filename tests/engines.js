import { build } from '../tools/build.js'
import { packs } from '../core/catalog.js'
import { priorWins, touchTraces } from './replay-cases.js'
import { chromium, webkit } from 'playwright'
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs'
const data = []
for (const path of ['campaigns', 'tour-proofs', 'compact-proofs'])
  for (const { id } of packs) {
    const runs = JSON.parse(readFileSync('dist/' + path + '/' + id + '.json'))
    if (runs.length !== 3) throw Error('Missing clear for ' + id)
    runs.forEach((trace, index) =>
      data.push({ trace, label: path + '/' + id + '/' + (index + 1) }),
    )
  }
const current = data.length
for (const [index, trace] of priorWins.entries())
  data.push({ trace, label: 'v1.0/' + trace.game.pack + '/' + index })
const touch = touchTraces()
data.push(...touch)
const bundle = (
  await build({
    bundle: true,
    minify: true,
    stdin: {
      contents: `import {restore} from './core/runtime.js'
 window.verify=cases=>cases.map(({trace,label,partial})=>{
 try{
 const session=restore(trace)
 return {label,ok:(partial||session.s.winner===0)&&session.save().checksum===trace.checksum}
 }catch(e){return {label,ok:false,error:e.message}}
 })`,
    },
  })
).outputFiles[0].text
const reports = {}
for (const [name, engine] of [
  ['Chrome', chromium],
  ['WebKit', webkit],
]) {
  const b = await engine.launch(name === 'Chrome' ? { channel: 'chrome' } : {})
  try {
    const p = await b.newPage({ offline: true })
    await p.addScriptTag({ content: bundle })
    const result = await p.evaluate((data) => window.verify(data), data)
    const failures = result.filter((x) => !x.ok)
    reports[name] = {
      version: b.version(),
      cases: result.length,
      current,
      archived: priorWins.length,
      touch: touch.length,
      failed: failures.length,
      failures,
    }
    console.log(
      name,
      result.length,
      'replays,',
      failures.length,
      'failed',
      failures.map((f) => f.label).slice(0, 6),
    )
    if (failures.length) process.exitCode = 1
  } finally {
    await b.close()
  }
}
mkdirSync('dist/metrics', { recursive: true })
writeFileSync('dist/metrics/replay.json', JSON.stringify(reports, null, 2))
