import * as T from 'three'

// A side-on orthographic course. One world unit is one simulated metre.
// Obstacles, landings, finish and tokens share the simulation's distance axis.
export function trail(theme, geometry) {
  const { cube, cone, orb, starGeo, ring, bevel, die } = geometry
  const palettes = {
    alpine: [
      '#274993',
      '#ffb49c',
      '#89aed8',
      '#eeffff',
      '#40899a',
      '#245571',
      '#cfedff',
    ],
    lagoon: [
      '#37a6d3',
      '#ffedbd',
      '#588cb0',
      '#90e2dd',
      '#20ab8c',
      '#12516b',
      '#ffd48c',
    ],
    orchard: [
      '#7664ae',
      '#ffce8d',
      '#997196',
      '#fed498',
      '#e67744',
      '#903f55',
      '#c5e87d',
    ],
    ember: [
      '#372650',
      '#ff8457',
      '#89435d',
      '#ffac59',
      '#793852',
      '#452b4d',
      '#ffac60',
    ],
  }
  const [zenith, horizon, rock, snow, leaf, bark, trailTop] =
    palettes[theme] || palettes.alpine
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-6, 6, 3, -3, 0.05, 65)
  const canvas = document.createElement('canvas')
  canvas.width = 1400
  canvas.height = 860
  let aspect = 0
  function sky(ratio) {
    const c = canvas.getContext('2d')
    const gradient = c.createLinearGradient(0, 0, 0, 580)
    gradient.addColorStop(0, zenith)
    gradient.addColorStop(1, horizon)
    c.shadowBlur = 0
    c.fillStyle = gradient
    c.fillRect(0, 0, 1400, 860)
    for (let i = 0; i < 110; i++) {
      c.fillStyle = 'rgba(255,255,240,' + (0.22 + (i % 5) * 0.095) + ')'
      c.beginPath()
      c.arc(
        (i * 479) % 1400,
        (i * 137) % 332,
        0.5 + (i % 3) * 0.46,
        0,
        Math.PI * 2,
      )
      c.fill()
    }
    c.shadowColor = '#fff0a7'
    c.shadowBlur = 62
    c.fillStyle = '#fff4cc'
    c.beginPath()
    c.ellipse(1035, 184, (62 * 1400) / (860 * ratio), 62, 0, 0, Math.PI * 2)
    c.fill()
  }
  const backdrop = new T.CanvasTexture(canvas)
  backdrop.colorSpace = T.SRGBColorSpace
  scene.background = backdrop
  scene.fog = new T.Fog(horizon, 14, 36)
  const sun = new T.DirectionalLight(0xffefcd, 2.24)
  sun.position.set(5, 9, 4)
  scene.add(sun, new T.HemisphereLight(0xfffaff, 0x909cce, 1.94))
  const lit = new T.MeshStandardMaterial({ flatShading: true, roughness: 0.87 })
  const light = new T.MeshBasicMaterial()
  const batches = new Map(),
    obj = new T.Object3D(),
    color = new T.Color()
  function add(geo, paint, x, y, z, w, h, d, rz = 0, ry = 0) {
    const key = geo.id
    let mesh = batches.get(key)
    if (!mesh) {
      mesh = new T.InstancedMesh(
        geo,
        geo === starGeo || geo === ring ? light : lit,
        260,
      )
      mesh.count = 0
      mesh.frustumCulled = false
      batches.set(key, mesh)
      scene.add(mesh)
    }
    obj.position.set(x, y, z)
    obj.scale.set(w, h, d)
    obj.rotation.set(0, ry, rz)
    obj.updateMatrix()
    mesh.setMatrixAt(mesh.count, obj.matrix)
    mesh.setColorAt(mesh.count++, color.set(paint))
  }
  const wrap = (x, span) => ((((x + span / 2) % span) + span) % span) - span / 2
  let tick = 0
  const shade = new T.Mesh(
    orb,
    new T.MeshBasicMaterial({
      color: 0x203657,
      transparent: true,
      opacity: 0.38,
    }),
  )
  scene.add(shade)
  return {
    project(r) {
      const token = new T.Vector3(0, 2.01, 0).project(camera)
      return {
        x: r.left + ((1 + token.x) * r.width) / 2,
        y: r.top + ((1 - token.y) * r.height) / 2,
      }
    },
    draw(renderer, s, actor, w, h, ready, prefs, motionDt, painted) {
      if (aspect !== w / h) {
        aspect = w / h
        sky(aspect)
        backdrop.needsUpdate = true
      }
      const portrait = painted && ready
      scene.background = portrait ? null : backdrop
      const a = s.actors[0],
        distance = a.dist
      const dt =
        ready || s.result
          ? motionDt || 0
          : Math.max(0, Math.min(0.08, (s.tick - tick) / 60))
      tick = s.tick
      // Ease out to the full course before the first jump. Projection and
      // character pose change together, while the collision axis stays put.
      const wide = w / h >= 1.25 && w >= 500
      const zoom = !actor
        ? 0
        : ready
          ? 1
          : prefs.motion
            ? 0
            : Math.max(0, 1 - s.tick / 19) ** 2
      const blend = (run, start) => run + (start - run) * zoom
      const extent = blend(
          Math.max(2.66, (4.35 * h) / w),
          Math.max(1.72, (1.32 * h) / w),
        ),
        half = (extent * w) / h
      camera.left = -half
      camera.right = half
      camera.top = extent
      camera.bottom = -extent
      const focal = blend(Math.min(2.9, half * 0.49), wide ? half * 0.48 : 0)
      const focus = blend(1.48, extent * (wide ? 0.55 : 0.21))
      camera.position.set(focal, focus + 1.64, 12)
      camera.lookAt(focal, focus, 0)
      camera.updateProjectionMatrix()
      for (const m of batches.values()) m.count = 0
      const travel = prefs.motion ? 0 : distance
      for (let i = 0; !portrait && i < 15; i++) {
        const x = focal + wrap(i * 3.8 - travel * 0.12, 57),
          z = -13 + (i % 4)
        const height = 4.6 + ((i * 11 + s.game.seed) % 6) * 0.47
        add(cone, rock, x, height / 2 - 3, z, 9, height, 6, 0, i)
        add(
          cone,
          snow,
          x,
          height * 0.84 - 2.99,
          z,
          2.9,
          height * 0.32,
          1.94,
          0,
          i,
        )
      }
      for (let i = 0; !portrait && i < 24; i++) {
        const x = focal + wrap(i * 1.69 + 0.84 - travel * 0.46, 40.56),
          z = -3 - (i % 4)
        const size = 0.43 + ((i * 19 + s.game.seed) % 9) * 0.087
        add(die, rock, x, -1.08, z, 5, 3.7, 3)
        add(cube, bark, x, 0.2, z, 0.14, 1.9, 0.13)
        for (let layer = 0; layer < 3; layer++) {
          const base = 0.24 + layer * 0.52 * size,
            r = (1.62 - 0.33 * layer) * size,
            ht = 1.3 * size
          add(cone, layer ? leaf : bark, x, base + ht * 0.5, z, r, ht, r, 0, i)
          if (theme === 'alpine')
            add(
              cone,
              snow,
              x,
              base + ht * 0.71,
              z,
              r * 0.65,
              ht * 0.63,
              r * 0.65,
              0,
              i,
            )
        }
      }
      if (!portrait) {
        add(cube, bark, 0, -10.21, 0, 54, 20, 2.35)
        add(cube, trailTop, 0, -0.12, 0, 54, 0.24, 2.42)
      }
      for (let i = 0; !portrait && i < 28; i++) {
        const x = focal + wrap(i * 1.5 - distance, 42)
        add(bevel, rock, x, -0.64, 1.13, 1.46, 0.86, 0.36)
        add(bevel, trailTop, x, -0.19, 1.16, 1.51, 0.31, 0.44)
        add(die, snow, x + 0.38, -0.34, 1.25, 0.34, 0.48 + (i % 3) * 0.12, 0.24)
        add(cube, '#78534b', x, -5.95, 1.32, 0.18, 11.35, 0.17)
        for (const side of [-1, 1])
          add(
            cube,
            bark,
            x + 0.75 + side * 0.365,
            -1.59,
            1.27,
            0.105,
            1.68,
            0.1,
            side * -0.46,
          )
        if (i % 4 === 0) {
          add(cube, bark, x, 0.32, -1, 0.09, 0.64, 0.09)
          add(orb, '#ffce6b', x, 0.66, -1, 0.34, 0.37, 0.34)
          add(cube, bark, x + 3, 0.39, -1, 6, 0.065, 0.065)
        }
      }
      for (const { d, high } of s.hurdles) {
        if (portrait) break
        const x = d - distance
        if (x < focal - half - 1 || x > focal + half + 1) continue
        const ht = high ? 1.1 : 0.7
        add(bevel, '#ad392e', x, ht * 0.5, 0, 0.73, ht, 0.89)
        add(bevel, '#ff7b45', x, ht * 0.5, 0.435, 0.63, ht - 0.1, 0.09)
        for (const sign of [-1, 1]) {
          add(
            cube,
            '#ffddb0',
            x,
            ht * 0.5,
            0.496,
            0.076,
            Math.hypot(ht - 0.18, 0.49),
            0.04,
            sign * Math.atan2(0.49, ht - 0.18),
          )
          add(cube, '#763037', x + sign * 0.3, ht * 0.5, 0.5, 0.083, ht, 0.05)
        }
        add(bevel, '#ffb15a', x, ht - 0.038, 0, 0.78, 0.095, 1.06)
        if (!a.badges.includes(d)) {
          const y =
            2.01 + (prefs.motion ? 0 : 0.052 * Math.sin(s.tick * 0.1 + d))
          add(ring, '#ffdc6b', x, y, 0, 0.94, 0.94, 0.32)
          add(
            starGeo,
            '#fff39a',
            x,
            y,
            0.07,
            0.73,
            0.73,
            0.68,
            0,
            prefs.motion ? 0 : 0.51 * Math.sin(s.tick * 0.09),
          )
        }
      }
      const end = s.opt.distance - distance
      if (!portrait && end < half + focal + 1) {
        add(cube, '#ffba4d', end, 1.59, -0.67, 0.14, 3.18, 0.14)
        for (let i = 0; i < 12; i++)
          add(
            cube,
            (i + Math.floor(i / 6)) % 2 ? '#222749' : '#ffffff',
            end + 0.12 + 0.19 * (i % 6),
            3.04 - 0.19 * Math.floor(i / 6),
            -0.67,
            0.19,
            0.19,
            0.08,
          )
      }
      const jump = Math.max(0, 6.55 - a.y)
      shade.position.set(0, 0.023, 0)
      shade.scale.set(1.17 - jump * 0.18, 0.052, 1.14)
      if (actor) {
        const name =
          ready || prefs.motion
            ? 'Idle'
            : s.result
              ? 'Bow'
              : a.ground
                ? 'Run'
                : 'Jump'
        actor.pose(name, dt, name === 'Idle' || name === 'Run', {
          externalLift: !a.ground,
        })
        actor.root.position.set(0, jump, 0)
        actor.root.rotation.set(0, blend(1.24, 0.45), 0)
        actor.root.scale.setScalar(0.62)
        if (actor.root.parent !== scene) scene.add(actor.root)
      } else add(die, '#ffb22a', 0, jump + 0.42, 0, 1.1, 1.1, 1.1)
      for (const mesh of batches.values()) {
        mesh.instanceMatrix.needsUpdate = true
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      }
      renderer.render(scene, camera)
    },
    dispose() {
      for (const m of batches.values()) m.dispose()
      lit.dispose()
      light.dispose()
      shade.material.dispose()
      backdrop.dispose()
    },
  }
}
