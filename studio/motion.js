import retries from '../content/motion/feedback.json'
import panel from './motion-panel.html'
import rows from '../content/motion/study.json'
import { actions, checkSet, rigid, motionSchema } from '../core/motion.js'
import { stage } from '../render/motion-stage.js'

function save(name, blob) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
export function lab(host, { game, api, apply, canApply } = {}) {
  const mount = api ? document.createElement('div') : host
  if (api) host.append(mount)
  const ui = mount.attachShadow({ mode: 'open' })
  ui.innerHTML = panel
  const $ = (id) => ui.getElementById(id)
  let row,
    clip,
    viewer,
    raw,
    guided,
    frame,
    ticket = 0,
    phase = 0.28,
    yaw = -0.64,
    old = performance.now(),
    running = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const takes = {}
  let name = 'Jump',
    dirty = true,
    closed = false,
    editing = false,
    overrides = structuredClone(game?.motion || {}),
    request = 0
  if (rigid.includes(game?.avatar)) $('actor').value = game.avatar
  $('close').hidden = !api
  $('close').onclick = () => host.close()
  $('live').hidden = $('glb').hidden = !api
  $('apply').hidden = !canApply
  $('editor').open = !!api
  if (api && !canApply)
    $('note').textContent =
      'To apply clips, open a 3D game that supports the fox, hare or panda.'
  const avatar = () => $('actor').value
  function status(str) {
    $('note').textContent = str
  }
  const set = () => ({ ...overrides, [name]: clip })
  function baseline() {
    const retry = retries.find(
      (r) => r.action === name && r.trial === row.trial,
    )
    $('feedback').disabled = !retry?.frames
    const active =
      retry?.frames && $('feedback').getAttribute('aria-pressed') === 'true'
    $('feedback').textContent = active ? 'Show original' : 'Show retry'
    $('rawLabel').textContent = active ? 'Qwen retry' : 'Qwen keyframes'
    return active
      ? { ...row, raw: retry.stats, frames: retry.frames, retry }
      : row
  }
  $('feedback').onclick = () => {
    const b = $('feedback')
    b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')
    metrics()
  }
  let compared
  function metrics() {
    if (!viewer) return
    compared = baseline()
    raw = compared.raw || viewer.baseline(compared)
    guided = viewer.metrics(row, clip)
    const desc = (stats) =>
      stats.penetrationCm > 0.01
        ? stats.penetrationCm.toFixed(1) + ' cm below floor'
        : stats.unsupportedPct > 0
          ? stats.unsupportedPct.toFixed(0) + '% off floor'
          : 'No floor penetration'
    $('left').textContent = desc(raw)
    $('right').textContent = desc(guided)
    $('guided').textContent = editing ? 'Adjusted motion' : 'Waystone assist'
    const details = {
      Idle: 'Follow the breath and the delayed turn of the ears.',
      Walk: 'Look for alternating strides and the opposite swing of each arm.',
      Run: 'Short airborne phases are intentional. Check the landing and the loop seam.',
      Jump: 'Watch the crouch and landing. The target is 55 cm of clearance at the apex.',
      Wave: 'Watch the wrist relative to the shoulder and count the greeting beats.',
      Bow: 'The hips counter the torso rotation to keep the feet on the floor.',
      React: 'Look for a short backward flinch followed by a slower recovery.',
    }
    $('hint').textContent =
      (compared.retry
        ? 'Qwen received the measured foot heights and one retry. ' +
          row.tokens[0] +
          ' + ' +
          compared.retry.tokens +
          ' output tokens. '
        : editing
          ? 'Clips synchronized by phase. The left side retains the keyframes. '
          : row.tokens[0] + ' vs ' + row.tokens[1] + ' output tokens. ') +
      (row === takes[name]
        ? 'Custom comparison. Both takes use your prompt.'
        : details[name]) +
      (avatar() === 'fox'
        ? ''
        : ' Both recordings use the fox motion on this rig.')
    dirty = true
  }
  function edited() {
    editing = true
    overrides[name] = clip
    metrics()
  }
  function accents(index = 0) {
    const menu = $('beats')
    menu.replaceChildren(
      ...clip.accents.map(
        ([u], i) =>
          new Option(
            'Accent ' + (i + 1) + ' · ' + Math.round(u * 100) + '%',
            i,
          ),
      ),
    )
    if (clip.accents.length) menu.value = String(index)
    menu.hidden = $('removeBeat').hidden = !clip.accents.length
    $('addBeat').disabled = clip.accents.length >= 5
    $('angles').replaceChildren()
    const accent = clip.accents[index]
    if (!accent) return
    for (const [i, key] of ['Gaze', 'Nod', 'Spread'].entries()) {
      const field = document.createElement('input'),
        l = document.createElement('label'),
        o = document.createElement('output')
      const b = motionSchema(name).properties.accents.items.items[i + 1]
      Object.assign(field, {
        type: 'range',
        min: b.minimum,
        max: b.maximum,
        value: accent[i + 1],
      })
      field.setAttribute('aria-label', key)
      o.textContent = field.value + '°'
      field.oninput = () => {
        playback(false)
        phase = accent[0]
        accent[i + 1] = Number(field.value)
        o.textContent = field.value + '°'
        edited()
      }
      l.append(key, field, o)
      $('angles').append(l)
    }
  }
  $('beats').onchange = () => {
    const i = +$('beats').value
    phase = clip.accents[i][0]
    playback(false)
    accents(i)
  }
  $('addBeat').onclick = () => {
    const u = Math.round(phase * 1000) / 1000
    if (
      u < 0.05 ||
      u > 0.95 ||
      clip.accents.some(([x]) => Math.abs(x - u) < 0.049)
    )
      return status(
        'Scrub to an empty spot between 5% and 95%, at least 5% apart.',
      )
    const beat = [u, 0, 0, 0]
    clip.accents.push(beat)
    clip.accents.sort((a, b) => a[0] - b[0])
    playback(false)
    edited()
    accents(clip.accents.indexOf(beat))
    status('Accent added.')
  }
  $('removeBeat').onclick = () => {
    clip.accents.splice(+$('beats').value, 1)
    edited()
    accents()
  }
  function sliders() {
    accents()
    $('sliders').replaceChildren()
    for (const id of ['seconds', 'energy', 'weight', 'follow', 'height']) {
      if (clip[id] === undefined) continue
      const l = document.createElement('label'),
        out = document.createElement('output'),
        field = document.createElement('input')
      const range = motionSchema(name).properties[id],
        title =
          {
            seconds: 'Duration (s)',
            follow: 'Follow-through',
            height: 'Height (m)',
          }[id] || id[0].toUpperCase() + id.slice(1)
      out.textContent = clip[id].toFixed(2)
      Object.assign(field, {
        type: 'range',
        min: range.minimum,
        max: range.maximum,
        step: 0.01,
        value: clip[id],
      })
      field.setAttribute('aria-label', title)
      field.oninput = () => {
        clip[id] = +field.value
        out.textContent = clip[id].toFixed(2)
        editing = true
        overrides[name] = clip
        metrics()
      }
      l.append(title, field, out)
      $('sliders').append(l)
    }
  }
  function select(next, resetPhase = true) {
    request++
    $('compare').disabled = $('create').disabled = false
    name = next
    row =
      takes[name] ||
      rows.find((r) => r.action === name && r.trial === +$('trial').value)
    clip = structuredClone(overrides[name] || row.clip)
    editing = !!overrides[name]
    if (resetPhase) phase = 0
    $('brief').textContent = row.prompt
    $('prompt').value = row.prompt
    for (const b of ui.querySelectorAll('.tabs button'))
      b.setAttribute('aria-pressed', b.textContent === name)
    sliders()
    metrics()
  }
  for (const action of actions) {
    const b = document.createElement('button')
    b.textContent = action
    b.onclick = () => select(action)
    ui.querySelector('.tabs').append(b)
  }
  async function load() {
    const id = ++ticket
    const canvas = $('actors')
    const fresh = document.createElement('canvas')
    fresh.id = 'actors'
    fresh.setAttribute('aria-label', canvas.getAttribute('aria-label'))
    canvas.replaceWith(fresh)
    viewer?.dispose()
    viewer = null
    let start
    fresh.onpointerdown = (e) => {
      start = [e.clientX, yaw]
      fresh.setPointerCapture(e.pointerId)
    }
    fresh.onpointermove = (e) => {
      if (fresh.hasPointerCapture(e.pointerId))
        camera(start[1] + (e.clientX - start[0]) * 0.011)
    }
    try {
      const next = await stage(fresh, avatar())
      if (id !== ticket || closed) {
        next.dispose()
        return
      }
      viewer = next
      metrics()
    } catch (e) {
      status('Preview unavailable. ' + e.message)
    }
  }
  function camera(n) {
    yaw = n
    dirty = true
    for (const b of ui.querySelectorAll('[data-angle]'))
      b.setAttribute('aria-pressed', n === +b.dataset.angle)
  }
  for (const b of ui.querySelectorAll('[data-angle]'))
    b.onclick = () => camera(+b.dataset.angle)
  $('actor').onchange = load
  $('trial').onchange = () => {
    delete takes[name]
    select(name)
    status(
      editing
        ? 'Kept your edits. Use Restore trial for the recorded pair.'
        : 'Loaded both recorded clips.',
    )
  }
  $('restore').onclick = () => {
    delete takes[name]
    delete overrides[name]
    select(name)
    status('Original assisted take restored.')
  }
  $('save').onclick = () =>
    save(
      avatar() + '-motion.json',
      new Blob([JSON.stringify(set(), null, 2)], { type: 'application/json' }),
    )
  $('importMotion').onclick = () => $('readMotion').click()
  $('readMotion').onchange = async (e) => {
    const f = e.target.files[0]
    e.target.value = ''
    if (!f) return
    try {
      if (f.size > 64000) throw Error('Select a motion JSON under 64 KB.')
      const data = checkSet(JSON.parse(await f.text()))
      overrides = { ...overrides, ...data }
      select(Object.keys(data)[0])
      status('Loaded ' + Object.keys(data).length + ' clips.')
    } catch (e) {
      status(e.message)
    }
  }
  async function generate(compare) {
    const n = ++request
    $('compare').disabled = $('create').disabled = true
    status('Directing ' + name + ' locally…')
    try {
      const result = await api(compare ? 'motion-compare' : 'motion', {
        action: name,
        prompt: $('prompt').value,
      })
      const next = compare ? result.clip : result
      if (closed || n !== request) return
      overrides[name] = checkSet({ [name]: next })[name]
      clip = overrides[name]
      phase = 0
      editing = true
      if (compare && result.frames) {
        row = takes[name] = result
        editing = false
        $('brief').textContent = result.prompt
      }
      sliders()
      metrics()
      status(
        result.warning ||
          (editing
            ? 'New take ready. Previous keyframes remain on the left.'
            : 'Both takes ready.'),
      )
    } catch (e) {
      if (n === request) status(e.message)
    } finally {
      if (n === request) $('compare').disabled = $('create').disabled = false
    }
  }
  $('create').onclick = () => generate(false)
  $('compare').onclick = () => generate(true)
  $('glb').onclick = async () => {
    const actor = avatar()
    try {
      save(
        actor + '.glb',
        await api('motion.glb', { avatar: actor, motion: set() }),
      )
      status('Baked the selected and edited clips.')
    } catch (e) {
      status(e.message)
    }
  }
  $('apply').onclick = async () => {
    try {
      await apply({ ...game, avatar: avatar(), motion: checkSet(set()) })
      host.close()
    } catch (e) {
      status(e.message)
    }
  }
  function playback(flag) {
    running = flag
    $('toggle').textContent = running ? 'Pause' : 'Play'
    dirty = true
  }
  $('toggle').onclick = () => playback(!running)
  $('resetTime').onclick = () => {
    phase = 0
    playback(false)
  }
  $('time').oninput = () => {
    phase = +$('time').value / 1000
    playback(false)
  }
  function timeline() {
    const c = $('timeline'),
      w = c.clientWidth,
      h = c.clientHeight,
      r = Math.min(2, devicePixelRatio)
    if (!w || !h) return
    if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) {
      c.width = Math.round(w * r)
      c.height = Math.round(h * r)
    }
    const ctx = c.getContext('2d')
    ctx.setTransform(r, 0, 0, r, 0, 0)
    ctx.clearRect(0, 0, w, h)
    const max = Math.max(3, raw.peakFootCm, guided.peakFootCm),
      min = -Math.max(2, raw.penetrationCm, guided.penetrationCm)
    const y = (n) => 5 + ((max - n) / (max - min)) * (h - 10)
    ctx.strokeStyle = '#8494ac'
    ctx.setLineDash([4, 4])
    ctx.beginPath()
    ctx.moveTo(0, y(0))
    ctx.lineTo(w, y(0))
    ctx.stroke()
    ctx.setLineDash([])
    for (const [d, id, color] of [
      [raw, 'rawY', '#ffa187'],
      [guided, 'guideY', '#66eac2'],
    ]) {
      const values = d.contact
      ctx.beginPath()
      ctx.strokeStyle = color
      ctx.lineWidth = 1.8
      values.forEach((v, i) => ctx.lineTo((w * i) / (values.length - 1), y(v)))
      ctx.stroke()
      const point = values[Math.round(phase * (values.length - 1))]
      $(id).textContent = point.toFixed(1)
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(w * phase, y(point), 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.fillStyle = '#66eac2'
    for (const [t] of clip.accents) ctx.fillRect(t * w - 1, h - 5, 3, 5)
    ctx.fillStyle = '#f5f9ff'
    ctx.fillRect(phase * w, 0, 1, h)
  }
  const observer = new ResizeObserver(() => {
    dirty = true
  })
  observer.observe(ui.querySelector('.stage'))
  function paint() {
    if (!viewer) return
    viewer.draw(compared, clip, phase, yaw)
    $('counter').textContent =
      (phase * clip.seconds).toFixed(2) + ' / ' + clip.seconds.toFixed(2) + ' s'
    $('time').value = Math.round(phase * 1000)
    timeline()
    dirty = false
  }
  function loop(t) {
    const dt = Math.max(0, Math.min(0.1, (t - old) / 1000))
    old = t
    if (viewer && running && !document.hidden) {
      phase = (phase + (dt * Number($('rate').value)) / clip.seconds) % 1
      dirty = true
    }
    if (dirty) paint()
    frame = requestAnimationFrame(loop)
  }
  select(name, false)
  camera(yaw)
  playback(running)
  load()
  frame = requestAnimationFrame(loop)
  host.addEventListener(
    'close',
    () => {
      closed = true
      cancelAnimationFrame(frame)
      observer.disconnect()
      viewer?.dispose()
      host.remove()
    },
    { once: true },
  )
}
