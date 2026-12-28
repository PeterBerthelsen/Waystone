import { walker } from './cutout.js'
import { crest, terrain } from './scenery.js'
import { atlas, field } from './sprites.js'
export function flat(canvas, p, art = {}) {
  const ctx = canvas.getContext('2d'),
    tile = atlas(p, art.pieces, art.icons),
    bg = document.createElement('canvas')
  let x, y, d, iso
  const box = (a, b, w, h, r, c) => {
    ctx.beginPath()
    ctx.roundRect(a, b, w, h, r)
    ctx.fillStyle = c
    ctx.fill()
  }
  function draw(s, v, ready, prefs, cursor) {
    const scale = Math.min(
        devicePixelRatio,
        prefs.quality === 'high' ? 2 : 1,
        1650 / Math.max(1, canvas.clientWidth),
      ),
      w = Math.floor(canvas.clientWidth * scale),
      h = Math.floor(canvas.clientHeight * scale)
    if (!w || !h) return
    if (
      w !== canvas.width ||
      h !== canvas.height ||
      bg.width !== w ||
      bg.height !== h
    ) {
      canvas.width = bg.width = w
      canvas.height = bg.height = h
      field(bg, p)
    }
    ctx.imageSmoothingEnabled = prefs.quality !== 'pixel'
    canvas.style.imageRendering =
      prefs.quality === 'pixel' ? 'pixelated' : 'auto'
    if (art.scene) ctx.clearRect(0, 0, w, h)
    else ctx.drawImage(bg, 0, 0)
    const isPanel = !!v.text
    iso = !!(prefs.iso && !s.actors && s.id !== 'rhythm' && !isPanel)
    const controls = (v.actions.length ? 48 : 0) + (v.power ? 44 : 0)
    const top = 89 * scale,
      bottom = h - controls * scale
    const room = Math.max(h * 0.42, bottom - top - 12 * scale)
    d = Math.floor(
      Math.min(
        w * (iso ? 0.63 : 0.938),
        ready ? h * 0.7 : Math.min(room * (iso ? 1.11 : 1), h * 0.79),
      ) / 8,
    )
    x = Math.floor(w * 0.5 - 4 * d)
    y = Math.floor((ready ? h * 0.406 : (top + bottom) / 2) - 4 * d)
    if (v.area) {
      const a = v.area
      d = Math.max(
        1,
        Math.floor(
          (Math.min(
            a.width * (iso ? 0.655 : 0.95),
            a.height * (iso ? 1.06 : 0.95),
          ) *
            scale) /
            8,
        ),
      )
      x = Math.floor((a.x + a.width / 2) * scale - 4 * d)
      y = Math.floor((a.y + a.height / 2) * scale - 4 * d)
    }
    if (isPanel) {
      crest(
        ctx,
        s,
        p,
        w / 2,
        h * (ready ? 0.31 : 0.3),
        Math.min(d / 62, w / 455, h / 820),
      )
      return
    }
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(d, d)
    if (iso) {
      ctx.translate(4, 4)
      ctx.scale(1, 0.6)
      ctx.rotate(Math.PI / 4)
      ctx.translate(-4, -4)
    }
    const platform = !!s.platforms
    if (art.scene) {
      box(-0.19, -0.13, 8.38, 8.42, 0.33, '#331a2eaf')
      box(-0.16, -0.16, 8.32, 8.32, 0.3, '#ffe3a2')
    }
    box(-0.13, -0.13, 8.26, 8.26, 0.27, '#060e20ba')
    box(-0.09, -0.09, 8.18, 8.18, 0.23, p[1])
    terrain(ctx, s, p, prefs.motion ? 0 : s.tick)
    if (s.region) {
      const color = ['#46dbd2', '#92c878', '#ada4df', '#ff976e'][s.region.biome]
      for (let i = 0; i < 64; i++) {
        const u = i % 8,
          v = i >> 3
        ctx.globalAlpha = 0.12 + s.region.height[u + 9 * v] / 45
        box(u + 0.015, v + 0.015, 0.97, 0.97, 0.09, color)
      }
      ctx.globalAlpha = 1
    }
    const highlight =
      s.id === 'match3'
        ? v.highlight || []
        : Array.isArray(s.flash)
          ? s.flash
          : []
    for (let i = 0; i < 64; i++) {
      let a = i % 8,
        b = i >> 3
      if (
        !platform &&
        (!s.actors ||
          s.walls[i] ||
          s.lane ||
          s.id === 'rts' ||
          s.id === 'rhythm')
      )
        box(
          a + 0.018,
          b + 0.018,
          0.964,
          0.964,
          0.1,
          s.walls[i]
            ? '#050b16'
            : v.reach?.includes(i)
              ? '#457a7f'
              : s.selected === i
                ? p[3] + 'ae'
                : highlight.includes(i)
                  ? s.id === 'match3'
                    ? '#ffba47'
                    : p[2] + '55'
                  : (a + b) % 2
                    ? '#07142272'
                    : '#09132c9a',
        )
      if (s.walls[i] > 1)
        ctx.drawImage(
          tile(
            ['', '', 'pine', 'tower', 'gem4'][s.walls[i]],
            s.walls[i] === 2 ? 2 : 5,
          ),
          a + 0.04,
          b + 0.04,
          0.92,
          0.92,
        )
      if (
        !s.actors &&
        [
          'farm',
          'builder',
          'empire',
          'survival',
          'factory',
          'sandbox',
        ].includes(s.id) &&
        !s.walls[i] &&
        s.selected !== i
      )
        box(a + 0.028, b + 0.028, 0.94, 0.94, 0.09, '#ffffff0b')
      if (
        cursor === i ||
        (s.id === 'match3' && (s.selected === i || highlight.includes(i)))
      ) {
        ctx.strokeStyle = highlight.includes(i) ? '#fff3a7' : 'white'
        ctx.lineWidth = 0.052
        ctx.strokeRect(a + 0.045, b + 0.045, 0.91, 0.91)
      }
    }
    if (platform)
      for (const m of s.platforms) {
        box(m.x + 0.5, m.y + 0.5, m.w, 0.32, 0.05, p[0])
        box(m.x + 0.5, m.y + 0.45, m.w, 0.11, 0.05, p[2])
      }
    if (s.id === 'race') {
      ctx.beginPath()
      for (const pad of s.pads) ctx.lineTo(pad.x + 0.5, pad.y + 0.5)
      ctx.closePath()
      ctx.lineWidth = 1.1
      ctx.strokeStyle = '#373644'
      ctx.lineJoin = 'round'
      ctx.stroke()
      ctx.lineWidth = 0.04
      ctx.strokeStyle = '#f9c45a'
      ctx.setLineDash([0.25, 0.25])
      ctx.stroke()
      ctx.setLineDash([])
    }
    if (s.id === 'sport') {
      box(3.98, 0, 0.04, 8, 0, p[7])
      ctx.beginPath()
      ctx.arc(4, 4, 1, 0, 7)
      ctx.lineWidth = 0.049
      ctx.strokeStyle = p[7]
      ctx.stroke()
    }
    if (s.id === 'rhythm') {
      box(0, 6.45, 8, 0.1, 0.03, p[3])
      for (let i = 2; i < 8; i += 2) box(i - 0.01, 0, 0.02, 8, 0, '#ffffff55')
    }
    if (s.radius) {
      ctx.strokeStyle = p[4]
      ctx.lineWidth = 0.065
      ctx.beginPath()
      ctx.arc(4, 4, s.radius, 0, 7)
      ctx.stroke()
    }
    for (const t of s.towers || [])
      if (t.beam && t.cool > 29) {
        ctx.beginPath()
        ctx.moveTo(t.x + 0.5, t.y + 0.5)
        ctx.lineTo(t.beam.x + 0.5, t.beam.y + 0.5)
        ctx.strokeStyle = p[3]
        ctx.lineWidth = 0.07
        ctx.stroke()
      }
    for (const item of v.items) {
      const { x, y, shape, color, label } = item
      ctx.save()
      ctx.translate(x + 0.5, y + 0.5)
      if (item.scale != null) ctx.scale(item.scale, item.scale)
      if (iso) {
        ctx.rotate(-Math.PI / 4)
        ctx.scale(0.76, 1.1)
      }
      if (item.ghost) ctx.globalAlpha = 0.42
      if (s.id === 'stealth' && shape === 'wisp') {
        ctx.fillStyle = '#ff696955'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.arc(0, 0, 2.2, item.angle - 0.64, item.angle + 0.64)
        ctx.fill()
      }
      if (item.pulse || item.guard || item.inv) {
        ctx.strokeStyle = item.guard ? p[5] : p[3] + 'aa'
        ctx.lineWidth = 0.045
        ctx.beginPath()
        ctx.arc(0, 0, item.pulse ? 1.45 : 0.58, 0, 7)
        ctx.stroke()
      }
      if (['car', 'jet'].includes(shape)) ctx.rotate(item.angle)
      if (shape === 'hero' && item.inv && !prefs.motion) ctx.globalAlpha = 0.6
      if (shape === 'star' && !prefs.motion)
        ctx.translate(0, Math.sin(s.tick * 0.065 + x) * 0.068)
      if (!['mist', 'road', 'ring'].includes(shape)) {
        ctx.beginPath()
        ctx.ellipse(0, 0.36, 0.325, 0.1, 0, 0, Math.PI * 2)
        ctx.fillStyle = '#03071954'
        ctx.fill()
      }
      if (
        shape === 'hero' &&
        s.actors &&
        item.label?.startsWith('P') &&
        s.id !== 'royale'
      ) {
        const k = Number(item.label.slice(-1)) - 1,
          axes = s.inputs?.[k]
        const moving = axes?.x || axes?.y || item.aim || s.id === 'runner'
        const dir = item.angle ?? (axes?.x < 0 ? Math.PI : 0)
        walker(
          ctx,
          dir,
          prefs.motion ? 0 : s.tick * (moving ? 0.36 : 0.08),
          moving ? 1 : 0.08,
          k === 0 && prefs.scarf ? prefs.scarf : p[color],
        )
        if (s.n > 1) {
          ctx.font = 'bold .19px system-ui'
          ctx.fillStyle = '#fff'
          ctx.textAlign = 'center'
          ctx.fillText(label, 0, -0.51)
        }
      } else
        ctx.drawImage(
          tile(shape, color, label, prefs.contrast),
          -0.5,
          -0.5,
          1,
          1,
        )
      ctx.restore()
    }
    if (s.spark && !prefs.motion && !!s.tick) {
      ctx.strokeStyle = p[3]
      ctx.lineWidth = 0.06
      ctx.strokeRect(0, 0, 8, 8)
    }
    ctx.restore()
  }
  return {
    draw,
    project(cell) {
      const r = canvas.getBoundingClientRect()
      const u = (cell % 8) - 3.5,
        v = (cell >> 3) - 3.5
      const a = iso ? (u - v) * Math.SQRT1_2 : u
      const b = iso ? (u + v) * Math.SQRT1_2 * 0.6 : v
      return {
        x: r.left + ((x + d * (4 + a)) * r.width) / canvas.width,
        y: r.top + ((y + d * (4 + b)) * r.height) / canvas.height,
      }
    },
    pick(a, b) {
      const r = canvas.getBoundingClientRect()
      let u = (((a - r.left) * canvas.width) / r.width - x) / d,
        v = (((b - r.top) * canvas.height) / r.height - y) / d
      if (iso) {
        const i = u - 4,
          j = (v - 4) / 0.6
        u = 4 + (i + j) * Math.SQRT1_2
        v = 4 + (j - i) * Math.SQRT1_2
      }
      u = Math.floor(u)
      v = Math.floor(v)
      return u >= 0 && u < 8 && v >= 0 && v < 8 ? u + v * 8 : -1
    },
    dispose() {},
  }
}
