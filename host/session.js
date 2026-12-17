import { manifest } from '../core/contract.js'
export const api = async (op, props = {}) => {
  const r = await fetch('/account', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op, ...props }),
  })
  const data = await r.json()
  if (!r.ok) throw Error(data.error || 'Account unavailable')
  return data
}
export function roomClient(game, onState, onError) {
  let socket,
    code,
    closed = false,
    seq = 0,
    last,
    cmd,
    retry,
    wait = 300
  function send(b) {
    if (socket?.readyState === 1) socket.send(JSON.stringify(b))
  }
  function reconnect() {
    if (closed || !code) return
    clearTimeout(retry)
    onError('Reconnecting to ' + code + '…')
    retry = setTimeout(
      () => connect(cmd === 'watch' ? 'watch' : 'join', code).catch(reconnect),
      wait,
    )
    wait = Math.min(5000, wait * 2)
  }
  async function connect(op, joinCode) {
    clearTimeout(retry)
    const u = await api('guest')
    if (closed) return
    if (socket) {
      socket.onclose = null
      socket.close()
    }
    cmd = op
    socket = new WebSocket(
      (location.protocol === 'https:' ? 'wss:' : 'ws:') +
        '//' +
        location.host +
        '/room',
    )
    socket.onopen = () => send({ op, code: joinCode, version: 2, game })
    socket.onmessage = (ev) => {
      let msg = JSON.parse(ev.data)
      if (msg.op === 'error') {
        onError(msg.error)
        return
      }
      if (msg.op !== 'room') return
      if (manifest(game).content !== manifest(msg.game).content) {
        code = msg.code
        leave()
        onError('Room uses a different design. Open the host’s game link.')
        return
      }
      if (msg.match !== last?.match) seq = 0
      last = msg
      code = msg.code
      wait = 300
      onState(msg)
    }
    socket.onclose = (ev) => {
      if (closed) return
      if (ev.code === 1008 || !code) {
        onError('Session ended. Sign in and join again.')
        return
      }
      reconnect()
    }
    return u
  }
  function leave() {
    closed = true
    clearTimeout(retry)
    send({ op: 'leave' })
    socket?.close()
  }
  return {
    connect,
    leave,
    ready: () => send({ op: 'ready', content: manifest(game).content }),
    ping: (text) => send({ op: 'ping', text }),
    move(c) {
      if (last?.phase === 'playing' && last.seat >= 0)
        send({
          op: 'move',
          c,
          seq: ++seq,
          rev: last.state.seq,
          match: last.match,
          tick: last.state.tick,
        })
      return seq
    },
    get state() {
      return last
    },
  }
}
export function hubClient(game, onState, onError) {
  const origin = location.origin,
    nonce = crypto.randomUUID(),
    channel = 'waystone-v2'
  let meta, timer
  function send(op, body = {}) {
    if (window === parent || origin === 'null')
      return onError(
        'This build needs its Family Hub parent. Open it in the Hub.',
      )
    parent.postMessage(
      { channel, nonce, op, content: manifest(game).content, ...body },
      origin,
    )
  }
  function receive(e) {
    if (
      e.origin !== origin ||
      e.source !== parent ||
      e.data?.channel !== channel ||
      e.data.nonce !== nonce
    )
      return
    const b = e.data
    clearTimeout(timer)
    if (b.error) return onError(b.error)
    if (b.op === 'ghost') {
      onState(b)
      return
    }
    if (b.op === 'state') {
      meta = b.room
      onState(meta)
    }
  }
  window.addEventListener('message', receive)
  return {
    connect() {
      send('hello')
      timer = setTimeout(
        () => onError('Hub adapter unavailable. Check the parent integration.'),
        3500,
      )
    },
    ready() {
      send('ready')
    },
    position(p) {
      send('position', p)
    },
    finish() {
      send('finish')
    },
    move(c) {
      send('move', { c, rev: meta?.state?.seq })
    },
    leave() {
      clearTimeout(timer)
      send('leave')
      window.removeEventListener('message', receive)
    },
  }
}
