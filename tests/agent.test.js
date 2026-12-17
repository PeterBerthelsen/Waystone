import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync, spawn } from 'node:child_process'
import {
  mkdtempSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { once } from 'node:events'
const scratch = (t) => {
  const target = mkdtempSync(join(tmpdir(), 'waystone-agent-'))
  t.after(() => rmSync(target, { recursive: true, force: true }))
  return target
}
const run = (target, ...args) => {
  const r = spawnSync(
    process.execPath,
    ['waystone.mjs', ...args, '--model', 'off'],
    { encoding: 'utf8', env: { ...process.env, WAYSTONE_PROJECTS: target } },
  )
  const data = JSON.parse(r.stdout)
  assert.equal(r.status, data.ok ? 0 : 1)
  return data
}
test('Repair attempts can change unpinned seeds, never a pinned seed', (t) => {
  const tmp = scratch(t)
  const prompt = 'Solo roguelike with 8 foes and one stage'
  const ok = run(tmp, 'build', prompt, '--project', 'proof')
  assert(ok.ok, JSON.stringify(ok))
  assert(ok.result.repairs.length > 0)
  const failure = run(tmp, 'build', prompt + ' seed 5', '--project', 'blocked')
  assert.equal(failure.error.code, 'UNSOLVED')
  assert(!existsSync(join(tmp, 'blocked/index.html')))
  assert.equal(JSON.parse(readFileSync(join(tmp, 'blocked/game.json'))).seed, 5)
})
test('Warm resume verifies artifacts and refuses changed pins or a different brief', (t) => {
  const tmp = scratch(t)
  const output = run(
    tmp,
    'build',
    'A three stage 3D runner about a raccoon with 70 metres distance',
    '--project',
    'test',
  )
  assert(output.ok, JSON.stringify(output))
  assert(run(tmp, 'resume', 'test').result.cached)
  writeFileSync(join(tmp, 'test/index.html'), 'incomplete')
  assert.equal(run(tmp, 'resume', 'test').result.cached, false)
  assert.equal(
    run(tmp, 'build', 'A trivia game', '--project', 'test').error.code,
    'DIFFERENT_BRIEF',
  )
  const game = join(tmp, 'test/game.json')
  const g = JSON.parse(readFileSync(game))
  g.avatar = 'fox'
  writeFileSync(game, JSON.stringify(g))
  assert.equal(run(tmp, 'repair', 'test').error.code, 'FIDELITY')
  assert.equal(run(tmp, 'resume', '../unknown').error.code, 'PROJECT')
})
test('Bad model responses fall back to a checked game through stdin MCP', async (t) => {
  const tmp = scratch(t)
  const srv = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      req.url.endsWith('models')
        ? '{"data":[{"id":"test-fixture"}]}'
        : '{"choices":[{"message":{"content":"{}"}}]}',
    )
  })
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  t.after(() => srv.close())
  const calls = [
    { method: 'initialize', params: { protocolVersion: '2025-11-25' } },
    { method: 'tools/list' },
    {
      method: 'tools/call',
      params: {
        name: 'waystone_build',
        arguments: { brief: 'Solo farming campaign', project: 'seedling' },
      },
    },
    {
      method: 'tools/call',
      params: { name: 'waystone_verify', arguments: { project: 'seedling' } },
    },
    {
      method: 'tools/call',
      params: { name: 'waystone_resume', arguments: { project: 'seedling' } },
    },
    {
      method: 'tools/call',
      params: {
        name: 'waystone_build',
        arguments: { brief: 'Farm', open: true },
      },
    },
  ]
  const child = spawn(process.execPath, ['waystone.mjs', 'mcp'], {
    env: {
      ...process.env,
      WAYSTONE_PROJECTS: tmp,
      WAYSTONE_LOW_MEMORY: '1',
      WAYSTONE_MODEL: '',
      WAYSTONE_API: 'http://127.0.0.1:' + srv.address().port + '/v1',
    },
  })
  let log = ''
  child.stdout.on('data', (buf) => (log += buf.toString()))
  child.stdin.end(
    calls
      .map((c, i) => JSON.stringify({ jsonrpc: '2.0', id: i + 1, ...c }))
      .join('\n') + '\n',
  )
  const [status] = await once(child, 'close')
  assert.equal(status, 0)
  const data = log
    .trim()
    .split('\n')
    .map((s) => JSON.parse(s))
  assert.equal(data.length, calls.length)
  assert.equal(data[1].result.tools.length, 11)
  const reply = data[2].result.structuredContent
  assert(reply.ok, JSON.stringify(reply))
  assert.equal(reply.result.model, 'local recipes')
  assert.equal(reply.result.warnings.length, 2)
  assert.equal(data[3].result.isError, false)
  assert.equal(data[4].result.structuredContent.result.cached, true)
  assert.equal(data[5].error.code, -32602)
  assert.equal(
    JSON.parse(readFileSync(join(tmp, 'seedling/game.json'))).view,
    '2d',
  )
})
test('The trained router handles a mechanic without an alias and declines vague requests', (t) => {
  const target = scratch(t)
  const result = run(target, 'build', 'Swap fruit into rows of three.')
  assert(result.ok, JSON.stringify(result))
  assert.equal(result.result.genre, 'match3')
  assert(result.result.genreInference[0].score >= 0.8)
  assert.equal(
    run(target, 'build', 'Create something magical').error.code,
    'GENRE_UNCLEAR',
  )
  assert.equal(
    run(target, 'build', 'Make a 2-player racing game').error.code,
    'MODE',
  )
  assert.equal(
    run(target, 'build', 'A farming game with seed 100000').error.code,
    'SEED',
  )
})
test('A fully pinned brief needs no model endpoint', (t) => {
  const target = scratch(t)
  const reply = run(
    target,
    'build',
    'A 3D endless runner called "Flurry" with a raccoon, snow and first skill',
  )
  assert.equal(reply.result.model, 'explicit brief')
  assert.equal(reply.result.title, 'Flurry')
  assert(Object.values(reply.result.checks).every(Boolean))
})
