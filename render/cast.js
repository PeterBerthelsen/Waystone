import { playerRig } from './movement.js'
import { rigid, actions as castActions } from '../core/motion.js'
import { groundLegs } from './ground.js'
import { AnimationMixer, LoopOnce, LoopRepeat } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import rabbit from '../foundry/wave3/release/assets/rabbit.glb'
import raccoon from '../foundry/wave3/release/assets/raccoon.glb'
import lynx from '../foundry/wave3/release/assets/lynx.glb'
import mouse from '../foundry/wave3/release/assets/mouse.glb'
import bear from '../foundry/wave3/release/assets/bear.glb'
import owl from '../assets/owl.glb'
import bramble from '../assets/bramble.glb'
import fox from '../assets/fox.glb'
import hare from '../assets/hare.glb'
import panda from '../assets/panda.glb'
import courier from '../assets/courier.glb'
import gull from '../assets/gull.glb'
import moon_gate from '../assets/moon_gate.glb'
export const cast = {
  rabbit,
  raccoon,
  lynx,
  mouse,
  bear,
  owl,
  fox,
  hare,
  panda,
  bramble,
  courier,
  gull,
  moon_gate,
}
// A standalone compiled atlas can supply a skinned traveling companion for the hero slot.
let companion
export function setCompanion(bytes) {
  companion = bytes
}
export async function loadActor(id, motion = {}) {
  const guest = companion && id === 'fox'
  const { scene: root, animations } = await new GLTFLoader().parseAsync(
    (guest ? companion : cast[id]).slice().buffer,
    '',
  )
  const mixer = new AnimationMixer(root)
  const actions = Object.fromEntries(
    animations.map((c) => [c.name, mixer.clipAction(c)]),
  )
  const joints = {}
  root.traverse((m) => {
    joints[m.name] = m
    if (m.material?.name === 'Scarf') m.material.color.set(0xffaf35)
  })
  const animator = !guest && rigid.includes(id) ? playerRig(root, motion) : null
  let releaseFeet
  let active,
    time = 0
  function pose(name, dt, repeat = true, options = {}) {
    if (animator) return animator.play(name, dt, repeat, options)
    if (guest || ['rabbit', 'raccoon', 'lynx', 'mouse', 'bear'].includes(id)) {
      const clip =
        {
          Run: 'run',
          Walk: 'walk',
          Jump: 'hop',
          React: 'sneak',
          Wave: 'march',
          Bow: 'march',
        }[name] || 'idle'
      name =
        animations.find((c) => c.name.endsWith('_' + clip))?.name ||
        animations[0].name
    }
    if (id === 'owl') name = animations[0].name
    if (!actions[name] && id === 'bramble') name = 'Idle'
    releaseFeet?.()
    releaseFeet = null
    if (actions[name]) {
      const a = actions[name]
      if (active !== a) {
        a.reset().play()
        if (active) a.crossFadeFrom(active, 0.12, false)
        active = a
      }
      a.setLoop(repeat ? LoopRepeat : LoopOnce, repeat ? Infinity : 1)
      a.clampWhenFinished = true
      mixer.update(dt)
    } else {
      time += dt
      if (id === 'courier') {
        joints.Axle.rotation.z += dt * (name === 'Idle' ? 1 : 22)
        return
      }
      if (id === 'gull') {
        joints.Pilot.rotation.z =
          name === 'Idle' ? 0 : 0.18 * Math.sin(time * 4)
        return
      }
      if (id === 'moon_gate') {
        joints.DoorSocket.scale.y = name === 'Open' ? 0.055 : 1
        return
      }
    }
  }
  return {
    root,
    pose,
    ground:
      id === 'bramble'
        ? (sample) => {
            releaseFeet = groundLegs(root, joints, sample)
          }
        : null,
    clips: animations.length
      ? animations.map((c) => c.name)
      : id === 'courier'
        ? ['Idle', 'Fly']
        : id === 'gull'
          ? ['Idle', 'Turn']
          : id === 'moon_gate'
            ? ['Idle', 'Open']
            : castActions,
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(root)
      root.traverse((m) => {
        m.geometry?.dispose()
        m.material?.dispose()
        m.skeleton?.dispose()
      })
    },
  }
}
