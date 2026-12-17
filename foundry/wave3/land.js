import * as T from 'three'
import { landscape } from './world.js'
const biomes = [
  ['#8ec461', '#4a9d63', '#fae0a0', '#51b9c2', '#2c7b76', '#f3c657', '#a4d9c9'],
  ['#e5f6f3', '#98c2d9', '#c2e2e6', '#5badcd', '#32678a', '#83c7d6', '#c6e2ee'],
  ['#e7a047', '#b17742', '#ffe292', '#5fbcb2', '#704145', '#e9622d', '#ffc990'],
  ['#968acd', '#52528f', '#eeb59f', '#5183bf', '#3e407e', '#ac75db', '#8676ae'],
]
const point = new T.Object3D()
const round = new T.DodecahedronGeometry(1, 0),
  cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(0.5, 1, 7),
  ball = new T.SphereGeometry(1, 12, 9)
const amber = '#ffc252'
const color = (x) => new T.Color(x)
const clamp = (t) => Math.min(1, Math.max(0, t))
const mix = (a, b, t) => color(a).lerp(color(b), clamp(t))
export function buildLand(scene, assets, plan, seed, zone, entries) {
  const map = landscape(plan, seed, entries.length)
  const { height, channel, nodes, pathDist, surface, rand } = map
  const root = new T.Group(),
    batches = new Map(),
    owned = [],
    obstacles = []
  const [grass, shade, path, water, tree, tint, sky] = biomes[zone]
  scene.background = color(sky)
  scene.fog = new T.FogExp2(sky, 0.013)
  scene.add(root)
  function add(geo, mat, shadow = true) {
    const m = new T.Mesh(geo, mat)
    root.add(m)
    m.castShadow = shadow
    m.receiveShadow = true
    owned.push(mat, geo)
    return m
  }
  const mergedMat = new T.MeshStandardMaterial({
    roughness: 0.88,
    flatShading: true,
  })
  owned.push(mergedMat)
  function inst(geo, c, x, y, z, sx, sy, sz, ry = 0, rx = 0, rz = 0) {
    let items = batches.get(geo)
    if (!items) {
      items = []
      batches.set(geo, items)
    }
    point.rotation.set(rx, ry, rz, 'YXZ')
    point.position.set(x, y, z)
    point.scale.set(sx, sy, sz)
    point.updateMatrix()
    items.push([point.matrix.clone(), color(c)])
  }
  function asset(id, x, z, s, rot = 0, tone = null, y = surface(x, z)) {
    assets[id].scene.traverse((m) => {
      if (!m.isMesh) return
      const original = m.material.color
      const c =
        tone && /spring|autumn|winter|dusk/i.test(m.material.name)
          ? original.clone().lerp(color(tone), 0.77)
          : original
      inst(m.geometry, c, x, y, z, s, s, s, rot)
    })
  }
  const size = 52,
    segments = 164
  const geo = new T.PlaneGeometry(size, size, segments, segments).rotateX(
    -Math.PI / 2,
  )
  const pos = geo.attributes.position,
    colors = []
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) + (rand() - 0.5) * 0.075,
      z = pos.getZ(i) + (rand() - 0.5) * 0.075
    const d = pathDist(x, z),
      bank = channel(x, z)
    let v = height(x, z)
    const edge = Math.max(0, Math.abs(x) - 21, Math.abs(z) - 21)
    v += edge * (0.29 + rand() * 0.08)
    const noise =
      Math.sin(x * 1.5 - z * 0.47) +
      Math.sin(z * 2.1 + x * 0.91) +
      Math.cos(x * 0.42 + z * 0.8)
    let c = mix(grass, shade, 0.21 + noise * 0.083 + rand() * 0.07)
    if (bank < 0.56) c = mix(water, path, 0.65 + bank * 0.6)
    c.lerp(
      color(path),
      clamp(1.98 - (d + noise * 0.042 + rand() * 0.075) * 1.66),
    )
    c.multiplyScalar(0.96 + rand() * 0.09)
    colors.push(c.r, c.g, c.b)
    pos.setXYZ(i, x, v, z)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  const earth = add(
    geo,
    new T.MeshStandardMaterial({
      vertexColors: true,
      flatShading: true,
      roughness: 1,
    }),
    false,
  )
  const waterPlane = add(
    new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2),
    new T.MeshStandardMaterial({
      color: water,
      metalness: 0.12,
      roughness: 0.33,
    }),
    false,
  )
  waterPlane.position.y = 0.002
  for (let j = 0; j < 180 && map.water; j++) {
    const z = rand() * 37 - 18.5,
      x = map.riverX(z) + (rand() - 0.5) * map.water
    inst(cube, '#c7fff6', x, 0.017, z, 0.04 + 0.23 * rand(), 0.012, 0.024)
  }
  for (const { x, z } of map.bridges) {
    const w = map.water + 2.7
    const n = Math.ceil(w / 0.32)
    for (let i = 0; i <= n; i++) {
      const xx = x - w * 0.5 + (w * i) / n,
        yy = surface(xx, z)
      inst(
        cube,
        i % 3 ? '#af6743' : '#d98b48',
        xx,
        yy - 0.056,
        z,
        w / n - 0.014,
        0.135,
        2.21,
        0,
        0,
        -0.13 * ((2 * i) / n - 1),
      )
      if (i % 4 === 0)
        for (const sign of [-1, 1]) {
          inst(
            cube,
            '#72432d',
            xx,
            yy + 0.125,
            z + sign * 1.04,
            0.135,
            0.58,
            0.135,
          )
          inst(ball, amber, xx, yy + 0.46, z + sign * 1.04, 0.089, 0.07, 0.089)
        }
    }
  }
  const gateHp = []
  for (const n of nodes) {
    const { x, z } = n,
      y = surface(x, z)
    const yy = y + 0.01
    const base = add(
      new T.CylinderGeometry(1.63, 1.78, 0.21, 14),
      new T.MeshStandardMaterial({ color: '#dcc691' }),
    )
    base.position.set(x, y - 0.124, z)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI
      inst(
        cube,
        i % 2 ? '#ffe6aa' : '#f4cb83',
        x + 1.45 * Math.sin(a),
        yy,
        z + 1.45 * Math.cos(a),
        0.67,
        0.096,
        0.235,
        a,
      )
    }
    const scale = 3.05 / (plan.archHeight || 2.8)
    asset('arch', x, z, scale, 0, zone === 3 ? '#7852ad' : '#559a88', y)
    for (const side of [-1, 1]) {
      asset('lantern', x + side * 1.44, z + 0.48, 0.82, 0, null, y)
      for (let i = 0; i < 2; i++)
        inst(
          round,
          tree,
          x + side * (1.3 + rand() * 0.55),
          y + 0.18,
          z + rand() * 0.34,
          0.39,
          0.38,
          0.43,
        )
    }
    const rim = add(
      new T.TorusGeometry(1, 0.056, 7, 44),
      new T.MeshBasicMaterial({ color: '#fff5ae' }),
      false,
    )
    rim.position.set(x, y + 1.24, z + 0.115)
    rim.scale.set(0.872, 1.17, 1)
    const portal = add(
      new T.CircleGeometry(1, 40),
      new T.MeshBasicMaterial({
        color: zone === 3 ? '#7c5abc' : '#1f807e',
        side: T.DoubleSide,
      }),
      false,
    )
    portal.position.set(x, y + 1.235, z + 0.06)
    portal.scale.set(0.873, 1.17, 1)
    for (let j = 0; j < 3; j++) {
      const ring = add(
        new T.TorusGeometry(1, 0.015, 6, 36),
        new T.MeshBasicMaterial({
          color: '#68dfc4',
          transparent: true,
          opacity: 0.48 - j * 0.1,
        }),
        false,
      )
      ring.position.set(x, y + 1.24, z + 0.09)
      ring.scale.set(0.77 - 0.14 * j, 1.06 - 0.16 * j, 1)
    }
    const gem = add(
      new T.OctahedronGeometry(0.34),
      new T.MeshStandardMaterial({
        color: '#ffd245',
        emissive: '#ff9934',
        emissiveIntensity: 0.65,
        flatShading: true,
      }),
    )
    gem.position.set(x, y + 1.24, z + 0.22)
    gem.scale.set(0.84, 1.32, 0.84)
    gateHp.push({
      gem,
      door: portal,
      halo: rim,
      base: y,
      point: new T.Vector3(x, y + 3.46, z),
    })
  }
  const walk = map.walkable
  for (let j = 0; j < plan.grove * 12 + 140; j++) {
    const x = rand() * 42 - 21,
      z = rand() * 42 - 21
    const route = pathDist(x, z)
    if (
      route < 1.57 ||
      channel(x, z) < 0.81 ||
      map.bridges.some((b) => Math.hypot(x - b.x, z - b.z) < 3.8)
    )
      continue
    if (obstacles.some((v) => Math.hypot(v.x - x, v.z - z) < 1.22)) continue
    if (
      nodes.some(
        (n) =>
          Math.hypot(n.x - x, n.z - z) < 3.6 ||
          (Math.abs(x - n.x) < 2.7 && z > n.z && z < n.z + 5),
      )
    )
      continue
    const t = rand(),
      s = 0.56 + rand() * 0.77
    let id =
      t < 0.38
        ? 'fir'
        : t < 0.68
          ? 'maple'
          : t < 0.83
            ? 'rock'
            : t < 0.92
              ? 'mushroom'
              : 'crystal'
    if (zone === 1 && id === 'maple') id = 'fir'
    const isTree = id === 'fir' || id === 'maple'
    const hue =
      id === 'rock'
        ? '#8499a1'
        : id === 'crystal'
          ? '#66dede'
          : id === 'maple'
            ? [
                rand() < 0.4 ? '#f39e41' : '#96c936',
                '#b9eaf4',
                '#eb6334',
                '#cb93f1',
              ][zone]
            : tree
    asset(id, x, z, s * (id === 'mushroom' ? 0.54 : 1), rand() * 6, hue)
    if (isTree || id === 'rock')
      obstacles.push({ x, z, r: isTree ? 0.41 : 0.46 })
  }
  for (let i = 0; i < 20; i++) {
    const t = (i / 20) * 2 * Math.PI
    const x = 19.25 * Math.sin(t),
      z = 19.25 * Math.cos(t)
    if (channel(x, z) > 1 && i % 3 === 1) asset('cabin', x, z, 0.87, -t, tree)
    else if (channel(x, z) > 1) asset('fir', x, z, 0.85, t, tree)
  }
  for (let i = 0; i < 2300; i++) {
    const x = rand() * 37 - 18.5,
      z = rand() * 37 - 18.5,
      d = pathDist(x, z)
    if (channel(x, z) < 0.7) continue
    const y = height(x, z)
    if (d < 1.23) {
      if (i % 4 === 0)
        inst(round, '#eab779', x, y + 0.01, z, 0.09, 0.019, 0.051, rand() * 4)
      continue
    }
    const size = 0.1 + rand() * 0.22
    if (i % 7 === 0) {
      inst(
        round,
        mix(tree, grass, rand()),
        x,
        y + 0.05,
        z,
        size * 1.57,
        size * 1.15,
        size * 1.44,
      )
      continue
    }
    if (i % 5 === 0) {
      for (let n = 0; n < 3; n++) {
        const xx = x + rand() * 0.27,
          h = size * 0.85 + rand() * 0.14
        inst(cube, tree, xx, y + h / 2, z, 0.014, h, 0.017)
        inst(
          ball,
          ['#fff7da', tint, '#fc794e'][i % 3],
          xx,
          y + h,
          z,
          0.056,
          0.056,
          0.056,
        )
      }
    } else {
      for (let j = -1; j <= 1; j++)
        inst(
          cone,
          mix(shade, grass, rand()),
          x + j * 0.058,
          y + size * 0.4,
          z,
          0.104,
          size,
          0.085,
          0,
          0,
          -j * 0.39,
        )
    }
  }
  map.walkable = (x, z) =>
    walk(x, z) &&
    !obstacles.some(
      (p) => Math.abs(x - p.x) < p.r && Math.hypot(x - p.x, z - p.z) < p.r,
    )
  const instanced = []
  for (const [g, instances] of batches) {
    const batch = new T.InstancedMesh(g, mergedMat, instances.length)
    instances.forEach(([m, c], i) => {
      batch.setMatrixAt(i, m)
      batch.setColorAt(i, c)
    })
    batch.receiveShadow = true
    batch.castShadow = g !== ball
    root.add(batch)
    instanced.push(batch)
  }
  return {
    map,
    earth,
    gateHp,
    waterPlane,
    root,
    dispose() {
      scene.remove(root)
      owned.forEach((x) => x.dispose())
      instanced.forEach((x) => x.dispose())
    },
  }
}
