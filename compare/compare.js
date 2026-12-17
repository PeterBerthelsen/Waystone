'use strict'
const $ = (s) => document.querySelector(s)
const $$ = (s) => [...document.querySelectorAll(s)]
const types = ['direct', 'waystone']
const names = ['Qwen4 alone', 'With Waystone']
const sources = (window.gameSources = Object.create(null))
const requests = new Map()
const release = window.waystoneRelease
let current, toastTimer, resizeFrame
function load(key) {
  if (sources[key]) return Promise.resolve(sources[key])
  if (!requests.has(key)) {
    requests.set(
      key,
      new Promise((resolve, reject) => {
        const s = document.createElement('script')
        s.src = 'games/' + key + '.js'
        s.onload = () => resolve(sources[key])
        s.onerror = () => {
          requests.delete(key)
          reject(Error('Could not open this game. Check the site files.'))
        }
        document.head.append(s)
      }),
    )
  }
  return requests.get(key)
}
function notify(message) {
  const toast = $('#toast')
  document.querySelector('dialog[open]')?.append(toast)
  if (!document.querySelector('dialog[open]')) document.body.append(toast)
  toast.hidden = false
  toast.textContent = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.hidden = true), 2300)
}
async function copy(text) {
  try {
    await navigator.clipboard.writeText(text)
  } catch {
    const t = document.createElement('textarea')
    t.value = text
    ;(document.querySelector('dialog[open]') || document.body).append(t)
    t.focus()
    t.select()
    const ok = document.execCommand('copy')
    t.remove()
    if (!ok) {
      prompt('Copy the selected text', text)
      return
    }
  }
  notify('Copied to clipboard')
}
function label(el, text) {
  el.title = text
  el.setAttribute('aria-label', text)
}
function size(el) {
  const frame = el.querySelector('iframe')
  if (!frame) return
  const box = frame.parentElement
  const w = box.clientWidth,
    h = box.clientHeight
  const minWidth = w < h ? 440 : 960
  const factor = Math.min(1, w / minWidth, h / 585)
  if (!factor) return
  frame.style.width = Math.ceil(w / factor) + 'px'
  frame.style.height = Math.ceil(h / factor) + 'px'
  frame.style.transform = 'scale(' + factor + ')'
}
function expand(el, on) {
  el.classList.toggle('big', on)
  document.body.classList.toggle('large', on)
  for (const e of $$('header,.hero,.prompt,.bottom,article'))
    if (e !== el) e.inert = on
  const btn = el.querySelector('.expand')
  label(
    btn,
    on
      ? 'Return to comparison'
      : 'Expand ' + el.querySelector('h2').textContent,
  )
  btn.querySelector('use').setAttribute('href', on ? '#contract' : '#expand')
  size(el)
}
function player(index, id, run) {
  const key = id + '-' + types[index]
  const el = $('#player').content.firstElementChild.cloneNode(true)
  const q = (s) => el.querySelector(s)
  const poster = q('.poster'),
    view = q('.viewport'),
    reset = q('.reset'),
    stop = q('.stop'),
    zoom = q('.expand')
  const name =
    id === 'race' ? ['Qwen4 + fixes', 'Waystone recipe'][index] : names[index]
  if (index) el.classList.add('engine')
  q('.id').innerHTML = index
    ? '<img src="mark.svg" alt="">After'
    : '<svg><use href="#code"/></svg>Before'
  q('h2').textContent = name
  q('.control').textContent = run.controls[index]
  poster.querySelector('img').src = 'posters/' + key + '.jpg'
  label(poster, 'Play ' + name)
  label(reset, 'Restart ' + name)
  label(stop, 'Close ' + name)
  label(zoom, 'Expand ' + name)
  let token = 0
  function close() {
    token++
    if (el.classList.contains('big')) expand(el, false)
    q('iframe')?.remove()
    poster.hidden = false
    stop.hidden = reset.hidden = true
    el.classList.remove('active')
    poster.focus({ preventScroll: true })
  }
  async function play() {
    const ticket = ++token
    try {
      const source = await load(key)
      if (ticket !== token || !el.isConnected) return
      q('iframe')?.remove()
      const frame = document.createElement('iframe')
      frame.title = name + ' · ' + id
      frame.setAttribute('sandbox', 'allow-scripts')
      frame.setAttribute('allow', 'fullscreen; focus-without-user-activation *')
      frame.referrerPolicy = 'no-referrer'
      // Preserve the downloaded original. The embedded player only starts the game and routes Escape.
      const button = index
        ? '#play'
        : {
            runner: '#startBtn',
            match3: '#overlay-btn',
            race: '#menuPanel button',
          }[id]
      const policy =
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; base-uri 'none'; form-action 'none'\">"
      const boot =
        '<script>addEventListener("DOMContentLoaded",()=>{document.querySelector("' +
        button +
        '")?.click();if(!document.querySelector("#play")){const el=document.querySelector("canvas")||document.body;el.tabIndex=-1;el.style.outline="none";el.focus({preventScroll:true})}},{once:true});addEventListener("keydown",e=>{if(e.key==="Escape")parent.postMessage("shrink","*")})</script>'
      frame.srcdoc = source.replace(/<head>/i, () => '<head>' + policy + boot)
      frame.onload = () => {
        if (
          ticket === token &&
          el.isConnected &&
          document.activeElement !== frame
        )
          frame.contentWindow.focus()
      }
      view.append(frame)
      poster.hidden = true
      reset.hidden = stop.hidden = false
      el.classList.add('active')
      size(el)
    } catch (error) {
      close()
      notify(error.message)
    }
  }
  poster.onclick = reset.onclick = play
  zoom.onclick = () => {
    expand(el, !el.classList.contains('big'))
    if (!q('iframe')) play()
    else q('iframe').focus({ preventScroll: true })
  }
  stop.onclick = close
  return el
}
function show(id) {
  if (!Object.hasOwn(window.runs, id)) id = 'runner'
  if (current === id) return
  const active = $('.big')
  if (active) expand(active, false)
  current = id
  const run = window.runs[id]
  for (const btn of $$('[data-game]'))
    btn.setAttribute('aria-pressed', String(btn.dataset.game === id))
  $('#brief').textContent = run.brief
  $('#games').replaceChildren(...types.map((_, i) => player(i, id, run)))
  $('#credit').textContent = 'Local model · ' + run.model
  $('#system').textContent = run.system
  $('#follow').textContent = [run.follow, run.repair].filter(Boolean).join(' ')
  $('#beforeInfo').textContent =
    'Qwen4 wrote an offline HTML game from scratch. ' +
    (run.follow
      ? 'It reached the output limit, so we asked it to finish the same file. '
      : 'It finished in one response. ') +
    (run.repair
      ? 'We then applied three of five model-suggested fixes for the minimap, particle error and camera.'
      : '')
  $('#afterInfo').textContent =
    'Waystone parsed the brief, chose a built-in game type, assembled the artwork and rules, and verified all three stages with winning replays. ' +
    (run.repair ? '' : 'Qwen4 supplied the title on a second attempt. ') +
    run.difference
  $('#checks').textContent =
    'Verified settings include ' +
    run.checks.join(', ') +
    '. The record contains the design, replays, retry notes and file hashes.'
  $('#report').href = 'records/' + id + '.json'
  $('#original').hidden = !run.repair
  const command =
    "node waystone.mjs play '" + run.brief.replaceAll("'", "'\\''") + "'"
  $('#command').textContent = $('#example').textContent = command
  $('#agent').textContent =
    (release?.repo
      ? 'Clone ' + release.repo + ' and follow AGENTS.md.'
      : 'Use the extracted Waystone folder and follow AGENTS.md.') +
    ' Build, playtest and launch this offline game. ' +
    run.brief
  paintSky(id)
}
function shrink() {
  const el = $('.big')
  if (el) {
    expand(el, false)
    el.querySelector('.expand').focus({ preventScroll: true })
  }
}
window.addEventListener('message', (e) => {
  if (e.data === 'shrink' && e.source === $('.big iframe')?.contentWindow)
    shrink()
})
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') shrink()
})
window.addEventListener('resize', () => {
  cancelAnimationFrame(resizeFrame)
  resizeFrame = requestAnimationFrame(() => {
    paintSky(current)
    $$('article').forEach(size)
  })
})
window.addEventListener('hashchange', () => show(location.hash.slice(1)))
for (const el of $$('[data-game]'))
  el.onclick = () => {
    location.hash = el.dataset.game
    show(el.dataset.game)
  }
