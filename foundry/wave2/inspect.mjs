import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer, Box3, Vector3 } from 'three'
import assert from 'node:assert/strict'
export async function inspect(bytes, plan) {
  const { scene, animations } = await new GLTFLoader().parseAsync(
    Uint8Array.from(bytes).buffer,
    '',
  )
  assert.equal(animations.length, 1)
  const anim = animations[0]
  const mixer = new AnimationMixer(scene)
  mixer.clipAction(anim).play()
  const bones = {},
    skins = []
  let vertices = 0
  scene.traverse((o) => {
    if (o.isBone) bones[o.name] = o
    if (o.isSkinnedMesh) {
      const g = o.geometry
      assert(g.getAttribute('skinIndex') && g.getAttribute('skinWeight'))
      for (const attr of ['position', 'normal', 'skinWeight'])
        assert(g.getAttribute(attr).array.every(Number.isFinite))
      const weights = g.getAttribute('skinWeight')
      for (let v = 0; v < weights.count; v++)
        assert(
          Math.abs(
            weights.getX(v) +
              weights.getY(v) +
              weights.getZ(v) +
              weights.getW(v) -
              1,
          ) < 1e-5,
        )
      vertices += g.attributes.position.count
      skins.push(o)
    }
  })
  assert(skins.length > 0)
  for (const k of ['Body', 'WingL', 'WingR', 'Head']) assert(bones[k])
  assert(
    Math.abs(anim.duration - plan.rig.frames / 24) < 0.001,
    'Timing mismatch ' + anim.duration,
  )
  for (const track of anim.tracks) {
    const n = track.getValueSize()
    assert(track.values.every(Number.isFinite))
    for (let i = 0; i < n; i++)
      assert(
        Math.abs(track.values[i] - track.values[track.values.length - n + i]) <
          0.0001,
        'Open seam',
      )
  }
  const bounds = new Box3(),
    angles = []
  for (let frame = 0; frame < plan.rig.frames; frame++) {
    mixer.setTime(frame / 24)
    scene.updateMatrixWorld(true)
    for (const o of skins) {
      o.skeleton.update()
      o.computeBoundingBox()
      bounds.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld))
    }
    if (frame % (plan.rig.frames / 4) === 0) {
      const k = angles.length
      function delta(name) {
        const q = bones[name].quaternion
        if (!k) bones[name].userData.start = q.clone()
        return (q.angleTo(bones[name].userData.start) * 180) / Math.PI
      }
      const left = delta('WingL'),
        right = delta('WingR'),
        head = delta('Head')
      assert(
        Math.abs(left - right) < 0.05 &&
          Math.abs(left - plan.rig.wing[k]) < 0.05 &&
          Math.abs(head - Math.abs(plan.rig.head[k])) < 0.05,
        'Pose mismatch',
      )
      angles.push({ frame, left, right, head })
    }
  }
  const span = bounds.getSize(new Vector3()).toArray()
  assert(span.every((x) => x > 0 && x < 4))
  return {
    bones: Object.keys(bones),
    vertices,
    skins: skins.length,
    span,
    angles,
    seconds: anim.duration,
  }
}
