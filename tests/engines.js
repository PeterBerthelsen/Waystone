import { build } from '../tools/build.js'
import { packs } from '../core/catalog.js'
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
const bundle = (
  await build({
    bundle: true,
    minify: true,
    stdin: {
      contents: `import {restore} from './core/runtime.js'
 window.verify=cases=>cases.map(({trace,label})=>{
 try{
 const session=restore(trace)
 return {label,won:session.s.winner===0,checksum:session.save().checksum}
 }catch(e){return {label,won:false,error:e.message}}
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
    const failures = result.filter((x) => !x.won)
    reports[name] = {
      version: b.version(),
      cases: result.length,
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
