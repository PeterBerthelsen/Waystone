import { readFileSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3 } from 'three'
import { choices } from '../engine/blueprint.js'
import assert from 'node:assert/strict'
for (const id of choices.hero) {
  const bytes = readFileSync('assets/' + id + '.glb')
  const json = JSON.parse(
    bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
  )
  assert(
    !json.images && json.buffers.every((b) => !b.uri),
    'Keep models self-contained',
  )
  const { scene } = await new GLTFLoader().parseAsync(
    Uint8Array.from(bytes).buffer,
    '',
  )
  const box = new Box3().setFromObject(scene)
  assert(
    Math.abs(box.min.y) < 0.02 && box.max.y > 1.5 && box.max.y < 2.5,
    'Check ground contact and height',
  )
  let count = 0
  for (const joint of [
    'Body',
    'Head',
    'ArmL',
    'ArmR',
    'LegL',
    'LegR',
    'EarL',
    'EarR',
    'Tail',
    'Collar',
    'Ribbon',
  ]) {
    const m = scene.getObjectByName(joint)
    assert(
      m?.isMesh && m.geometry.attributes.color,
      id + ' missing ' + joint + ' mesh or pigment',
    )
    if (joint !== 'Body')
      assert.equal(m.parent.name, joint.startsWith('Ear') ? 'Head' : 'Body')
    if (['Ribbon', 'Collar'].includes(joint))
      assert.equal(m.material.name, 'Scarf')
    count +=
      (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3
  }
  assert(count < 15000 && bytes.length < 750000)
  console.log(
    id,
    count,
    'triangles,',
    box.max.y.toFixed(2),
    'm,',
    bytes.length,
    'bytes',
  )
}
