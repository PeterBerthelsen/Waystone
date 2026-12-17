// This buffer is presentation-only. Never copy its estimates back into the simulation.
export function predictor() {
  let point = null,
    waiting = [],
    base = null,
    lastTime = 0,
    ack = 0,
    corrections = [],
    latency = []
  function clear() {
    point = base = null
    waiting = []
    lastTime = 0
    ack = 0
  }
  function sent(seq, axis, time) {
    waiting.push({ seq, axis: { ...axis }, time })
    if (waiting.length > 32) waiting.shift()
  }
  function receive(actor, input, accepted, time) {
    if (!actor || actor.hidden || !input || accepted < ack) {
      clear()
      return
    }
    const latest = waiting.find((x) => x.seq === accepted)
    if (latest) {
      latency.push(time - latest.time)
      latency = latency.slice(-60)
    }
    waiting = waiting.filter((x) => x.seq > accepted)
    ack = accepted
    const prior = point
    base = { x: actor.x, y: actor.y, input }
    point = { x: actor.x, y: actor.y }
    lastTime = time
    if (prior) {
      const miss = Math.hypot(prior.x - point.x, prior.y - point.y)
      corrections.push(miss)
      corrections = corrections.slice(-60)
      if (miss < 0.65) {
        point.x = (point.x + prior.x) / 2
        point.y = (point.y + prior.y) / 2
      }
    }
  }
  function sample(time) {
    if (!base) return null
    const elapsed = Math.min(55, Math.max(0, time - lastTime))
    lastTime = time
    const input = waiting.at(-1)?.axis || base.input
    const distance =
      (elapsed * 0.06 * 0.056) / Math.max(1, Math.hypot(input.x, input.y))
    for (const k of ['x', 'y'])
      point[k] = Math.min(
        7,
        base[k] + 0.48,
        Math.max(0, base[k] - 0.48, point[k] + input[k] * distance),
      )
    return { ...point }
  }
  function stats() {
    const mean = (a) =>
      +(a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1)).toFixed(3)
    return {
      ack,
      lagMs: mean(latency),
      correction: mean(corrections),
      pending: waiting.length,
    }
  }
  return { sent, receive, sample, stats, clear }
}
