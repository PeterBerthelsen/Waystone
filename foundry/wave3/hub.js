import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { buildLand } from './land.js'
import { itinerary } from './world.js'
const { games, plan, assets, portal } = window.WILD
const $ = (id) => document.getElementById(id)
const names = ['Clover Coast', 'Frostpine', 'Copper Vale', 'Starfall']
const crewNames = ['Fern', 'Poppy', 'Bram', 'Thimble', 'Pip', 'Moss']
const icons = [
  'M3 5h18l-9 16L3 5zm0 0 5 5h8l5-5m-13 5 4 11 4-11-4-5-4 5',
  'M4 21h16M12 21v-7m0-12L4 15h16L12 2Zm0 7-3 6m3-6 3 6',
  'M12 2l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z',
  'M2 19 8 6l4 8 4-12 6 17ZM9 19l3-5',
]
const icon = (i) =>
  '<svg viewBox="0 0 24 24"><path d="' + icons[i] + '"/></svg>'
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const pref = 'waystone-wildways-1'
let store = {}
try {
  store = JSON.parse(localStorage.getItem(pref)) || {}
} catch {}
let zone = store.zone || 0,
  hero = store.hero || 0,
  seed = store.seed || 617,
  style = store.style || 'walk'
let rewards = store.rewards || {},
  trail = store.trail || 'honey'
const canvas = $('land'),
  keys = new Set(),
  mouse = new T.Vector2(),
  ray = new T.Raycaster()
const renderer = new T.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
})
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65))
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-10, 10, 6, -6, 0.1, 96)
const sun = new T.DirectionalLight(0xffefd1, 2.12)
sun.castShadow = true
Object.assign(sun.shadow.camera, {
  left: -16,
  right: 16,
  top: 16,
  bottom: -16,
  near: 0.1,
  far: 65,
})
sun.shadow.mapSize.set(1536, 1536)
sun.shadow.normalBias = 0.022
sun.shadow.bias = -0.0004
sun.shadow.camera.updateProjectionMatrix()
scene.add(sun, sun.target, new T.HemisphereLight(0xfff8ee, 0xc6d2ec, 1.94))
const resize = () => {
  const aspect = innerWidth / innerHeight,
    half = Math.max(4.74, Math.min(6.55, 6.35 / aspect))
  Object.assign(camera, {
    left: -half * aspect,
    right: half * aspect,
    top: half,
    bottom: -half,
  })
  camera.updateProjectionMatrix()
  renderer.setSize(innerWidth, innerHeight, false)
}
resize()
window.addEventListener('resize', resize)
const bits = {},
  loaded = {},
  pool = []
const loader = new GLTFLoader()
const trailColors = {
  honey: '#ffda59',
  jade: '#83ffdd',
  rose: '#ff82bd',
  sky: '#92e7ff',
}
const thresholds = { honey: 0, jade: 3, rose: 12, sky: 30 }
const currentBalance = () => Object.values(rewards).reduce((a, b) => a + b, 0)
let party = [],
  route = [],
  land,
  selected = -1,
  buttons = [],
  entries = [],
  frame = null,
  toastTimer
