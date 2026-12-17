import { NodeIO } from '@gltf-transform/core'
import validator from 'gltf-validator'
import { rig, motionPose } from '../render/movement.js'
import { checkSet, rigid } from '../core/motion.js'
import { character } from './measure-motion.js'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// Bake a new copy. Source meshes, materials, rest transforms and authored files remain untouched.
export async function bake(id, set) {
  if (!rigid.includes(id)) throw Error('Choose fox, hare or panda.')
  checkSet(set)
  const io = new NodeIO(),
    doc = await io.read('assets/' + id + '.glb')
  const root = await character(id),
    { apply, j } = rig(root),
    buffer = doc.getRoot().listBuffers()[0]
  const nodes = Object.fromEntries(
    doc
      .getRoot()
      .listNodes()
      .map((node) => [node.getName(), node]),
  )
  const accessor = (array, size) =>
    doc
      .createAccessor()
      .setType(size)
      .setArray(new Float32Array(array))
      .setBuffer(buffer)
  for (const [name, clip] of Object.entries(set)) {
    const animation = doc.createAnimation(name),
      n = Math.ceil(clip.seconds * 60)
    const times = accessor(
      Array.from({ length: n + 1 }, (_, i) => (i * clip.seconds) / n),
      'SCALAR',
    )
    const tracks = []
    for (const key of [
      'Body',
      'ArmL',
      'ArmR',
      'LegL',
      'LegR',
      'Head',
      'EarL',
      'EarR',
      'Tail',
      'Ribbon',
    ]) {
      if (!j[key] || !nodes[key]) throw Error('Missing motion pivot ' + key)
      tracks.push([key, 'rotation', 'quaternion', []])
      if (key === 'Body') tracks.push([key, 'translation', 'position', []])
      if (key.startsWith('Leg')) tracks.push([key, 'scale', 'scale', []])
    }
    for (let k = 0; k <= n; k++) {
      apply(motionPose(name, clip, k / n))
      for (const [key, , field, values] of tracks)
        values.push(...j[key][field].toArray())
    }
    for (const [key, path, , values] of tracks) {
      const output = accessor(values, path === 'rotation' ? 'VEC4' : 'VEC3')
      const sampler = doc
        .createAnimationSampler()
        .setInterpolation('LINEAR')
        .setInput(times)
        .setOutput(output)
      const channel = doc
        .createAnimationChannel()
        .setTargetNode(nodes[key])
        .setTargetPath(path)
        .setSampler(sampler)
      animation.addSampler(sampler).addChannel(channel)
    }
  }
  const data = await io.writeBinary(doc)
  const report = await validator.validateBytes(data)
  if (report.issues.numErrors)
    throw Error(
      'Invalid GLB. ' + JSON.stringify(report.issues.messages.slice(0, 3)),
    )
  return data
}
if (process.argv[1]?.endsWith('/bake.js')) {
  const source = JSON.parse(
    readFileSync(process.argv[2] || 'content/motion/fox.json'),
  )
  const folder = process.argv[3] || 'dist/motion'
  mkdirSync(folder, { recursive: true })
  for (const id of rigid) {
    const data = await bake(id, source.motion || source)
    writeFileSync(join(folder, id + '.glb'), data)
    console.log(id, data.length, 'bytes')
  }
}
