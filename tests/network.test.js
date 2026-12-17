import { execFileSync } from 'node:child_process'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WebSocket } from 'ws'
import { start } from '../server/http.js'
import { manifest } from '../core/contract.js'
import { template } from '../core/catalog.js'
const live = async (t) => {
  const s = await start({ port: 0, dbPath: ':memory:' })
  t.after(() => s.close())
  return s
}
function player(s) {
  let cookie,
    ws,
    buffer = []
  async function api(op, params = {}, status = 200) {
    const response = await fetch(s.url + '/account', {
      method: 'POST',
      headers: {
        cookie: cookie || '',
        origin: s.url,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ op, ...params }),
    })
    cookie = response.headers.get('set-cookie')?.split(';')[0] || cookie
    const reply = await response.json()
    assert.equal(response.status, status, JSON.stringify(reply))
    return reply
  }
  async function open() {
    buffer = []
    ws = new WebSocket(s.url.replace('http', 'ws') + '/room', {
      headers: { cookie, origin: s.url },
    })
    ws.on('message', (m) => {
      buffer.push(JSON.parse(m))
      if (buffer.length > 60) buffer.shift()
    })
    return new Promise((ok, bad) => {
      ws.on('open', ok)
      ws.on('error', bad)
    })
  }
  async function wait(fn) {
    for (let i = 0; i < 400; i++) {
      const j = buffer.findIndex(fn)
      if (j >= 0) return buffer.splice(0, j + 1).at(-1)
      await new Promise((resolve) => setTimeout(resolve, 10))
    }
    throw Error(
      'Timeout ' + fn.toString() + JSON.stringify(buffer.at(-1))?.slice(0, 300),
    )
  }
  const send = (op, props = {}) =>
    ws.send(JSON.stringify({ op, version: 2, ...props }))
  return { api, open, send, wait, close: () => ws.close() }
}
test('Identity upgrade, save ownership, revision conflicts, logout and account recovery', async (t) => {
  const s = await live(t),
    a = player(s),
    b = player(s)
  const guest = await a.api('guest')
  await a.api('save', { slot: 'slot', rev: 0, body: { value: 2 } })
  await a.api('save', { slot: 'slot', rev: 0, body: 'older' }, 409)
  const credentials = {
    name: 'tester',
    password: 'waystone synthetic account 1',
  }
  assert.equal((await a.api('register', credentials)).id, guest.id)
  await b.api('guest')
  await b.api('register', credentials, 409)
  assert.equal((await b.api('read', { slot: 'slot' })).rev, 0)
  await a.api('logout')
  await a.api('read', { slot: 'slot' }, 401)
  await b.api(
    'login',
    { ...credentials, password: 'an incorrect password' },
    401,
  )
  await b.api('login', credentials)
  assert.equal((await b.api('read', { slot: 'slot' })).body.value, 2)
})
async function room(s, id, count) {
  const game = template(id, { profile: 'room', players: count })
  const p = Array.from({ length: count }, () => player(s))
  let code
  for (const a of p) {
    await a.api('guest')
    await a.open()
    a.send(code ? 'join' : 'create', { game, code })
    code = (await a.wait((m) => m.op === 'room')).code
  }
  for (const a of p) a.send('ready', { content: manifest(game).content })
  const msgs = await Promise.all(
    p.map((a) => a.wait((m) => m.phase === 'playing')),
  )
  return { p, code, game, msgs }
}
test('Private cards, spectator projection, wrong seat, stale revision, duplicate and full room', async (t) => {
  const s = await live(t),
    {
      p: [a, b],
      code,
      msgs,
    } = await room(s, 'cards', 2)
  const observer = player(s)
  await observer.api('guest')
  await observer.open()
  observer.send('join', { code })
  assert.match((await observer.wait((m) => m.op === 'error')).error, /full/)
  observer.send('watch', { code })
  const view = await observer.wait((m) => m.op === 'room')
  assert.deepEqual(view.state.hands, [[], []])
  for (const [i, m] of msgs.entries()) {
    assert.equal(m.state.hands[1 - i].length, 0)
    assert.equal(m.state.hands[i].length, 6)
    assert.equal(m.state.r, undefined)
  }
  const move = { c: { action: 0 }, seq: 1, match: view.match, rev: 0 }
  b.send('move', move)
  await b.wait((m) => m.op === 'error')
  a.send('move', move)
  a.send('move', move)
  const next = await b.wait((m) => m.state?.seq === 1)
  assert.deepEqual(next.state.trick, {})
  await a.wait((m) => m.op === 'error')
  b.send('move', move)
  await b.wait((m) => m.op === 'error')
  b.send('move', { ...move, rev: 1 })
  await a.wait((m) => m.state?.seq === 2)
})
test('Four clients, reconnect, synchronized state, recovery and authoritative inputs', async (t) => {
  const s = await live(t),
    { p, code, msgs } = await room(s, 'expedition', 4)
  p[0].send('move', {
    match: msgs[0].match,
    seq: 1,
    c: { axis: { x: 1, y: 0, a: false, b: false } },
  })
  const moving = await p[1].wait((m) => m.state?.actors[0].x > 1)
  p[2].close()
  await p[3].wait((m) => m.seats[2].online === false)
  await p[2].open()
  p[2].send('join', { code })
  const resumed = await p[2].wait(
    (m) => m.seat === 2 && m.state?.tick > moving.state.tick,
  )
  assert.equal(resumed.match, moving.match)
  p[0].send('move', {
    match: moving.match,
    seq: 2,
    c: { axis: { x: 10000, y: 0, a: false, b: false } },
  })
  await p[0].wait((m) => m.op === 'error')
  p[0].send('leave')
  await p[1].wait((m) => m.phase === 'end')
})

