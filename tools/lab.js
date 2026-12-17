// Synthetic clients talk only to this in-process, ephemeral test listener.
import { start } from '../server/http.js'
import { template } from '../core/catalog.js'
import { manifest } from '../core/contract.js'
import { predictor } from '../core/prediction.js'
import { WebSocket } from 'ws'
import { once } from 'node:events'
import { setTimeout as sleep } from 'node:timers/promises'
import { mkdirSync, writeFileSync } from 'node:fs'
import { monitorEventLoopDelay } from 'node:perf_hooks'
import assert from 'node:assert/strict'
const server = await start({ port: 0, dbPath: ':memory:' })
const types = ['world', 'royale', 'expedition', 'capture']
const peerCount = 4,
  roomCount = Math.max(
    4,
    Math.min(20, Number.parseInt(process.argv[3], 10) || 12),
  ),
  clients = [],
  errors = [],
  delays = [43, 49, 57, 52, 46, 53]
const h = monitorEventLoopDelay({ resolution: 10 })
const emit = (s, data) => {
  if (s.readyState === 1) s.send(JSON.stringify(data))
}
let receiving = true
async function seat(game, code) {
  const r = await fetch(server.url + '/account', {
    method: 'POST',
    headers: { origin: server.url, 'Content-Type': 'application/json' },
    body: '{"op":"guest"}',
  })
  const cookie = r.headers.get('set-cookie').split(';')[0]
  const ws = new WebSocket(server.url.replace('http', 'ws') + '/room', {
    headers: { cookie, origin: server.url },
  })
  const c = {
    ws,
    pack: game.pack,
    state: null,
    bytes: 0,
    frames: 0,
    seq: 0,
    buffer: predictor(),
    tick: 0,
  }
  clients.push(c)
  ws.on('message', (raw) => {
    const b = JSON.parse(raw)
    if (b.phase === 'end') {
      c.ended = true
      return
    }
    if (b.error) {
      if (c.ended && b.error === 'Action unavailable') {
        c.late = (c.late || 0) + 1
        return
      }
      errors.push(b.error)
      return
    }
    if (b.phase === 'lobby') c.code = b.code
    if (b.phase === 'playing' && receiving) {
      c.bytes += raw.length
      c.frames++
      const dt = delays[c.frames % delays.length]
      setTimeout(() => {
        if (!receiving || c.ended || b.state.tick < c.tick) return
        c.state = b
        c.tick = b.state.tick
        c.buffer.receive(
          b.state.actors[b.seat],
          b.state.inputs[b.seat],
          b.seats[b.seat].ack,
          performance.now(),
        )
      }, dt)
    }
  })
  await once(ws, 'open')
  emit(ws, { op: code ? 'join' : 'create', game, code, version: 2 })
  await once(ws, 'message')
  return c
}
try {
  const rooms = []
  for (let i = 0; i < roomCount; i++) {
    const game = template(types[i % types.length], {
      profile: 'room',
      players: peerCount,
    })
    const first = await seat(game)
    const rest = await Promise.all([1, 2, 3].map(() => seat(game, first.code)))
    rooms.push({ peers: [first, ...rest], game })
  }
  for (const { peers, game } of rooms)
    for (const c of peers)
      emit(c.ws, { op: 'ready', content: manifest(game).content })
  await sleep(320)
  const duration = +process.argv[2] || 12
  const before = process.cpuUsage(),
    startTime = performance.now()
  h.enable()
  let frame = 0
  while (performance.now() - startTime < duration * 1000) {
    for (const [i, c] of clients.entries()) {
      if (c.ended || !c.state) continue
      if (frame % 6 === 0) {
        const a = (frame / 6 + i) % 4,
          axis = {
            x: [1, 0, -1, 0][a],
            y: [0, 1, 0, -1][a],
            a: false,
            b: false,
          },
          seq = ++c.seq
        const msg = { op: 'move', match: c.state.match, seq, c: { axis } }
        c.buffer.sent(seq, axis, performance.now())
        setTimeout(() => emit(c.ws, msg), delays[seq % delays.length])
      }
      if (i % 2 === 0 || frame % 2 === 0) c.buffer.sample(performance.now())
    }
    frame++
    await sleep(16)
  }
  await sleep(200)
  receiving = false
  h.disable()
  const cpu = process.cpuUsage(before)
  const elapsed = (performance.now() - startTime) / 1000
  const report = {
    listener: 'loopback',
    database: 'memory',
    clients: clients.length,
    rooms: roomCount,
    roundTripTargetMs: 100,
    duration: +elapsed.toFixed(2),
    eventLoopP99Ms: +(h.percentile(99) / 1e6).toFixed(2),
    combinedCpuSeconds: (cpu.user + cpu.system) / 1e6,
    combinedRSSMiB: Math.round(process.memoryUsage().rss / 1048576),
    bytes: 'application payload only',
    groups: [],
  }
  for (const type of types) {
    const pool = clients.filter((x) => x.pack === type + '@1')
    const mean = (fn) =>
      +(pool.reduce((v, c) => v + fn(c), 0) / pool.length).toFixed(3)
    report.groups.push({
      type,
      clients: pool.length,
      perClientKBps: mean((c) => c.bytes / elapsed / 1000),
      ackMs: mean((c) => c.buffer.stats().lagMs),
      correctionCells: mean((c) => c.buffer.stats().correction),
      minAck: Math.min(...pool.map((x) => x.buffer.stats().ack)),
      minTick: Math.min(...pool.map((x) => x.tick)),
    })
  }
  report.completedClients = clients.filter((c) => c.ended).length
  report.inFlightAfterEnd = clients.reduce((s, c) => s + (c.late || 0), 0)
  report.errors = errors
  mkdirSync('dist/metrics', { recursive: true })
  writeFileSync('dist/metrics/lab.json', JSON.stringify(report, null, 2))
  console.table(report.groups)
  assert.deepEqual(errors, [])
  assert.ok(report.groups.every((g) => g.minAck > 0 && g.minTick > 120))
} finally {
  receiving = false
  await server.close()
}
