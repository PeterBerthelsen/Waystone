import { NodeIO } from '@gltf-transform/core'
import { dedup, resample, prune } from '@gltf-transform/functions'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer, Vector3, Box3 } from 'three'
import validator from 'gltf-validator'
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const dir = resolve(process.argv[2]),
  plan = JSON.parse(readFileSync(process.argv[3]))
const io = new NodeIO()
const table = {}
for (const entry of [...plan.cast, ...plan.prop]) {
  const id = entry.species || entry.mesh
  const file = dir + '/' + id + '.glb'
  const doc = await io.read(file)
  const root = doc.getRoot()
  for (const a of root.listAnimations())
    if (!a.getName().startsWith(id + '_')) a.dispose()
  for (const node of root.listNodes()) {
    if (!node.getSkin()) continue
    const p = node.getParentNode()
    if (p) {
      assert.deepEqual(p.getTranslation(), [0, 0, 0])
      assert.deepEqual(p.getRotation(), [0, 0, 0, 1])
      assert.deepEqual(p.getScale(), [1, 1, 1])
      p.removeChild(node)
      root.listScenes()[0].addChild(node)
    }
  }
  await doc.transform(dedup(), resample(), prune())
  const data = await io.writeBinary(doc)
  const { issues } = await validator.validateBytes(data)
  assert.equal(
    issues.numErrors + issues.numWarnings,
    0,
    JSON.stringify(issues.messages.slice(0, 2)),
  )
  const { scene, animations } = await new GLTFLoader().parseAsync(
    Uint8Array.from(data).buffer,
    '',
  )
  let triangles = 0,
    joints = {}
  scene.traverse((x) => {
    if (x.isMesh) {
      triangles += x.geometry.index.count / 3
      assert(x.geometry.attributes.position.array.every(Number.isFinite))
    }
    if (x.isBone) joints[x.name] = x
  })
  const span = new Box3()
    .setFromObject(scene, true)
    .getSize(new Vector3())
    .toArray()
  assert(span.every((x) => x > 0 && x < 6))
  const audit = (table[id] = {
    triangles,
    span,
    bytes: data.length,
    bones: Object.keys(joints).length,
    clips: {},
  })
  if (entry.species) {
    assert.equal(animations.length, 6)
    assert.equal(audit.bones, 14)
    for (const a of animations) {
      const name = a.name.slice(id.length + 1)
      const d = plan.gait.find((d) => d.cycle[0] === name)
      assert(d || name === 'idle')
      const frames = d?.frames || 48,
        stride = (d?.cycle[1] || 0) / 100
      assert(Math.abs(a.duration - frames / 24) < 0.001)
      for (const t of a.tracks) {
        const n = t.getValueSize()
        assert(t.values.every(Number.isFinite))
        for (let i = 0; i < n; i++)
          assert(
            Math.abs(t.values[i] - t.values[t.values.length - n + i]) < 0.0002,
            'Open loop ' + a.name,
          )
      }
      const mixer = new AnimationMixer(scene)
      mixer.clipAction(a).play()
      let slide = 0,
        clearance = 0,
        min = 999,
        planted = 0
      const last = {}
      for (let f = 0; f < frames; f++) {
        mixer.setTime(f / 24)
        for (const side of ['L', 'R']) {
          const pos = joints['Foot' + side].getWorldPosition(new Vector3())
          const y = pos.y - 0.083
          min = Math.min(min, y)
          clearance = Math.max(clearance, y)
          const duty = {
            walk: 0.61,
            run: 0.37,
            hop: 0.48,
            sneak: 0.68,
            march: 0.57,
            idle: 1,
          }[name]
          const phase =
            (f / frames + (side === 'R' && name !== 'hop' ? 0.5 : 0)) % 1
          if (phase <= duty) {
            assert(
              Math.abs(y) < 0.001,
              'Lost ground contact ' + id + ' ' + name,
            )
            const z = pos.z + (stride * f) / frames
            if (last[side] !== undefined) {
              slide = Math.max(slide, Math.abs(z - last[side]))
              planted++
            }
            last[side] = z
          } else delete last[side]
        }
      }
      mixer.stopAllAction()
      audit.clips[name] = {
        frames,
        slideMM: +(slide * 1000).toFixed(3),
        clearanceCM: +(clearance * 100).toFixed(2),
        minHeightMM: +(min * 1000).toFixed(3),
        planted,
      }
    }
  }
  writeFileSync(file, data)
  console.log(
    id,
    triangles,
    Math.max(0, ...Object.values(audit.clips).map((c) => c.slideMM)),
  )
}
writeFileSync(dir + '/measurements.json', JSON.stringify(table, null, 2) + '\n')
