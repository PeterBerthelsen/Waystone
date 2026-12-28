import { trail } from './trail.js'
import { heightAt } from '../packs/world.js'
import { crest } from './scenery.js'
import { propFor } from '../core/catalog.js'
import { loadActor } from './cast.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { atlas, field } from './sprites.js'
export function spatial(canvas, p, art = {}) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: !!art.scene,
  })
  const scene = new T.Scene(),
    ortho = new T.OrthographicCamera(-6, 6, 6, -6, 0.1, 100),
    chase = new T.PerspectiveCamera(65, 1, 0.035, 100),
    tile = atlas(p, art.pieces)
  let cam = ortho,
    split = false
  const dual = [chase, chase.clone()]
  const land = new T.PlaneGeometry(8, 8, 8, 8).rotateX(-Math.PI / 2)
  let regionKey, course, onTrail
  const sky = document.createElement('canvas')
  sky.width = 1440
  sky.height = 1024
  field(sky, p)
  const backdrop = new T.CanvasTexture(sky)
  backdrop.colorSpace = T.SRGBColorSpace
  scene.background = backdrop
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  scene.fog = new T.Fog(p[0], 27, 51)
  const group = new T.Group()
  scene.add(group)
  const key = new T.DirectionalLight(0xffefc7, 2.4)
  key.position.set(7, 13, 4)
  key.castShadow = true
  Object.assign(key.shadow.camera, {
    left: -6.5,
    right: 6.5,
    top: 6.5,
    bottom: -6.5,
    near: 1,
    far: 28,
  })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.mapSize.set(1024, 1024)
  key.shadow.normalBias = 0.018
  key.shadow.bias = -0.00045
  scene.add(key, new T.HemisphereLight(0xffffff, 0xb4acdc, 1.84))
  const cube = new T.BoxGeometry(),
    orb = new T.SphereGeometry(0.34, 24, 14),
    ring = new T.TorusGeometry(0.32, 0.065, 10, 28),
    cone = new T.ConeGeometry(0.44, 1, 7),
    gem = new T.OctahedronGeometry(0.45),
    die = new T.DodecahedronGeometry(0.4),
    materials = new Map(),
    textures = new Map()
  const starShape = new T.Shape()
  for (let i = 0; i < 10; i++) {
    const theta = Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? 0.145 : 0.295
    starShape[i ? 'lineTo' : 'moveTo'](r * Math.cos(theta), r * Math.sin(theta))
  }
  starShape.closePath()
  const starGeo = new T.ExtrudeGeometry(starShape, {
    depth: 0.066,
    bevelEnabled: true,
    bevelThickness: 0.044,
    bevelSize: 0.034,
    bevelSegments: 1,
  })
  starGeo.center()
  const bevel = new RoundedBoxGeometry(1, 1, 1, 2, 0.075)
  const geometries = [bevel, cube, orb, ring, cone, gem, die, land, starGeo]
  function mat(c) {
    if (!materials.has(c))
      materials.set(
        c,
        new T.MeshStandardMaterial({
          color: c,
          roughness: 0.48,
          metalness: 0.15,
          flatShading: true,
        }),
      )
    return materials.get(c)
  }
  function put(geo, c, x, y, z, w = 1, h = 1, d = 1, parent = group) {
    const m = new T.Mesh(geo, mat(c))
    m.position.set(x, y, z)
    m.scale.set(w, h, d)
    m.castShadow = parent !== environment && parent !== scene
    m.receiveShadow = true
    parent.add(m)
    return m
  }
  const environment = new T.Group()
  put(bevel, p[0], 0, -0.5, 0, 8.72, 0.92, 8.72, scene)
  put(bevel, p[3], 0, -0.6, 0, 8.75, 0.08, 8.75, scene)
  for (const side of [-1, 1]) {
    put(bevel, p[3], side * 4.17, -0.01, 0, 0.045, 0.07, 8.23, scene)
    put(bevel, p[3], 0, -0.01, side * 4.17, 8.23, 0.07, 0.045, scene)
    for (const end of [-1, 1])
      put(die, p[3], side * 4.15, 0, end * 4.15, 0.42, 0.24, 0.42, scene)
  }
  scene.add(environment)
  for (let i = 0; i < 88; i++) {
    const a = i * 2.4,
      r = 6.5 + (i % 10)
    put(
      cone,
      i % 3 ? p[1] : p[2],
      Math.sin(a) * r,
      -1.5,
      Math.cos(a) * r,
      0.73,
      2 + (i % 5),
      0.73,
      environment,
    )
  }
  const panel = document.createElement('canvas')
  panel.width = 900
  panel.height = 660
  const panelTex = new T.CanvasTexture(panel)
  panelTex.colorSpace = T.SRGBColorSpace
  const face = new T.SpriteMaterial({
    map: panelTex,
    transparent: true,
    depthTest: false,
  })
  const emblem = new T.Sprite(face)
  emblem.scale.set(7, 5.14, 1)
  let lastCrest
  const board = Array.from({ length: 64 }, (_, i) =>
    put(
      bevel,
      p[1],
      (i % 8) - 3.5,
      -0.12,
      (i >> 3) - 3.5,
      0.965,
      0.24,
      0.965,
      scene,
    ),
  )
  function badge(m, x, y, z, contrast) {
    const t = tile(m.shape, m.color, m.label, contrast)
    if (!textures.has(t)) {
      const tex = new T.CanvasTexture(t)
      tex.colorSpace = T.SRGBColorSpace
      textures.set(
        t,
        new T.SpriteMaterial({
          map: tex,
          transparent: true,
          depthWrite: false,
        }),
      )
    }
    const b = new T.Sprite(textures.get(t))
    b.position.set(x, y, z)
    b.scale.setScalar(0.95 * (m.scale ?? 1))
    group.add(b)
  }
  let prop,
    loading = false,
    propTick = 0,
    latest
  let actor,
    requested = false,
    closed = false,
    lastTime = 0,
    walkWindow = 0,
    airPhase = 0,
    lastPos
  const plane = new T.Plane(new T.Vector3(0, 1, 0), 0),
    ray = new T.Raycaster()
  function draw(s, v, ready, prefs, cursor) {
    latest = [s, v, ready, prefs, cursor]
    const asset = propFor(s.game)
    if (asset && !loading) {
      loading = true
      loadActor(asset).then((model) => {
        if (closed) return model.dispose()
        prop = model
        prop.root.traverse((m) => {
          if (m.isMesh) m.castShadow = true
        })
        draw(...latest)
      })
    }
    if (s.game.avatar && !requested) {
      requested = true
      loadActor(s.game.avatar, s.game.motion).then((a) => {
        if (closed) a.dispose()
        else {
          actor = a
          a.root.traverse((o) => {
            if (o.isMesh) o.castShadow = true
          })
          draw(...latest)
        }
      })
    }
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.shadowMap.enabled =
      prefs.quality !== 'low' && prefs.quality !== 'pixel'
    const scale = Math.min(
      renderer.shadowMap.enabled ? 1.65 : 1,
      devicePixelRatio,
      1700 / w,
    )
    if (
      canvas.width !== Math.floor(w * scale) ||
      canvas.height !== Math.floor(h * scale)
    )
      renderer.setSize(w * scale, h * scale, false)
    onTrail =
      s.id === 'runner' &&
      s.game.profile === 'solo' &&
      prefs.camera !== 'follow' &&
      prefs.camera !== 'first person'
    if (onTrail) {
      course ??= trail(s.game.theme, {
        bevel,
        cube,
        cone,
        orb,
        die,
        starGeo,
        ring,
      })
      split = false
      return course.draw(
        renderer,
        s,
        actor,
        w,
        h,
        ready,
        prefs,
        v.motionDt,
        art.scene,
      )
    }
    split = !!(
      !ready &&
      prefs.split &&
      s.game.profile === 'couch' &&
      s.actors?.length === 2 &&
      !['defense', 'rts'].includes(s.id)
    )
    const angled =
      split ||
      (!ready && s.actors && ['follow', 'first person'].includes(prefs.camera))
    cam = angled ? chase : ortho
    scene.background = art.scene && !angled ? null : backdrop
    environment.visible = !!angled
    const dim = Math.max(
      ready ? 7.15 : 5.85,
      ((prefs.orbit ? 6.6 : 5.45) * h) / w,
    )
    if (angled) {
      const a = s.actors[0],
        x = a.x - 3.5,
        z = a.y - 3.5,
        first = prefs.camera === 'first person',
        heading = a.angle ?? -Math.PI / 2
      const dx = Math.cos(heading),
        dz = Math.sin(heading)
      cam.aspect = w / h
      if (first) {
        cam.position.set(x, 0.72, z)
        cam.lookAt(x + dx, 0.62, z + dz)
      } else {
        cam.position.set(x, 4.4, z + 3.6)
        cam.lookAt(x, 0.3, z - 0.5)
      }
    } else {
      cam.left = (-dim * w) / h
      cam.right = (dim * w) / h
      cam.top = dim * (ready ? 0.81 : 1.08)
      cam.bottom = cam.top - dim * 2
      if (v.area) {
        const a = v.area
        const total = prefs.orbit ? 12.2 : 8.9
        const pixels = Math.max(
          1,
          Math.min(
            a.width / total,
            a.height / (prefs.overhead ? total : total - 0.8),
          ),
        )
        cam.left = -(a.x + a.width / 2) / pixels
        cam.right = cam.left + w / pixels
        cam.top = (a.y + a.height / 2) / pixels + (prefs.overhead ? 0 : 0.3)
        cam.bottom = cam.top - h / pixels
      }
      cam.position.set(
        prefs.orbit || 0,
        prefs.overhead ? 25 : 15,
        prefs.overhead ? 0.01 : 11,
      )
      cam.lookAt(0, 0, 0)
    }
    cam.updateProjectionMatrix()
    group.clear()
    const ground = (x, z) =>
      s.region ? heightAt(s.region, x + 3.5, z + 3.5) : 0
    if (s.region) {
      const id = s.zone + '-' + s.game.seed
      if (regionKey !== id) {
        const vertices = land.attributes.position
        s.region.height.forEach((h, i) => vertices.setY(i, h * 0.022 + 0.015))
        vertices.needsUpdate = true
        land.computeVertexNormals()
        land.computeBoundingSphere()
        regionKey = id
      }
      const color = ['#31868a', '#69a168', '#707ea3', '#b76b57']
      put(land, color[s.region.biome], 0, 0, 0)
      // Coastal rocks, flowering grass and shore markers follow terrain but never block movement.
      for (let i = 0; i < 35; i++) {
        const x = ((s.zone * 13 + i * 53) % 157) / 20 - 3.9,
          z = ((s.game.seed + i * 119) % 153) / 20 - 3.8,
          y = ground(x, z)
        if (Math.abs(x) > 3.37 || Math.abs(z) > 3.44) {
          put(die, '#a3aca5', x, y, z, 0.76, 0.56, 0.64)
          put(die, '#d9c5ab', x + 0.17, y, z + 0.08, 0.52, 0.45, 0.39)
        } else {
          put(cone, '#337359', x, y + 0.09, z, 0.18, 0.26, 0.2).rotation.z =
            0.32
          put(
            cone,
            '#96c97a',
            x + 0.09,
            y + 0.065,
            z,
            0.13,
            0.23,
            0.14,
          ).rotation.z = -0.38
          if (i % 3 === 0)
            put(die, p[7], x + 0.08, y + 0.17, z, 0.18, 0.21, 0.18)
        }
      }
      if (!v.area)
        for (const [dx, dy, biome] of s.chart)
          if (dx || dy) put(die, color[biome], dx * 9, -1, dy * 9, 8, 3, 8)
    }
    if (s.id === 'race') {
      for (let i = 0; i < s.pads.length; i++) {
        const a = s.pads[i],
          b = s.pads[(i + 1) % s.pads.length]
        put(
          cube,
          '#323855',
          (a.x + b.x) / 2 - 3.5,
          0.018,
          (a.y + b.y) / 2 - 3.5,
          Math.abs(a.x - b.x) + 1.05,
          0.035,
          Math.abs(a.y - b.y) + 1.05,
        )
        for (let j = 0; j < 8; j++)
          put(
            cube,
            '#f3d79f',
            a.x + ((b.x - a.x) * j) / 8 - 3.5,
            0.048,
            a.y + ((b.y - a.y) * j) / 8 - 3.5,
            a.x === b.x ? 0.05 : 0.32,
            0.02,
            a.y === b.y ? 0.05 : 0.32,
          )
      }
    }
    if (s.id === 'sport') {
      put(cube, p[7], 0, 0.023, 0, 0.055, 0.025, 7.96)
      put(ring, p[7], 0, 0.034, 0, 3, 3, 0.11).rotation.x = -Math.PI / 2
    }

    const fog =
      s.id === 'rogue' &&
      new Set(
        v.items.filter((m) => m.shape === 'mist').map((m) => m.x + 8 * m.y),
      )
    board.forEach((b, i) => {
      b.visible = !s.region
      b.material = mat(
        fog && fog.has(i)
          ? p[0]
          : s.walls[i]
            ? p[0]
            : s.selected === i || cursor === i
              ? p[3]
              : v.reach?.includes(i)
                ? '#457a7f'
                : (s.id === 'match3' ? v.highlight : s.flash)?.includes(i)
                  ? p[2]
                  : ((i % 8) + (i >> 3)) % 2
                    ? p[1]
                    : '#25405b',
      )
      b.scale.y = s.walls[i] === 1 ? 1.3 : 0.24
      if (fog && fog.has(i)) {
        b.scale.y = 0.24
        return
      }
      const x = b.position.x,
        z = b.position.z
      if (s.walls[i] === 2) {
        put(cube, '#91532c', x, 0.27, z, 0.16, 0.5, 0.16)
        const height = (s.hero === i - 8 ? 0.56 : 0.8) + 0.044 * (i % 6)
        put(
          cone,
          '#166764',
          x,
          0.61 * height,
          z,
          1.08,
          0.79 * height,
          1.08,
        ).rotation.y = i
        put(
          cone,
          '#299982',
          x,
          0.92 * height,
          z,
          0.87,
          0.78 * height,
          0.87,
        ).rotation.y = -i
        put(cone, p[2], x, 1.21 * height, z, 0.65, 0.78 * height, 0.65)
        if (s.game.theme === 'alpine')
          put(cone, '#e2fcff', x, 1.42 * height, z, 0.34, 0.41 * height, 0.34)
      } else if (s.walls[i] === 3) {
        put(cube, '#b1c2cc', x, 0.42, z, 0.67, 0.84, 0.67)
        put(cone, p[4], x, 1.03, z, 1.1, 0.53, 1.1)
        put(cube, p[0], x, 0.45, z + 0.34, 0.16, 0.29, 0.02)
      } else if (s.walls[i] === 4) {
        put(die, '#8c99ae', x, 0.29, z, 1.1, 0.9, 1.1).rotation.z = i
        put(die, '#5f7486', x + 0.25, 0.11, z + 0.22, 0.52, 0.5, 0.52)
      }
    })
    for (const a of s.platforms || [])
      put(cube, p[2], a.x - 3.5 + a.w / 2, 0.14, a.y - 3.5, a.w, 0.26, 0.16)
    if (s.id === 'rhythm') put(cube, p[3], 0, 0.09, 2.5, 8, 0.1, 0.08)
    if (s.radius) {
      const m = put(
        ring,
        p[4],
        0,
        0.1,
        0,
        s.radius / 0.32,
        s.radius / 0.32,
        0.28,
      )
      m.rotation.x = -Math.PI / 2
    }
    if (v.text) {
      const token = [s.id, s.crown, s.node, s.round].join(':')
      if (lastCrest !== token) {
        const c = panel.getContext('2d')
        c.clearRect(0, 0, panel.width, panel.height)
        crest(c, s, p, 450, 330, 2)
        panelTex.needsUpdate = true
        lastCrest = token
      }
      emblem.position.set(0, 1.9, ready ? -0.55 : -1.35)
      group.add(emblem)
    }
    for (const m of v.items) {
      const x = m.x - 3.5,
        z = m.y - 3.5,
        c = p[m.color],
        shape = m.shape
      if (art.pieces && shape.startsWith('gem')) {
        badge(m, x, 0.23, z, prefs.contrast)
        continue
      }
      if (
        !split &&
        angled &&
        prefs.camera === 'first person' &&
        m === s.actors[0]
      )
        continue
      if (shape === 'star') {
        const star = put(
          starGeo,
          c,
          x,
          0.44 +
            ground(x, z) +
            (prefs.motion ? 0 : 0.055 * Math.sin(s.tick / 15 + x)),
          z,
        )
        star.rotation.x = -0.89
        star.rotation.z = prefs.motion ? 0 : 0.22 * Math.sin(s.tick / 22 + z)
        put(
          orb,
          '#ffecad',
          x - 0.067,
          star.position.y + 0.115,
          z,
          0.12,
          0.12,
          0.12,
        )
        continue
      }
      if (['rogue', 'rpg'].includes(s.id) && shape === 'gem1') {
        const key = new T.Group()
        group.add(key)
        key.position.set(x, 0.25, z)
        key.rotation.y = 0.65
        put(ring, p[3], -0.19, 0, 0, 0.55, 0.55, 0.8, key).rotation.x =
          -Math.PI / 2
        put(cube, p[3], 0.17, 0, 0, 0.52, 0.094, 0.097, key)
        for (const k of [0.19, 0.36])
          put(cube, p[3], k, 0, 0.071, 0.074, 0.094, 0.19, key)
        continue
      }
      if (['rogue', 'rpg', 'survival'].includes(s.id) && shape === 'orb') {
        put(orb, c, x, 0.28, z, 0.77, 0.76, 0.77)
        put(cube, '#7a412a', x, 0.57, z, 0.04, 0.14, 0.04)
        put(die, '#91d96d', x + 0.08, 0.59, z, 0.35, 0.12, 0.18).rotation.z =
          0.47
        continue
      }
      if (['sprout', 'corn'].includes(shape)) {
        badge(m, x, 0.44, z, true)
        continue
      }
      if (m.ghost) {
        put(ring, p[5], x, 0.15, z).rotation.x = -Math.PI / 2
        badge(m, x, 0.45, z, true)
        continue
      }
      if (
        prop &&
        (shape === 'gate' ||
          ((shape === 'car' || shape === 'jet') && m.label === 'P1'))
      ) {
        const gate = shape === 'gate'
        const open = gate && (m.color === 2 || s.inventory?.key)
        prop.root.scale.setScalar(gate ? 0.43 : shape === 'car' ? 0.59 : 0.53)
        prop.root.position.set(x, gate ? 0.02 : 0.16 + (m.alt || 0) * 0.22, z)
        prop.root.rotation.y = gate ? 0 : Math.PI / 2 - (m.angle || 0)
        prop.pose(
          gate
            ? open
              ? 'Open'
              : 'Idle'
            : prefs.motion
              ? 'Idle'
              : shape === 'jet'
                ? 'Fly'
                : 'Turn',
          prefs.motion
            ? 0
            : Math.max(0, Math.min(0.1, (s.tick - propTick) / 60)),
        )
        propTick = s.tick
        group.add(prop.root)
        if (gate && open)
          put(ring, p[2], x, 0.07, z, 1.4, 1.4, 1).rotation.x = -Math.PI / 2
        continue
      }
      if (shape === 'car' || shape === 'jet') {
        const vehicle = new T.Group()
        group.add(vehicle)
        vehicle.position.set(x, 0.17 + (m.alt || 0) * 0.2, z)
        vehicle.rotation.y = -m.angle
        put(cube, c, 0, 0.08, 0, 0.84, 0.21, 0.47, vehicle)
        put(cube, p[0], -0.06, 0.27, 0, 0.4, 0.21, 0.37, vehicle)
        if (shape === 'car') {
          for (const a of [-1, 1])
            for (const side of [-1, 1])
              put(
                orb,
                p[0],
                a * 0.25,
                0,
                side * 0.25,
                0.38,
                0.38,
                0.23,
                vehicle,
              )
          for (const side of [-1, 1])
            put(cube, p[3], 0.42, 0.12, side * 0.14, 0.05, 0.07, 0.09, vehicle)
        } else {
          put(cube, c, -0.12, 0.06, 0, 0.21, 0.09, 1.15, vehicle)
          put(cube, p[4], -0.4, 0.19, 0, 0.14, 0.43, 0.08, vehicle)
        }
        continue
      }
      if (actor && shape === 'hero' && (m.label === 'P1' || !m.label)) {
        const dt = prefs.motion
          ? 0
          : (v.motionDt ??
            Math.max(0, Math.min(0.08, (s.tick - lastTime) / 60)))
        const moved = lastPos && (x !== lastPos.x || z !== lastPos.z)
        walkWindow = moved ? 0.13 : Math.max(0, walkWindow - dt)
        const moving =
          walkWindow > 0 || (!ready && s.id === 'runner' && !s.result)
        const airborne = m.ground === false
        if (airborne)
          airPhase = Math.min(0.77, Math.max(0.21, 0.5 + (m.v || 0) * 1.28))
        else airPhase = 0
        const name = prefs.motion
          ? 'Idle'
          : s.result && s.winner === 0
            ? 'Bow'
            : ready
              ? s.game.motion?.Wave
                ? 'Wave'
                : 'Idle'
              : airborne
                ? 'Jump'
                : m.inv
                  ? 'React'
                  : moving
                    ? s.inputs?.[0]?.b || !s.actors
                      ? 'Walk'
                      : 'Run'
                    : 'Idle'
        actor.pose(name, dt, ['Idle', 'Walk', 'Run'].includes(name), {
          externalLift: airborne,
          phase: airborne && !prefs.motion ? airPhase : undefined,
        })
        lastTime = s.tick
        lastPos = { x, z }
        actor.root.position.set(
          x,
          s.region?.height ? ground(x, z) + 0.015 : 0.045,
          z,
        )
        actor.root.scale.setScalar(
          s.id === 'rogue' && s.game.avatar === 'owl' ? 0.96 : 0.69,
        )
        actor.root.rotation.y = m.angle != null ? Math.PI / 2 - m.angle : -0.4
        group.add(actor.root)
        if (s.region && !m.inv) actor.ground?.((x, z) => ground(x, z) + 0.015)
        continue
      }
      if (shape === 'mist') {
        const mist = put(
          bevel,
          (m.x + m.y) % 2 ? p[0] : '#192846',
          x,
          0.014,
          z,
          0.956,
          0.07,
          0.956,
        )
        mist.castShadow = false
      } else if (shape === 'road') put(cube, c, x, 0.06, z, 1, 0.12, 1)
      else if (shape === 'ring') {
        put(ring, c, x, 0.08, z).rotation.x = -Math.PI / 2
        if (m.label) badge(m, x, 0.35, z, prefs.contrast)
      } else if (shape === 'pine') {
        put(cube, '#844833', x, 0.32, z, 0.1, 0.6, 0.1)
        put(cone, c, x, 0.8, z)
        put(cone, c, x, 1.25, z, 0.68, 0.75, 0.68)
      } else if (shape === 'house' || shape === 'tower' || shape === 'gate') {
        put(cube, c, x, 0.4, z, 0.76, 0.8, 0.73)
        put(cone, '#f37959', x, 1, z, 1.2, 0.66, 1.2)
        put(cube, p[0], x, 0.23, z + 0.375, 0.22, 0.47, 0.05)
        if (m.label) badge(m, x, 1.2, z, prefs.contrast)
      } else if (shape === 'crate') {
        const ht =
          s.id === 'sandbox'
            ? 0.3 + (Number(s.board[Math.round(m.x + 8 * m.y)]) || 0) * 0.37
            : 0.64
        put(cube, c, x, ht / 2, z, 0.74, ht, 0.74)
        if (m.label) badge(m, x, ht + 0.2, z, prefs.contrast)
      } else if (
        shape === 'hero' ||
        shape === 'wisp' ||
        shape === 'car' ||
        shape === 'jet'
      ) {
        if (shape === 'wisp') put(orb, c, x, 0.29, z, 0.8, 0.7, 0.8)
        badge(m, x, 0.72 + ground(x, z), z, prefs.contrast)
        if (m.angle != null && shape === 'hero')
          put(
            gem,
            p[3],
            x + Math.cos(m.angle) * 0.52,
            0.35,
            z + Math.sin(m.angle) * 0.52,
            0.25,
            0.25,
            0.25,
          )
        if (m.pulse || m.inv || m.guard)
          put(ring, p[3], x, 0.15, z, 2, 2, 1).rotation.x = -Math.PI / 2
        if (s.id === 'stealth' && shape === 'wisp')
          for (let n = 1; n <= 4; n++)
            put(
              orb,
              p[4],
              x + Math.cos(m.angle) * n * 0.5,
              0.13,
              z + Math.sin(m.angle) * n * 0.5,
              0.3,
              0.1,
              0.3,
            )
      } else if (shape === 'orb') put(orb, c, x, 0.38, z)
      else if (prefs.contrast) badge(m, x, 0.45, z, true)
      else {
        const b = put(
          [die, gem, orb, cone, cube, gem][Number(shape.at(-1))] || gem,
          c,
          x,
          0.42 + ground(x, z),
          z,
          1,
          1,
          1,
        )
        if (b.geometry === cube) b.scale.setScalar(0.6)
        if (shape === 'gem4') b.scale.setScalar(0.5)
        if (m.scale != null) b.scale.multiplyScalar(m.scale)
        b.rotation.y = 0.7 + (prefs.motion ? 0 : s.tick / 60)
        b.rotation.x = 0.25
      }
    }
    if (split) {
      const W = canvas.width,
        H = canvas.height,
        vertical = W > H
      const width = vertical ? Math.floor(W / 2) : W,
        height = vertical ? H : Math.floor(H / 2)
      renderer.setScissorTest(true)
      dual.forEach((eye, i) => {
        const a = s.actors[i],
          x = a.x - 3.5,
          z = a.y - 3.5
        eye.aspect = width / height
        eye.position.set(x, 5.5 + ground(x, z), z + 3.1)
        eye.lookAt(x, 0, z - 0.55)
        eye.updateProjectionMatrix()
        const left = vertical ? width * i : 0,
          bottom = vertical ? 0 : height * (1 - i)
        renderer.setScissor(left, bottom, width, height)
        renderer.setViewport(left, bottom, width, height)
        renderer.render(scene, eye)
      })
      renderer.setScissorTest(false)
      renderer.setViewport(0, 0, W, H)
    } else renderer.render(scene, cam)
  }
  return {
    draw,
    memory: () => ({ ...renderer.info.memory }),
    project(cell) {
      const r = canvas.getBoundingClientRect()
      if (onTrail) return course.project(r)
      const pt = new T.Vector3((cell % 8) - 3.5, 0, (cell >> 3) - 3.5).project(
        cam,
      )
      return {
        x: r.left + ((pt.x + 1) * r.width) / 2,
        y: r.top + ((1 - pt.y) * r.height) / 2,
      }
    },
    pick(a, b) {
      if (onTrail) return 1
      const r = canvas.getBoundingClientRect(),
        pt = new T.Vector3()
      let u = (a - r.x) / r.width,
        v = (b - r.y) / r.height
      if (split) {
        if (r.width > r.height) u *= 2
        else v *= 2
        if (u > 1 || v > 1) return -1
      }
      ray.setFromCamera(new T.Vector2(2 * u - 1, 1 - 2 * v), cam)
      if (
        !ray.ray.intersectPlane(plane, pt) ||
        pt.x < -4 ||
        pt.x >= 4 ||
        pt.z < -4 ||
        pt.z >= 4
      )
        return -1
      return Math.floor(pt.x + 4) + 8 * Math.floor(pt.z + 4)
    },
    dispose() {
      closed = true
      course?.dispose()
      panelTex.dispose()
      face.dispose()
      backdrop.dispose()
      key.shadow.dispose()
      prop?.dispose()
      actor?.dispose()
      geometries.forEach((g) => g.dispose())
      materials.forEach((m) => m.dispose())
      textures.forEach((m) => {
        m.map.dispose()
        m.dispose()
      })
      renderer.dispose()
    },
  }
}