const focus = new T.Vector3(),
  dest = new T.Vector3()
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
function save() {
  try {
    localStorage.setItem(
      pref,
      JSON.stringify({ zone, hero, seed, style, rewards, trail }),
    )
    $('saved').textContent = 'Progress is saved in this browser.'
  } catch {
    $('saved').textContent =
      'Storage unavailable. Progress lasts until this tab closes.'
  }
}
function toast(text) {
  $('toast').textContent = text
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 3000)
}
function completed(g) {
  return g.design.stages.filter((_, i) => rewards[g.id + '-' + i]).length
}
function totals() {
  $('balance').textContent = currentBalance()
  $('total').textContent =
    games.filter((g) => completed(g) === 3).length + '/37'
  updateTrailMenu()
}
function updateTrailMenu() {
  $('trail').replaceChildren()
  for (const [key, price] of Object.entries(thresholds)) {
    const item = new Option(
      key[0].toUpperCase() +
        key.slice(1) +
        (price > currentBalance() ? ' · ' + price + ' crystals' : ''),
      key,
    )
    item.disabled = price > currentBalance()
    $('trail').add(item)
  }
  $('trail').value = trail
}
async function init() {
  await Promise.all(
    Object.entries(assets).map(async ([k, v]) => {
      bits[k] = Uint8Array.from(atob(v), (x) => x.charCodeAt(0))
      const model = await loader.parseAsync(bits[k].slice().buffer, '')
      loaded[k] = model
    }),
  )
  for (const d of plan.cast) {
    const { scene: root, animations } = loaded[d.species]
    root.traverse((o) => {
      if (o.isMesh) o.castShadow = true
    })
    const mixer = new T.AnimationMixer(root)
    const clips = Object.fromEntries(
      animations.map((a) => [a.name.split('_').pop(), mixer.clipAction(a)]),
    )
    const group = new T.Group()
    const ellipse = new T.Mesh(
      new T.CircleGeometry(0.47, 28).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({
        color: 0x102a24,
        transparent: true,
        opacity: 0.21,
        depthWrite: false,
      }),
    )
    group.add(ellipse, root)
    group.visible = false
    scene.add(group)
    pool.push({
      group,
      root,
      clips,
      mixer,
      active: null,
      tag: d.species,
      shadow: ellipse,
    })
  }
  for (const mode of plan.gait)
    $('style').add(
      new Option(
        mode.cycle[0].toUpperCase() + mode.cycle[0].slice(1),
        mode.cycle[0],
      ),
    )
  $('style').value = style
  totals()
  build(zone, 0)
  $('loading').hidden = true
  canvas.focus()
  requestAnimationFrame(tick)
}
function select(i) {
  if (i === selected) return
  selected = i
  const g = entries[i]
  $('type').textContent = g.genre + '  ·  ' + completed(g) + '/3 stages'
  $('title').textContent = g.design.title
  $('symbol').innerHTML = icon(zone)
  const n = g.design.stages.findIndex((_, j) => !rewards[g.id + '-' + j])
  $('quest').textContent =
    (n < 0 ? 'Mastered · ' : '+' + g.spec.reward + ' ◆  ·  ') +
    g.goals[Math.max(0, n)]
  buttons.forEach((b, j) => b.classList.toggle('active', j === i))
}
function redrawParty(node) {
  party.forEach((x) => (x.group.visible = false))
  party = [0, 1, 2].map((offset) => pool[(hero + offset) % pool.length])
  party.forEach((actor, i) => {
    actor.group.visible = true
    actor.group.scale.setScalar(i ? 0.87 : 1.1)
    const x = node.x + [0.12, -1.12, 1.45][i],
      z = node.z + [2.65, 2.24, 2.28][i]
    let pos = { x, z }
    if (!land.map.walkable(x, z)) {
      pos =
        [0.4, 0.8, 1.2, 1.6]
          .map((n) => ({ x: x + (x < node.x ? 1 : -1) * n, z: z + 0.55 }))
          .find((v) => land.map.walkable(v.x, v.z)) || node
    }
    actor.group.position.set(
      pos.x,
      land.map.surface(pos.x, pos.z) + 0.035,
      pos.z,
    )
    actor.root.rotation.y = [0.16, 0.48, -0.34][i]
  })
  route = []
  focus.copy(party[0].group.position)
}
function build(index, gate) {
  zone = (index + 4) % 4
  entries = games.filter((g) => g.zone === zone)
  selected = -1
  land?.dispose()
  const params = {
    ...plan.world[zone],
    archHeight: plan.prop.find((p) => p.mesh === 'arch').height / 100,
  }
  land = buildLand(scene, loaded, params, seed + zone * 177, zone, entries)
  $('labels').replaceChildren()
  buttons = entries.map((g, i) => {
    const b = document.createElement('button')
    b.innerHTML =
      '<b>' +
      (completed(g) === 3
        ? '✓'
        : String(games.indexOf(g) + 1).padStart(2, '0')) +
      '</b>' +
      g.genre
    b.title = g.design.title
    b.onclick = () => {
      select(i)
      play()
    }
    $('labels').append(b)
    return b
  })
  $('regionName').textContent = names[zone]
  $('dots').innerHTML = names
    .map((_, i) => '<i class="' + (i === zone ? 'on' : '') + '"></i>')
    .join('')
  redrawParty(land.map.nodes[gate])
  select(gate)
  save()
}
let last = performance.now()
const sparks = new T.Group()
scene.add(sparks)
const dustMat = new T.MeshBasicMaterial({ color: trailColors[trail] })
const sparkGeo = new T.OctahedronGeometry(0.067)
for (let i = 0; i < 18; i++) {
  const s = new T.Mesh(sparkGeo, dustMat)
  s.userData.life = 0
  s.visible = false
  sparks.add(s)
}
let traveled = 0
function walk(actor, dx, dz, dt, mode, speed = 1) {
  const mag = Math.hypot(dx, dz)
  const go = mag > 0.001
  const d = plan.gait.find((m) => m.cycle[0] === mode)
  const v = actor.group.position
  let moved = 0
  if (go) {
    const maxSpeed =
      (2.6 * d.cycle[1] * 0.01 * 24 * actor.group.scale.x) / d.frames
    const step = Math.min(mag, Math.min(speed, maxSpeed) * dt)
    const u = (dx / mag) * step,
      w = (dz / mag) * step
    const ox = v.x,
      oz = v.z
    if (land.map.walkable(v.x + u, v.z)) v.x += u
    if (land.map.walkable(v.x, v.z + w)) v.z += w
    moved = Math.hypot(v.x - ox, v.z - oz)
    const yaw = Math.atan2(dx, dz),
      angle = actor.root.rotation.y
    actor.root.rotation.y +=
      Math.atan2(Math.sin(yaw - angle), Math.cos(yaw - angle)) *
      Math.min(1, dt * 15)
  }
  const label = moved > 0.0001 ? mode : 'idle'
  if (actor.active !== label) {
    const next = actor.clips[label].reset().play()
    if (actor.active)
      next.crossFadeFrom(actor.clips[actor.active], 0.135, false)
    actor.active = label
  }
  if (label !== 'idle')
    actor.clips[label].timeScale = Math.min(
      2.6,
      ((moved / Math.max(0.0001, dt)) * d.frames) /
        (24 * d.cycle[1] * 0.01 * actor.group.scale.x),
    )
  actor.mixer.update(reduced && label === 'idle' ? 0 : dt)
  v.y = land.map.surface(v.x, v.z) + 0.033
  if (actor === party[0] && !reduced && (traveled += moved) > 0.31) {
    traveled = 0
    const s = sparks.children.find((p) => p.userData.life <= 0)
    if (s) {
      s.position.copy(v)
      s.position.x += Math.random() * 0.36 - 0.18
      s.userData.life = 0.55
      s.visible = true
    }
  }
  return moved
}
function tick() {
  requestAnimationFrame(tick)
  const now = performance.now(),
    dt = Math.min(0.05, (now - last) / 1000)
  last = now
  if (frame || document.hidden) return
  const lead = party[0],
    v = lead.group.position
  const held = (...codes) => (codes.some((c) => keys.has(c)) ? 1 : 0)
  let dx = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'),
    dz = held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW')
  if (dx || dz) route = []
  if (route.length) {
    dx = route[0].x - v.x
    dz = route[0].z - v.z
    if (Math.hypot(dx, dz) < 0.09) route.shift()
  }
  const gait =
    held('ShiftLeft', 'ShiftRight') || (route.length && style === 'walk')
      ? 'run'
      : style
  const speed = { walk: 2.4, run: 4.55, hop: 2.7, sneak: 1.48, march: 2.4 }[
    gait
  ]
  const movement = walk(lead, dx, dz, dt, gait, speed)
  if (!movement && route.length && Math.hypot(dx, dz) > 0.12) route = []
  for (let i = 1; i < 3; i++) {
    const a = party[i],
      w = a.group.position
    const r = dist(v, w),
      follow = r > 2.22
    if (r > 6) {
      const dest = itinerary(land.map, w, v)
      if (dest?.length) w.set(dest[0].x, v.y, dest[0].z)
    }
    walk(
      a,
      follow ? v.x - w.x : 0,
      follow ? v.z - w.z : 0,
      dt,
      r > 3 ? 'run' : gait,
      Math.min(speed * 1.3, (r - 1.5) * 2.8),
    )
  }
  for (const p of sparks.children)
    if (p.visible) {
      p.userData.life -= dt
      p.visible = p.userData.life > 0
      p.position.y += dt * 0.65
      p.scale.setScalar(Math.max(0.01, p.userData.life * 2))
    }
  let near = 0,
    min = Infinity
  land.map.nodes.forEach((n, i) => {
    const d = dist(v, n)
    if (d < min) {
      min = d
      near = i
    }
  })
  select(near)
  focus.lerp(v, 1 - Math.exp(-dt * 8))
  dest.copy(focus)
  dest.z -= 0.88
  dest.y += 0.44
  camera.position.copy(dest).add(new T.Vector3(3.45, 14.4, 19.2))
  camera.lookAt(dest)
  camera.updateMatrixWorld()
  sun.position.copy(dest).add(new T.Vector3(-9, 17, 8))
  sun.target.position.copy(dest)
  land.gateHp.forEach(({ point, gem, base, halo }, i) => {
    const t = reduced ? 0 : now / 1000
    gem.rotation.y = t * 1.7 + i
    gem.position.y = base + 1.26 + 0.112 * Math.sin(t * 2 + i)
    halo.material.color.set(i === near ? 0xffdc62 : 0xd2fff4)
    const p = point.clone().project(camera)
    const b = buttons[i]
    const left = ((p.x + 1) * innerWidth) / 2,
      top = ((1 - p.y) * innerHeight) / 2
    b.hidden =
      top < 84 || top > innerHeight - 126 || left < 56 || left > innerWidth - 56
    if (!b.hidden)
      b.style.transform =
        'translate(-50%,-100%) translate(' + left + 'px,' + top + 'px)'
  })
  renderer.render(scene, camera)
}
canvas.addEventListener('pointerdown', (e) => {
  mouse.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  ray.setFromCamera(mouse, camera)
  const pick = ray.intersectObjects(
    land.gateHp.map((g) => g.gem),
    false,
  )[0]
  if (pick) {
    select(land.gateHp.findIndex((g) => g.gem === pick.object))
    play()
    return
  }
  const panel = land.gateHp.findIndex(
    (g) =>
      ray.intersectObject(g.halo).length || ray.intersectObject(g.door).length,
  )
  if (panel >= 0) {
    select(panel)
    play()
    return
  }
  const p = ray.intersectObject(land.earth)[0]?.point
  if (!p) return
  if (!land.map.walkable(p.x, p.z)) {
    toast('Choose a clear patch of trail')
    return
  }
  route = itinerary(land.map, party[0].group.position, p) || []
})
function play() {
  if (frame) return
  keys.clear()
  route = []
  const game = entries[selected]
  $('playing').textContent = game.design.title
  $('objective').textContent =
    'Bonus · ' +
    game.goals[
      Math.max(
        0,
        game.design.stages.findIndex((_, i) => !rewards[game.id + '-' + i]),
      )
    ]
  $('player').hidden = false
  $('hud').hidden = true
  $('labels').hidden = true
  window.waystonePortal = {
    game: game.design,
    skin: bits[party[0].tag],
    win(i, flags) {
      if (!Number.isInteger(i) || i < 0 || i > 2) return
      const key = game.id + '-' + i
      const previous = rewards[key] || 0,
        now = Math.max(
          previous,
          1 + (flags[game.spec.medal] ? game.spec.reward : 0),
        )
      rewards[key] = now
      if (now > previous)
        toast('Stage clear · +' + (now - previous) + ' crystals')
      $('objective').textContent =
        i === 2 ? 'Journey complete' : 'Next bonus · ' + game.goals[i + 1]
      totals()
      save()
    },
  }
  frame = document.createElement('iframe')
  frame.title = game.design.title
  frame.srcdoc = portal
  frame.onload = () => frame?.focus()
  $('player').append(frame)
}
$('play').onclick = play
$('back').onclick = () => {
  frame?.remove()
  frame = null
  delete window.waystonePortal
  $('player').hidden = true
  $('hud').hidden = false
  $('labels').hidden = false
  buttons[selected].querySelector('b').textContent =
    completed(entries[selected]) === 3
      ? '✓'
      : String(games.indexOf(entries[selected]) + 1).padStart(2, '0')
  const prior = selected
  selected = -1
  select(prior)
  canvas.focus()
}
function journal() {
  const list = $('list')
  list.replaceChildren()
  for (const [i, g] of games.entries()) {
    const label = [g.design.title, g.genre, names[g.zone], g.id, g.summary]
      .join(' ')
      .toLowerCase()
    if (!label.includes($('find').value.trim().toLowerCase())) continue
    const b = document.createElement('button')
    b.className = 'item'
    b.innerHTML =
      '<div class="seal">' +
      icon(g.zone) +
      '</div><div class="grow">' +
      g.design.title +
      '<small>' +
      g.genre +
      ' · ' +
      names[g.zone] +
      '</small></div><strong>' +
      completed(g) +
      '/3</strong>'
    b.onclick = () => {
      $('journal').close()
      build(g.zone, games.filter((x) => x.zone === g.zone).indexOf(g))
      play()
    }
    list.append(b)
  }
  if (!list.childElementCount)
    list.textContent = 'No match. Try a genre or a world name.'
}
$('find').oninput = journal
$('journalOpen').onclick = () => {
  keys.clear()
  $('find').value = ''
  journal()
  $('journal').showModal()
}
$('party').onclick = () => {
  keys.clear()
  $('crew').replaceChildren()
  for (const [i, d] of plan.cast.entries()) {
    const b = document.createElement('button')
    b.className = 'item' + (hero === i ? ' chosen' : '')
    const img = document.createElement('div')
    img.className = 'portrait'
    img.style.backgroundImage =
      'url(data:image/png;base64,' + window.WILD.crew + ')'
    img.style.backgroundSize = '820% auto'
    img.style.backgroundPosition = 50 + (i - 2.5) * 17.7 + '% 28%'
    b.append(img)
    const t = document.createElement('span')
    t.innerHTML =
      crewNames[i] + '<small>' + d.species + ' · ' + d.gear + '</small>'
    b.append(t)
    b.onclick = () => {
      hero = i
      redrawParty(land.map.nodes[selected])
      save()
      $('wardrobe').close()
    }
    $('crew').append(b)
  }
  $('wardrobe').showModal()
}
$('style').onchange = (e) => {
  style = e.target.value
  save()
}
$('trail').onchange = (e) => {
  trail = e.target.value
  dustMat.color.set(trailColors[trail])
  save()
}
$('help').onclick = $('world').onclick = () => {
  keys.clear()
  $('seed').value = seed
  $('guide').showModal()
}
$('roll').onclick = () => {
  if (!$('seed').checkValidity()) return $('seed').reportValidity()
  const value = Number($('seed').value)
  seed =
    value > 0 && value !== seed ? value : 1 + Math.floor(Math.random() * 99998)
  build(zone, 0)
  $('guide').close()
  toast('New terrain · Seed ' + seed)
}
$('next').onclick = () => build(zone + 1, 0)
$('prev').onclick = () => build(zone - 1, 0)
document.querySelectorAll('dialog').forEach((d) => {
  d.querySelector('.close').onclick = () => d.close()
  d.onclick = (e) => {
    if (e.target === d) d.close()
  }
})
window.onkeydown = (e) => {
  if (
    frame ||
    document.querySelector('dialog[open]') ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey
  )
    return
  if (e.code === 'Enter' && e.target.tagName === 'BUTTON') return
  if (e.code === 'Enter' && !e.repeat) play()
  if (e.code === 'KeyJ') $('journalOpen').click()
  if (e.code === 'KeyC') $('party').click()
  if (e.code.startsWith('Arrow')) e.preventDefault()
  keys.add(e.code)
}
window.onkeyup = (e) => keys.delete(e.code)
window.onblur = () => keys.clear()
init().catch((e) => {
  $('loading').textContent = 'Could not load world · ' + e.message
  console.error(e)
})
