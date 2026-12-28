import { test } from 'node:test'
import assert from 'node:assert/strict'
import { checkpoints } from '../core/projects.js'
import { restore } from '../core/runtime.js'
import { priorWins, touchTraces } from './replay-cases.js'

test('v1.0 wins reopen, seek and save with the original checksums', () => {
  assert.equal(priorWins.length, 333)
  for (const trace of priorWins) {
    const session = restore(trace)
    assert.equal(session.s.winner, 0)
    assert.deepEqual(session.save(), trace)
    assert.equal(checkpoints(trace).at(-1)[2], trace.checksum)
  }
})

test('Touch traces keep their exact state and reject unknown arithmetic', () => {
  const cases = touchTraces()
  assert.equal(cases.length, 1368)
  for (const { label, trace } of cases)
    assert.deepEqual(restore(trace).save(), trace, label)
  const { trace } = cases.find((x) => x.trace.motionV === 2)
  assert.throws(() => restore({ ...trace, motionV: 3 }), /motion version/)
  assert.throws(
    () => restore({ ...trace, motionV: undefined }),
    /checksum mismatch/,
  )
  assert.throws(
    () => restore({ ...trace, checksum: 'bad' }),
    /checksum mismatch/,
  )
})
