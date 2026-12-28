// Compute each destination's drop from the removed rows in its own column.
// Identical neighbors still move. The top entries arrive in refill order.
export function drops(cells) {
  const gone = new Set(cells)
  const rows = Array(64).fill(0)
  for (let col = 0; col < 8; col++) {
    let gap = 0
    for (let i = col + 56; i >= 0; i -= 8) {
      if (gone.has(i)) gap++
      else rows[i + gap * 8] = gap
    }
    for (let i = 0; i < gap; i++) rows[col + i * 8] = gap
  }
  return rows
}

export function timeline(receipts, score, start) {
  let end = start
  const phases = receipts.map((r) => {
    const duration =
      r.kind === 'swap'
        ? r.valid
          ? 140
          : 265
        : r.kind === 'mix'
          ? 235
          : Math.max(140, 395 - (r.chain - 1) * 42)
    const phase = { ...r, start: end, duration }
    if (r.kind === 'clear') phase.drop = drops(r.cells)
    end += duration
    return phase
  })
  return { phases, score, end }
}

const ease = (t) => t * t * (3 - 2 * t)
const gem = (value, i) => ({
  x: i % 8,
  y: i >> 3,
  shape: 'gem' + value,
  color: value + 2,
})

// Sample the authoritative swaps and waves. A slow frame may skip ahead
// without extending the input lock or replaying an earlier award.
export function motionAt(plan, now) {
  if (!plan || now >= plan.end) return null
  const r = plan.phases.find((p) => now < p.start + p.duration)
  const t = Math.max(0, (now - r.start) / r.duration)
  if (r.kind === 'swap') {
    const f = r.valid ? ease(t) : ease(1 - Math.abs(1 - 2 * t))
    const items = r.old.map(gem)
    const a = items[r.a],
      b = items[r.b]
    const dx = (b.x - a.x) * f,
      dy = (b.y - a.y) * f
    a.x += dx
    a.y += dy
    b.x -= dx
    b.y -= dy
    a.scale = 1 + 0.16 * Math.sin(Math.PI * f)
    b.scale = 2 - a.scale
    return { kind: r.kind, items, score: plan.score }
  }
  if (r.kind === 'mix') {
    const items = (t < 0.5 ? r.old : r.board).map(gem)
    for (const item of items) item.scale = Math.abs(1 - 2 * t)
    return { kind: r.kind, items }
  }
  const pop = Math.min(1, t / 0.36)
  const fall = Math.max(0, (t - 0.36) / 0.64)
  const items = (fall ? r.board : r.old).map(gem)
  if (!fall) {
    for (const i of r.cells)
      items[i].scale = 1 + 0.22 * Math.sin(pop * Math.PI) - pop ** 3
  } else {
    const u = Math.min(1, fall / 0.82)
    const bounce = 0.075 * Math.sin((Math.PI * (fall - 0.82)) / 0.18)
    for (const [i, m] of items.entries()) {
      if (!r.drop[i]) continue
      m.y -= (1 - u * u) * r.drop[i]
      if (u === 1) m.y -= bounce
      if (m.y < 0) {
        m.scale = Math.max(0, 1 + m.y)
        m.y = 0
      }
    }
  }
  const flight = Math.max(0, Math.min(1, (t - 0.19) / 0.62))
  return {
    kind: fall ? 'fall' : 'clear',
    items,
    cells: fall ? [] : r.cells,
    score: r.score + (flight === 1 ? r.points : 0),
    origin: r.cells[Math.floor(r.cells.length / 2)],
    points: r.points,
    chain: r.chain,
    flight,
    pulse:
      Math.max(0, Math.sin((Math.PI * (t - 0.81)) / 0.19)) * Number(t > 0.81),
  }
}

export function showReward($, viewer, motion) {
  const tag = $('#reward')
  if (!motion?.flight) {
    tag.hidden = true
    $('.scorebar').style.scale = ''
    return
  }
  const to = $('.scorebar')
  const t = motion.flight
  to.style.scale = String(1 + 0.09 * motion.pulse)
  tag.hidden = t === 1
  if (tag.hidden) return
  const p = viewer.project(motion.origin)
  const dest = to.getBoundingClientRect()
  const frame = $('#stage').getBoundingClientRect()
  const f = t ** 2
  const x = p.x + ((motion.token ? dest.right - 22 : dest.left + 27) - p.x) * f
  const y =
    p.y + (dest.top + dest.height / 2 - p.y) * f - 20 * Math.sin(Math.PI * t)
  tag.textContent = motion.token ? '★ +1' : '+' + motion.points
  tag.style.left =
    Math.max(30, Math.min(frame.width - 30, x - frame.left)) + 'px'
  tag.style.top = y - frame.top + 'px'
  tag.style.scale = String(0.72 + 0.43 * Math.sin(Math.PI * t))
}
