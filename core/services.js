import { create, command, step } from './runtime.js'
import { integer, hash } from './contract.js'
// Speculate fixed ticks with bounded history. The authority's accepted events are the final input stream.
export function rollback(game, horizon = 90, initial = create(game)) {
  let state = structuredClone(initial)
  const frames = new Map(),
    commands = new Map()
  function advance() {
    frames.set(state.tick, structuredClone(state))
    for (const { seat, action } of commands.get(state.tick) || [])
      command(state, seat, action)
    const tick = state.tick
    step(state)
    frames.delete(tick - horizon)
    commands.delete(tick - horizon)
  }
  function input(tick, seat, action) {
    if (!integer(tick, Math.max(0, state.tick - horizon), state.tick + horizon))
      throw Error('Outside rollback window')
    if (tick < state.tick && !frames.has(tick))
      throw Error('No frame available')
    const frame = commands.get(tick) || []
    const filtered = frame.filter((e) => e.seat !== seat)
    filtered.push({ seat, action: structuredClone(action) })
    commands.set(
      tick,
      filtered.sort((a, b) => a.seat - b.seat),
    )
    if (tick < state.tick) {
      const target = state.tick
      state = structuredClone(frames.get(tick))
      while (state.tick < target && !state.result) advance()
    }
  }
  return {
    advance,
    input,
    get state() {
      return state
    },
    checksum: () => hash(state),
  }
}
export function inventory(capacity, initial = {}) {
  let bag = structuredClone(initial)
  const ledger = new Set()
  function change(tx, consume = {}, grant = {}) {
    if (ledger.has(tx)) return false
    const next = { ...bag }
    for (const [items, sign] of [
      [consume, -1],
      [grant, 1],
    ])
      for (const [id, qty] of Object.entries(items)) {
        if (!integer(qty, 1, 1000000) || !/^[a-z][a-z0-9-]*$/.test(id))
          throw Error('Invalid item')
        const n = (Object.hasOwn(next, id) ? next[id] : 0) + qty * sign
        if (n < 0) return false
        if (n) next[id] = n
        else delete next[id]
      }
    if (Object.values(next).reduce((a, b) => a + b, 0) > capacity) return false
    ledger.add(tx)
    bag = next
    return true
  }
  return { change, read: () => ({ ...bag }), history: () => [...ledger] }
}
export function modifiers(base) {
  const active = new Map()
  return {
    apply({ key, stat, delta, until, stack = false }) {
      if (
        !Object.hasOwn(base, stat) ||
        !Number.isFinite(delta) ||
        !Number.isInteger(until)
      )
        throw Error('Bad modifier')
      active.set(key, {
        stat,
        delta: delta + (stack ? active.get(key)?.delta || 0 : 0),
        until,
      })
    },
    at(tick) {
      const result = { ...base }
      for (const [k, m] of active)
        if (m.until > tick) result[m.stat] += m.delta
        else active.delete(k)
      return result
    },
  }
}
export function zoneCache(limit, build, read, write) {
  const zones = new Map()
  function unload(id) {
    if (zones.has(id)) {
      write(id, structuredClone(zones.get(id)))
      zones.delete(id)
    }
  }
  return {
    get(id) {
      let value = zones.get(id)
      if (!value) {
        value = read(id) ?? build(id)
        if (zones.size >= limit) unload(zones.keys().next().value)
      }
      zones.delete(id)
      zones.set(id, value)
      return value
    },
    unload,
    flush() {
      for (const id of zones.keys()) unload(id)
    },
    get size() {
      return zones.size
    },
  }
}
export function timeline(entries, dispatch) {
  const sorted = entries.slice().sort((a, b) => a.at - b.at)
  let i = 0
  return {
    seek(time, skip = false) {
      while (i < sorted.length && sorted[i].at <= time) {
        const event = sorted[i++]
        if (!skip || event.required) dispatch(event)
      }
    },
    skip() {
      this.seek(Infinity, true)
    },
    get finished() {
      return i === sorted.length
    },
  }
}