import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
test('Room and identities survive a server restart from a verified backup and reject incompatible designs', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'waystone-db-'))
  const options = { port: 0, dbPath: join(folder, 'db.sqlite') }
  let s = await start(options)
  t.after(async () => {
    await s.close()
    rmSync(folder, { recursive: true, force: true })
  })
  const connection = { url: s.url }
  const {
    p: [a, b],
    code,
    msgs,
    game,
  } = await room(connection, 'lines', 2)
  a.send('move', { match: msgs[0].match, seq: 1, c: { cell: 8 }, rev: 0 })
  await b.wait((m) => m.state?.seq === 1)
  const copy = join(folder, 'snapshot.sqlite')
  execFileSync(process.execPath, ['tools/backup.js', options.dbPath, copy])
  await s.close()
  s = await start({ ...options, dbPath: copy })
  connection.url = s.url
  await a.open()
  a.send('join', { code, game: { ...game, seed: 3 } })
  await a.wait((m) => m.op === 'error' && /version/.test(m.error))
  a.send('join', { code, game })
  const held = await a.wait((m) => m.phase === 'suspended')
  assert.equal(held.seat, 0)
  await b.open()
  b.send('join', { code, game })
  const restored = await b.wait((m) => m.phase === 'playing')
  assert.equal(restored.seat, 1)
  assert.equal(restored.match, msgs[0].match)
  assert.equal(restored.state.board[8], 0)
  b.send('move', { match: restored.match, seq: 1, c: { cell: 9 }, rev: 1 })
  assert.equal((await a.wait((m) => m.state?.seq === 2)).state.board[9], 1)
})

