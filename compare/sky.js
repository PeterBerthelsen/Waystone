// A seeded panoramic landscape for the masthead, drawn independently of the games.
function paintSky(id) {
  const canvas = document.querySelector('#sky')
  const ctx = canvas.getContext('2d')
  const palettes = {
    runner: [
      '#080f21',
      '#182f54',
      '#8381a6',
      '#f4b397',
      '#465781',
      '#283c68',
      '#93aed6',
      '#ffddca',
      '#152d4d',
      '#0c1e35',
    ],
    match3: [
      '#071422',
      '#103452',
      '#328490',
      '#99daba',
      '#246c7a',
      '#155764',
      '#5bb3b6',
      '#defee1',
      '#0b3946',
      '#0c2633',
    ],
    race: [
      '#1b1128',
      '#462344',
      '#ab5655',
      '#ffc982',
      '#9d4357',
      '#69304e',
      '#ed7350',
      '#ffcf80',
      '#482339',
      '#281931',
    ],
  }
  const [a, b, c, d, rock, face, ice, snow, hills, trees] = palettes[id]
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    scale = Math.min(2, devicePixelRatio)
  canvas.width = w * scale
  canvas.height = h * scale
  const sx = Math.max(860, w) / 1600,
    sy = h / 530
  ctx.scale(scale, scale)
  const grad = ctx.createLinearGradient(0, 0, 0, h * 0.75)
  ;[a, b, c, d].forEach((v, i) => grad.addColorStop([0, 0.45, 0.86, 1][i], v))
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, w, h)
  let seed = 7419
  function rand() {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  function poly(color, ...p) {
    ctx.fillStyle = color
    ctx.beginPath()
    for (let i = 0; i < p.length; i += 2) ctx.lineTo(p[i], p[i + 1])
    ctx.closePath()
    ctx.fill()
  }
  function star(x, y, r) {
    poly(
      '#fff1ba',
      x - r,
      y,
      x - r * 0.16,
      y - r * 0.2,
      x,
      y - r * 1.4,
      x + r * 0.16,
      y - r * 0.2,
      x + r,
      y,
      x + r * 0.16,
      y + r * 0.2,
      x,
      y + r * 1.4,
      x - r * 0.16,
      y + r * 0.2,
    )
  }
  for (let i = 0; i < w * 0.27; i++) {
    const x = rand() * w,
      y = rand() * h * 0.64
    ctx.globalAlpha = 0.22 + 0.7 * rand()
    if (i % 23 === 0) star(x, y, 1.5 + rand() * 2)
    else {
      ctx.fillStyle = '#f4f4ff'
      ctx.beginPath()
      ctx.arc(x, y, rand() * 0.86 + 0.1, 0, 7)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
  // Two overlapping mountain ranges, close trees and lit ridgelines.
  for (let side = 0; side < 2; side++) {
    ctx.save()
    if (side) {
      ctx.translate(w, 0)
      ctx.scale(-1, 1)
    }
    ctx.scale(sx, sy)
    const y0 = side ? 19 : 0
    function pine(x, y, height, fill) {
      const width = height * (0.105 + rand() * 0.064)
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.moveTo(x, y - height)
      for (let j = 1; j <= 6; j++) {
        const z = height * (0.08 + 0.14 * j),
          r = (width * (j + 1)) / 7
        ctx.lineTo(x + r, y - height + z)
        ctx.lineTo(x + r * 0.44, y - height + z * 0.9)
      }
      ctx.lineTo(x + width * 0.13, y)
      ctx.lineTo(x - width * 0.13, y)
      for (let j = 6; j >= 1; j--) {
        const z = height * (0.08 + 0.14 * j),
          r = (width * (j + 1)) / 7
        ctx.lineTo(x - r * 0.44, y - height + z * 0.9)
        ctx.lineTo(x - r, y - height + z)
      }
      ctx.fill()
    }
    function peak(x, y, k) {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(k, k)
      poly(
        rock,
        -300,
        240,
        -123,
        83,
        -76,
        74,
        -45,
        33,
        -27,
        29,
        0,
        0,
        38,
        26,
        55,
        29,
        105,
        78,
        127,
        83,
        167,
        125,
        305,
        240,
      )
      poly(
        face,
        0,
        0,
        38,
        26,
        55,
        29,
        105,
        78,
        127,
        83,
        167,
        125,
        305,
        240,
        60,
        240,
        48,
        148,
        7,
        93,
        21,
        70,
        -2,
        34,
      )
      poly(
        ice,
        0,
        0,
        38,
        26,
        55,
        29,
        105,
        78,
        127,
        83,
        161,
        119,
        65,
        61,
        43,
        48,
        54,
        70,
        17,
        38,
        0,
        62,
        -34,
        81,
        -5,
        42,
        -42,
        48,
      )
      poly(
        snow,
        0,
        0,
        -13,
        32,
        -1,
        25,
        -21,
        56,
        -26,
        40,
        -45,
        51,
        -76,
        74,
        -49,
        57,
        -88,
        101,
        -124,
        117,
        -98,
        85,
        -148,
        107,
        -123,
        83,
        -76,
        74,
        -45,
        33,
        -27,
        29,
      )
      poly(face, -21, 56, -133, 171, -160, 189, -125, 139)
      poly(rock, 55, 88, 110, 135, 154, 200)
      ctx.restore()
    }
    ctx.globalAlpha = 0.46
    peak(391, 243 - y0, 0.71)
    peak(540, 269 + y0, 0.79)
    ctx.globalAlpha = 0.85
    peak(234 + y0, 194 + y0, 0.83)
    ctx.globalAlpha = 1
    peak(68 + y0 * 3, 142 - y0, 1.13)
    poly(
      hills,
      0,
      182,
      86,
      244,
      168,
      256,
      264,
      309,
      411,
      330,
      635,
      459,
      930,
      470,
      930,
      535,
      0,
      535,
    )
    for (let i = 0; i < 235; i++) {
      const x = rand() * 630,
        y = 212 + Math.sin(x * 0.022) * 12 + x * 0.421
      pine(x, y, 7 + rand() * 32, hills)
    }
    poly(
      trees,
      0,
      250,
      127,
      320,
      275,
      351,
      476,
      388,
      820,
      450,
      820,
      530,
      0,
      530,
    )
    for (let i = 0; i < 136; i++) {
      const x = rand() * 470
      pine(x, 276 + Math.sin(x * 0.029) * 9 + x * 0.41, 18 + rand() * 56, trees)
    }
    for (let i = 0; i < 40; i++) {
      const x = rand() * 315
      pine(x, 335 + x * 0.43, 32 + rand() * 94, '#0a1426')
    }
    pine(30 + side * 9, 350, side ? 195 : 173, '#081122')
    pine(95, 375, side ? 131 : 155, '#091223')
    ctx.restore()
  }
  const shade = ctx.createRadialGradient(
    w / 2,
    h * 0.55,
    0,
    w / 2,
    h * 0.55,
    Math.max(w * 0.49, 310),
  )
  shade.addColorStop(0, '#091225ed')
  shade.addColorStop(0.56, '#091225ad')
  shade.addColorStop(1, '#09122500')
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, w, h)
  const end = ctx.createLinearGradient(0, h * 0.47, 0, h * 0.94)
  end.addColorStop(0, '#080f1c00')
  end.addColorStop(1, '#080f1c')
  ctx.fillStyle = end
  ctx.fillRect(0, 0, w, h)
}
