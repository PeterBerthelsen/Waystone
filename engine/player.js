import { abilities } from './abilities.js'
import { compile, start, tick, stepTime, objective } from './simulation.js'
import { makeView } from './view.js'
export const $ = (s) => document.querySelector(s)
const paths = {
  reset: 'M3 4v6h6 M3.6 10a8.5 8.5 0 1 1 .6 6',
  sound: 'M3 9h4l5-4v14l-5-4H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute: 'M3 9h4l5-4v14l-5-4H3z M17 9l5 6m0-6-5 6',
  full: 'M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5',
  pause: 'M7 5v14M17 5v14',
  play: 'M6 4l14 8-14 8z',
  down: 'M6 9l6 6 6-6',
  download: 'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
  magic:
    'M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2zM20 1v5M17.5 3.5h5',
  code: 'M7 6l-6 6 6 6 M17 6l6 6-6 6 M14 3l-4 18',
  undo: 'M8 5l-5 5 5 5 M3 10h11a6 6 0 0 1 6 6v2',
  redo: 'M16 5l5 5-5 5 M21 10H10a6 6 0 0 0-6 6v2',
  dice: 'M4 4h16v16H4z M8 8h.5v.5H8z M15.5 8h.5v.5h-.5z M8 15.5h.5v.5H8z M15.5 15.5h.5v.5h-.5z M12 12h.5',
  sliders:
    'M3 6h3m4 0h11M3 12h11m4 0h3M3 18h5m4 0h9 M6 4h4v4H6z M14 10h4v4h-4z M8 16h4v4H8z',
  chip: 'M5 5h14v14H5z M9 9h6v6H9z M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
  check: 'M4 12l5 5L20 6',
  upload: 'M12 15V3m-5 5 5-5 5 5M4 16v4h16v-4',
}
export const icon = (name) =>
  '<svg width="18" height="18" viewBox="0 0 24 24" fill="' +
  (name === 'play' ? 'currentColor' : 'none') +
  '" stroke="currentColor" stroke-width="' +
  (name === 'pause' ? 4 : 1.8) +
  '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>'
