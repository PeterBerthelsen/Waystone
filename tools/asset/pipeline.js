import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import validator from 'gltf-validator'
import { NodeIO } from '@gltf-transform/core'
import { dedup, prune, resample } from '@gltf-transform/functions'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Box3, AnimationMixer } from 'three'
import assert from 'node:assert/strict'
const catalog = JSON.parse(fs.readFileSync('content/assets.json'))
const root = process.cwd()
const io = new NodeIO()
export async function inspect(file, spec) {
  const bytes = fs.readFileSync(file)
  assert(bytes.byteLength <= spec.bytes, file + ' exceeds budget')
  const json = JSON.parse(
    bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)),
  )
  assert(
    !json.buffers.some((b) => b.uri) && !json.images?.some((i) => i.uri),
    'Only embedded resources',
  )
  const report = await validator.validateBytes(bytes)
  assert.equal(
    report.issues.numErrors,
    0,
    JSON.stringify(report.issues.messages.slice(0, 3)),
  )
  const { scene, animations } = await new GLTFLoader().parseAsync(
    Uint8Array.from(bytes).buffer,
    '',
  )
  const bbox = new Box3().setFromObject(scene)
  let triangles = 0,
    skins = 0
  scene.traverse((m) => {
    if (m.isMesh) {
      triangles +=
        (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3
      if (m.isSkinnedMesh) skins++
    }
  })
  assert(
    triangles > 0 && triangles <= spec.triangles,
    'Exceeded triangle budget',
  )
  assert(Math.abs(bbox.min.y) <= spec.floor, 'Floor contact')
  assert(
    bbox.max.y >= spec.height[0] && bbox.max.y <= spec.height[1],
    'Unexpected height',
  )
  assert((json.materials?.length || 0) <= spec.materials, 'Too many materials')
  for (const name of spec.required)
    assert(scene.getObjectByName(name), 'Missing ' + name)
  if (spec.type === 'skinned') {
    assert(skins > 0)
    for (const name of spec.clips) {
      const clip = animations.find((c) => c.name === name)
      assert(clip?.duration > 0, 'Missing animation ' + name)
      const mixer = new AnimationMixer(scene)
      mixer.clipAction(clip).play()
      for (let i = 0; i < 12; i++) {
        mixer.setTime((clip.duration * i) / 12)
        scene.updateMatrixWorld(true)
        const box = new Box3().setFromObject(scene, true)
        assert(
          Number.isFinite(box.max.y) && box.min.y > -0.5 && box.max.y < 4,
          'Invalid pose in ' + name,
        )
      }
      mixer.stopAllAction()
      mixer.uncacheRoot(scene)
    }
  }
  return {
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
    triangles,
    skins,
    clips: animations.map((a) => a.name),
    lengths: Object.fromEntries(animations.map((a) => [a.name, a.duration])),
    joints:
      json.skins
        ?.flatMap((sk) => sk.joints.map((i) => json.nodes[i].name))
        .sort() || [],
    primitives: json.meshes.reduce((sum, m) => sum + m.primitives.length, 0),
    height: bbox.max.y,
    warnings: report.issues.numWarnings,
  }
}
export async function run(mode = 'audit') {
  const build = ['rebuild', 'edits'].includes(mode),
    dir = build ? fs.mkdtempSync(path.join(root, '.asset-')) : root
  try {
    if (build) {
      fs.mkdirSync(path.join(dir, 'assets'))
      fs.cpSync('blender', path.join(dir, 'blender'), { recursive: true })
      const blender = (...args) =>
        execFileSync(
          process.env.BLENDER || 'blender',
          ['--background', '--factory-startup', ...args],
          { cwd: dir, stdio: 'inherit' },
        )
      if (mode === 'edits') {
        blender(
          'blender/Cast.blend',
          '--python-exit-code',
          '1',
          '--python',
          'blender/export.py',
        )
        blender(
          'blender/Bramble.blend',
          '--python-exit-code',
          '1',
          '--python',
          'blender/export-stag.py',
        )
        blender(
          'blender/Workshop.blend',
          '--python-exit-code',
          '1',
          '--python',
          'blender/export-workshop.py',
        )
      } else {
        for (const file of ['build', 'stag', 'workshop'])
          blender(
            '--python-exit-code',
            '1',
            '--python',
            'blender/' + file + '.py',
          )
      }
      execFileSync(process.execPath, [path.resolve('tools/audit.js')], {
        cwd: dir,
        stdio: 'inherit',
      })
    }
    const stats = {}
    for (const a of catalog.items) {
      assert(
        fs.existsSync(path.join(dir, a.source)),
        a.id + ' missing source ' + a.source,
      )
      assert(a.rights === 'original' && a.source, 'Art needs provenance')
      const file = path.join(dir, 'assets', a.id + '.glb'),
        spec = catalog.profiles[a.profile]
      stats[a.id] = await inspect(file, spec)
      if (mode === 'optimize') {
        const doc = await io.read(file)
        await doc.transform(dedup(), resample(), prune())
        fs.mkdirSync('dist/compact', { recursive: true })
        const out = 'dist/compact/' + a.id + '.glb'
        await io.write(out, doc)
        const after = await inspect(out, spec)
        const before = stats[a.id]
        assert.deepEqual(
          after.joints,
          before.joints,
          a.id + ' skeleton changed',
        )
        for (const clip of before.clips)
          assert(
            Math.abs(before.lengths[clip] - after.lengths[clip]) < 0.05,
            a.id + ' lost or shortened ' + clip,
          )
        stats[a.id].optimized = after
      }
    }
    console.table(
      Object.entries(stats).map(([id, v]) => ({
        id,
        triangles: v.triangles,
        bytes: v.bytes,
        compact: v.optimized?.bytes,
        clips: v.clips.length,
        warnings: v.warnings,
      })),
    )
    if (build) {
      const backup = '.local/backups/' + Date.now()
      fs.mkdirSync(backup, { recursive: true })
      fs.cpSync('assets', backup + '/assets', { recursive: true })
      fs.cpSync('blender', backup + '/blender', { recursive: true })
      try {
        for (const a of catalog.items)
          fs.copyFileSync(
            dir + '/assets/' + a.id + '.glb',
            'assets/' + a.id + '.glb',
          )
        if (mode === 'rebuild')
          for (const b of ['Cast', 'Bramble', 'Workshop'])
            fs.copyFileSync(
              dir + '/blender/' + b + '.blend',
              'blender/' + b + '.blend',
            )
      } catch (e) {
        fs.cpSync(backup + '/assets', 'assets', { recursive: true })
        fs.cpSync(backup + '/blender', 'blender', { recursive: true })
        throw e
      }
    }
    fs.mkdirSync('dist', { recursive: true })
    fs.writeFileSync('dist/asset-report.json', JSON.stringify(stats, null, 2))
  } finally {
    if (build) fs.rmSync(dir, { recursive: true, force: true })
  }
}
if (process.argv[1] === fileURLToPath(import.meta.url))
  await run(process.argv[2])
