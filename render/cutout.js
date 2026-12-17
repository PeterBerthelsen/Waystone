// Orthographic cutout. The painted feet and shadow are anchored to the actor's world position.
export function walker(ctx, angle, t, pace, dye, body = '#f5a552') {
  const direction = (Math.round((angle * 4) / Math.PI) * Math.PI) / 4
  const x = Math.cos(direction),
    z = Math.sin(direction),
    stride = Math.sin(t),
    bob = Math.abs(stride) * pace * 0.045
  const dark = '#112039',
    cream = '#fff1d8'
  const oval = (c, u, v, w, h, r = 0) => {
    ctx.beginPath()
    ctx.ellipse(u, v, w, h, r, 0, Math.PI * 2)
    ctx.fillStyle = c
    ctx.fill()
  }
  const line = (c, w, u, v, a, b) => {
    ctx.beginPath()
    ctx.moveTo(u, v)
    ctx.lineTo(a, b)
    ctx.lineWidth = w
    ctx.strokeStyle = c
    ctx.lineCap = 'round'
    ctx.stroke()
  }
  ctx.save()
  for (const side of [-1, 1]) {
    const offset = side * stride * pace
    const foot = 0.35 - Math.max(0, offset) * 0.12
    const end = side * 0.102 + x * offset * 0.15
    line(dark, 0.1, side * 0.08, 0.2, end, foot)
    oval(cream, end, foot, 0.075, 0.048)
  }
  ctx.translate(0, -bob)
  oval(body, -x * 0.22, 0.12, 0.085, 0.18, -x * 0.81 + stride * pace * 0.25)
  oval(dye, 0, 0.12, 0.153, 0.159)
  for (const side of [-1, 1]) {
    line(
      body,
      0.079,
      side * 0.135,
      0.075,
      side * 0.188 - x * stride * side * pace * 0.1,
      0.18 + side * stride * pace * 0.054,
    )
    oval(body, side * 0.19, -0.28, 0.074, 0.135, side * 0.36)
    oval('#cd674b', side * 0.188, -0.29, 0.038, 0.083, side * 0.36)
  }
  oval(body, 0, -0.1, 0.287, 0.235)
  if (z > -0.9) {
    oval(cream, x * 0.075, -0.024, 0.18, 0.108)
    for (const side of [-1, 1]) {
      if (Math.abs(x) > 0.96 && side === Math.sign(x)) continue
      const a = x * 0.125 + side * 0.124 * (1 - Math.abs(x) * 0.42)
      oval(dark, a, -0.1 + z * 0.035, 0.032, 0.047)
      oval('#fff', a - 0.007, -0.112 + z * 0.035, 0.012, 0.014)
    }
    oval(dark, x * 0.192, -0.017 + z * 0.035, 0.038, 0.029)
  }
  line(dye, 0.061, -0.14, 0.086, 0.13, 0.086)
  line(
    dye,
    0.072,
    -x * 0.12,
    0.094,
    -x * 0.29 - 0.042,
    0.165 + stride * pace * 0.03,
  )
  ctx.restore()
}
export function walkSheet(dye) {
  const canvas = document.createElement('canvas')
  canvas.width = 24 * 104
  canvas.height = 8 * 104
  const ctx = canvas.getContext('2d')
  for (let d = 0; d < 8; d++)
    for (let j = 0; j < 24; j++) {
      ctx.save()
      ctx.translate(j * 104 + 52, d * 104 + 52)
      ctx.scale(96, 96)
      walker(
        ctx,
        (d * Math.PI) / 4,
        ((j % 8) * Math.PI) / 4,
        [0.07, 0.58, 1][Math.floor(j / 8)],
        dye,
      )
      ctx.restore()
    }
  return canvas
}
