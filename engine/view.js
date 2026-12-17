import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { landscape } from './landscape.js'
import { random } from './simulation.js'
import fox from '../assets/fox.glb'
import hare from '../assets/hare.glb'
import panda from '../assets/panda.glb'
const files = { fox, hare, panda }
const scarves = {
  teal: 0x00a6ae,
  red: 0xea2639,
  gold: 0xffb10b,
  violet: 0x924cef,
}
const { sin, cos } = Math
async function actor(key, scarf) {
  const { scene } = await new GLTFLoader().parseAsync(
    files[key].slice().buffer,
    '',
  )
  const joints = {}
  scene.traverse((m) => {
    if (!m.isMesh) return
    m.castShadow = true
    if (m.material.name === 'Scarf') m.material.color.set(scarves[scarf])
    joints[m.name] = m
  })
  return { root: scene, joints }
}
function pose(hero, s, t, preview, dt) {
  const j = hero.joints,
    run = s.running && !preview,
    air = s.y > 0,
    step = t * (s.boost ? 21 : 15),
    stride = run ? sin(step) * 0.86 : 0
  const dir = preview
    ? -0.76 + 0.08 * sin(t)
    : run
      ? Math.atan2(s.moveX, -s.moveZ)
      : hero.root.rotation.y
  const d = dir - hero.root.rotation.y
  hero.root.rotation.y +=
    Math.atan2(sin(d), cos(d)) * (preview ? 1 : 1 - Math.exp(-dt * 20))
  j.Body.position.y =
    0.52 + (run ? 0.082 * Math.abs(cos(step)) : 0.012 * sin(t * 3))
  j.Body.rotation.x = s.dash ? 0.58 : run ? 0.2 : 0
  j.Head.rotation.set(
    0.043 * cos(3 * t),
    preview ? 0.1 + 0.12 * sin(1.3 * t) : 0,
    0.05 * sin(2.3 * t),
  )
  j.Tail.rotation.y = 0.42 * sin(t * 3.7) - 0.38
  j.Tail.rotation.x = run ? -0.32 + 0.22 * sin(step) : 0.11 * sin(t * 3)
  j.Ribbon.rotation.x = (run ? 0.86 : 0) + 0.13 * sin(t * 6)
  for (const [letter, a] of [
    ['L', 1],
    ['R', -1],
  ]) {
    j['Arm' + letter].rotation.x = air ? -0.5 : a * stride - 0.12
    j['Arm' + letter].rotation.z = air ? -a * 1.1 : 0.06 * a * sin(t * 3.4)
    j['Leg' + letter].rotation.x = air ? 0.54 * a : -a * stride
    j['Ear' + letter].rotation.z =
      a * (0.04 * sin(t * 4) + 0.14 * Math.max(0, sin(t * 3)) ** 12)
  }
  hero.root.visible = s.inv <= 0 || Math.floor(t * 10) % 2 === 0
}
function dispose(group) {
  const resources = new Set()
  group.traverse((o) => {
    if (o.geometry) resources.add(o.geometry)
    if (o.material) {
      resources.add(o.material)
      if (o.material.map) resources.add(o.material.map)
    }
    if (o.shadow) resources.add(o.shadow)
    if (o.isInstancedMesh) resources.add(o)
  })
  resources.forEach((r) => r.dispose())
}
function radial() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d'),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'white')
  g.addColorStop(0.35, '#ffffff80')
  g.addColorStop(1, '#ffffff00')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 128, 128)
  return new T.CanvasTexture(c)
}
function mesh(parent, geo, c, x, y, z, lit = true) {
  const m = new T.Mesh(
    geo,
    lit
      ? new T.MeshStandardMaterial({ color: c, flatShading: true })
      : new T.MeshBasicMaterial({ color: c }),
  )
  m.position.set(x, y, z)
  parent.add(m)
  return m
}
export async function makeView(canvas, standalone) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const camera = new T.PerspectiveCamera(46, 1, 0.05, 150)
  let scene, animate, loaded
  const pictures = {}
  if (!standalone)
    for (const key of Object.keys(files)) {
      const studio = new T.Scene(),
        hero = await actor(key, 'teal')
      studio.add(hero.root, new T.HemisphereLight(0xfffaff, 0xffddcc, 1.85))
      const light = new T.DirectionalLight(0xffe9be, 2)
      light.position.set(3, 4, 3)
      studio.add(light)
      hero.root.rotation.y = -0.42
      camera.aspect = 1.33
      camera.updateProjectionMatrix()
      camera.position.set(0, 1.46, key === 'hare' ? 1.99 : 1.62)
      camera.lookAt(0, key === 'hare' ? 1.35 : 1.17, 0)
      renderer.setSize(240, 180, false)
      renderer.render(studio, camera)
      pictures[key] = canvas.toDataURL()
      dispose(studio)
    }
  async function load(L) {
    const id = Symbol()
    loaded = id
    const hero = await actor(L.game.hero, L.game.scarf)
    if (loaded !== id) {
      dispose(hero.root)
      return
    }
    if (scene) dispose(scene)
    scene = new T.Scene()
    const env = landscape(scene, L),
      arena = L.arena,
      center = arena ? () => 0 : L.center
    scene.add(hero.root)
    const map = radial()
    function glow(group, color, size) {
      const sp = new T.Sprite(
        new T.SpriteMaterial({
          map,
          color,
          transparent: true,
          opacity: 0.72,
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      )
      sp.scale.setScalar(size)
      group.add(sp)
      return sp
    }
    const shadow = new T.Mesh(
      new T.PlaneGeometry(1.76, 1.32),
      new T.MeshBasicMaterial({
        color: 0x331b29,
        transparent: true,
        map,
        opacity: 0.77,
        depthWrite: false,
      }),
    )
    shadow.rotation.x = -Math.PI / 2
    scene.add(shadow)
    const shards = L.items.map((o) => {
      const m = new T.Group()
      scene.add(m)
      m.position.set(center(o.z) + o.x, 1, -o.z)
      const g = mesh(m, new T.OctahedronGeometry(0.29), 0xffab08, 0, 0, 0)
      g.scale.y = 1.65
      g.material.emissive.set(0x996000)
      mesh(
        m,
        new T.TorusGeometry(0.51, 0.019, 6, 4),
        0xffef9e,
        0,
        0,
        0,
        false,
      ).scale.y = 1.35
      glow(m, 0xffb21d, 1.73)
      return m
    })
    const wisps = Array.from(
      {
        length: arena ? 7 : L.hazards.filter((h) => h.kind === 'patrol').length,
      },
      () => {
        const m = new T.Group()
        scene.add(m)
        mesh(m, new T.IcosahedronGeometry(0.57, 1), 0x391246, 0, 0, 0)
        for (const a of [-1, 1])
          mesh(
            m,
            new T.BoxGeometry(0.205, 0.091, 0.043),
            0xff687d,
            0.21 * a,
            0.02,
            0.494,
            false,
          ).rotation.z = 0.31 * a
        glow(m, 0xf62d78, 2.55)
        return m
      },
    )
    const pads = Array.from({ length: arena ? 1 : L.pads.length }, () => {
      const m = new T.Group()
      scene.add(m)
      mesh(m, new T.BoxGeometry(2.45, 0.05, 1.73), 0x146779, 0, 0, 0)
      for (const a of [-1, 1])
        for (let k = -1; k < 2; k++)
          mesh(
            m,
            new T.BoxGeometry(0.92, 0.06, 0.14),
            0x8affef,
            0.38 * a,
            0.02,
            0.46 * k,
            false,
          ).rotation.y = -a * 0.53
      return m
    })
    const halo = glow(hero.root, 0x50d6ff, 2.55)
    halo.position.y = 0.87
    const sparks = Array.from({ length: 14 }, () => {
      const p = mesh(
        scene,
        new T.OctahedronGeometry(0.072),
        0xffeb75,
        0,
        0,
        0,
        false,
      )
      p.visible = false
      return p
    })
    let burst = -1,
      origin
    const rng = random(L.game.seed)
    const dust = new T.BufferGeometry(),
      coords = new Float32Array(180 * 3)
    for (let i = 0; i < coords.length; i += 3) {
      coords[i] = rng() * 16 - 8
      coords[i + 1] = rng() * 7
      coords[i + 2] = rng() * 23 - 18
    }
    dust.setAttribute('position', new T.BufferAttribute(coords, 3))
    const lights = new T.Points(
      dust,
      new T.PointsMaterial({
        size: 0.113,
        map,
        color: 0xfffca8,
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    )
    scene.add(lights)
    animate = (s, t, preview, dt) => {
      const x = center(s.z) + s.x,
        z = s.z
      env(x, z)
      lights.position.set(x + sin(t * 0.53), sin(0.73 * t), -z)
      const shownX = preview
        ? Math.min(0.92, (canvas.clientWidth / canvas.clientHeight) * 0.81)
        : x
      hero.root.position.set(shownX, s.y, -z)
      shadow.position.set(shownX, 0.022, -z)
      pose(hero, s, t, preview, dt)
      halo.visible = (L.game.ability === 'ward' && !s.wardSpent) || s.dash > 0
      if (s.events.includes('collect') || s.events.includes('ward')) {
        burst = t
        origin = hero.root.position.clone()
      }
      const age = t - burst
      sparks.forEach((p, i) => {
        p.visible = age < 0.42 && !preview
        if (!p.visible) return
        const a = i * 2.4,
          r = age * ((i % 3) + 2)
        p.position.set(
          origin.x + r * cos(a),
          origin.y + 0.75 + age * ((i % 5) + 3) - age * age * 9,
          origin.z + r * sin(a),
        )
        p.scale.setScalar(1 - age / 0.42)
      })
      shards.forEach((m, i) => {
        m.visible = !s.items[i].taken
        m.position.y = 0.98 + 0.13 * sin(2.8 * t + i)
        m.rotation.y = t * 1.9 + i
      })
      const patrol = s.hazards.filter((h) => h.kind === 'patrol')
      wisps.forEach((m, i) => {
        const h = patrol[i]
        m.visible = !!h
        if (h)
          m.position.set(center(h.z) + h.x, 0.88 + sin(t * 5 + i) * 0.16, -h.z)
      })
      pads.forEach((m, i) => {
        const b = s.pads[i]
        m.visible = !!b && !b.used
        if (b) m.position.set(center(b.z) + b.x, 0.032, -b.z)
      })
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      if (!h || !w) return
      const scale = Math.min(devicePixelRatio, 1.7, 1800 / w)
      if (
        canvas.width !== Math.floor(w * scale) ||
        canvas.height !== Math.floor(h * scale)
      )
        renderer.setSize(w * scale, h * scale, false)
      camera.aspect = w / h
      camera.fov = preview ? 46 : arena ? 54 : s.boost || s.dash ? 66 : 59
      camera.updateProjectionMatrix()
      if (preview) {
        camera.position.set(-1.35, 2.22, 5.44)
        camera.lookAt(0.13, 1.08, 0)
      } else if (arena) {
        camera.position.set(0, Math.max(15, 17 / camera.aspect), 8)
        camera.lookAt(0, 0, 0)
      } else {
        const cx = center(z) + s.x * 0.64
        camera.position.set(cx, 3.78 + s.y * 0.21, 5.35 - z)
        camera.lookAt(cx * 0.77 + center(z + 5) * 0.23, 1.05, -z - 3)
      }
      renderer.render(scene, camera)
    }
  }
  return {
    pictures,
    load,
    draw: (...args) => animate?.(...args),
    dispose: () => {
      loaded = null
      if (scene) dispose(scene)
      renderer.dispose()
    },
  }
}
