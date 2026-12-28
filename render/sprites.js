// Paint the sprite atlas once per palette. No remote texture requests.
export function atlas(palette, pieces, icons) {
  const cache = new Map()
  function tile(shape, c, label = '', contrast = false) {
    const image =
      icons?.[shape] ||
      (pieces && shape.startsWith('gem') && pieces[Number(shape.at(-1))])
    const painted = image?.complete && image.naturalWidth > 0
    const key = [shape, c, label, contrast, painted].join(':')
    if (cache.has(key)) return cache.get(key)
    const el = document.createElement('canvas')
    el.width = el.height = 144
    const ctx = el.getContext('2d')
    ctx.scale(1.44, 1.44)
    const base = palette[c] || palette[2]
    const color = (a, b) => {
      const g = ctx.createLinearGradient(20, 12, 68, 91)
      g.addColorStop(0, a)
      g.addColorStop(1, b)
      return g
    }
    function disk(x, y, r, fill) {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    function rect(x, y, w, h, r, fill) {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, r)
      ctx.fill()
    }
    function poly(points, fill) {
      ctx.fillStyle = fill
      ctx.beginPath()
      for (const [x, y] of points) ctx.lineTo(x, y)
      ctx.closePath()
      ctx.fill()
    }
    function text(str, x, y, size, col) {
      ctx.font = '900 ' + size + 'px DM, sans-serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = col
      ctx.fillText(str, x, y, 88)
    }
    const gradient = color('#ffffff', base),
      dark = '#071525'
    if (painted) {
      const scale = 91 / Math.max(image.naturalWidth, image.naturalHeight)
      const w = scale * image.naturalWidth,
        h = scale * image.naturalHeight
      ctx.drawImage(image, 50 - w / 2, 49 - h / 2, w, h)
      if (pieces && contrast) {
        disk(50, 51, 24, '#111633ef')
        text(Number(shape.at(-1)) + 1, 50, 52, 36, '#fff')
      }
    } else if (shape === 'road' || shape === 'mist') {
      rect(0, 0, 100, 100, 10, shape === 'mist' ? palette[0] : base + '88')
    } else if (shape === 'ring') {
      ctx.beginPath()
      ctx.arc(50, 50, 33, 0, 7)
      ctx.lineWidth = 10
      ctx.strokeStyle = base
      ctx.stroke()
      if (label) disk(50, 50, 27, base)
    } else if (shape === 'hero') {
      const ear = () => {
        poly(
          [
            [13, 46],
            [10, 8],
            [44, 27],
          ],
          base,
        )
        poly(
          [
            [17, 35],
            [16, 16],
            [31, 26],
          ],
          '#974b53',
        )
      }
      ear()
      ctx.save()
      ctx.translate(100, 0)
      ctx.scale(-1, 1)
      ear()
      ctx.restore()
      rect(32, 66, 36, 28, 10, base)
      rect(25, 66, 50, 14, 7, '#e64a5d')
      rect(11, 21, 78, 51, 21, base)
      disk(30, 56, 16, '#fff1d9')
      disk(70, 56, 16, '#fff1d9')
      rect(25, 50, 50, 21, 10, '#fff1d9')
      for (const x of [30, 70]) {
        disk(x, 44, 6, dark)
        disk(x - 2, 42, 2, 'white')
      }
      disk(50, 56, 5, dark)
      if (label) {
        rect(31, 73, 38, 23, 8, dark)
        text(label, 50, 85, 16, 'white')
      }
    } else if (shape === 'sprout' || shape === 'corn') {
      rect(47, 40, 6, 42, 3, '#85c452')
      poly(
        [
          [50, 70],
          [15, 63],
          [11, 36],
          [32, 39],
          [50, 58],
        ],
        '#6bbb51',
      )
      poly(
        [
          [50, 67],
          [76, 59],
          [86, 30],
          [62, 41],
        ],
        '#bee96a',
      )
      if (shape === 'corn') {
        rect(34, 14, 32, 49, 14, '#ffc648')
        for (let row = 0; row < 4; row++)
          for (let column = 0; column < 3; column++)
            disk(41 + column * 9, 23 + row * 9, 3, '#ffed94')
      } else disk(50, 32, 10, base)
      disk(50, 79, 13, dark)
      text(label, 50, 79, 16, '#ffffff')
    } else if (shape === 'pine') {
      rect(43, 62, 14, 32, 3, '#955027')
      for (let j = 0; j < 3; j++) {
        const y = 40 - j * 17,
          w = 40 - j * 7
        poly(
          [
            [50, y],
            [50 + w, y + 41],
            [50 - w, y + 41],
          ],
          j === 2 ? gradient : base,
        )
        poly(
          [
            [50, y],
            [50 + w, y + 41],
            [50, y + 41],
          ],
          '#14283f34',
        )
      }
    } else if (shape === 'car' || shape === 'jet') {
      if (shape === 'car') {
        rect(20, 25, 60, 50, 6, dark)
        rect(14, 32, 71, 36, 8, base)
        rect(45, 35, 19, 30, 6, '#2e4a69')
        rect(75, 38, 8, 7, 3, 'white')
        rect(75, 55, 8, 7, 3, 'white')
      } else {
        poly(
          [
            [7, 15],
            [96, 50],
            [7, 85],
            [25, 50],
          ],
          base,
        )
        poly(
          [
            [25, 50],
            [96, 50],
            [7, 85],
          ],
          '#20326766',
        )
      }
    } else if (['house', 'gate', 'tower', 'crate'].includes(shape)) {
      rect(10, 24, 80, 67, 9, color(base, '#4f2a35'))
      rect(14, 19, 72, 65, 8, base)
      if (shape === 'house' || shape === 'tower' || shape === 'gate') {
        poly(
          [
            [2, 39],
            [50, 4],
            [98, 39],
          ],
          '#fd9671',
        )
        rect(38, 53, 24, 31, 5, dark)
        for (const x of [22, 67]) rect(x, 45, 11, 15, 2, '#fff2c8')
      } else {
        rect(22, 26, 56, 50, 6, '#07152520')
        poly(
          [
            [22, 28],
            [29, 28],
            [77, 70],
            [77, 76],
            [70, 76],
            [22, 35],
          ],
          '#ffffff88',
        )
      }
      if (label) rect(5, 38, 90, 33, 8, base)
    } else if (shape === 'wisp') {
      disk(50, 50, 42, '#ff617559')
      disk(50, 50, 34, color(base, '#541d6b'))
      for (const x of [36, 64]) disk(x, 49, 6, '#fff4d9')
    } else if (shape === 'orb') {
      disk(50, 53, 37, dark)
      disk(50, 48, 37, base)
      disk(34, 32, 10, '#ffffffaa')
    } else {
      const v = shape === 'star' ? 3 : Number(shape.slice(-1)) || 0
      const n = [6, 4, 8, 10, 5, 12][v]
      const pts = Array.from({ length: n }, (_, j) => {
        const a = (j * 2 * Math.PI) / n - Math.PI / 2,
          r = (v === 3 || v === 5) && j % 2 ? 23 : 43
        return [
          50 + Math.cos(a) * r * (v === 1 ? 0.8 : 1),
          48 + Math.sin(a) * r,
        ]
      })
      poly(
        pts.map(([x, y]) => [x, y + 6]),
        '#08132bcc',
      )
      poly(pts, base)
      pts.forEach(([x, y], i) =>
        poly(
          [[x, y], pts[(i + 1) % n], [49, 43]],
          [
            '#ffffff6b',
            '#ffffff25',
            '#280b313c',
            '#1f224157',
            '#160f3421',
            '#ffffff4b',
          ][i % 6],
        ),
      )
      poly(
        pts.map(([x, y]) => [50 + (x - 50) * 0.55, 44 + (y - 48) * 0.56]),
        color('#ffffffca', base),
      )
      disk(40, 29, 4, '#ffffffc9')
      if (contrast) text(v + 1, 50, 49, 29, dark)
    }
    if (label && !['hero', 'sprout', 'corn'].includes(shape))
      text(
        label,
        50,
        shape === 'crate' ? 55 : 50,
        label.length > 2 ? 21 : 29,
        dark,
      )
    if (cache.size > 256) cache.clear()
    cache.set(key, el)
    return el
  }
  return tile
}
export function field(canvas, p) {
  const ctx = canvas.getContext('2d'),
    w = canvas.width,
    h = canvas.height
  const g = ctx.createRadialGradient(
    w * 0.5,
    h * 0.27,
    0,
    w * 0.5,
    h * 0.45,
    w * 0.8,
  )
  g.addColorStop(0, p[1])
  g.addColorStop(1, p[0])
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 108; i++) {
    ctx.fillStyle = i % 3 ? p[7] + '52' : p[3] + 'aa'
    ctx.beginPath()
    ctx.arc(
      w * ((i * 0.618) % 1),
      h * ((i * 0.739) % 1),
      (w / 910) * ((i % 3) + 0.45),
      0,
      7,
    )
    ctx.fill()
  }
  for (let n = 0; n < 3; n++) {
    ctx.fillStyle = p[0] + ['44', '77', 'd9'][n]
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let j = 0; j <= 17; j++)
      ctx.lineTo(
        (w * j) / 17,
        h * (0.49 + n * 0.14 + 0.115 * Math.sin(j * 2.18 + n)),
      )
    ctx.lineTo(w, h)
    ctx.fill()
  }
}
