import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  actions,
  checkClip,
  checkSet,
  rigid,
  standard,
  looping,
} from '../core/motion.js'
import { motionPose, playerRig, rig } from '../render/movement.js'
import { measure } from '../render/measure.js'
import { character, readFrames } from '../tools/measure-motion.js'
import { directMotion, requestedMotion } from '../tools/motion-author.js'
import { bake } from '../tools/bake.js'
import { createContent } from '../tools/author.js'
import { template } from '../core/catalog.js'
import { validate } from '../core/contract.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { AnimationMixer, LoopOnce } from 'three'
const data = JSON.parse(readFileSync('content/motion/study.json'))
const set = JSON.parse(readFileSync('content/motion/fox.json'))
test('Every recorded comparison can be reproduced on the actual fox mesh', async () => {
  assert.equal(data.length, 14)
  for (const row of data) {
    const { action, frames, clip, duration, raw, guided } = row
    checkClip(action, clip)
    assert.deepEqual(readFrames(JSON.stringify({ frames }), duration), frames)
    assert.deepEqual(
      measure(await character('fox'), action, duration, frames, false),
      raw,
    )
    assert.deepEqual(
      measure(await character('fox'), action, duration, clip, true),
      guided,
    )
    assert.equal(guided.penetrationCm, 0)
    if (action === 'Jump') assert.ok(Math.abs(guided.peakFootCm - 55) < 0.1)
    if (action === 'Wave') assert.ok(guided.handAboveShoulderPct > 50)
  }
  assert.equal(data.filter((r) => r.raw.penetrationCm > 1).length, 10)
})
test('Three casts, seven actions, extreme settings, continuous loop and transition safety', async () => {
  for (const id of rigid) {
    const root = await character(id)
    const player = playerRig(root, set)
    for (const name of actions) {
      for (const x of [0, 1]) {
        const c = {
          ...standard(name),
          weight: x,
          energy: x,
          follow: x,
          accents: [
            [0.25, 38, 18, -10],
            [0.5, -38, -18, 28],
          ],
        }
        const m = measure(await character(id), name, c.seconds, c, true)
        assert.ok(m.penetrationCm < 0.01)
        if (m.unsupportedPct !== undefined) assert.equal(m.unsupportedPct, 0)
        const start = motionPose(name, c, 0),
          end = motionPose(name, c, 1)
        for (const k in start)
          assert.ok(Math.abs(start[k] - end[k]) < 1e-7, name + ' ' + k)
      }
      for (let i = 0; i < 30; i++) player.play(name, 1 / 60, looping(name))
      root.updateMatrixWorld(true)
      root.traverse((o) =>
        assert.ok(o.matrixWorld.elements.every(Number.isFinite)),
      )
    }
  }
})
test('Bounded motion edits and retries. No arbitrary pivots, scripts or numeric overflow', async () => {
  assert.throws(() => checkSet({ Swim: standard('Walk') }))
  assert.throws(() => checkClip('Jump', { ...set.Jump, height: Infinity }))
  assert.throws(() => checkClip('Idle', { ...set.Idle, script: 'hello' }))
  assert.throws(() =>
    checkClip('Run', {
      ...set.Run,
      accents: [
        [0.8, 0, 0, 0],
        [0.2, 0, 0, 0],
      ],
    }),
  )
  assert.throws(() =>
    checkClip('Wave', { ...set.Wave, accents: [[0.25, 80, 0, 0]] }),
  )
  assert.throws(() => readFrames('{"frames":[]}', 2))
  let calls = 0
  const { clip } = await directMotion(
    { action: 'Jump', duration: 1, prompt: 'A little hop' },
    async () =>
      ++calls === 1 ? '{}' : JSON.stringify({ ...set.Jump, seconds: 3 }),
  )
  assert.equal(calls, 2)
  assert.equal(clip.seconds, 1)
  assert.throws(() => validate({ ...template('platform'), motion: set }))
  assert.deepEqual(requestedMotion('Use a happy idle animation and fast run'), [
    'Idle',
    'Run',
  ])
  const g = await createContent(
    '3D precision platformer with a fox and a joyful wave animation',
    null,
    async ([first]) =>
      JSON.stringify(
        first.content.startsWith('Direct one')
          ? set.Wave
          : first.content.startsWith('Write short')
            ? {
                levels: ['A', 'B', 'C'].map((name) => ({
                  name,
                  brief: 'Rain.',
                })),
              }
            : template('platform'),
      ),
  )
  assert.deepEqual(g.motion, { Wave: set.Wave })
  assert.equal(g.avatar, 'fox')
})
test('Baked GLBs survive interchange with all animated nodes and sampled transformations intact', async () => {
  for (const id of rigid) {
    const binary = await bake(id, set)
    const { scene, animations } = await new GLTFLoader().parseAsync(
      Uint8Array.from(binary).buffer,
      '',
    )
    assert.deepEqual(
      animations.map((c) => c.name),
      actions,
    )
    const ref = rig(await character(id))
    const mixer = new AnimationMixer(scene)
    for (const clip of animations) {
      const spec = set[clip.name]
      assert.ok(Math.abs(spec.seconds - clip.duration) < 0.0001)
      const play = mixer.clipAction(clip).setLoop(LoopOnce, 1).play()
      play.clampWhenFinished = true
      for (const f of [0, 0.17, 0.31, 0.5, 0.73, 0.89]) {
        const count = Math.ceil(spec.seconds * 60),
          phase = Math.round(f * count) / count
        mixer.setTime(phase * spec.seconds)
        ref.apply(motionPose(clip.name, spec, phase))
        for (const [name, expected] of Object.entries(ref.j)) {
          const node = scene.getObjectByName(name)
          assert.ok(node.position.distanceTo(expected.position) < 0.0001)
          assert.ok(node.scale.distanceTo(expected.scale) < 0.0001)
          assert.ok(node.quaternion.angleTo(expected.quaternion) < 0.002)
        }
      }
      play.stop()
    }
  }
})

test('Recorded feedback trials are reproducible and flag instruction drift', async () => {
  const results = JSON.parse(readFileSync('content/motion/feedback.json'))
  assert.equal(results.length, data.length)
  for (const retry of results) {
    const original = data.find(
      (r) => r.trial === retry.trial && r.action === retry.action,
    )
    if (!retry.frames) {
      assert.ok(retry.error)
      continue
    }
    assert.deepEqual(
      measure(
        await character('fox'),
        retry.action,
        original.duration,
        retry.frames,
        false,
      ),
      retry.stats,
    )
    assert.equal(
      retry.onlyLift,
      retry.frames.length === original.frames.length &&
        retry.frames.every((r, i) =>
          r.every((n, j) => j === 1 || n === original.frames[i][j]),
        ),
    )
  }
})