$('#about').onclick = $('#explain').onclick = () => $('#details').showModal()
$('#get').onclick = () => $('#install').showModal()
for (const el of $$('dialog')) {
  el.querySelector('.dismiss').onclick = () => el.close()
  el.onclick = (e) => {
    if (e.target === el) el.close()
  }
  el.onclose = () => {
    $('#toast').hidden = true
  }
}
$('#copyBrief').onclick = () => copy($('#brief').textContent)
$('#copyAgent').onclick = () => copy($('#agent').textContent)
$('#copyCommand').onclick = () => copy($('#example').textContent)
for (const [i, link] of [$('#source'), $('#export')].entries()) {
  link.href = '#'
  link.onclick = async (e) => {
    e.preventDefault()
    try {
      const key = current + '-' + types[i]
      const data = await load(key)
      const a = document.createElement('a')
      a.download = key + '.html'
      a.href = URL.createObjectURL(new Blob([data], { type: 'text/html' }))
      document.body.append(a)
      a.click()
      a.remove()
      setTimeout(() => URL.revokeObjectURL(a.href), 10000)
    } catch (err) {
      notify(err.message)
    }
  }
}
$('#instructions').textContent = release?.repo
  ? 'Clone the repository or download its source. The solo builder uses a local model when one is available.'
  : release?.zip
    ? 'Download and extract the engine, then give the folder and game brief to your local coding agent.'
    : 'This page is in a Waystone checkout. Use its parent folder to build a game.'
if (release?.repo) {
  $('#fetchKit').href = release.repo
  $('#fetchKit span').textContent = 'View on GitHub'
  $('#fetchKit').target = '_blank'
  $('#fetchKit').rel = 'noopener'
} else if (release?.zip) {
  $('#fetchKit').href = release.zip
  $('#fetchKit').download = 'Waystone.zip'
} else $('#fetchKit').hidden = true
show(location.hash.slice(1))
