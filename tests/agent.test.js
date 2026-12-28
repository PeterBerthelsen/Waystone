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
import { selectedTool, toolChoice } from '../agent/selection.mjs'

test('The tool picker accepts exact advertised names and no extra arguments', () => {
  const tools = [
    { name: 'waystone_build', description: 'Build a game.' },
    { name: 'waystone_review', description: 'Test controls.' },
  ]
  const request = toolChoice(tools, 'Build a game')
  assert.deepEqual(
    request.response_format.json_schema.schema.properties.tool.enum,
    tools.map((t) => t.name),
  )
  assert.equal(
    selectedTool('{"tool":"waystone_review"}', tools),
    'waystone_review',
  )
  for (const text of [
    'waystone_build',
    '{"tool":"waystone_build_export"}',
    '{"tool":"waystone_build","args":"oops"}',
    '{"tool":"waystone_play"}',
    'null',
  ])
    assert.throws(() => selectedTool(text, tools))
})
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
  assert.equal(data[1].result.tools.length, 12)
  const review = data[1].result.tools.find((t) => t.name === 'waystone_review')
  assert.deepEqual(review.inputSchema.required, ['project'])
  assert.deepEqual(review.inputSchema.properties.browser.enum, [
    'chrome',
    'chromium',
    'webkit',
  ])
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

test('Painted and compact exports share rules and replays. Review refuses stale HTML', (t) => {
  const dir = scratch(t)
  const brief =
    'A 2D match-three game called "Bramble Basket" with four colors, orchard fruit, 250 points, seed 0 and first skill.'
  const built = run(dir, 'build', brief, '--project', 'basket')
  assert.equal(built.result.title, 'Bramble Basket')
  assert.equal(built.result.art.motif, 'fruit')
  assert.equal(built.result.firstPlay.goal, 'Score 250 in 24 moves.')
  const json = (name) =>
    JSON.parse(readFileSync(join(dir, 'basket', name + '.json')))
  const proof = json('proof'),
    game = json('game')
  assert.equal(game.seed, 0)
  assert.equal(proof.art.motif, 'fruit')
  assert.deepEqual(proof.firstPlay, built.result.firstPlay)
  const html = readFileSync(built.result.html, 'utf8')
  assert(html.includes('data:image/webp;base64,'))
  assert(Buffer.byteLength(html) < 2000000)
  assert.equal(
    run(dir, 'build', brief, '--project', 'basket').result.cached,
    true,
  )
  const lean = run(dir, 'export', 'basket', '--art', 'compact')
  assert.equal(lean.result.art.style, 'compact')
  assert(lean.result.warnings.some((s) => s.includes('fruit')))
  assert.deepEqual(json('game'), game)
  assert.deepEqual(json('proof').replays, proof.replays)
  assert(readFileSync(lean.result.html).length <= 250000)
  assert.equal(run(dir, 'resume', 'basket').result.art.style, 'compact')
  assert.equal(
    run(dir, 'export', 'basket', '--art', '../malformed').error.code,
    'ART',
  )
  assert.equal(
    run(dir, 'review', 'basket', '--browser', 'edge').error.code,
    'BROWSER',
  )
  writeFileSync(lean.result.html, 'broken')
  const checked = run(dir, 'review', 'basket')
  assert.equal(checked.error.code, 'REVIEW_STALE')
  assert.equal(readFileSync(lean.result.html, 'utf8'), 'broken')
  const exported = run(dir, 'export', 'basket', '--art', 'painted')
  assert.equal(readFileSync(exported.result.html, 'utf8'), html)
})

test('The builder keeps explicit pins, rejects model paths and accepts only known art', async (t) => {
  const dir = scratch(t)
  const replies = [
    {
      title: 'Other title',
      theme: 'ember',
      talent: 'second',
      motif: '../../other.webp',
      seed: 5,
      stages: [],
      commands: [{ action: 3 }],
      html: '<script>bad()</script>',
    },
    {
      title: 'Ridgewalk',
      scenery: 'towers',
      layout: [1, 2],
      url: 'file:///etc/hosts',
      rooms: [{ seed: 0 }],
    },
  ]
  let calls = 0
  const srv = createServer((req, res) => {
    res.writeHead(200, { 'content-type': 'application/json' })
    res.end(
      JSON.stringify(
        req.url.endsWith('models')
          ? { data: [{ id: 'fixture' }] }
          : {
              choices: [
                { message: { content: JSON.stringify(replies[calls++]) } },
              ],
            },
      ),
    )
  })
  srv.listen(0, '127.0.0.1')
  await once(srv, 'listening')
  t.after(() => srv.close())
  const child = spawn(process.execPath, ['waystone.mjs', 'mcp'], {
    env: {
      ...process.env,
      WAYSTONE_API: 'http://127.0.0.1:' + srv.address().port + '/v1',
      WAYSTONE_MODEL: 'fixture',
      WAYSTONE_PROJECTS: dir,
      WAYSTONE_LOW_MEMORY: '0',
    },
  })
  let log = ''
  child.stdout.on('data', (b) => (log += b.toString()))
  const briefs = [
    '2D orchard match-three called "Still Here", with fruit, 3 stages and seed 41',
    'A 3D roguelike with three linked rooms, seed 10',
  ]
  child.stdin.end(
    briefs
      .map((brief, i) =>
        JSON.stringify({
          jsonrpc: '2.0',
          id: i + 1,
          method: 'tools/call',
          params: {
            name: 'waystone_build',
            arguments: { brief, project: 'test-' + i, art: 'painted' },
          },
        }),
      )
      .join('\n') + '\n',
  )
  const [status] = await once(child, 'close')
  assert.equal(status, 0)
  const rows = log
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line).result.structuredContent)
  assert(
    rows.every((row) => row.ok),
    log,
  )
  const [a, b] = rows.map((row) => row.result)
  assert.equal(calls, 2)
  assert.deepEqual(a.fields, { talent: 'second' })
  assert.equal(a.art.motif, 'fruit')
  assert.equal(a.stages, 3)
  const saved = JSON.parse(readFileSync(join(dir, 'test-0', 'game.json')))
  assert.equal(saved.seed, 41)
  assert.equal(saved.theme, 'orchard')
  assert.equal(saved.title, 'Still Here')
  assert.deepEqual(b.fields, { title: 'Ridgewalk', scenery: 'towers' })
  const rooms = JSON.parse(readFileSync(join(dir, 'test-1', 'game.json'))).rooms
  assert.equal(rooms.length, 3)
  assert.equal(rooms[0].seed, 10)
  assert(rooms[0].layout.includes(3))
  assert.equal(rooms[0].layout.length, 64)
  assert(!JSON.stringify(rows).includes('file:///'))
})
