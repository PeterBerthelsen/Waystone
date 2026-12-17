// Seeded geography in metres. The sampler drives the mesh, couriers, roads and bridge placement.
export function random(seed) {
  let x = seed >>> 0
  return () => {
    x = (Math.imul(1664525, x) + 1013904223) >>> 0
    return x / 4294967296
  }
}
export function landscape(plan, seed, count) {
  const rand = random(seed),
    phase = rand() * Math.PI * 2,
    variation = rand() * 5
  const [a, f] = plan.relief
  const radius = 11.7
  const riverX = (z) =>
    -3.6 +
    1.45 * Math.sin(z * 0.27 + phase) +
    0.6 * Math.sin(z * 0.51 + variation)
  const water = plan.river / 100
  const channel = (x, z) => (water ? Math.abs(x - riverX(z)) - water / 2 : 100)
  const hill = (x, z) =>
    (a / 100) *
    (0.5 +
      0.24 * Math.cos(x * f * 0.034 + phase) +
      0.18 * Math.sin(z * f * 0.065 - variation) +
      0.08 * Math.sin(0.53 * x - 0.48 * z))
  const nodes = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI
    let x = Math.sin(angle) * radius,
      z = Math.cos(angle) * radius
    if (plan.roads !== 'loop') {
      const arms = plan.roads === 'fork' ? 3 : 4
      const theta = ((i % arms) * 2 * Math.PI) / arms
      const len = 4.25 + Math.floor(i / arms) * 5.1
      x = Math.sin(theta) * len
      z = Math.cos(theta) * len
    }
    x += rand() - 0.5
    z += rand() - 0.5
    if (channel(x, z) < 1.45)
      x = riverX(z) + (x < riverX(z) ? -1 : 1) * (water / 2 + 1.55)
    return { x, z, id: i }
  })
  const segments = nodes.map((p, i) => {
    const prev =
      plan.roads === 'loop'
        ? nodes[(i + 1) % count]
        : nodes[i - (plan.roads === 'fork' ? 3 : 4)] || { x: 0, z: 0 }
    return [p, prev]
  })
  if (plan.roads === 'loop')
    segments.push(
      [nodes[0], nodes[Math.floor(count / 2)]],
      [nodes[2], nodes[count - 2]],
    )
  function pathDist(x, z) {
    let best = 100
    for (const [p, q] of segments) {
      const u = q.x - p.x,
        v = q.z - p.z
      const t = Math.max(
        0,
        Math.min(1, ((x - p.x) * u + (z - p.z) * v) / (u * u + v * v)),
      )
      best = Math.min(best, Math.hypot(x - p.x - t * u, z - p.z - t * v))
    }
    for (const n of nodes)
      best = Math.min(best, Math.hypot(n.x - x, n.z - z) - 0.94)
    return best
  }
  function height(x, z) {
    const c = channel(x, z)
    const rise = Math.max(0, Math.min(1, c * 1.4 + 0.45))
    return -0.27 + rise * (0.48 + hill(x, z))
  }
  const bridges = []
  for (const [p, q] of segments) {
    if (!water || (p.x - riverX(p.z)) * (q.x - riverX(q.z)) >= 0) continue
    let lo = 0,
      hi = 1
    for (let i = 0; i < 15; i++) {
      let t = (lo + hi) / 2
      if (
        (p.x - riverX(p.z)) *
          (p.x + (q.x - p.x) * t - riverX(p.z + (q.z - p.z) * t)) <
        0
      )
        hi = t
      else lo = t
    }
    const z = p.z + (q.z - p.z) * lo
    if (!bridges.some((b) => Math.abs(b.z - z) < 2))
      bridges.push({ x: riverX(z), z })
  }
  function deck(x, z) {
    return bridges.find(
      (b) => Math.abs(x - b.x) < water / 2 + 1.35 && Math.abs(z - b.z) < 1.12,
    )
  }
  function surface(x, z) {
    const b = deck(x, z)
    if (!b) return height(x, z)
    const t = (x - b.x) / (water / 2 + 1.35)
    return 0.25 + hill(x, z) + 0.25 * (1 - t * t)
  }
  const walkable = (x, z) =>
    Math.abs(x) < 17.2 &&
    Math.abs(z) < 17.2 &&
    (channel(x, z) > 0.32 || !!deck(x, z))
  // Verify the same navigable surface used for input, at quarter-metre intervals.
  return {
    nodes,
    segments,
    channel,
    riverX,
    water,
    height,
    surface,
    walkable,
    bridges,
    pathDist,
    rand,
  }
}
export function itinerary(map, from, to) {
  const width = 137
  const xy = (i) => ({
    x: ((i % width) - 68) / 4,
    z: (Math.floor(i / width) - 68) / 4,
  })
  const index = (p) =>
    Math.min(136, Math.max(0, Math.round(p.z * 4) + 68)) * width +
    Math.min(136, Math.max(0, Math.round(p.x * 4) + 68))
  const first = index(from),
    last = index(to)
  const prev = new Int32Array(width * width).fill(-1)
  prev[first] = first
  const queue = [first]
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h]
    if (i === last) {
      const steps = []
      let turn = 0
      for (let j = i; j !== first; j = prev[j]) {
        const diff = j - prev[j]
        if (diff !== turn) steps.unshift(xy(j))
        turn = diff
      }
      return steps
    }
    for (const d of [
      1,
      -1,
      width,
      -width,
      width + 1,
      width - 1,
      -width - 1,
      1 - width,
    ]) {
      const j = i + d
      if (prev[j] !== -1 || Math.abs((j % width) - (i % width)) > 1) continue
      const p = xy(j)
      if (map.walkable(p.x, p.z)) {
        prev[j] = i
        queue.push(j)
      }
    }
  }
  return null
}