test('Recovery code rotates sessions and keeps only three previous save revisions private', async (t) => {
  const s = await live(t),
    a = player(s),
    b = player(s),
    c = player(s)
  const password = 'a long synthetic password'
  const owner = await a.api('register', { name: 'pat', password })
  for (let rev = 0; rev < 6; rev++)
    await a.api('save', { slot: 'meadow', rev, body: { level: rev + 1 } })
  assert.deepEqual(
    (await a.api('history', { slot: 'meadow' })).map((x) => x.rev),
    [5, 4, 3],
  )
  await b.api('guest')
  await b.api('previous', { slot: 'meadow', rev: 5 }, 404)
  await a.api('recovery', { password: 'invalid password here' }, 401)
  const { code } = await a.api('recovery', { password })
  const payload = { code, password: 'a different synthetic passphrase' }
  assert.equal((await c.api('redeem', payload)).id, owner.id)
  await a.api('read', { slot: 'meadow' }, 401)
  await a.api('redeem', payload, 401)
  assert.equal(
    (await c.api('previous', { slot: 'meadow', rev: 5 })).body.level,
    5,
  )
  await a.api('login', { name: 'pat', password }, 401)
  await a.api('login', { name: 'pat', password: payload.password })
  assert.equal((await a.api('read', { slot: 'meadow' })).rev, 6)
})
test('Invitation privacy, mute, block and once-only awards across a rematch', async (t) => {
  const s = await live(t),
    a = player(s),
    b = player(s),
    c = player(s)
  const users = await Promise.all([a, b, c].map((x) => x.api('guest')))
  await Promise.all([a, b, c].map((x) => x.open()))
  const game = template('lines', { profile: 'room', players: 2, private: true })
  a.send('queue', { game })
  await a.wait((m) => m.op === 'error')
  a.send('create', { game })
  const { code } = await a.wait((m) => m.op === 'room')
  c.send('watch', { code })
  await c.wait((m) => m.op === 'error')
  await a.api('block', { other: users[2].id })
  c.send('join', { code })
  await c.wait((m) => m.op === 'error')
  await a.api('unblock', { other: users[2].id })
  await b.api('quiet', { enabled: true })
  b.send('join', { code })
  await b.wait((m) => m.seat === 1)
  const content = manifest(game).content
  const play = async () => {
    for (const x of [a, b]) x.send('ready', { content })
    const start = await a.wait((m) => m.phase === 'playing')
    await b.wait((m) => m.phase === 'playing' && m.match === start.match)
    b.send('ping', { text: 'Hello' })
    await b.wait((m) => m.op === 'error')
    for (let i = 0; i < 7; i++) {
      const move = {
        match: start.match,
        c: { cell: (i % 2) * 8 + (i >> 1) },
        rev: i,
        seq: i + 1,
      }
      const x = i % 2 ? b : a
      x.send('move', move)
      await Promise.all(
        [a, b].map((x) =>
          x.wait((m) => m.state?.seq === i + 1 && m.match === start.match),
        ),
      )
      if (i === 6) {
        x.send('move', move)
        await x.wait((m) => m.op === 'error')
      }
    }
    return start.match
  }
  const first = await play(),
    second = await play()
  assert.notEqual(first, second)
  const view = await a.api('progress')
  assert.equal(view.awards.find((x) => x.kind === 'first win').total, 1)
  assert.equal(view.awards.find((x) => x.kind === 'daily win').total, 1)
  assert.equal(view.awards.find((x) => x.kind === 'clear').total, 2)
  assert.equal((await b.api('progress')).awards.length, 0)
  assert.equal((await a.api('rank', { pack: game.pack }))[0].wins, 2)
})
test('Three-way private voting discloses the tally only when everyone has voted', async (t) => {
  const s = await live(t)
  const { p, msgs } = await room(s, 'party', 3)
  for (let i = 0; i < 3; i++) {
    const move = { seq: 1, c: { action: i }, match: msgs[i].match, rev: i }
    p[i].send('move', move)
    const updates = await Promise.all(
      p.map((a) => a.wait((m) => m.state?.seq === i + 1)),
    )
    for (const m of updates) {
      assert.equal(m.state.secret, undefined)
      assert.equal(m.state.ballots, undefined)
      if (i < 2) {
        assert.equal(m.state.tally, undefined)
        assert.deepEqual(m.state.scores, [0, 0, 0])
      } else assert.deepEqual(m.state.tally, [1, 1, 1, 0])
    }
    p[i].send('move', move)
    await p[i].wait((m) => m.op === 'error')
  }
})
test('Four card hands remain private before and after reconnecting', async (t) => {
  const s = await live(t)
  const { p, code, msgs } = await room(s, 'cards', 4)
  const check = (m, i) => {
    assert.equal(m.state.hands.flat().length, 6)
    assert.deepEqual(m.state.hands[i], msgs[i].state.hands[i])
    assert.equal(m.state.reserve.filter((x) => x !== null).length, 1)
    assert.equal(m.state.r, undefined)
  }
  msgs.forEach(check)
  p[1].close()
  await p[0].wait((m) => m.seats[1].online === false)
  await p[1].open()
  p[1].send('join', { code })
  check(await p[1].wait((m) => m.state), 1)
})

