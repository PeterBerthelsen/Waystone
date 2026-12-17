import { directFrames } from '../tools/motion-study.js'
import { readFrames } from '../tools/measure-motion.js'
import { looping } from '../core/motion.js'
import { directMotion } from '../tools/motion-author.js'
import { bake } from '../tools/bake.js'
import { solve } from '../tools/verify-packs.js'
import { atLevel } from '../core/campaign.js'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { build } from '../tools/build.js'
import { accounts, reject } from './accounts.js'
import { rooms } from './rooms.js'
import { manifest, validate } from '../core/contract.js'
import { createContent as author, route } from '../tools/author.js'
import { model } from '../tools/model.js'
import { bundle } from '../tools/bundle.js'
import { propFor } from '../core/catalog.js'
import { join } from 'node:path'
export async function start({
  port = 4177,
  dir,
  dbPath = '.local/waystone.sqlite',
  host = '127.0.0.1',
} = {}) {
  if (
    host !== '127.0.0.1' &&
    (!dir || !process.env.WAYSTONE_ORIGIN?.startsWith('https://'))
  )
    throw Error(
      'Non-loopback binds need a game build and explicit HTTPS origin.',
    )
  const studio = !dir,
    app = studio
      ? (await bundle(true))()
      : readFileSync(join(dir, 'index.html'), 'utf8')
  const fixed = studio
    ? null
    : validate(JSON.parse(readFileSync(join(dir, 'game.json'))))
  const exportsByPack = new Map()
  async function exportGame(data) {
    const game = validate(data),
      key =
        (game.view || 'legacy') +
        (game.hero || game.avatar || '') +
        (propFor(game) || '')
    if (!exportsByPack.has(key))
      exportsByPack.set(
        key,
        await bundle(false, game.hero || game.avatar, game.view, propFor(game)),
      )
    return exportsByPack.get(key)(game)
  }
  const db = accounts(dbPath),
    rate = new Map()
  const origin = (req) => {
    const address = req.headers.host,
      allowed = ['127.0.0.1:' + port, 'localhost:' + port]
    const base = process.env.WAYSTONE_ORIGIN
    if (base && address === new URL(base).host)
      return !req.headers.origin || req.headers.origin === base
    return (
      allowed.includes(address) &&
      (!req.headers.origin || req.headers.origin === 'http://' + address)
    )
  }
  let google
  if (process.env.WAYSTONE_FIREBASE) {
    const { apiKey, authDomain, projectId, appId } = JSON.parse(
      process.env.WAYSTONE_FIREBASE,
    )
    const code = (
      await build({
        entryPoints: ['server/google.js'],
        bundle: true,
        write: false,
        minify: true,
        define: {
          FIREBASE_CONFIG: JSON.stringify({
            apiKey,
            authDomain,
            projectId,
            appId,
          }),
        },
      })
    ).outputFiles[0].text
    google =
      '<!doctype html><title>Waystone sign-in</title><button>Continue with Google</button><p></p><script>' +
      code.replace(/<\/script/gi, '<\\/script') +
      '</script>'
  }
  const server = createServer(async (req, res) => {
    const send = (body, type = 'application/json', status = 200) => {
      res.writeHead(status, {
        'Content-Type': type + '; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "frame-ancestors 'none'",
      })
      res.end(typeof body === 'string' ? body : JSON.stringify(body))
    }
    try {
      if (!origin(req)) reject('Unexpected origin', 403)
      const u = new URL(req.url, 'http://localhost')
      if (req.method === 'GET') {
        if (u.pathname === '/') return send(app, 'text/html')
        if (u.pathname === '/health')
          return send(
            { name: 'Waystone', version: 2, studio, ...stop.status() },
            undefined,
            stop.status().draining ? 503 : 200,
          )
        if (u.pathname === '/google' && google) return send(google, 'text/html')
        if (studio && u.pathname === '/model')
          return send({ model: await model() })
        if (u.pathname === '/play') {
          const row = db.db
            .prepare('SELECT body FROM rooms WHERE code=?')
            .get(u.searchParams.get('room') || '')
          if (!row) reject('Room not found', 404)
          return send(
            studio ? await exportGame(JSON.parse(row.body).game) : app,
            'text/html',
          )
        }
      }
      if (
        req.method !== 'POST' ||
        req.headers['content-type'] !== 'application/json'
      )
        return send({}, undefined, 404)
      let data = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        data += chunk
        if (data.length > 220000) reject('Request too big', 413)
      }
      const body = JSON.parse(data)
      if (req.url === '/account') {
        if (
          [
            'login',
            'register',
            'guest',
            'google',
            'redeem',
            'recovery',
          ].includes(body.op)
        ) {
          const key = req.socket.remoteAddress
          let item = rate.get(key)
          if (!item || Date.now() > item.until) {
            item = { n: 0, until: Date.now() + 60000 }
            rate.set(key, item)
          }
          if (++item.n > 80) reject('Please wait a minute', 429)
        }
        return send(await db.request(req, res, body))
      }
      if (studio && req.url === '/motion') {
        const { action, prompt } = body
        const result = await directMotion({ action, prompt })
        return send(result.clip)
      }
      if (studio && req.url === '/motion-compare') {
        const { action, prompt } = body
        const { clip, usage } = await directMotion({ action, prompt })
        try {
          const raw = await directFrames(
            action,
            clip.seconds,
            prompt,
            looping(action),
            41,
          )
          const frames = readFrames(raw.response, clip.seconds)
          return send({
            clip,
            frames,
            action,
            duration: clip.seconds,
            prompt,
            tokens: [
              raw.usage?.completion_tokens ?? '?',
              usage.completion_tokens,
            ],
          })
        } catch (e) {
          return send({
            clip,
            warning:
              'Raw keyframes were invalid or unavailable. The left pane keeps the previous take.',
          })
        }
      }
      if (studio && req.url === '/motion.glb') {
        const bytes = await bake(body.avatar, body.motion)
        res.writeHead(200, {
          'Content-Type': 'model/gltf-binary',
          'Cache-Control': 'no-store',
        })
        return res.end(bytes)
      }
      if (studio && req.url === '/solution') {
        const g = validate(body)
        if (g.format !== 2 || g.profile !== 'solo' || g.stages)
          throw Error('Select one solo stage.')
        const r = solve(g)
        if (r.winner !== 0 || !r.result || !r.commands)
          throw Error(
            'No verified finish for this design. Try the stage manually.',
          )
        return send(r.replay)
      }
      if (studio && req.url === '/prove') {
        const g = validate(body)
        if (!g.stages) throw Error('A solo campaign is required')
        return send(
          g.stages.map((l, i) => {
            try {
              const r = solve(atLevel(g, i))
              return {
                won: r.winner === 0 && !!r.result,
                actions: r.commands,
                seconds: r.tick ? Math.round(r.tick / 6) / 10 : null,
                score: r.scores[0],
                reason: r.result || 'No winning route found',
              }
            } catch {
              return {
                won: false,
                reason: 'No solution found with this strategy',
              }
            }
          }),
        )
      }
      if (studio && req.url === '/generate')
        return send(await author(body.prompt, body.prior))
      if (studio && req.url === '/route')
        return send(route(body.prompt, body.prior))
      if (studio && req.url === '/export')
        return send(await exportGame(body), 'text/html')
      return send({}, undefined, 404)
    } catch (e) {
      send({ error: e.message }, undefined, e.status || 400)
    }
  })
  const stop = rooms(server, db, origin, fixed)
  await new Promise((ok, bad) =>
    server.once('error', bad).listen(port, host, ok),
  )
  port = server.address().port
  const url = 'http://' + host + ':' + port
  return {
    server,
    url,
    db,
    status: stop.status,
    drain: stop.drain,
    async close() {
      stop()
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      db.db.close()
    },
  }
}
