// Vector scenery is generated at the current resolution. It never consumes gameplay randomness.
function painter(ctx) {
  function fill(c) {
    ctx.fillStyle = c
    ctx.fill()
  }
  function rect(c, x, y, w, h, r = 0) {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    fill(c)
  }
  function circle(c, x, y, r) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    fill(c)
  }
  function poly(c, ...pts) {
    ctx.beginPath()
    for (let n = 0; n < pts.length; n += 2) ctx.lineTo(pts[n], pts[n + 1])
    ctx.closePath()
    fill(c)
  }
  function arc(c, x, y, r, w) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.stroke()
  }
  function text(c, str, x, y, size) {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = '800 ' + size + 'px system-ui'
    ctx.fillStyle = c
    ctx.fillText(str, x, y)
  }
  return { rect, circle, poly, arc, text }
}
export function crest(ctx, s, p, x, y, scale) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  const { rect, circle, poly, arc, text } = painter(ctx)
  const [night, shade, green, gold, red, blue, , snow] = p
  if (s.id === 'cards') {
    for (let j = -1; j <= 1; j++) {
      ctx.save()
      ctx.translate(j * 94, Math.abs(j) * 9)
      ctx.rotate(0.29 * j)
      const suit = j === 0 ? s.crown : (s.crown + 4 + j) % 4
      const accent = [gold, blue, green, red][suit]
      rect('#01071855', -78, -89, 157, 212, 15)
      rect(snow, -78, -106, 156, 212, 15)
      rect(night, -71, -99, 142, 198, 10)
      rect(accent, -64, -92, 128, 184, 7)
      rect(shade, -62, -90, 124, 180, 6)
      for (let i = -4; i <= 4; i++)
        for (let k = -2; k <= 2; k++) circle(snow + '22', k * 24, i * 19, 2)
      circle(night, 0, 0, 51)
      arc(accent, 0, 0, 46, 3)
      text(accent, ['☀', '☽', '♧', '◇'][suit], 0, 0, 56)
      text(snow, 'A', -47, -72, 20)
      text(snow, 'A', 47, 72, 20)
      ctx.restore()
    }
  } else if (s.id === 'story') {
    const dusk = [blue, green, red, gold][s.node % 4]
    circle(dusk + '25', 0, 0, 145)
    circle(dusk + '55', 0, 0, 135)
    circle(snow, -18, 0, 115)
    circle(gold, -18, 0, 105)
    for (let i = 0; i < 7; i++)
      rect(
        [night, shade][i % 2],
        -171 + i * 8,
        26 + i * 14,
        342 - i * 16,
        16,
        8,
      )
    for (let i = 0; i < 13; i++)
      rect(
        gold + 'aa',
        -60 + 45 * Math.sin(i * 2.2),
        39 + i * 6,
        21 + (i % 5) * 6,
        3,
        1,
      )
    const drift = 12 * Math.sin(s.node * 3.1)
    ctx.translate(drift, 0)
    poly(night, -87, 10, 83, 10, 53, 42, -55, 42)
    poly(night, 8, -117, 8, 8, -83, 5)
    poly(snow, 2, -94, 2, -3, -62, -1)
    poly(night, 17, -100, 74, 3, 17, 4)
    rect(night, 7, -120, 7, 140)
    poly(red, 10, -120, 62, -111, 10, -95)
    for (let j = 0; j < 4; j++) circle(gold, -30 + j * 20, 25, 4)
    for (let j = 0; j < 3; j++) {
      const a = 74 + 27 * j,
        b = -108 + j * 15
      poly(snow, a, b, a + 9, b + 3, a + 22, b - 2, a + 10, b + 9)
    }
  } else if (s.id === 'party') {
    circle(night, 0, 0, 126)
    arc(gold, 0, 0, 121, 5)
    arc(gold, 0, 0, 97, 1)
    for (let i = 0; i < 48; i++) {
      rect(i % 3 ? blue : gold, -1, 99, 2, i % 3 ? 5 : 12)
      ctx.rotate(Math.PI / 24)
    }
    for (let i = 0; i < 4; i++) {
      poly(i % 2 ? green : gold, 0, -90, 17, -15, 0, 0, -16, -16)
      poly('#020b283f', 0, -90, 17, -15, 0, 0)
      ctx.rotate(Math.PI / 2)
    }
    for (const [i, n] of ['N', 'E', 'S', 'W'].entries())
      text(snow, n, Math.sin(i * 1.57) * 145, -Math.cos(i * 1.57) * 145, 20)
    circle(snow, 0, 0, 9)
  } else {
    const j = s.round % 4
    for (let r = 72; r <= 136; r += 32) arc(snow + '55', 0, 0, r, 1)
    circle(gold, 0, 0, 57)
    circle(shade, 0, 0, 48)
    text(snow, '?', 0, 3, 68)
    for (let i = 0; i < 6; i++) {
      ctx.rotate(i * 2.2 + 1 + j)
      circle(p[2 + i], 0, 72 + (i % 3) * 32, 8 + (i % 3) * 4)
    }
  }
  ctx.restore()
}
export function terrain(ctx, s, p, t) {
  const { rect, circle, poly, arc } = painter(ctx)
  const [night, shade, mint, gold, blush, ice, , white] = p
  const id = s.id
  ctx.save()
  ctx.beginPath()
  ctx.roundRect(0, 0, 8, 8, 0.16)
  ctx.clip()
  if (s.platforms) {
    const grad = ctx.createLinearGradient(0, 0, 0, 8)
    grad.addColorStop(0, night)
    grad.addColorStop(0.72, shade)
    grad.addColorStop(1, blush + '77')
    rect(grad, 0, 0, 8, 8)
    circle(gold + '20', 5.8, 1.64, 1.08)
    circle(gold, 5.8, 1.64, 0.75)
    for (let j = 0; j < 40; j++)
      circle(
        white + 'ad',
        (j * 3.89) % 8,
        (j * 1.61) % 5,
        0.011 + 0.01 * (j % 3),
      )
    for (let n = 0; n < 3; n++) {
      const run = id === 'runner' ? t * (n + 1) * 0.002 : 0
      for (let j = -3; j < 15; j++) {
        const x = j * 0.89 - (run % 1.78),
          y = 4.35 + 0.66 * n + 0.6 * Math.sin(j * 3.9 + n)
        if (id === 'runner') {
          rect([shade, night + 'aa', night][n], x, y, 0.9, 5)
          poly(night + '77', x - 0.08, y, x + 0.45, y - 0.52, x + 0.97, y)
          for (let k = 0; k < 2; k++)
            rect(gold + '70', x + 0.18 + k * 0.32, y + 0.2, 0.16, 0.24, 0.04)
        } else {
          poly(
            [mint + '58', night + 'aa', night][n],
            x - 1.5,
            y + 3,
            x,
            y - 1.3,
            x + 1.7,
            y + 3,
          )
          if (n === 2)
            poly(
              ice + '55',
              x - 0.22,
              y - 0.67,
              x,
              y - 1.3,
              x + 0.25,
              y - 0.66,
              x,
              y - 0.87,
            )
        }
      }
    }
  } else if (id === 'sport') {
    for (let i = 0; i < 8; i++) rect(i % 2 ? '#166958' : '#1c755f', i, 0, 1, 8)
    for (const [x, c] of [
      [0, mint],
      [7, blush],
    ]) {
      rect(c + '55', x, 2, 1, 4)
      rect(c, x === 0 ? 0 : 7.89, 2.12, 0.11, 3.76)
    }
  } else if (
    ['farm', 'builder', 'survival', 'factory', 'empire', 'sandbox'].includes(id)
  ) {
    const c = {
      farm: '#6b4338',
      builder: '#256359',
      survival: '#215941',
      factory: '#493346',
      empire: '#146776',
      sandbox: '#3c5074',
    }[id]
    rect(c, 0, 0, 8, 8)
    for (let j = 0; j < 64; j++) {
      const a = j % 8,
        b = j >> 3
      rect(
        j % 3 ? '#ffe09b12' : '#ffffff25',
        a + 0.035,
        b + 0.04,
        0.93,
        0.92,
        0.08,
      )
      if (id === 'farm')
        for (let k = 1; k < 5; k++)
          rect('#291a2829', a + 0.17, b + 0.18 * k, 0.66, 0.04, 0.02)
      else if (id === 'factory')
        for (let k = 1; k < 3; k++)
          circle(gold + '77', a + 0.22 * k, b + 0.16, 0.035)
      else
        for (let k = 0; k < 3; k++)
          rect(
            mint + '41',
            a + 0.21 + ((j * 1.96) % 0.35) + k * 0.08,
            b + 0.26 + ((j * 0.37) % 0.5),
            0.034,
            0.08 + k * 0.024,
          )
    }
  } else if (
    [
      'arena',
      'dungeon',
      'expedition',
      'scroll',
      'loot',
      'duel',
      'stealth',
      'capture',
      'world',
      'royale',
      'rts',
      'moba',
      'flight',
      'race',
    ].includes(id)
  ) {
    rect(night, 0, 0, 8, 8)
    const color =
      {
        duel: blush,
        royale: blush,
        world: ice,
        loot: gold,
        dungeon: gold,
        expedition: ice,
        stealth: blush,
        flight: white,
        moba: mint,
      }[id] || mint
    const glow = ctx.createRadialGradient(4, 4, 0, 4, 4, 5.2)
    glow.addColorStop(0, color + '42')
    glow.addColorStop(1, night)
    rect(glow, 0, 0, 8, 8)
    if (['duel', 'arena', 'capture', 'royale'].includes(id))
      for (const r of [1.1, 2.65, 3.65, 3.78]) arc(color + '88', 4, 4, r, 0.022)
    if (['moba', 'rts'].includes(id)) {
      rect(ice + '22', 0, 3.16, 8, 1.68)
      for (let i = 0; i < 8; i++) {
        rect(gold + '55', i, 3.14, 0.65, 0.04)
        rect(gold + '55', i, 4.82, 0.65, 0.04)
      }
    }
    if (['world', 'scroll', 'flight', 'arena'].includes(id))
      for (let i = 0; i < 80; i++) {
        const v = (i * 1.379 + t * 0.006 * (1 + (i % 3))) % 8
        rect(
          white + '66',
          (i * 1.895) % 8,
          v,
          0.024,
          id === 'scroll' ? 0.14 : 0.029,
        )
      }
    if (['loot', 'dungeon', 'stealth', 'expedition'].includes(id))
      for (let k = 0; k < 32; k++) {
        const x = k % 8,
          y = k >> 3
        rect(color + '17', x + 0.02, y * 2 + 0.03, 0.95, 1.92, 0.1)
        if (y === 0 || y === 3)
          poly(
            color + '44',
            x,
            y ? 8 : 0,
            x + 0.26,
            y ? 7.7 : 0.3,
            x + 0.62,
            y ? 8 : 0,
          )
      }
  }
  ctx.restore()
}
