import * as T from 'three'
import { loadActor, cast } from '../render/cast.js'
import { walkSheet } from '../render/cutout.js'
import { dialog } from '../host/ui.js'
export async function booth() {
  const { el, q, note } = dialog(
    'Character review',
    '<div class="row"><select aria-label="Model" id="modelId"></select><select aria-label="Clip" id="clip"></select></div><canvas aria-label="Character preview" style="display:block;width:100%;background:radial-gradient(#434965,#151829);border-radius:12px"></canvas><div class="row"><button id="spin">Rotate</button><button id="side">Side</button><button id="rear">Rear</button><button id="front">Front</button><button id="freeze">Pause</button><button id="sheetExport">Contact sheet</button></div>',
  )
  el.classList.add('broad')
  const renderer = new T.WebGLRenderer({
    canvas: q('canvas'),
    alpha: true,
    antialias: true,
    preserveDrawingBuffer: true,
  })
  renderer.setSize(1152, 666, false)
  renderer.setPixelRatio(1)
  const scene = new T.Scene(),
    cam = new T.OrthographicCamera(-2.16, 2.16, 1.25, -1.25, 0.01, 50)
  const light = new T.DirectionalLight(0xffefd3, 2.2),
    rim = new T.DirectionalLight(0xb9e8ff, 1.5)
  light.position.set(4, 6, 4)
  rim.position.set(-2, 3, -4)
  scene.add(light, rim, new T.HemisphereLight(0xfeebff, 0xffc2b1, 1.65))
  cam.position.set(0, 2, 7)
  cam.lookAt(0, 1, 0)
  let actor,
    turn = false,
    anim = true,
    angle = -0.49,
    old = performance.now(),
    frame,
    version = 0
  for (const id of Object.keys(cast)) q('#modelId').add(new Option(id, id))
  async function update() {
    const n = ++version,
      id = q('#modelId').value
    const next = await loadActor(id)
    if (n !== version) {
      next.dispose()
      return
    }
    if (actor) {
      scene.remove(actor.root)
      actor.dispose()
    }
    actor = next
    actor.root.position.y =
      id === 'gull'
        ? 0.48
        : id === 'courier'
          ? 0.22
          : id === 'moon_gate'
            ? -0.15
            : 0
    scene.add(actor.root)
    q('#clip').replaceChildren()
    for (const clip of actor.clips) q('#clip').add(new Option(clip, clip))
    q('#clip').value = 'Idle'
    note(
      id === 'bramble'
        ? '11-bone quadruped · 6 animation clips'
        : {
            courier: 'Mail plane · articulated propeller',
            gull: 'Kart · driver pivot',
            moon_gate: 'Gate · sliding door',
          }[id] || 'Rigid actor · procedural motion',
    )
  }
  function loop(t) {
    const dt = Math.min((t - old) / 1000, 0.08)
    old = t
    if (turn) angle += 0.52 * dt
    if (actor) {
      actor.pose(q('#clip').value, anim ? dt : 0)
      actor.root.rotation.y = angle
    }
    renderer.render(scene, cam)
    frame = requestAnimationFrame(loop)
  }
  q('#modelId').value = 'bramble'
  q('#modelId').onchange = update
  q('#spin').onclick = () => (turn = !turn)
  q('#freeze').onclick = () => {
    anim = !anim
    q('#freeze').textContent = anim ? 'Pause' : 'Resume'
  }
  for (const [k, v] of [
    ['side', Math.PI / 2],
    ['front', 0],
    ['rear', Math.PI],
  ])
    q('#' + k).onclick = () => {
      turn = false
      angle = v
    }
  q('#sheetExport').insertAdjacentHTML(
    'afterend',
    '<button id="strip">2D fox atlas</button>',
  )
  q('#strip').onclick = () => {
    const a = document.createElement('a')
    a.download = 'fox-8directions.png'
    a.href = walkSheet('#49dbc0').toDataURL()
    a.click()
    note(
      '8 directions from right, clockwise · 8 frames each of idle, walk and run · 104 px cells',
    )
  }
  q('#sheetExport').onclick = () => {
    const c = document.createElement('canvas')
    c.width = 1728
    c.height = 666
    const ctx = c.getContext('2d')
    ctx.fillStyle = '#20283c'
    ctx.fillRect(0, 0, c.width, c.height)
    for (let i = 0; i < 3; i++) {
      actor.root.rotation.y = (i * Math.PI) / 2
      renderer.render(scene, cam)
      ctx.drawImage(q('canvas'), 288, 0, 576, 666, i * 576, 0, 576, 666)
    }
    const a = document.createElement('a')
    a.download = q('#modelId').value + '-' + q('#clip').value + '.png'
    a.href = c.toDataURL()
    a.click()
  }
  el.addEventListener('close', () => {
    version++
    cancelAnimationFrame(frame)
    actor?.dispose()
    renderer.dispose()
  })
  loop(old)
  await update()
}
