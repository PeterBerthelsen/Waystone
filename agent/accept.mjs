// A bounded local agent. Model decisions select known tools, never shell strings.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { performance } from 'node:perf_hooks'
import { resolve } from 'node:path'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { restore } from '../core/runtime.js'
import { selectedTool, toolChoice } from './selection.mjs'
const endpoint = new URL(process.env.WAYSTONE_API || 'http://127.0.0.1:8000/v1')
assert(['127.0.0.1', 'localhost', '[::1]'].includes(endpoint.hostname))
const url = endpoint.href.replace(/\/$/, '')
const auth =
  process.env.WAYSTONE_API && process.env.WAYSTONE_KEY
    ? { Authorization: 'Bearer ' + process.env.WAYSTONE_KEY }
    : {}
const available = await fetch(url + '/models', {
  headers: auth,
  redirect: 'error',
  signal: AbortSignal.timeout(5000),
})
assert(available.ok, 'The local server did not return a model list.')
const models = (await available.json()).data.filter(
  (m) => typeof m.id === 'string' && !/embed|rerank/i.test(m.id),
)
const id = process.env.WAYSTONE_MODEL || models[0]?.id
assert(
  id && models.some((m) => m.id === id),
  'The requested local model is unavailable.',
)
const client = spawn(process.execPath, ['waystone.mjs', 'mcp'], {
  stdio: ['pipe', 'pipe', 'inherit'],
  env: { ...process.env, WAYSTONE_MODEL: id },
})
const lines = createInterface({ input: client.stdout })[Symbol.asyncIterator]()
let seq = 0
async function rpc(method, params = {}) {
  client.stdin.write(
    JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }) + '\n',
  )
  const { value } = await lines.next()
  const data = JSON.parse(value)
  assert.equal(seq, data.id)
  if (data.error) throw Error(data.error.message)
  return data.result
}
const brief =
  process.argv[2] ||
  'Make a 3D endless runner about a raccoon crossing snowy peaks. Give me three stages, 65 metres, and first skill.'
const oneBrief = process.env.WAYSTONE_SINGLE_BRIEF === '1'
const project = 'acceptance'
const projects = resolve(process.env.WAYSTONE_PROJECTS || 'projects')
const summary = { model: id, brief, steps: [], manualInterventions: 0 }
const started = performance.now()
try {
  await rpc('initialize', {
    protocolVersion: '2025-11-25',
    capabilities: {},
    clientInfo: { name: 'local-acceptance', version: '1' },
  })
  client.stdin.write(
    JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) +
      '\n',
  )
  const { tools } = await rpc('tools/list')
  const stages = oneBrief
    ? [[brief, 'build']]
    : [
        ['Install required dependencies', 'setup'],
        ['Build and export the requested game', 'build'],
        ['Verify stage replays', 'verify'],
        ['Resume saved game', 'resume'],
      ]
  if (process.env.WAYSTONE_CHECK_PHONE === '1')
    stages.push([
      'Review a game by tapping its phone controls and save screenshots',
      'review',
    ])
  for (const [task, recommended] of stages) {
    const req = await fetch(url + '/chat/completions', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(60000),
      headers: { 'content-type': 'application/json', ...auth },
      body: JSON.stringify({
        model: id,
        max_tokens: 42,
        temperature: 0,
        chat_template_kwargs: { enable_thinking: false },
        ...toolChoice(tools, task),
      }),
    })
    if (!req.ok) throw Error('Tool selection failed with HTTP ' + req.status)
    const choice = (await req.json()).choices[0].message.content.trim()
    const proposed = selectedTool(choice, tools)
    const name = 'waystone_' + recommended
    assert.equal(
      proposed,
      name,
      'Unexpected model tool choice. Stop instead of substituting a tool.',
    )
    // Bound the test to this operation and record any runner intervention.
    const args =
      recommended === 'setup'
        ? {}
        : recommended === 'build'
          ? { brief, project }
          : { project }
    const reply = (await rpc('tools/call', { name: proposed, arguments: args }))
      .structuredContent
    const step = {
      task,
      choice,
      used: name,
      correct: proposed === name,
      ms: reply.ms,
      ok: reply.ok,
    }
    console.log(step)
    summary.steps.push(step)
    if (!reply.ok) throw Error(JSON.stringify(reply.error))
    if (recommended === 'review') {
      assert.equal(reply.result.passed, 3)
      summary.review = reply.result
    }
    if (recommended === 'build') {
      assert.equal(reply.result.model, id)
      summary.build = {
        ...reply.result,
        html: 'acceptance/index.html',
      }
    }
  }
  const dir = resolve(projects, project)
  const proof = JSON.parse(readFileSync(dir + '/proof.json'))
  assert(proof.replays.every((r) => restore(r).s.winner === 0))
  assert(existsSync(dir + '/index.html'))
  summary.durationMs = Math.round(performance.now() - started)
  summary.runnerCorrections = summary.steps.filter((t) => !t.correct).length
  writeFileSync(
    dir + '/acceptance.json',
    JSON.stringify(summary, null, 2) + '\n',
  )
} finally {
  client.stdin.end()
}
