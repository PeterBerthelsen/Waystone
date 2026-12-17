import { Vector3 } from 'three'
// The Blender rig has local +Y up and its hinge axes along X. Z is forward.
export function hinge(drop, forward, upper, lower, sign) {
  const reach = Math.min(
    upper + lower - 0.000001,
    Math.max(Math.abs(upper - lower) + 0.000001, Math.hypot(drop, forward)),
  )
  const knee =
    sign *
    Math.acos(
      Math.min(
        1,
        Math.max(
          -1,
          (reach * reach - upper * upper - lower * lower) / (2 * upper * lower),
        ),
      ),
    )
  return {
    hip:
      Math.atan2(-forward, drop) -
      Math.atan2(lower * Math.sin(knee), upper + lower * Math.cos(knee)),
    knee,
  }
}
// Sample after animation, preserving the authored forward reach and lift during swing.
export function groundLegs(root, joints, sample) {
  const scale = root.scale.y,
    original = root.position.y
  const feet = ['FrontL', 'FrontR', 'BackL', 'BackR'].map((key) => {
    const upper = joints[key],
      lower = joints['Knee' + key]
    const hip = upper.getWorldPosition(new Vector3()),
      toe = lower.localToWorld(new Vector3(0, -0.31, 0.018))
    const u = lower.position.length(),
      v = 0.31
    const forward =
      -u * Math.sin(upper.rotation.x) -
      v * Math.sin(upper.rotation.x + lower.rotation.x)
    const ground = sample(toe.x, toe.z)
    const lift = Math.max(0, (toe.y - root.position.y) / scale - 0.027)
    const drop = (hip.y - ground) / scale - lift
    const limit = Math.sqrt(Math.max(0.01, (u + v) ** 2 - forward ** 2))
    return {
      hipAngle: upper.rotation.x,
      kneeAngle: lower.rotation.x,
      upper,
      lower,
      drop,
      forward,
      u,
      v,
      limit,
      sign: key.startsWith('Front') ? 1 : -1,
    }
  })
  const dip = Math.min(
    0.135,
    Math.max(0.012, ...feet.map((f) => f.drop - f.limit + 0.006)),
  )
  root.position.y -= dip * scale
  for (const f of feet) {
    const r = hinge(f.drop - dip, f.forward, f.u, f.v, f.sign)
    f.upper.rotation.x = r.hip
    f.lower.rotation.x = r.knee
  }
  root.updateMatrixWorld(true)
  // Three can skip writes to unchanged animation tracks, so restore the authored pose before mixing again.
  return () => {
    root.position.y = original
    for (const f of feet) {
      f.upper.rotation.x = f.hipAngle
      f.lower.rotation.x = f.kneeAngle
    }
  }
}
