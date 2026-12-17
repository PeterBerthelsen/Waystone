import { rig, rawPose, motionPose } from './movement.js'
import { Vector3 } from 'three'
const round = (v) => (Object.is(+v.toFixed(3), -0) ? 0 : +v.toFixed(3))
// Independent world-space vertex scan. Never read back the contact solver's requested height.
function sole(node) {
  const points = node.geometry.attributes.position,
    m = node.matrixWorld.elements
  let low = Infinity
  for (let i = 0; i < points.count; i++)
    low = Math.min(
      low,
      m[1] * points.getX(i) +
        m[5] * points.getY(i) +
        m[9] * points.getZ(i) +
        m[13],
    )
  return low
}
export function measure(root, action, duration, data, assisted) {
  const { j, apply } = rig(root)
  const samples = [],
    count = Math.ceil(duration * 120)
  for (let k = 0; k <= count; k++) {
    const phase = k / count,
      p = assisted
        ? motionPose(action, data, phase)
        : rawPose(data, duration * phase)
    apply(p, assisted)
    root.updateMatrixWorld(true)
    const foot = Math.min(sole(j.LegL), sole(j.LegR))
    const wrist = j.ArmR.localToWorld(new Vector3(0.09, -0.36, 0.015))
    const shoulder = j.ArmR.getWorldPosition(new Vector3())
    samples.push({ foot, p, hand: wrist.y - shoulder.y })
  }
  const max = (fn) => Math.max(...samples.map(fn))
  const percent = (fn) =>
    round((samples.filter(fn).length / samples.length) * 100)
  const floats = action !== 'Jump' && action !== 'Run'
  const result = {
    samples: samples.length,
    penetrationCm: round(
      Math.max(
        0,
        max((s) => -s.foot),
      ) * 100,
    ),
    belowFloorPct: percent((s) => s.foot < -0.01),
    ...(floats ? { unsupportedPct: percent((s) => s.foot > 0.02) } : {}),
    peakFootCm: round(max((s) => s.foot) * 100),
    ...(action === 'Wave'
      ? { handAboveShoulderPct: percent((s) => s.hand > 0) }
      : {}),
    ...(action === 'Bow' ? { maxBowDeg: round(max((s) => s.p.pitch)) } : {}),
    ...(action === 'Walk' || action === 'Run'
      ? {
          opposedPct: percent(
            ({ p }) => (p.legL - p.legR) * (p.armL - p.armR) < 0,
          ),
          legReversals: samples
            .map(({ p }) => p.legL - p.legR)
            .filter((x) => Math.abs(x) > 2)
            .reduce(
              (s, v) => ({
                prev: v,
                count: s.count + (s.prev * v < 0 ? 1 : 0),
              }),
              { prev: 0, count: 0 },
            ).count,
        }
      : {}),
    contact: samples.map((s) => round(s.foot * 100)),
  }
  return result
}
