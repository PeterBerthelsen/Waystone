// Measure a local client's elapsed time including IPC and JSON parsing.
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]
const results = []
for (const name of ['qwen05', 'qwen4']) {
  const root = resolve(process.argv[2] || 'projects', name)
  const runs = JSON.parse(readFileSync(resolve(root, 'bench.json')))
  assert.equal(runs.length, 37)
  const start = performance.now()
  const server = spawn(process.execPath, ['waystone.mjs', 'mcp'], {
    stdio: ['pipe', 'pipe', 'inherit'],
    env: { ...process.env, WAYSTONE_PROJECTS: root },
  })
  const lines = createInterface({ input: server.stdout })[
    Symbol.asyncIterator
  ]()
  let seq = 0
  async function rpc(method, params) {
    server.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', id: ++seq, method, params }) + '\n',
    )
    const data = JSON.parse((await lines.next()).value)
    assert.equal(data.id, seq)
    assert(!data.error)
    return data.result
  }
  try {
    await rpc('initialize', {
      protocolVersion: '2025-11-25',
      clientInfo: { name: 'timing', version: '1' },
      capabilities: {},
    })
    server.stdin.write(
      JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) +
        '\n',
    )
    const initialized = performance.now()
    const timings = []
    for (const r of runs) {
      const t = performance.now()
      const output = await rpc('tools/call', {
        name: 'waystone_resume',
        arguments: { project: r.id },
      })
      const elapsed = performance.now() - t
      assert(output.structuredContent?.result?.cached)
      assert.equal(output.structuredContent.result.genre, r.id)
      timings.push({ id: r.id, ms: +elapsed.toFixed(3), cliMs: r.resumeWallMs })
    }
    const total = performance.now() - start
    const result = {
      name,
      totalMs: +total.toFixed(2),
      startupMs: +(initialized - start).toFixed(2),
      cliTotalMs: runs.reduce((n, r) => n + r.resumeWallMs, 0),
      medianMs: median(timings.map((r) => r.ms)),
      rows: timings,
    }
    console.log(name, total, result.cliTotalMs, result.medianMs)
    results.push(result)
  } finally {
    server.stdin.end()
  }
}
writeFileSync(
  'agent/results/timing.json',
  JSON.stringify(results, null, 2) + '\n',
)
