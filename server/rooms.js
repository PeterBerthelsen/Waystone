import { enterRegion } from '../packs/world.js'
import { isDeepStrictEqual } from 'node:util'
import { WebSocketServer } from 'ws'
import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { create, command, step, neutral, project } from '../core/runtime.js'
import { validate, manifest, hash } from '../core/contract.js'
import { packOf } from '../core/catalog.js'
import { rollback } from '../core/services.js'
import { finish } from '../core/math.js'
const freshCode = () => randomBytes(4).toString('hex').slice(0, 6).toUpperCase()
const send = (ws, data) => {
  if (ws.readyState === 1 && ws.bufferedAmount < 200000)
    ws.send(JSON.stringify(data))
}
export function rooms(server, db, origin, fixed) {
  let draining = false
  const timelines = new WeakMap()
  const sockets = new WebSocketServer({ noServer: true, maxPayload: 32768 }),
    list = new Map()
  for (const row of db.db.prepare('SELECT * FROM rooms').all()) {
    const r = JSON.parse(row.body)
    if (Date.now() - r.updated < 7 * 86400000 && r.version === 2) {
      if (r.s?.id === 'world' && !r.s.region) {
        // Upgrade the previous three-zone saves without respawning collected relics.
        const s = r.s,
          old = s.zone
        s.changes = {}
        s.visited = s.visited.map((i) => 2112 + i)
        s.zones.forEach((drops, i) => {
          s.changes[2112 + i] = (1 << (12 - drops.length)) - 1
        })
        enterRegion(s, old, 0)
      }
      r.peers = new Set()
      r.seats.forEach((a) => {
        if (a) {
          a.online = false
          a.away = Date.now()
          a.ready = false
        }
      })
      if (r.phase === 'playing') {
        r.phase = 'suspended'
        r.s.inputs = r.s.inputs.map(neutral)
      }
      list.set(r.code, r)
    } else db.run('DELETE FROM rooms WHERE code=?', row.code)
  }
  function save(r) {
    const { peers, ...record } = r
    db.run(
      'INSERT OR REPLACE INTO rooms VALUES(?,?)',
      r.code,
      JSON.stringify(record),
    )
  }
  function drop(r) {
    list.delete(r.code)
    db.run('DELETE FROM rooms WHERE code=?', r.code)
  }
  function createRoom(game, queue) {
    if (list.size >= 256) throw Error('Room capacity reached')
    let code
    do code = freshCode()
    while (list.has(code))
    const r = {
      game,
      code,
      queue,
      phase: 'lobby',
      seats: [],
      peers: new Set(),
      updated: Date.now(),
      version: 2,
      emote: null,
    }
    list.set(code, r)
    return r
  }
  function broadcast(r) {
    const pub = {
      op: 'room',
      code: r.code,
      game: r.game,
      version: r.version,
      phase: r.phase,
      match: r.match,
      emote: r.emote,
      corrections: r.corrections || 0,
      seats: r.seats.map(
        (a) =>
          a && {
            name: a.name,
            ready: a.ready,
            online: a.online,
            id: a.id,
            ack: a.ack,
          },
      ),
    }
    for (const ws of r.peers)
      send(ws, {
        ...pub,
        emote: r.emote && !db.quiet(ws.user.id) ? r.emote : null,
        seat: ws.seat,
        state: r.s ? project(r.s, ws.seat) : null,
      })
  }
  function settle(r) {
    if (!r.s?.result || r.phase === 'end') return
    r.phase = 'end'
    r.seats.forEach((a, i) => {
      if (!a) return
      db.run(
        'INSERT OR IGNORE INTO scores VALUES(?,?,?,?,?,?)',
        r.match,
        a.id,
        r.game.pack,
        r.s.scores[i],
        Number(
          r.s.winner === i ||
            (r.s.winner === 0 &&
              ['expedition', 'world', 'dungeon', 'defense', 'capture'].includes(
                r.s.id,
              )),
        ),
        Date.now(),
      )
      if (
        r.s.winner !== null &&
        (r.s.winner === i ||
          [
            'expedition',
            'world',
            'dungeon',
            'defense',
            'capture',
            'escape',
            'loot',
          ].includes(r.s.id))
      ) {
        db.reward(a.id, r.match, r.game.pack, 'clear')
        db.reward(a.id, r.game.pack, r.game.pack, 'first win')
        db.reward(
          a.id,
          'day-' + new Date().toISOString().slice(0, 10) + '-' + r.game.pack,
          r.game.pack,
          'daily win',
        )
        if (r.s.loot?.[i]?.length)
          db.reward(a.id, r.match, r.game.pack, 'treasure')
      }
      a.ready = false
    })
    save(r)
  }
  function leave(ws, final = false) {
    const r = ws.room
    if (!r) return
    r.peers.delete(ws)
    ws.room = null
    const a = r.seats[ws.seat]
    if (a) {
      a.online = false
      a.away = Date.now()
      a.ready = false
      if (r.s) r.s.inputs[ws.seat] = neutral()
      timelines.delete(r)
      if (
        final &&
        ['playing', 'suspended'].includes(r.phase) &&
        r.s.id !== 'world'
      ) {
        finish(r.s, null, 'A player left')
        settle(r)
      } else if (final && r.phase === 'lobby') r.seats[ws.seat] = null
    }
    if (!r.peers.size && final && r.game.pack !== 'world@1') {
      drop(r)
      return
    }
    save(r)
    broadcast(r)
  }
  function join(ws, b) {
    if (draining && ['create', 'queue'].includes(b.op))
      throw Error('Service draining. Try again after restart.')
    if (b.version !== 2) throw Error('Incompatible protocol')
    const queue = b.op === 'queue'
    let r
    if (['create', 'queue'].includes(b.op)) {
      const game = validate(b.game)
      if (fixed && !isDeepStrictEqual(fixed, game))
        throw Error('Wrong game version')
      if (game.profile !== 'room') throw Error('Choose a room game first')

      if (queue && game.private)
        throw Error('Invite-only rooms cannot enter quick match')
      if (queue)
        r = [...list.values()].find(
          (r) =>
            r.phase === 'lobby' &&
            r.queue &&
            isDeepStrictEqual(r.game, game) &&
            !r.seats.some(
              (a) =>
                a?.id === ws.user.id || (a && db.blocked(ws.user.id, a.id)),
            ) &&
            r.seats.filter(Boolean).length < game.players,
        )
      r ??= createRoom(game, queue)
    } else r = list.get(b.code)
    if (!r || r.seats.some((a) => a && db.blocked(ws.user.id, a.id)))
      throw Error('Room unavailable')
    if (
      (fixed && !isDeepStrictEqual(fixed, r.game)) ||
      (b.game && !isDeepStrictEqual(b.game, r.game))
    )
      throw Error('Different version. Open the room link provided by the host.')
    if (ws.room === r) return broadcast(r)
    let seat = r.seats.findIndex((a) => a?.id === ws.user.id)
    if (seat >= 0) {
      if (r.seats[seat].online) throw Error('Already connected')
    } else if (b.op === 'watch') {
      if (r.game.private) throw Error('Spectators are disabled for this room')
      if (r.peers.size >= 12) throw Error('Spectator limit reached')
    } else {
      if (r.seats.filter(Boolean).length >= r.game.players)
        throw Error('Room full')
      if (r.phase !== 'lobby') throw Error('Game already started')
      seat = r.seats.indexOf(null)
      if (seat < 0) seat = r.seats.length
      if (seat >= r.game.players) throw Error('Room full')
    }
    leave(ws, true)
    ws.room = r
    ws.seat = seat
    r.peers.add(ws)
    if (seat >= 0)
      r.seats[seat] = {
        ...r.seats[seat],
        ...ws.user,
        online: true,
        away: 0,
        ready: false,
        ack: 0,
      }
    if (r.phase === 'suspended' && r.seats.every((a) => a?.online))
      r.phase = 'playing'
    r.updated = Date.now()
    save(r)
    broadcast(r)
  }
  function handle(ws, b) {
    if (['create', 'join', 'queue', 'watch'].includes(b.op)) return join(ws, b)
    if (b.op === 'leave') {
      leave(ws, true)
      return send(ws, { op: 'left' })
    }
    const r = ws.room,
      k = ws.seat,
      a = r?.seats[k]
    if (!a || !r.peers.has(ws)) throw Error('No player seat')
    if (b.op === 'ready' && ['lobby', 'end'].includes(r.phase)) {
      if (draining) throw Error('Service draining. Try again after restart.')
      if (b.content !== manifest(r.game).content)
        throw Error('Game version mismatch')
      a.ready = true
      if (
        r.seats.length === r.game.players &&
        r.seats.every((x) => x?.ready && x.online)
      ) {
        r.phase = 'playing'
        r.match = randomUUID()
        r.s = create(
          r.game,
          packOf(r.game).secret ? randomInt(0, 2 ** 32) : undefined,
        )
        timelines.delete(r)
        r.corrections = 0
        r.seats.forEach((x) => {
          x.ack = 0
          x.inputTick = 0
        })
        r.emote = null
      }
      save(r)
    } else if (b.op === 'move' && r.phase === 'playing') {
      if (b.match !== r.match || !Number.isSafeInteger(b.seq) || b.seq <= a.ack)
        throw Error('Stale input')
      if (packOf(r.game).clock === 'turn' && b.rev !== r.s.seq)
        throw Error('Stale turn')
      if (r.s.id === 'duel' && b.c?.axis && Number.isSafeInteger(b.tick)) {
        if (
          b.tick < 0 ||
          b.tick > r.s.tick ||
          !command(structuredClone(r.s), k, b.c)
        )
          throw Error('Invalid duel input')
        const past = timelines.get(r)
        if (!past) {
          if (!command(r.s, k, b.c)) throw Error('Move unavailable')
        } else {
          const tick = Math.max(
            past.start,
            r.s.tick - 8,
            a.inputTick || 0,
            b.tick,
          )
          a.inputTick = tick
          if (tick < r.s.tick) r.corrections = (r.corrections || 0) + 1
          past.buffer.input(tick, k, b.c)
          r.s = past.buffer.state
        }
      } else {
        if (!command(r.s, k, b.c)) throw Error('Move unavailable')
        timelines.delete(r)
      }
      a.ack = b.seq
      settle(r)
      if (packOf(r.game).clock === 'fixed') {
        if (r.phase === 'end') broadcast(r)
        return
      }
      save(r)
    } else if (
      b.op === 'ping' &&
      !r.game.mute &&
      !db.quiet(ws.user.id) &&
      ['Hello', 'Ready', 'Thanks', 'Help'].includes(b.text)
    ) {
      r.emote = { seat: k, text: b.text, at: Date.now() }
    } else throw Error('Action unavailable')
    broadcast(r)
  }
  server.on('upgrade', (req, socket, head) => {
    const user = db.identify(req)
    if (!user || !origin(req) || req.url !== '/room' || !req.headers.origin) {
      socket.destroy()
      return
    }
    sockets.handleUpgrade(req, socket, head, (ws) => {
      ws.user = user
      ws.req = req
      ws.n = 0
      ws.last = Date.now()
      ws.on('error', () => ws.terminate())
      ws.on('close', () => leave(ws))
      ws.on('message', (buf) => {
        try {
          if (Date.now() - ws.last > 1000) {
            ws.last = Date.now()
            ws.n = 0
          }
          if (++ws.n > 100) return ws.close(1008, 'Input limit')
          if (db.identify(req)?.id !== ws.user.id)
            return ws.close(1008, 'Sign-in expired')
          handle(ws, JSON.parse(buf.toString()))
        } catch (e) {
          send(ws, { op: 'error', error: String(e.message).slice(0, 150) })
        }
      })
    })
  })
  let last = performance.now(),
    acc = 0,
    n = 0
  function pulse() {
    const now = performance.now()
    acc += Math.min(100, now - last)
    last = now
    const steps = Math.floor((acc * 60) / 1000)
    acc -= (steps * 1000) / 60
    n++
    if (n % 600 === 0)
      for (const ws of sockets.clients)
        if (!db.identify(ws.req)) ws.close(1008, 'Session ended')
    for (const r of list.values()) {
      if (
        !r.peers.size &&
        Date.now() - r.updated >
          (r.game.pack === 'world@1' ? 7 * 86400000 : 3600000)
      ) {
        drop(r)
        continue
      }
      if (r.phase !== 'playing') continue
      const missing = r.seats.filter((a) => !a?.online)
      if (
        missing.length &&
        r.s.id !== 'world' &&
        packOf(r.game).clock === 'fixed'
      ) {
        if (missing.some((a) => Date.now() - a.away > 30000)) {
          finish(r.s, null, 'Reconnect window expired')
          settle(r)
          broadcast(r)
        }
        continue
      }
      if (!r.peers.size || packOf(r.game).clock === 'turn') continue
      if (r.s.id === 'duel') {
        if (!timelines.has(r))
          timelines.set(r, {
            start: r.s.tick,
            buffer: rollback(r.game, 10, r.s),
          })
        const { buffer } = timelines.get(r)
        for (let i = 0; i < steps && !buffer.state.result; i++) buffer.advance()
        r.s = buffer.state
      } else step(r.s, steps)
      r.updated = Date.now()
      settle(r)
      if (n % 4 === 0 || r.phase === 'end') broadcast(r)
      if (n % 120 === 0) save(r)
    }
  }
  const timer = setInterval(pulse, 1000 / 60)
  timer.unref()
  const stop = () => {
    clearInterval(timer)
    for (const r of list.values()) save(r)
    for (const ws of sockets.clients) {
      ws.room = null
      ws.terminate()
    }
  }
  stop.drain = () => {
    draining = true
  }
  stop.status = () => ({
    draining,
    clients: sockets.clients.size,
    playing: Array.from(list.values()).filter((r) => r.phase === 'playing')
      .length,
  })
  return stop
}
