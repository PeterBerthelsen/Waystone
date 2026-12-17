import { actions, standard, looping } from '../core/motion.js'
const rad = Math.PI / 180,
  tau = Math.PI * 2,
  { sin, cos } = Math
const clamp = (x) => Math.min(1, Math.max(0, x))
const ramp = (a, b, x) => {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const pulse = (t, a, b, c) => ramp(a, b, t) * (1 - ramp(b, c, t))

// Monotone cubic Hermite, shared by the unassisted comparison and authored accents.
export function curve(rows, t, col) {
  const last = rows.length - 1
  if (t <= rows[0][0]) return rows[0][col]
  if (t >= rows[last][0]) return rows[last][col]
  let i = 0
  while (rows[i + 1][0] < t) i++
  const slope = (k) =>
    (rows[k + 1][col] - rows[k][col]) / (rows[k + 1][0] - rows[k][0])
  function tangent(k) {
    if (k === 0 || k === last) return 0
    const a = slope(k - 1),
      b = slope(k)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = rows[i + 1][0] - rows[i][0],
    u = (t - rows[i][0]) / h
  return (
    rows[i][col] +
    (rows[i + 1][col] - rows[i][col]) * u * u * (3 - 2 * u) +
    h * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1))
  )
}
const rest = () => ({
  pitch: 0,
  nod: 0,
  gaze: 0,
  tilt: 0,
  armL: 0,
  armR: 0,
  legL: 0,
  legR: 0,
  openL: 0,
  openR: 0,
  tail: 0,
  flick: 0,
  ear: 0,
  flutter: 0,
  lift: 0,
  squash: 0,
  shortL: 0,
  shortR: 0,
  shift: 0,
})
export function rawPose(rows, time) {
  const p = rest()
  ;[
    'lift',
    'pitch',
    'nod',
    'armL',
    'armR',
    'legL',
    'legR',
    'tail',
    'ear',
  ].forEach((key, i) => (p[key] = curve(rows, time, i + 1)))
  return p
}
export function motionPose(action, clip, phase) {
  const u = clamp(phase),
    a = u * tau,
    p = rest(),
    { energy: e, weight: w, follow: f } = clip
  const rows = [[0, 0, 0, 0], ...clip.accents, [1, 0, 0, 0]]
  const gesture = (col) => curve(rows, u, col)
  const strength = 0.55 + 0.72 * e
  if (action === 'Walk' || action === 'Run') {
    const fast = action === 'Run',
      stride = (fast ? 40 : 23) * strength,
      s = sin(a)
    p.pitch = (fast ? 14 : 4) * strength - (fast ? 3 : 1.4) * cos(2 * a)
    p.legL = stride * s - p.pitch
    p.legR = -stride * s - p.pitch
    p.shortL = (fast ? 0.29 : 0.135) * Math.max(0, -cos(a)) ** 2
    p.shortR = (fast ? 0.29 : 0.135) * Math.max(0, cos(a)) ** 2
    p.squash = (0.018 + w * 0.045) * cos(a) ** 2
    p.lift = fast
      ? (0.035 + 0.073 * e) * Math.max(0, 1 - 2.85 * cos(a) ** 2) ** 2
      : 0
    p.armL = -(fast ? 51 : 19) * strength * sin(a - 0.11) - p.pitch * 0.7
    p.armR = (fast ? 51 : 19) * strength * sin(a - 0.11) - p.pitch * 0.7
    p.openL = p.openR = (fast ? 12 : 5) + 3 * s * s
    p.nod = -0.74 * p.pitch + 2 * sin(2 * a - 0.4)
    p.tilt = 2.5 * s
    p.tail = 23 * f * sin(a - 0.88)
    p.flick = f * (5 + 11 * sin(2 * a - 0.68))
    p.ear = f * 10 * sin(2 * a - 0.93)
    p.flutter = (fast ? 48 : 21) + 12 * f * cos(2 * a - 0.85)
  } else if (action === 'Idle') {
    p.pitch = 2.4 * strength * sin(a)
    p.nod = -p.pitch * 0.6 + 1.8 * cos(a - 0.4)
    p.tilt = 7 * strength * pulse(u, 0.17, 0.53, 0.89)
    p.armL = p.armR = 2.6 * strength * sin(a - 0.32)
    p.tail = 17 * f * sin(a - 0.8)
    p.ear = f * (4 * sin(a - 0.34) + 9 * pulse(u, 0.42, 0.48, 0.59))
    p.flutter = f * 8 * cos(a - 0.33)
    p.squash = 0.018 * (1 + sin(a)) * strength
  } else if (action === 'Jump') {
    const launch = 0.157 + 0.093 * w,
      land = 0.755 + 0.07 * (1 - w),
      v = clamp((u - launch) / (land - launch))
    const prep = pulse(u, 0, launch * 0.69, launch),
      air = 4 * v * (1 - v),
      tuck = air ** 2
    const impact = pulse(u, land, land + 0.056, 1),
      bend = prep + impact
    p.lift = clip.height * air
    p.pitch = strength * (17 * bend - 6 * sin(tau * v) * air)
    p.squash = (0.105 + 0.095 * w) * bend
    p.legL = -p.pitch - 38 * tuck
    p.legR = -p.pitch + 27 * tuck
    p.shortR = 0.19 * tuck
    p.shortL = 0.08 * tuck
    p.armL = strength * (33 * bend - 61 * air)
    p.armR = strength * (33 * bend - 42 * air)
    p.openL = p.openR = 31 * air
    p.nod = -0.5 * p.pitch - 10 * air * cos(Math.PI * v)
    p.flick = f * (18 * bend - 21 * air)
    p.ear = f * (19 * prep - 23 * air + 18 * pulse(u, land, land + 0.092, 1))
    p.flutter = 31 * f * pulse(u, launch, 0.61, 0.96)
  } else if (action === 'React') {
    const hit = pulse(u, 0, 0.17, 0.55),
      rebound = pulse(u, 0.35, 0.59, 0.88),
      after = pulse(u, 0.67, 0.83, 1)
    p.pitch = strength * (-20 * hit + 7 * rebound - 2 * after)
    p.nod = -9 * hit + 7 * rebound
    p.armL = -47 * hit + 9 * rebound
    p.armR = -55 * hit + 6 * rebound
    p.openL = p.openR = 18 * hit
    p.squash = (0.09 + 0.05 * w) * hit
    p.ear = f * (26 * pulse(u, 0.08, 0.26, 0.6) - 11 * pulse(u, 0.42, 0.65, 1))
    p.flick = -20 * f * hit
    p.tail = 21 * f * rebound
    p.flutter = 25 * f * pulse(u, 0.15, 0.33, 0.83)
  } else if (action === 'Wave') {
    const up = ramp(0.04, 0.28, u) * (1 - ramp(0.75, 0.99, u)),
      beat = sin(2 * tau * clamp((u - 0.26) / 0.51))
    p.openR = up * (96 + 17 * strength * beat)
    p.armR = -10 * up
    p.armL = 9 * up
    p.nod = 5 * beat * up
    p.tilt = 9 * up
    p.pitch = 4 * up
    p.squash = 0.035 * (1 + beat) * up
    p.tail = f * up * 27 * sin(a - 0.45)
    p.ear = f * up * (10 + 6 * beat)
    p.flutter = f * 11 * up
  } else if (action === 'Bow') {
    const bent = ramp(0.04, 0.32 + w * 0.09, u) * (1 - ramp(0.57, 0.99, u))
    p.pitch = (32 + 26 * e) * bent
    p.nod = 10 * ramp(0, 0.26, u) * (1 - ramp(0.6, 1, u))
    p.armL = p.armR = -(p.pitch * 0.8)
    p.openL = p.openR = 7 * bent
    p.squash = (0.04 + 0.05 * w) * bent
    p.flick = -11 * f * bent
    p.ear = 16 * f * pulse(u, 0.1, 0.47, 0.93)
    p.flutter = 18 * f * pulse(u, 0.1, 0.47, 0.96)
  }
  if (!['Walk', 'Run', 'Jump'].includes(action)) p.legL = p.legR = -p.pitch
  p.shift = 0.095 * sin(p.pitch * rad)
  p.gaze += gesture(1)
  p.nod += gesture(2)
  const spread = gesture(3)
  p.openL = Math.max(-6, p.openL + spread)
  p.openR =
    action === 'Wave'
      ? Math.min(115, Math.max(0, p.openR + spread * 0.18))
      : Math.max(-6, p.openR + spread)
  return p
}
// Foot mesh vertices projected to the local sagittal plane. Rotation is around local X.
// Compression of the single rigid leg substitutes for knees on this particular cast.
export function rig(root) {
  const j = {}
  root.traverse((o) => {
    if (o.isMesh) j[o.name] = o
  })
  const legs = ['L', 'R'].map((side) => {
    const mesh = j['Leg' + side],
      attr = mesh.geometry.attributes.position
    const pairs = new Map()
    for (let i = 0; i < attr.count; i++) {
      const y = attr.getY(i),
        z = attr.getZ(i)
      if (y < (pairs.get(z) ?? Infinity)) pairs.set(z, y)
    }
    return { side, mesh, points: Array.from(pairs) }
  })
  const y0 = j.Body.position.y,
    z0 = j.Body.position.z
  function apply(p, correct = true) {
    const b = p.pitch * rad
    j.Body.rotation.set(b, 0, 0)
    j.Head.rotation.set(p.nod * rad, p.gaze * rad, p.tilt * rad, 'YXZ')
    j.Body.position.set(0, y0 + p.lift, z0 + p.shift)
    j.Tail.rotation.set(p.flick * rad, p.tail * rad, 0)
    j.Ribbon.rotation.x = p.flutter * rad
    let bottom = Infinity
    for (const { side, mesh, points } of legs) {
      const k = side === 'L' ? -1 : 1,
        angle = p['leg' + side] * rad
      j['Arm' + side].rotation.set(
        p['arm' + side] * rad,
        0,
        k * p['open' + side] * rad,
        'ZXY',
      )
      j['Ear' + side].rotation.z = k * p.ear * rad
      mesh.rotation.x = angle
      mesh.scale.y = 1 - p.squash - p['short' + side]
      if (correct) {
        const cy = cos(b + angle) * mesh.scale.y,
          sz = sin(b + angle),
          hip = y0 + mesh.position.y * cos(b)
        for (const [z, y] of points)
          bottom = Math.min(bottom, hip + y * cy - z * sz)
      }
    }
    if (correct) j.Body.position.y -= bottom
  }
  return { j, apply }
}
export function playerRig(root, set = {}) {
  const bound = rig(root)
  let current,
    previous,
    last,
    time = 0,
    fade = 0
  function play(name, dt, repeat = looping(name), options = {}) {
    if (!actions.includes(name)) name = 'Idle'
    const clip = set[name] || standard(name)
    if (name !== current || options.restart) {
      previous = last
      current = name
      time = 0
      fade = 0
    }
    time += Math.max(0, dt)
    fade += dt
    const phase =
      options.phase ??
      (repeat ? (time / clip.seconds) % 1 : Math.min(1, time / clip.seconds))
    const p = motionPose(name, clip, phase)
    if (options.externalLift) p.lift = 0
    if (previous && fade < 0.11) {
      const f = ramp(0, 0.11, fade)
      for (const key in p) p[key] = previous[key] + f * (p[key] - previous[key])
    }
    bound.apply(p)
    last = p
  }
  return { play }
}
