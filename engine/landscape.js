import * as T from 'three'
import { random } from './simulation.js'
const palettes = {
  meadow: [
    '5abbee',
    'fff2c1',
    'b4e1dc',
    '87bf52',
    'c1dc56',
    '246754',
    '419562',
    'd99859',
    'ffeaa5',
    'e78f74',
  ],
  autumn: [
    '67b6d9',
    'ffe3aa',
    'ffd099',
    'c67736',
    'ffbd3a',
    'a93821',
    'f58426',
    'e6ac6a',
    'fff1b3',
    'ce4632',
  ],
  frost: [
    '629ae7',
    'f5e6fc',
    'a8c9ed',
    'c1e4fa',
    'eeffff',
    '37608d',
    '81b9cf',
    '92b6db',
    'ecfaff',
    'a17ed8',
  ],
  twilight: [
    '21194d',
    'f58b91',
    '886997',
    '485688',
    'a589dc',
    '183261',
    '3c6585',
    '946c90',
    'ffb99c',
    'eb69c7',
  ],
}
const paint = (c) => new T.Color('#' + c)
const PI = Math.PI
// Batch repeated primitives by geometry, keeping the course inexpensive to draw.
export class Batch {
  constructor() {
    this.groups = new Map()
  }
  put(type, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    if (!this.groups.has(type)) this.groups.set(type, [])
    this.groups
      .get(type)
      .push([
        new T.Matrix4().compose(
          new T.Vector3(x, y, z),
          new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)),
          new T.Vector3(w, h, d),
        ),
        paint(c),
      ])
  }
  finish(scene, shadow = true) {
    const material = new T.MeshStandardMaterial({
      flatShading: true,
      roughness: 1,
    })
    for (const [type, list] of this.groups) {
      const geometry =
        type === 'b'
          ? new T.BoxGeometry()
          : type === 'r'
            ? new T.DodecahedronGeometry(1)
            : type === 'l'
              ? new T.CylinderGeometry(0.89, 1, 1, 8)
              : new T.ConeGeometry(1, 1, 7)
      const mesh = new T.InstancedMesh(geometry, material, list.length)
      list.forEach(([matrix, c], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, c)
      })
      mesh.castShadow = mesh.receiveShadow = shadow
      scene.add(mesh)
    }
  }
}
function sky(scene, p) {
  const mat = new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { topC: { value: paint(p[0]) }, bottomC: { value: paint(p[1]) } },
    vertexShader:
      'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 v;uniform vec3 topC,bottomC;
    void main(){vec3 d=normalize(v);float s=length(d-normalize(vec3(.32,.167,-1.)));
    vec3 c=mix(bottomC,topC,smoothstep(-.07,.32,d.y));
    c+=vec3(1.,.72,.31)*(.21*exp(-s*6.)+.43*exp(-s*18.)+1.-smoothstep(.061,.063,s));
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
    }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(115, 48, 24), mat)
  scene.add(dome)
  return dome
}
export function landscape(scene, L) {
  const p = palettes[L.game.world],
    frost = L.game.world === 'frost',
    night = L.game.world === 'twilight'
  const rng = random(L.game.seed),
    pick = (a) => a[Math.floor(a.length * rng())]
  const dome = sky(scene, p)
  scene.fog = new T.FogExp2(paint(p[2]), 0.031)
  const sun = new T.DirectionalLight(
    night ? 0xffce94 : 0xffedc6,
    night ? 1.65 : 2.26,
  )
  sun.castShadow = true
  sun.shadow.mapSize.set(1536, 1536)
  Object.assign(sun.shadow.camera, {
    left: -14,
    right: 14,
    top: 14,
    bottom: -14,
    near: 0.5,
    far: 60,
  })
  sun.shadow.bias = -0.0005
  sun.shadow.normalBias = 0.027
  scene.add(
    new T.HemisphereLight(
      night ? 0xbad1ff : 0xfffaff,
      night ? 0x856b95 : 0xabacb4,
      1.76,
    ),
    sun,
    sun.target,
  )
  const far = new T.Group(),
    back = new Batch(),
    world = new Batch()
  scene.add(far)
  // Mountain silhouettes and snowcaps are anchored to the horizon.
  for (let i = -10; i <= 10; i++) {
    let x = i * 5.1,
      z = -43 + rng() * 12,
      h = 6 + rng() * 9
    const shade = pick(['567ca2', '527f8e', '7a90ac'])
    back.put('t', x, h / 2 - 4, z, 7, h, 8, shade)
    back.put('t', x, h * 0.905 - 4, z, 1.37, h * 0.191, 1.56, 'fff5eb')
  }
  for (let i = 0; i < 26; i++) {
    const x = rng() * 90 - 45,
      y = rng() * 8 + 5,
      z = -28 - rng() * 9
    for (let j = -2; j <= 2; j++)
      back.put(
        'r',
        x + j * 1.1,
        y + 0.28 * rng(),
        z,
        1.9,
        1.18 - Math.abs(j) * 0.42,
        1.2,
        'fffaf2',
      )
  }
  back.finish(far, false)
  far.traverse((m) => {
    if (m.material) m.material.fog = false
  })
  far.children.forEach((m) => {
    m.material = new T.MeshBasicMaterial({ fog: false })
    for (let i = 0; i < m.count; i++) {
      const c = new T.Color()
      m.getColorAt(i, c)
      m.setColorAt(
        i,
        c.lerp(paint(p[2]), m.geometry.type === 'ConeGeometry' ? 0.57 : 0.34),
      )
    }
  })
  function pine(x, z, h) {
    world.put('l', x, h * 0.23, z, h * 0.039, h * 0.46, h * 0.041, '634031')
    const shade = rng() > 0.55 ? p[5] : p[6]
    for (let i = 0; i < 4; i++) {
      const w = h * (0.245 - i * 0.041)
      world.put(
        't',
        x,
        h * (0.415 + i * 0.137),
        z,
        w,
        h * 0.384,
        w,
        i === 0 ? p[5] : shade,
        0,
        i * 1.7,
      )
      if (frost)
        world.put(
          't',
          x,
          h * (0.46 + i * 0.137),
          z,
          w * 0.82,
          h * 0.316,
          w * 0.82,
          p[4],
          0,
          i * 1.7,
        )
    }
  }
  const coord = L.arena ? () => 0 : L.center
  const extent = L.arena ? 15 : L.length + 20
  for (let j = -12; j < extent; j++) {
    for (const s of [-1, 1]) {
      const edge = L.arena ? 7.7 : 4.3
      const place = (offset, z) => coord(z) + s * (edge + offset)
      for (let i = 0; i < 3; i++) {
        const z = j + rng(),
          dist =
            rng() * 16 +
            1.3 +
            (!L.arena && Math.abs(((z + 5) % 20) - 10) < 3.5 ? 3 : 0)
        if (i === 0 || rng() < 0.56) pine(place(dist, z), -z, 3 + rng() * 8)
        else world.put('r', place(dist, z), -1, -z, 3, 1 + rng() * 4, 3, p[5])
      }
      if (j % 2 === 0) {
        const x = place(0.1 + rng() * 1.7, j)
        world.put(
          'r',
          x,
          -0.15,
          -j,
          0.72 + rng(),
          0.53 + rng(),
          0.83,
          pick([p[3], p[4], p[6], '728589']),
          0,
          rng(),
        )
      }
      for (let k = 0; k < 10; k++) {
        const z = j + rng(),
          x = place(rng() * 2 - 0.65, z)
        const scale = 0.16 + rng() * 0.37
        for (let a = -1; a <= 1; a++)
          world.put(
            't',
            x + a * 0.09,
            0.29 * scale,
            -z,
            0.104,
            scale * (a ? 1 : 1.4),
            0.081,
            pick([p[3], p[4], p[6]]),
            0,
            rng(),
            -a * 0.46,
          )
        if (k % 3 === 0) {
          const c = pick(['fff9dd', 'ffc229', p[9], 'ffffff'])
          for (let a = 0; a < 3; a++)
            world.put(
              'r',
              x + 0.14 * a,
              0.16 + rng() * 0.22,
              -z + a * 0.16,
              0.091,
              0.082,
              0.09,
              c,
            )
        }
      }
      const z = j + rng()
      if (!L.gaps.some((g) => Math.abs(z - g) < 1.5)) {
        for (let k = 0; k < 3; k++)
          world.put(
            'r',
            place(rng() * 2.25 - 2.95, z),
            0.002,
            -z,
            0.04 + rng() * 0.137,
            0.019,
            0.072,
            pick([p[8], p[7], 'b18c69']),
            0,
            rng() * 3,
          )
      }
    }
  }
  if (L.arena)
    for (let i = -8; i <= 8; i++)
      for (let s of [-1, 1]) pine(i, s * (8 + rng() * 3), 3 + 5 * rng())
  // Continuous triangulated path follows the collision centreline.
  const pos = [],
    colors = []
  function face(a, b, c, color, tint) {
    const col = paint(color).multiplyScalar(tint)
    for (const pt of [a, b, c]) {
      pos.push(...pt)
      colors.push(col.r, col.g, col.b)
    }
  }
  let prev
  for (let j = -24; j <= extent * 2; j++) {
    const z = j * 0.5,
      mid = coord(z),
      w = L.arena ? 7.6 : 2.48 + 0.24 * Math.cos(z * 1.4)
    const row = [
      -30,
      -w - 1.1,
      -w - rng() * 0.4,
      -w + 0.3,
      -1,
      1,
      w - 0.3,
      w + rng() * 0.4,
      w + 1.1,
      30,
    ].map((x, i) => [mid + x, i === 0 || i === 9 ? -0.25 : -rng() * 0.018, -z])
    if (
      prev &&
      !L.gaps.some((g) => !L.arena && Math.abs(g - z + 0.25) < 1.04)
    ) {
      for (let i = 0; i < row.length - 1; i++) {
        let c =
          i < 2 || i > 6 || (L.arena && Math.abs(z) > 6.75)
            ? p[3]
            : i === 2 || i === 6
              ? pick([p[7], p[3]])
              : p[7]
        face(prev[i], prev[i + 1], row[i], c, 0.86 + 0.22 * rng())
        face(row[i], prev[i + 1], row[i + 1], c, 0.88 + 0.18 * rng())
      }
    }
    prev = row
  }
  const surface = new T.BufferGeometry()
  surface.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  surface.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  surface.computeVertexNormals()
  const road = new T.Mesh(
    surface,
    new T.MeshStandardMaterial({ vertexColors: true }),
  )
  road.receiveShadow = true
  scene.add(road)
  for (const gap of L.gaps) {
    world.put('b', coord(gap), -1, -gap, 32, 0.2, 2.4, '367eac')
    for (const s of [-1, 1])
      world.put('b', coord(gap), -0.58, -gap + s * 1.5, 32, 1.12, 1, '714139')
  }
  function banner(z, s) {
    const x = coord(z) + s * 4.04
    world.put('l', x, 1.86, -z, 0.093, 3.82, 0.093, '713c2c')
    world.put('r', x, 3.86, -z, 0.155, 0.197, 0.155, 'ffbd48')
    world.put('b', x + s * 0.48, 3.62, -z, 1.39, 0.075, 0.09, '94522d')
    const bx = x + s * 0.57
    world.put('b', bx, 2.84, -z, 0.84, 1.49, 0.048, '147080')
    world.put('b', bx, 2.1, -z, 0.59, 0.59, 0.046, '147080', 0, 0, 0.785)
    for (const [size, c, d] of [
      [0.375, 'ffdd8c', 0.04],
      [0.188, '147080', 0.066],
    ])
      world.put('b', bx, 2.9, -z + d, size, size, 0.03, c, 0, 0, 0.785)
  }
  for (const s of [-1, 1]) {
    if (!L.arena) for (let j = 5; j < L.length - 4; j += 20) banner(j, s)
    const z = L.arena ? 7 : L.length
    for (let i = 0; i < 7; i++)
      world.put(
        'b',
        coord(z) + s * 2.65,
        i * 0.582 + 0.29,
        -z,
        i % 3 === 0 ? 1.22 : 0.91,
        0.55,
        1.16,
        '777d84',
      )
    for (let j = 0; j < 6; j++) {
      const a = ((j + 0.5) * PI) / 12
      world.put(
        'b',
        coord(z) + s * 2.67 * Math.cos(a),
        4 + 2.67 * Math.sin(a),
        -z,
        1,
        0.68,
        1.18,
        'a4a295',
        0,
        0,
        a * s,
      )
    }
    for (let i = 0; i < 8; i++)
      world.put(
        't',
        coord(z) + s * (3.5 + rng()),
        4 + rng(),
        -z,
        0.18,
        0.98,
        0.22,
        p[5],
      )
  }
  for (const h of L.hazards) {
    const x = coord(h.z) + h.x
    if (h.kind === 'hurdle') {
      world.put('l', x, 0.41, -h.z, 0.43, 7.9, 0.43, '90482a', 0, 0, PI / 2)
      for (let d = -3; d <= 3; d += 1.5)
        world.put(
          'l',
          x + d,
          0.41,
          -h.z,
          0.461,
          0.145,
          0.461,
          'e89749',
          0,
          0,
          PI / 2,
        )
    } else if (h.kind === 'weave') {
      world.put('r', x, 0.82, -h.z, 1.98, 1.7, 1.16, '56667a')
      world.put('r', x, 1.94, -h.z, 1.44, 0.604, 0.98, p[3])
    }
  }
  world.finish(scene)
  return (x, z) => {
    far.position.set(x, 0, -z)
    dome.position.set(x, 0, -z)
    sun.position.set(x + 8, 16, -z + 1)
    sun.target.position.set(x, 0, -z - 6)
  }
}