export async function player(game, standalone = false) {
  document
    .querySelectorAll('[data-icon]')
    .forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)))
  const view = await makeView($('#scene'), standalone)
  const controller = new AbortController(),
    on = (el, type, fn) =>
      el.addEventListener(type, fn, { signal: controller.signal })
  let s,
    phase,
    frame,
    previous = 0,
    elapsed = 0,
    acc = 0,
    audio,
    muted = false
  const keys = new Set(),
    stick = { x: 0, z: 0 },
    stage = $('#stage')
  function tone(name) {
    if (!audio || muted) return
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime
    const f =
      {
        jump: 260,
        collect: 680,
        hit: 120,
        dash: 145,
        boost: 480,
        win: 520,
        wave: 325,
        ward: 830,
      }[name] || 240
    osc.frequency.value = f
    osc.frequency.exponentialRampToValueAtTime(
      f * (name === 'hit' ? 0.32 : 1.6),
      t + 0.12,
    )
    gain.gain.setValueAtTime(0.065, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.29)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(t + 0.31)
  }
  function clear() {
    keys.clear()
    stick.x = stick.z = 0
    $('#stick span').style.transform = ''
  }
  function setPhase(next) {
    clear()
    phase = next
    stage.classList.remove('danger')
    const live = phase === 'play',
      newGame = phase === 'ready',
      over = phase === 'end'
    $('#banner').hidden = live
    $('.shade').hidden = live
    $('#hud').hidden = !live
    $('#touch').hidden = !live
    $('#badge').hidden = !newGame || standalone
    $('#reset').innerHTML = icon(live ? 'pause' : 'reset')
    $('#reset').title = live ? 'Pause' : 'Restart'
    $('#reset').setAttribute('aria-label', $('#reset').title)
    $('h1').textContent = newGame
      ? s.level.game.title
      : over
        ? s.result === 'win'
          ? 'Course clear!'
          : s.result
        : 'Paused'
    $('#objective').textContent = over
      ? [
          s.level.arena ? 'Wave ' + (s.wave + 1) : s.score + ' shards',
          s.time.toFixed(1) + ' seconds',
        ].join('  ·  ')
      : [objective(s.level), abilities[s.level.game.ability].hint]
          .filter(Boolean)
          .join(' · ')
    $('#play').innerHTML =
      icon('play') +
      (newGame
        ? standalone
          ? 'Play'
          : 'Playtest'
        : over
          ? 'Play again'
          : 'Resume')
  }
  async function load(g) {
    const L = compile(g)
    await view.load(L)
    s = start(L)
    setPhase('ready')
  }
  await load(game)
  const begin = () => {
    if (!audio && window.AudioContext) audio = new AudioContext()
    audio?.resume()
    if (phase === 'end') s = start(s.level)
    setPhase('play')
    previous = performance.now()
    document.activeElement?.blur()
  }
  function pause() {
    if (phase === 'play') setPhase('pause')
  }
  on($('#play'), 'click', begin)
  on($('#reset'), 'click', () => {
    if (phase === 'play') pause()
    else {
      s = start(s.level)
      setPhase('ready')
    }
  })
  on($('#full'), 'click', () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : stage.requestFullscreen?.(),
  )
  on($('#mute'), 'click', () => {
    muted = !muted
    $('#mute').innerHTML = icon(muted ? 'mute' : 'sound')
    $('#mute').setAttribute('aria-pressed', String(muted))
  })
  on(window, 'blur', pause)
  on(document, 'visibilitychange', () => {
    if (document.hidden) pause()
  })
  on(window, 'keydown', (e) => {
    if (
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
      e.metaKey ||
      e.ctrlKey
    )
      return
    if (e.code === 'Escape') {
      if (phase === 'pause') begin()
      else pause()
      return
    }
    if (phase !== 'play') return
    if (
      ['Space', 'ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(
        e.code,
      )
    )
      e.preventDefault()
    keys.add(e.code)
  })
  on(window, 'keyup', (e) => keys.delete(e.code))
  for (const [id, key] of [
    ['jump', 'Space'],
    ['dash', 'ShiftLeft'],
  ]) {
    const el = $('#' + id)
    on(el, 'pointerdown', (e) => {
      el.setPointerCapture(e.pointerId)
      keys.add(key)
    })
    on(el, 'lostpointercapture', () => keys.delete(key))
  }
  const joy = $('#stick')
  function drag(e) {
    if (!joy.hasPointerCapture(e.pointerId)) return
    const r = joy.getBoundingClientRect()
    const x = e.clientX - r.x - r.width / 2,
      z = r.y + r.height / 2 - e.clientY,
      d = Math.max(32, Math.hypot(x, z))
    stick.x = x / d
    stick.z = z / d
    $('#stick span').style.transform =
      'translate(' + stick.x * 32 + 'px,' + -stick.z * 32 + 'px)'
  }
  on(joy, 'pointerdown', (e) => {
    joy.setPointerCapture(e.pointerId)
    drag(e)
  })
  on(joy, 'pointermove', drag)
  on(joy, 'lostpointercapture', () => {
    stick.x = stick.z = 0
    $('#stick span').style.transform = ''
  })
  const held = (...codes) => Number(codes.some((c) => keys.has(c)))
  function loop(now) {
    const dt = Math.max(0, Math.min(0.1, (now - previous) / 1000))
    previous = now
    if (phase !== 'pause') elapsed += dt
    if (phase === 'play') {
      acc += dt
      while (acc >= stepTime && !s.result) {
        acc -= stepTime
        tick(s, {
          x: stick.x + held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'),
          z: stick.z + held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
          jump: held('Space'),
          dash: held('ShiftLeft', 'ShiftRight'),
        })
        s.events.forEach(tone)
      }
      const L = s.level,
        mode = L.game.mode
      stage.classList.toggle(
        'danger',
        s.inv > 1.1 || (mode === 'escape' && s.z - s.storm < 4),
      )
      $('#hearts').textContent = '♥'.repeat(Math.max(0, s.health))
      $('#progress').textContent = L.arena
        ? 'Wave ' + (s.wave + 1) + ' / ' + L.game.course.length
        : mode === 'collect' && s.z >= L.length && s.score < L.goal
          ? 'Go back for ' + (L.goal - s.score) + ' more'
          : '◆ ' + s.score + (mode === 'collect' ? ' / ' + L.goal : '')
      $('#clock').textContent =
        mode === 'escape'
          ? Math.ceil(s.z - s.storm) + ' m lead'
          : (L.arena || mode === 'sprint' ? L.limit - s.time : s.time).toFixed(
              1,
            ) + ' s'
      $('#track div').style.width =
        100 * (L.arena ? s.time / L.limit : s.z / L.length) + '%'
      if (s.result) {
        acc = 0
        tone(s.result === 'win' ? 'win' : 'hit')
        setPhase('end')
      }
    }
    view.draw(s, elapsed, phase === 'ready', dt)
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
  return {
    load,
    pictures: view.pictures,
    dispose() {
      cancelAnimationFrame(frame)
      controller.abort()
      audio?.close()
      view.dispose()
    },
  }
}
