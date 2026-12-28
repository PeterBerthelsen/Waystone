import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { neutral, record, step } from '../core/runtime.js'

const cases = (file) =>
  readFileSync(new URL('./fixtures/' + file, import.meta.url))
export const priorWins = JSON.parse(gunzipSync(cases('v1-wins.json.gz')))
const touches = JSON.parse(cases('touch.json'))

// Vary both the frame the touch arrives on and the frame we inspect.
// A full campaign win can hide a one-frame difference in steering.
export function touchTraces() {
  const traces = []
  for (const { game, command } of touches) {
    for (const before of [1, 2, 4, 7, 11, 13, 26, 58]) {
      for (const after of [4, 5, 6, 10, 18, 47, 100, 180, 417]) {
        const session = record(game)
        const label = ['touch', game.pack, before, after].join('/')
        session.send(0, { axis: neutral() })
        step(session.s, before)
        if (!session.send(0, command)) throw Error('Rejected input ' + label)
        step(session.s, after)
        traces.push({ label, trace: session.save(), partial: true })
      }
    }
  }
  return traces
}
