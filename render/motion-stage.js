import * as T from 'three'
import { loadActor } from './cast.js'
import { measure } from './measure.js'
import { rig, motionPose, rawPose } from './movement.js'

// A single WebGL context draws both cameras with identical light, framing and phase.
export async function stage(canvas, avatar) {
  const actors = await Promise.all([loadActor(avatar), loadActor(avatar)])
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 60)
  const key = new T.DirectionalLight(0xffeee3, 2.15),
    rim = new T.DirectionalLight(0xffefce, 2.2)
  key.position.set(4, 7, 5)
  rim.position.set(-4, 4, -4)
  key.castShadow = true
  Object.assign(key.shadow.camera, {
    left: -2,
    right: 2,
    bottom: -2,
    top: 2,
    near: 0.3,
    far: 16,
  })
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.01
  key.shadow.bias = -0.0003
  key.shadow.radius = 3
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  scene.add(key, rim, new T.HemisphereLight(0xe3f4ff, 0xffdec8, 1.55))
  scene.background = new T.Color('#253348')
  scene.fog = new T.FogExp2('#253348', 0.043)
  const plane = new T.Mesh(
    new T.PlaneGeometry(100, 100),
    new T.MeshStandardMaterial({ color: 0x253042, roughness: 1 }),
  )
  plane.rotation.x = -Math.PI / 2
  plane.position.y = -0.004
  plane.receiveShadow = true
  scene.add(plane)
  const grid = new T.GridHelper(32, 64, 0x5c7085, 0x4c5a69)
  grid.material.transparent = true
  grid.material.opacity = 0.43
  grid.position.y = -0.001
  scene.add(grid)
  const pad = new T.Mesh(
    new T.CircleGeometry(1.13, 128),
    new T.MeshStandardMaterial({ color: 0x43536a, roughness: 1 }),
  )
  pad.rotation.x = -Math.PI / 2
  pad.receiveShadow = true
  scene.add(pad)
  const ring = new T.Mesh(
    new T.RingGeometry(1.09, 1.1, 128),
    new T.MeshBasicMaterial({ color: 0xb8cbde }),
  )
  ring.position.y = 0.002
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)
  const probe = actors[0].root.clone()
  const bound = actors.map((actor) => {
    actor.root.traverse((o) => {
      if (o.isMesh) o.castShadow = true
    })
    scene.add(actor.root)
    return rig(actor.root)
  })
  const colors = [0xff9b80, 0x68e9c1]
  let disposed = false
  function draw(row, clip, phase, yaw, custom = false) {
    if (disposed) return
    const ratio = Math.min(2, devicePixelRatio, 2048 / canvas.clientWidth)
    const w = Math.floor((canvas.clientWidth * ratio) / 2),
      h = Math.floor(canvas.clientHeight * ratio)
    if (w <= 0 || h <= 0) return
    if (canvas.width !== w * 2 || canvas.height !== h)
      renderer.setSize(w * 2, h, false)
    const high = avatar === 'hare' ? 0.24 : 0
    const jump = row.action === 'Jump' ? 0.27 : 0
    const half = Math.max(1.47 + high + jump, (1.28 * h) / w)
    const y = 0.94 + high + jump
    camera.top = half
    camera.bottom = -half
    camera.left = (-half * w) / h
    camera.right = -camera.left
    camera.position.set(0, y + 1.53, 8)
    camera.lookAt(0, y, 0)
    camera.updateProjectionMatrix()
    renderer.setScissorTest(true)
    bound.forEach((b, i) => {
      actors[0].root.visible = i === 0
      actors[1].root.visible = i === 1
      actors[i].root.rotation.y = yaw
      b.apply(
        i
          ? motionPose(row.action, clip, phase)
          : rawPose(row.frames, row.duration * phase),
        i === 1,
      )
      renderer.setScissor(i * w, 0, w, h)
      renderer.setViewport(i * w, 0, w, h)
      ring.material.color.setHex(colors[i])
      renderer.render(scene, camera)
    })
    renderer.setScissorTest(false)
  }
  return {
    draw,
    metrics: (row, clip) =>
      measure(probe, row.action, clip.seconds, clip, true),
    baseline: (row) =>
      measure(probe, row.action, row.duration, row.frames, false),
    dispose() {
      disposed = true
      for (const a of actors) a.dispose()
      for (const o of [plane, grid, pad, ring]) {
        o.geometry.dispose()
        o.material.dispose()
      }
      key.shadow.dispose()
      renderer.dispose()
    },
  }
}