test('Duel server replays late axes within its window and ignores duplicate sequences', async (t) => {
  const s = await live(t),
    {
      p: [a, b],
      msgs,
    } = await room(s, 'duel', 2)
  const before = await a.wait((m) => m.state?.tick >= 16)
  const action = {
    seq: 1,
    match: msgs[0].match,
    tick: before.state.tick - 5,
    c: { axis: { x: 1, y: 0, a: false, b: false } },
  }
  a.send('move', action)
  const corrected = await b.wait((m) => m.corrections > 0)
  assert.ok(corrected.state.actors[0].x > 1.2)
  a.send('move', action)
  await a.wait((m) => m.op === 'error')
  a.send('move', { ...action, seq: 2, tick: 999999 })
  await a.wait((m) => m.op === 'error')
  assert.equal(
    (await b.wait((m) => m.state?.tick > corrected.state.tick)).corrections,
    1,
  )
})

test('Persistent islands conserve shared relics and party inventories across a room restart', async (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'waystone-isles-')),
    opts = { port: 0, dbPath: join(folder, 'db.sqlite') }
  let srv = await start(opts)
  t.after(async () => {
    await srv.close()
    rmSync(folder, { recursive: true, force: true })
  })
  const connection = { url: srv.url }
  const {
    p: [a, b],
    code,
    msgs,
    game,
  } = await room(connection, 'world', 2)
  let seq = 0
  const send = (c) => a.send('move', { match: msgs[0].match, seq: ++seq, c })
  send({ action: 0 })
  const arrive = await b.wait((m) => m.state?.region?.x === 1)
  const item = arrive.state.drops.find(
    (d) => Math.hypot(d.x - Math.round(d.x), d.y - Math.round(d.y)) < 0.5,
  )
  send({ cell: Math.round(item.x) + Math.round(item.y) * 8 })
  const picked = await b.wait(
    (m) => m.state?.loot[0].length > 0 && m.state.tick > arrive.state.tick + 46,
  )
  send({ action: 2 })
  const returning = await b.wait(
    (m) => m.state?.region?.x === 0 && m.state.tick > picked.state.tick,
  )
  const original = returning.state.loot[0]
  await srv.close()
  srv = await start(opts)
  connection.url = srv.url
  await a.open()
  a.send('join', { code, game })
  await a.wait((m) => m.phase === 'suspended')
  await b.open()
  b.send('join', { code, game })
  const again = await b.wait(
    (m) => m.phase === 'playing' && m.state.tick > returning.state.tick + 46,
  )
  assert.deepEqual(again.state.loot[0], original)
  send({ action: 0 })
  const revisit = await b.wait(
    (m) => m.state?.region?.x === 1 && m.state.tick > again.state.tick,
  )
  assert.equal(revisit.state.changes, undefined)
  assert.ok(revisit.state.drops.length < 12)
  assert.equal(revisit.state.visited.length, 2)
})

test('Service drain refuses fresh rooms and preserves existing play', async (t) => {
  const s = await live(t)
  const {
    p: [a, b],
    msgs,
  } = await room(s, 'lines', 2)
  s.drain()
  const check = await fetch(s.url + '/health')
  assert.equal(check.status, 503)
  const { draining, playing } = await check.json()
  assert.ok(draining)
  assert.equal(playing, 1)
  a.send('move', { match: msgs[0].match, seq: 1, rev: 0, c: { cell: 2 } })
  assert.equal((await b.wait((m) => m.state?.seq === 1)).state.board[2], 0)
  b.send('queue', {
    game: template('lines', { profile: 'room', players: 2 }),
    version: 2,
  })
  await b.wait((m) => m.op === 'error' && /draining/.test(m.error))
})
