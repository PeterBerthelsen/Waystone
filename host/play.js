import { choices, talents } from '../core/talents.js'
import {
  record,
  step,
  restore,
  display,
  neutral,
  command,
} from '../core/runtime.js'
import { validate, manifest, hash } from '../core/contract.js'
import { themes, packOf } from '../core/catalog.js'
import { flat } from '../render/flat.js'
import { spatial } from '../render/spatial.js'
import { dialog, download, stored, store, profile } from './ui.js'
import { atLevel as stateAt, objective } from '../core/campaign.js'
import { predictor } from '../core/prediction.js'
import { music } from './music.js'
import { chapters } from './chapters.js'
import { opening } from '../core/opening.js'
import { cover, decorate, playArea, previewArea } from './cover.js'
import { timeline, motionAt, showReward } from './match-motion.js'
import { roomPositions, roomStep, roomView } from './room-step.js'
import { api, roomClient, hubClient } from './session.js'

export function play(input, root = document, studio = false, onClear) {
  const base = validate(input),
    journey = chapters(base, studio)
  let game = journey.prepare(),
    sound
  const pack = packOf(game),
    m = manifest(game)
  const $ = (sel) => root.querySelector(sel),
    cn = $('#surface')
  const stage = $('#stage')
  const standalone = !studio && base.profile === 'solo'
  stage.toggleAttribute('data-solo', standalone)
  let area
  const invalidate = () => {
    area = undefined
    dirty = true
  }
  const art = cover($, pack, standalone && window.waystoneArt, invalidate)
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const prefs = stored('settings', {
    contrast: false,
    motion: false,
    volume: 40,
    locale: 'en',
    key: 'KeyW',
  })
  prefs.music ??= 12
  prefs.quality ??= 'high'
  let manualMotion = prefs.motion
  prefs.motion = reduced.matches || manualMotion
  const online = ['room', 'hub'].includes(game.profile),
    isHub = game.profile === 'hub',
    fixed = pack.clock === 'fixed'
  const privateLocal = pack.secret && game.profile === 'local'
  let viewer = (game.view === '2d' ? flat : spatial)(
    cn,
    themes[game.theme],
    art,
  )
  const ctl = new AbortController(),
    on = (obj, type, fn) =>
      obj.addEventListener(type, fn, { signal: ctl.signal })
  const keys = new Set(),
    stick = neutral()
  let session = record(game),
    s = session.s,
    phase = 'ready',
    last = 0,
    elapsed = 0,
    frame,
    acc = 0,
    noticeTimer,
    audio
  let audioStart = 0
  let tween = null,
    hint = [],
    swipe,
    committed = false
  let inputs = 0,
    lastInput
  let tokenStart,
    tokens = 0
  const walking = standalone && pack.id === 'rogue'
  let stride,
    direction = Math.PI / 2
  let saveNotice = ''
  const taps = new Set()
  const captured = new Map()
  const capture = (el, e) => {
    el.setPointerCapture(e.pointerId)
    captured.set(e.pointerId, el)
  }
  on(stage, 'lostpointercapture', (e) => captured.delete(e.pointerId))
  let cursor = -1,
    seat = 0,
    room,
    client,
    ready = false,
    controls = '',
    dirty = true,
    lastNote = '',
    lastBeat = -1,
    replay = null,
    replayPos = 0,
    packets = 0
  const predict =
    game.profile === 'room' &&
    [
      'arena',
      'capture',
      'expedition',
      'world',
      'dungeon',
      'scroll',
      'loot',
      'royale',
    ].includes(pack.id)
      ? predictor()
      : null
  const ghost = isHub && game.pack === 'runner@1'
  let lastSignal = -1,
    positions = [],
    sentFinish = false
  const axes = ['', '']
  let slot = m.content,
    lastTotal = 0
  function level(i) {
    const prev = game.theme
    game = journey.select(i)
    if (prev !== game.theme) {
      viewer.dispose()
      viewer = (game.view === '2d' ? flat : spatial)(
        cn,
        themes[game.theme],
        art,
      )
    }
    slot = hash(game)
    cursor = -1
    controls = ''
    lastNote = ''
    lastTotal = 0
    reset()
  }
  function burst() {
    if (prefs.motion) return
    const root = $('#burst')
    for (let i = 0; i < 18; i++) {
      const p = document.createElement('i')
      p.style.setProperty('--dx', Math.sin(i * 2.4) * (50 + 7 * i) + 'px')
      p.style.setProperty('--dy', Math.cos(i * 2.4) * (60 + 7 * i) + 'px')
      p.style.background = themes[game.theme][2 + (i % 5)]
      root.append(p)
      p.onanimationend = () => p.remove()
      setTimeout(() => p.remove(), 1400)
    }
  }
  const msg = (text, duration = 4200) => {
    $('.notice').textContent = text
    clearTimeout(noticeTimer)
    noticeTimer = setTimeout(() => ($('.notice').textContent = ''), duration)
  }
  const translate = (en, es) => (prefs.locale === 'es' ? es : en)
  function tone(f, d = 0.12) {
    if (!audio || !prefs.volume) return
    const osc = audio.createOscillator(),
      gain = audio.createGain(),
      t = audio.currentTime
    osc.frequency.value = f
    gain.gain.value = prefs.volume * 0.001
    gain.gain.exponentialRampToValueAtTime(0.00001, t + d)
    osc.connect(gain).connect(audio.destination)
    osc.start()
    osc.stop(t + d + 0.02)
  }
  function unlock() {
    if (window.AudioContext) {
      audio ??= new AudioContext()
      sound ??= music(audio, prefs, base)
      audio.resume()
    }
  }
  function updateTitle() {
    const live = phase === 'play',
      pending = phase === 'room'
    stage.dataset.phase = phase
    stage.dataset.theme = game.theme
    stage.dataset.view = game.view
    stage.dataset.result = !s.result ? '' : s.winner === 0 ? 'win' : 'loss'
    $('#reset').hidden = standalone && phase === 'ready'
    $('#banner').hidden = live
    $('.shade').hidden = live
    $('.movePad').hidden =
      !live || !fixed || s.id === 'defense' || s.id === 'rts' || seat < 0
    $('#queue').hidden = !!game.private
    $('#watch').hidden = !!game.private
    $('.lobby').hidden = !online || phase !== 'ready' || isHub
    $('.seatList').hidden = !pending
    $('#play').hidden =
      (online && phase === 'ready' && !isHub) ||
      (pending && (seat < 0 || ready))
    $('h1').textContent =
      phase === 'end'
        ? s.id === 'story'
          ? translate('The End', 'Fin')
          : s.result
        : phase === 'pause'
          ? translate('Paused', 'En pausa')
          : pending
            ? 'Room ' + room.code
            : game.title
    $('#objective').textContent =
      phase === 'end'
        ? s.id === 'story'
          ? s.result
          : 'Final · ' + s.scores.join(' / ')
        : pending
          ? 'Share the code with the other players.'
          : objective(s, pack.description)
    $('#play').textContent =
      phase === 'pause'
        ? translate('Resume', 'Continuar')
        : phase === 'end'
          ? online
            ? 'Rematch'
            : 'Play again'
          : pending
            ? 'Ready'
            : isHub
              ? 'Connect to Hub'
              : studio
                ? 'Playtest'
                : translate('Play', 'Jugar')
    $('#reset').textContent = online ? '↩' : live ? 'Ⅱ' : '↺'
    $('#reset').title = online ? 'Leave room' : live ? 'Pause' : 'Restart'
    $('#reset').setAttribute('aria-label', $('#reset').title)
    $('#status').textContent =
      (live ? '' : game.view.toUpperCase() + ' · ') +
      (live ? game.title : pack.name) +
      (room ? ' · ' + room.code : '')
    if (standalone) {
      const { action, goal } = opening(game)
      if (phase === 'ready' || phase === 'pause')
        $('#objective').textContent = action + ' ' + goal
      if (phase === 'end' && s.id !== 'story')
        $('#objective').textContent =
          s.id === 'runner'
            ? s.scores[0] + ' m · ' + s.actors[0].badges.length + ' tokens'
            : 'Score ' + s.scores.join(' / ')
      $('#status').textContent = !live
        ? ''
        : base.stages
          ? 'Level ' + (journey.index + 1) + ' / ' + base.stages.length
          : game.title
      $('h1').classList.toggle('longTitle', $('h1').textContent.length > 22)
      if (phase === 'pause')
        $('#play').textContent = translate('Resume', 'Continuar')
      if (phase !== 'play') {
        $('#reset').setAttribute('aria-label', 'Home')
        $('#reset').title = 'Home'
        $('#reset').textContent = '⌂'
      }
    }
    $('.scorebar').hidden = !live
    $('.promptCard').hidden = !live
    $('.packLegend').textContent =
      game.profile === 'couch'
        ? 'P1  WASD + Space / Shift    ·    P2  Arrows + Enter / /'
        : s.id === 'rhythm'
          ? 'Lanes 1–4   ·   Tap on the gold line'
          : fixed
            ? ['race', 'flight'].includes(s.id)
              ? '↑ Accelerate   ·   ← → Steer   ·   Space ' +
                (s.id === 'flight' ? 'Altitude' : 'Boost') +
                '   ·   Shift Brake'
              : s.id === 'defense' || s.id === 'rts'
                ? 'Choose a tile to act   ·   Esc Pause'
                : 'WASD or arrows   ·   Space Action   ·   Shift Guard   ·   Esc Pause'
            : 'Select with tap or arrows   ·   Enter Confirm   ·   1–9 Choices'
    journey.paint($, s, phase, level)
    if (phase === 'end' && saveNotice)
      $('#mission').textContent += ' · ' + saveNotice
    if (standalone && s.id === 'runner')
      $('.packLegend').textContent = 'Space or tap to jump   ·   Esc to pause'
    if (phase === 'pass') {
      $('h1').textContent =
        translate('Pass to player ', 'Pasa al jugador ') + (s.turn + 1)
      $('#objective').textContent = translate(
        'Only reveal when the next player is ready.',
        'Espera a que esté listo el siguiente jugador.',
      )
      $('#play').textContent = translate('Reveal', 'Mostrar')
    }
    $('#stage').classList.toggle(
      'splitView',
      !!(
        prefs.split &&
        game.profile === 'couch' &&
        game.view === '3d' &&
        live &&
        s.actors &&
        !['defense', 'rts'].includes(s.id)
      ),
    )
    $('#stage').classList.toggle('noMotion', !!prefs.motion)
    $('#stage').classList.toggle('largeText', !!prefs.large)
    $('#stage').classList.toggle('passing', phase === 'pass')
    if (prefs.locale === 'es') {
      $('#stage').lang = 'es'
      for (const [id, value] of Object.entries({
        make: 'Crear sala',
        queue: 'Partida rápida',
        account: 'Cuenta',
        join: 'Entrar',
        watch: 'Observar',
        retry: 'Repetir nivel',
      }))
        $('#' + id).textContent = value
      if (phase === 'end')
        $('#play').textContent = online
          ? 'Revancha'
          : journey.hasNext(s)
            ? 'Siguiente nivel'
            : 'Reintentar'
    } else {
      $('#stage').lang = 'en'
      for (const [id, value] of Object.entries({
        make: 'Create room',
        queue: 'Quick match',
        account: 'Account',
        join: 'Join',
        watch: 'Watch',
        retry: 'Replay level',
      }))
        $('#' + id).textContent = value
    }
    $('#stage').classList.toggle('titleView', !live)
    $('#stage').classList.toggle('touchGame', fixed)
    invalidate()
  }
  function settleVisuals() {
    tween = null
    stride = undefined
    tokenStart = undefined
    tokens = s.actors?.[0]?.badges?.length || 0
    swipe = null
    hint = []
    stage.removeAttribute('data-busy')
    showReward($, viewer, null)
    $('#burst').replaceChildren()
    clearTimeout(noticeTimer)
    $('.notice').textContent = ''
    dirty = true
  }
  function set(p) {
    settleVisuals()
    phase = p
    if (p === 'play' && audio) audioStart = audio.currentTime - s.tick / 60
    keys.clear()
    taps.clear()
    for (const [id, el] of captured)
      if (el.hasPointerCapture(id)) el.releasePointerCapture(id)
    captured.clear()
    $('#stick span').style.transform = ''
    Object.assign(stick, neutral())
    axes.fill('')
    last = performance.now()
    acc = 0
    updateTitle()
  }
  function reset() {
    committed = false
    saveNotice = ''
    direction = Math.PI / 2
    inputs = 0
    lastInput = undefined
    cursor = -1
    lastNote = ''
    lastTotal = 0
    controls = ''
    predict?.clear()
    sentFinish = false
    positions = []
    lastSignal = -1
    client?.leave()
    client = room = null
    seat = 0
    session = record(game)
    s = session.s
    replay = null
    lastBeat = -1
    set('ready')
  }
  function score(motion) {
    const privateTurn = privateLocal && (phase !== 'play' || replay)
    const v = display(s, privateLocal ? s.turn : Math.max(0, seat))
    if (privateTurn) {
      v.text = ''
      v.actions = []
    }
    const power =
      phase === 'play' && !s.spent && !replay
        ? choices(s.id, s.game.talent)
        : []
    const spent = standalone && phase === 'play' && !replay && s.spent
    const chart = $('#chart')
    chart.hidden = phase !== 'play' || !s.chart || s.id !== 'world'
    if (!chart.hidden && chart.dataset.region !== String(s.zone)) {
      chart.dataset.region = String(s.zone)
      chart.replaceChildren()
      for (const [x, y, biome, seen] of s.chart) {
        const dot = document.createElement('span')
        dot.style.gridArea = y + 2 + ' / ' + (x + 2)
        dot.style.background = ['#55cad7', '#9cce74', '#bcaaf1', '#f1a76d'][
          biome
        ]
        dot.textContent = x || y ? (seen ? '✓' : '') : '◆'
        chart.append(dot)
      }
    }
    const total = s.scores.reduce((a, b) => a + b, 0)
    if (
      phase === 'play' &&
      total > lastTotal &&
      !replay &&
      s.id !== 'match3' &&
      !walking
    ) {
      if (total - lastTotal >= 3 || s.id === 'quiz') burst()
      if (fixed) tone(480 + (total % 6) * 55, 0.17)
    }
    lastTotal = total
    const local = game.profile === 'local',
      active = local ? s.turn : seat
    const mine = active >= 0 && (pack.clock !== 'turn' || s.turn === active)
    const hud = [
      replay ? 'Replay · ' + replayPos + '/' + replay.log.length : '',
      fixed &&
      ![
        'race',
        'flight',
        'sport',
        'rts',
        'moba',
        'world',
        'platform',
        'explore',
      ].includes(s.id)
        ? '♥ ' + (s.hp[active] ?? '–')
        : '',
      standalone && s.id === 'runner'
        ? ''
        : s.n > 1
          ? s.scores
              .map(
                (x, i) =>
                  (pack.clock === 'turn' && s.turn === i ? '▶ ' : '') +
                  'P' +
                  (i + 1) +
                  ' ' +
                  x,
              )
              .join('   ')
          : '◆ ' + (motion?.score ?? s.scores[0]),
      standalone && s.id === 'runner'
        ? s.scores[0] +
          '/' +
          s.opt.distance +
          '\u00a0m · ★\u00a0' +
          s.actors[0].badges.length
        : v.info,
      room && seat >= 0 ? 'You · P' + (seat + 1) : '',
      seat < 0 ? 'Watching' : '',
    ]
      .filter(Boolean)
      .join('   ·   ')
    if ($('.scorebar').textContent !== hud) $('.scorebar').textContent = hud
    if (s.id === 'story') $('.scorebar').hidden = phase !== 'play' || !v.info
    if (s.note !== lastNote) {
      lastNote = s.note
      if (
        phase === 'play' &&
        s.note &&
        (s.id !== 'match3' || !motion) &&
        !(
          standalone &&
          (s.note.startsWith('Sky tokens') ||
            s.note === game.rooms?.[s.chamber]?.name)
        )
      )
        msg(s.note, s.id === 'match3' ? 1050 : 3200)
    }
    const signature = JSON.stringify([
      v.text,
      v.actions,
      power,
      spent,
      s.turn,
      s.omit,
      mine,
      s.mode,
      replay != null,
    ])
    if (signature !== controls && !motion) {
      area = undefined
      controls = signature
      $('.promptCard').classList.toggle('question', !!v.text)
      $('#text').textContent = v.text || ''
      $('#actions').replaceChildren()
      for (const [i, a] of (v.actions || []).entries()) {
        const b = document.createElement('button')
        b.dir = 'auto'
        b.textContent = a
        decorate(b, art, i)
        b.disabled = !mine || !!replay || !!s.omit?.includes(i)
        if (s.mode === i && ['builder', 'sandbox'].includes(s.id))
          b.className = 'active'
        const action = s.id === 'cards' && a === 'Trade lowest' ? 9 : i
        b.dataset.action = action
        b.onclick = () => send({ action })
        $('#actions').append(b)
      }
      $('#talents').replaceChildren()
      if (spent) {
        const label = document.createElement('span')
        label.textContent = spent + ' used'
        label.className = 'spent'
        $('#talents').append(label)
      }
      for (const i of power) {
        const b = document.createElement('button'),
          [label, description] = talents[s.id][i],
          tip =
            s.id === 'match3'
              ? description.replaceAll('gem', 'piece')
              : description
        b.textContent = (i ? 'E' : 'Q') + '  ·  ' + label
        if (standalone && matchMedia('(pointer: coarse)').matches)
          b.textContent = label
        decorate(b, art, 2 + i)
        b.title = tip
        b.setAttribute('aria-label', label + '. ' + tip)
        b.dataset.action = 11 + i
        b.onclick = () => send({ action: 11 + i })
        $('#talents').append(b)
      }
    }
    return v
  }
  // Persist a win in the input that earned it. A hidden tab may never receive
  // the next animation frame. Replays only display their recorded result.
  function commitResult() {
    if (online || replay || !s.result || committed) return
    committed = true
    journey.done(s, (text) => {
      saveNotice = text
    })
    if (s.winner === 0 && base.profile === 'solo') onClear?.(s, journey.index)
  }
  function finishView(celebrate = true) {
    commitResult()
    set('end')
    if (saveNotice && !base.stages) msg(saveNotice)
    if (celebrate) {
      if (s.winner === 0) burst()
      tone(s.winner === 0 ? 660 : 260, 0.36)
    }
  }
  function send(c, k = game.profile === 'local' ? s.turn : Math.max(0, seat)) {
    if (phase !== 'play' || replay || seat < 0 || tween || stride || s.result)
      return
    if (!online && s.id === 'rhythm' && audio?.state === 'running') {
      const target = Math.floor((audio.currentTime - audioStart) * 60)
      if (target > s.tick) step(s, Math.min(36000, target - s.tick))
    }
    if (ghost) {
      command(s, k, c)
      return
    }
    if (online) {
      const seq = client?.move(c)
      if (c.axis && seq) predict?.sent(seq, c.axis, performance.now())
      return
    }
    const before = s.scores[k]
    const receipts = s.id === 'match3' ? [] : undefined
    const origin = walking && roomPositions(s)
    if (!session.send(k, c, receipts)) {
      if (walking && c.cell !== undefined) {
        cursor = -1
        msg('Tap a lit square next to your hero', 1100)
      }
      if (c.action >= 11 && game.talent && !s.spent)
        msg(
          s.id === 'match3'
            ? 'Select a piece first'
            : talents[s.id][c.action - 11][1],
        )
      return
    }
    if (!c.axis || c.axis.x || c.axis.y || c.axis.a || c.axis.b) {
      inputs++
      lastInput = session.log.at(-1)
    }
    commitResult()
    if (origin) {
      cursor = -1
      clearTimeout(noticeTimer)
      $('.notice').textContent = ''
      if (origin.room !== s.chamber) direction = Math.PI / 2
      if (!prefs.motion) {
        stride = roomStep(origin, s, performance.now(), direction)
        if (stride) {
          direction = stride.angle
          stage.setAttribute('data-busy', '')
        }
      }
    }
    if (receipts) {
      clearTimeout(noticeTimer)
      $('.notice').textContent = ''
      hint = []
      const first = receipts[0]
      if (first?.kind === 'hint') {
        hint = first.cells
        cursor = hint[1]
        cn.focus({ preventScroll: true })
        $('#cursorReadout').textContent =
          'Hint selected. Confirm the highlighted neighbor.'
      } else if (first) {
        cursor = -1
        lastNote = s.note
        if (first.kind === 'swap' && !first.valid) msg('No move lost', 1050)
        else if (prefs.motion || first.kind === 'mix') msg(s.note, 1100)
        if (!prefs.motion) {
          tween = timeline(receipts, before, performance.now())
          stage.setAttribute('data-busy', '')
          swipe = null
        }
      }
    }
    if (privateLocal && s.turn !== k && !s.result) {
      $('#actions').replaceChildren()
      $('#text').textContent = ''
      controls = ''
      set('pass')
      $('#play').focus()
    }
    if (c.action >= 11 && !receipts) {
      tone(880, 0.24)
      burst()
    }
    if (!c.axis) tone(s.scores[k] > before ? 760 : 360)
    dirty = true
  }
  function receive(b) {
    if (b.op === 'ghost') {
      positions = b.positions
      return
    }
    const previous = room
    room = b
    seat = b.seat
    ready = b.seats[seat]?.ready
    if (b.state) {
      const last = s
      s = b.state
      if (b.match !== previous?.match) predict?.clear()
      if (seat >= 0)
        predict?.receive(
          s.actors?.[seat],
          s.inputs?.[seat],
          b.seats[seat]?.ack || 0,
          performance.now(),
        )
      if (previous?.phase === 'playing' && fixed && s.actors && last.actors) {
        s.actors.forEach((p, i) => {
          const old = last.actors[i]
          if (old && Math.hypot(p.x - old.x, p.y - old.y) < 1.5) {
            p.renderX = old.renderX ?? old.x
            p.renderY = old.renderY ?? old.y
          }
        })
      }
    }
    packets++
    if (b.phase === 'playing') {
      if (phase !== 'play') set('play')
      if (b.emote?.at && b.emote.at !== previous?.emote?.at)
        msg('P' + (b.emote.seat + 1) + ' · ' + b.emote.text)
      if (b.seats.some((a) => !a?.online) && fixed)
        msg('Waiting for reconnection…')
    } else if (b.phase === 'end' && (!ready || isHub)) {
      if (phase !== 'end') set('end')
    } else {
      $('.seatList').textContent =
        Array.from({ length: game.players }, (_, i) => b.seats[i])
          .map((a) =>
            a
              ? a.name + (a.ready ? ' ✓' : a.online ? ' · waiting' : ' · away')
              : 'Open seat',
          )
          .join('    /    ') +
        '    (' +
        b.seats.filter(Boolean).length +
        ' / ' +
        game.players +
        ')'
      set('room')
    }
    dirty = true
  }
  async function enter(op) {
    try {
      unlock()
      if (!isHub && location.protocol === 'file:')
        throw Error(
          'Online rooms require the Waystone server. Use Studio or a hosted build.',
        )
      const code = $('#code').value.trim().toUpperCase()
      if (['join', 'watch'].includes(op) && !/^[0-9A-F]{6}$/.test(code))
        throw Error('Enter a six-character room code.')
      client?.leave()
      client = (isHub ? hubClient : roomClient)(game, receive, msg)
      await client.connect(op, code)
    } catch (e) {
      msg(e.message)
    }
  }
  function start() {
    unlock()
    if (isHub && phase === 'end') return reset()
    if (isHub && phase === 'ready') return enter('joinHub')
    if (online) return client?.ready()
    if (phase === 'end') level(journey.index + (journey.hasNext(s) ? 1 : 0))
    set('play')
    cn.focus({ preventScroll: true })
  }
  function pause() {
    if (phase === 'play' && !online && s.result && !replay) finishView(false)
    else if (phase === 'play' && !online) set('pause')
    else if (phase === 'pause') start()
  }
  on($('#play'), 'click', start)
  on($('#retry'), 'click', () => {
    level(journey.index)
    start()
  })
  on($('#guide'), 'click', () => {
    if (!online && phase === 'play') pause()
    journey.help(s, standalone && $('.packLegend').textContent)
  })
  on($('#reset'), 'click', () =>
    phase === 'play' && !online ? pause() : reset(),
  )
  on($('#full'), 'click', () =>
    document.fullscreenElement
      ? document.exitFullscreen()
      : $('#stage').requestFullscreen?.(),
  )
  for (const [id, op] of [
    ['make', 'create'],
    ['queue', 'queue'],
    ['join', 'join'],
    ['watch', 'watch'],
  ])
    on($('#' + id), 'click', () => enter(op))
  on($('#account'), 'click', () => profile(game.pack))
  on(window, 'accountchange', reset)
  on(window, 'blur', () => {
    keys.clear()
    if (phase === 'play') {
      pause()
      if (online && fixed) send({ axis: neutral() }, seat)
    }
  })
  on(document, 'visibilitychange', () => {
    if (document.hidden && phase === 'play' && !online) pause()
  })
  on(reduced, 'change', () => {
    prefs.motion = manualMotion || reduced.matches
    const option = document.querySelector('.way-dialog #motion')
    if (option) {
      option.checked = prefs.motion
      option.disabled = reduced.matches
    }
    if (prefs.motion) settleVisuals()
    updateTitle()
  })
  on(cn, 'pointerdown', (e) => {
    if (
      phase !== 'play' ||
      e.button !== 0 ||
      tween ||
      stride ||
      s.result ||
      replay
    )
      return
    if (s.id === 'match3' && !e.isPrimary) return
    if (s.id === 'runner') return send({ cell: 1 })
    const cell = viewer.pick(e.clientX, e.clientY)
    if (cell >= 0 && s.id === 'rhythm') {
      send({ action: Math.floor((cell % 8) / 2) })
      return
    }
    if (cell >= 0) {
      cursor = cell
      send({ cell })
      if (s.id === 'match3' && s.selected === cell && !tween) {
        capture(cn, e)
        swipe = { id: e.pointerId, cell }
      }
      dirty = true
    }
  })
  on(cn, 'lostpointercapture', (e) => {
    if (swipe?.id === e.pointerId) swipe = null
  })
  on(cn, 'pointerup', (e) => {
    if (swipe?.id !== e.pointerId) return
    const from = swipe.cell
    swipe = null
    const to = viewer.pick(e.clientX, e.clientY)
    if (to < 0 || from !== s.selected || to === from) return
    const dx = (to % 8) - (from % 8),
      dy = (to >> 3) - (from >> 3)
    if (Math.abs(dx) !== Math.abs(dy))
      send({
        cell:
          from +
          (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : Math.sign(dy) * 8),
      })
  })
  const pressed = (...codes) => Number(codes.some((c) => keys.has(c)))
  function key(e) {
    if (
      /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) ||
      e.metaKey ||
      e.ctrlKey ||
      document.querySelector('dialog[open]')
    )
      return
    if (e.code === 'Escape') {
      pause()
      return
    }
    if (phase !== 'play' || tween || stride || s.result) return
    if (e.target.closest?.('button') && ['Enter', 'Space'].includes(e.code))
      return
    if (
      [
        'ArrowDown',
        'ArrowRight',
        'ArrowUp',
        'ArrowLeft',
        'Space',
        'Enter',
      ].includes(e.code)
    )
      e.preventDefault()
    if (standalone && s.id === 'runner' && e.code === binding('Action')) {
      if (!e.repeat) send({ cell: 1 })
      return
    }
    keys.add(e.code)
    if (e.repeat) return
    if (game.talent && ['KeyQ', 'KeyE'].includes(e.code))
      send({ action: e.code === 'KeyQ' ? 11 : 12 })
    if (/^Digit[1-9]$/.test(e.code)) {
      const i = Number(e.code.slice(-1)) - 1
      send({
        action:
          s.id === 'cards' &&
          i === s.hands[privateLocal ? s.turn : seat]?.length
            ? 9
            : i,
      })
    }
    if (!fixed) {
      if (e.code === 'Enter' || e.code === 'Space')
        send({ cell: cursor < 0 ? 0 : cursor })
      const d = { ArrowDown: 8, ArrowUp: -8, ArrowRight: 1, ArrowLeft: -1 }[
        e.code
      ]
      if (d) {
        cursor = cursor < 0 ? 0 : (cursor + d + 64) % 64
        const tile = display(s, privateLocal ? s.turn : Math.max(0, seat))
          .items.filter((m) => Math.round(m.x) + 8 * Math.round(m.y) === cursor)
          .map((m) => m.shape + ' ' + (m.label || ''))
          .join(', ')
        $('#cursorReadout').textContent =
          'Row ' +
          (1 + (cursor >> 3)) +
          ' column ' +
          (1 + (cursor % 8)) +
          ' · ' +
          (s.walls[cursor] ? 'blocked' : tile || 'empty')
        dirty = true
      }
    }
  }
  on(window, 'keydown', key)
  on(window, 'keyup', (e) => keys.delete(e.code))
  for (const k of ['a', 'b']) {
    const btn = $('#pad' + k.toUpperCase())
    if (s.id === 'runner') {
      if (k === 'a') on(btn, 'click', () => send({ cell: 1 }))
      continue
    }
    on(btn, 'pointerdown', (e) => {
      capture(btn, e)
      stick[k] = true
      taps.add(k)
    })
    on(btn, 'lostpointercapture', () => (stick[k] = false))
  }
  const joy = $('#stick')
  function drag(e) {
    if (!joy.hasPointerCapture(e.pointerId)) return
    const b = joy.getBoundingClientRect(),
      x = e.clientX - b.left - b.width / 2,
      y = e.clientY - b.top - b.height / 2,
      m = Math.max(32, Math.hypot(x, y))
    stick.x = x / m
    stick.y = y / m
    $('#stick span').style.transform =
      'translate(' + stick.x * 32 + 'px,' + stick.y * 32 + 'px)'
  }
  on(joy, 'pointerdown', (e) => {
    capture(joy, e)
    drag(e)
  })
  on(joy, 'pointermove', drag)
  on(joy, 'lostpointercapture', () => {
    stick.x = stick.y = 0
    $('#stick span').style.transform = ''
  })
  const defaults = {
    Left: 'KeyA',
    Right: 'KeyD',
    Forward: 'KeyW',
    Back: 'KeyS',
    Action: 'Space',
    Guard: 'ShiftLeft',
  }
  const binding = (action) => prefs.bindings?.[action] || defaults[action]
  function sample() {
    if (document.querySelector('dialog[open]')) {
      axes.fill('')
      return
    }
    const pads = navigator.getGamepads?.() || [],
      couch = game.profile === 'couch'
    for (let k = 0; k < (couch ? 2 : 1); k++) {
      const pad = pads[k],
        arrows = k || !couch
      const x = k
        ? 0
        : pressed(binding('Right')) - pressed(binding('Left')) + stick.x
      const y = k
        ? 0
        : pressed(binding('Back')) - pressed(binding('Forward')) + stick.y
      const val = (i, v) =>
        Math.round(
          Math.min(
            1,
            Math.max(-1, Math.abs(pad?.axes[i] || 0) > 0.18 ? pad.axes[i] : v),
          ) * 20,
        ) / 20
      const axis = {
        x: val(
          0,
          x + (arrows ? pressed('ArrowRight') - pressed('ArrowLeft') : 0),
        ),
        y: val(1, y + (arrows ? pressed('ArrowDown') - pressed('ArrowUp') : 0)),
        a: !!(
          pressed(k ? 'Enter' : binding('Action')) ||
          (!k && (stick.a || taps.has('a'))) ||
          pad?.buttons[0]?.pressed
        ),
        b: !!(
          pressed(k ? 'Slash' : binding('Guard')) ||
          (!k && (stick.b || taps.has('b'))) ||
          pad?.buttons[1]?.pressed
        ),
      }
      const sig = JSON.stringify(axis)
      if (axes[k] !== sig) {
        send({ axis }, online ? seat : k)
        axes[k] = sig
      }
    }
  }
  function saveData() {
    return {
      game,
      session: session.save(),
      date: Date.now(),
      chapter: journey.index,
      campaign: hash(base),
    }
  }
  function resume(data, watch = false) {
    if (
      data?.campaign === hash(base) &&
      data.chapter !== journey.index &&
      base.stages?.[data.chapter]
    ) {
      const expected = stateAt(base, data.chapter)
      if (
        hash(expected) !== hash(data.game) ||
        hash(expected) !== hash(data.session.game)
      )
        throw Error('Checkpoint level mismatch.')
      restore(data.session)
      level(data.chapter)
    }
    if (!data || hash(data.game) !== slot || hash(data.session.game) !== slot)
      throw Error('This checkpoint belongs to a different design.')
    const checked = restore(data.session)
    unlock()
    if (watch) {
      session = record(game, data.session)
      replay = data.session
      replayPos = 0
    } else {
      session = checked
      replay = null
    }
    s = session.s
    committed = false
    inputs = 0
    lastInput = undefined
    set('play')
  }
  function options() {
    if (phase === 'play' && !online) pause()
    keys.clear()
    if (online && fixed && phase === 'play') send({ axis: neutral() })
    const d = dialog(
      'Play settings',
      '<label>Effects volume<input type="range" min="0" max="100"></label><label><input id="contrast" type="checkbox"> Numbered gems</label><label><input id="motion" type="checkbox"> Reduce motion</label><label><input type="checkbox" id="overhead"> Overhead camera</label><label id="camPick">Camera<select id="camera"><option>table</option><option>follow</option><option>first person</option></select></label><label>Orbit<input type="range" min="-12" max="12" id="orbit"></label><details><summary>Keyboard controls</summary><div id="keymap"></div><button id="resetKeys">Restore controls</button></details><label>Menu language<select id="locale"><option value="en">English</option><option value="es">Español</option></select></label><div id="slots"></div><p id="stats"></p>',
    )
    const { q, el, note, bind } = d
    q('#stats').insertAdjacentHTML(
      'beforebegin',
      '<label><input type="checkbox" id="large"> Larger captions and choices</label><label id="paceLabel">Solo speed<select id="pace"><option value="1">100%</option><option value="0.8">80%</option><option value="0.6">60%</option></select></label><label id="splitLabel"><input id="split" type="checkbox"> Split cameras</label>',
    )
    if (game.view === '2d' && !s.actors && s.id !== 'rhythm') {
      q('#stats').insertAdjacentHTML(
        'beforebegin',
        '<label><input id="iso" type="checkbox"> Isometric board</label>',
      )
      q('#iso').checked = !!prefs.iso
      q('#iso').onchange = () => {
        prefs.iso = q('#iso').checked
        save()
      }
    }
    if (standalone) {
      q('#contrast').parentElement.hidden = !['match3', 'rhythm'].includes(s.id)
      if (art.motif) q('#contrast').nextSibling.textContent = ' Numbered pieces'
      const tableCamera =
        game.view === '3d' && s.id !== 'runner' && !display(s).text
      for (const id of ['#overhead', '#orbit'])
        q(id).parentElement.hidden = !tableCamera
      if (q('#iso')) q('#iso').parentElement.hidden = !!display(s).text
      q('#keymap').closest('details').hidden = !fixed
    }
    q('#paceLabel').hidden = game.profile !== 'solo' || !fixed
    q('#pace').value = String(prefs.pace || 1)
    q('#pace').onchange = () => {
      prefs.pace = Number(q('#pace').value)
      save()
    }
    q('#splitLabel').hidden =
      game.profile !== 'couch' ||
      game.view !== '3d' ||
      !s.actors ||
      ['defense', 'rts'].includes(s.id)
    for (const name of ['large', 'split']) {
      const c = q('#' + name)
      c.checked = !!prefs[name]
      c.onchange = () => {
        prefs[name] = c.checked
        save()
        updateTitle()
      }
    }
    q('#stats').insertAdjacentHTML(
      'beforebegin',
      '<label>Music volume<input id="music" type="range" min="0" max="100"></label><label>Graphics<select id="quality"><option value="high">High</option><option value="low">Low power</option><option value="pixel">Pixel art</option></select></label><label><input id="hideGhost" type="checkbox"> Hide best run</label>',
    )
    if (game.view === '2d' && s.actors) {
      q('#stats').insertAdjacentHTML(
        'beforebegin',
        '<label>Lead scarf<input type="color" id="scarf"></label>',
      )
      q('#scarf').value = prefs.scarf || themes[game.theme][2]
      q('#scarf').oninput = (e) => {
        prefs.scarf = e.target.value
        save()
      }
    }
    q('#music').value = prefs.music
    q('#music').oninput = (e) => {
      prefs.music = +e.target.value
      save()
    }
    q('#quality').value = prefs.quality
    q('#quality').onchange = (e) => {
      prefs.quality = e.target.value
      save()
    }
    if (standalone)
      q('#hideGhost').parentElement.hidden = ![
        'runner',
        'race',
        'flight',
      ].includes(s.id)
    q('#hideGhost').checked = !!prefs.hideGhost
    q('#hideGhost').onchange = (e) => {
      prefs.hideGhost = e.target.checked
      save()
    }
    q('#stats').textContent =
      'Tick ' +
      s.tick +
      ' · ' +
      s.seq +
      ' commands · ' +
      pack.clock +
      ' clock · ' +
      packets +
      ' packets'
    if (room?.corrections)
      q('#stats').textContent +=
        ' · ' + room.corrections + ' late inputs replayed'
    if (predict) {
      const d = predict.stats()
      q('#stats').textContent +=
        ' · ' +
        Math.round(d.lagMs) +
        ' ms ack · ' +
        d.correction +
        ' cells corrected'
    }
    for (const k of ['contrast', 'motion', 'overhead']) {
      q('#' + k).checked = prefs[k]
      if (k === 'motion') q('#motion').disabled = reduced.matches
      q('#' + k).onchange = (e) => {
        prefs[k] = e.target.checked
        if (k === 'motion') manualMotion = prefs.motion
        save()
      }
    }
    q('input').value = prefs.volume
    q('input').oninput = (e) => {
      prefs.volume = +e.target.value
      save()
    }
    q('#camPick').hidden = !s.actors || game.view !== '3d'
    q('#camera').value = prefs.camera || 'table'
    q('#camera').onchange = (e) => {
      prefs.camera = e.target.value
      save()
    }
    q('#orbit').value = prefs.orbit || 0
    q('#orbit').oninput = (e) => {
      prefs.orbit = +e.target.value
      save()
    }
    function keyPanel() {
      q('#keymap').replaceChildren()
      for (const [action, def] of Object.entries(defaults)) {
        const label = document.createElement('label')
        label.textContent = action
        const field = document.createElement('input')
        field.readOnly = true
        field.value = binding(action)
        field.setAttribute('aria-label', action + ' key')
        field.onkeydown = (e) => {
          if (e.key === 'Tab' || e.key === 'Escape') return
          e.preventDefault()
          if (!/^(Key[A-Z]|ShiftLeft|Space)$/.test(e.code))
            return note('Use a letter, Space or left Shift.')
          const old = binding(action),
            other = Object.keys(defaults).find((a) => binding(a) === e.code)
          prefs.bindings ??= {}
          if (other) prefs.bindings[other] = old
          prefs.bindings[action] = e.code
          keyPanel()
          save()
        }
        label.append(field)
        q('#keymap').append(label)
      }
    }
    keyPanel()
    bind('#resetKeys', () => {
      prefs.bindings = {}
      keyPanel()
      save()
    })
    q('#locale').value = prefs.locale
    q('#locale').onchange = (e) => {
      prefs.locale = e.target.value
      save()
    }
    function save() {
      try {
        store('settings', { ...prefs, motion: manualMotion })
      } catch {
        note('Settings could not be saved on this device.')
      }
      updateTitle()
    }
    if (online) {
      if (client && room) {
        q('#slots').innerHTML =
          '<button id="ping">Say hello</button><button id="copy">Copy join link</button><div id="people"></div>'
        q('#ping').hidden = !!game.mute || isHub || seat < 0
        q('#copy').hidden = isHub
        bind('#ping', () => {
          client.ping?.('Hello')
          el.close()
        })
        bind('#copy', async () => {
          await navigator.clipboard.writeText(
            location.origin + '/play?room=' + room.code,
          )
          note('Link copied')
        })
        for (const a of room.seats.filter(Boolean))
          if (a !== room.seats[seat] && !isHub) {
            for (const op of ['block', 'report']) {
              const b = document.createElement('button')
              b.textContent = op + ' ' + a.name
              b.onclick = async () => {
                try {
                  await api(op, { other: a.id, reason: 'Room ' + room.code })
                  note('Saved')
                  if (op === 'block') {
                    reset()
                    el.close()
                  }
                } catch (e) {
                  note(e.message)
                }
              }
              q('#people').append(b)
            }
          }
      }
    } else if (!privateLocal) {
      q('#slots').innerHTML =
        '<h3>Checkpoints</h3><select id="slot"><option>1</option><option>2</option><option>3</option></select><div class="row"><button id="saveLocal">Save</button><button id="resume">Resume</button><button id="replay">Replay</button><button id="take">Export</button><button id="bring">Import</button><input type="file" id="loadJson" hidden></div>'
      const path = () => slot + '-' + q('#slot').value
      bind('#saveLocal', () => {
        store(path(), saveData())
        note('Checkpoint saved')
      })
      for (const k of ['resume', 'replay'])
        bind('#' + k, () => {
          resume(stored(path()), k === 'replay')
          el.close()
        })
      bind('#take', () => download(game.title + '-save.json', saveData()))
      bind('#bring', () => q('#loadJson').click())
      q('#loadJson').onchange = async (e) => {
        try {
          const f = e.target.files[0]
          if (f.size > 2000000) throw Error('Save too large')
          resume(JSON.parse(await f.text()))
          el.close()
        } catch (e) {
          note(e.message)
        }
      }
      if (location.protocol !== 'file:') {
        q('#slots').insertAdjacentHTML(
          'beforeend',
          '<div class="row"><button id="accountPanel">Account</button><button id="cloudUp">Server save</button><button id="cloudDown">Load server</button><button id="history">Older saves</button></div><div id="versions"></div>',
        )
        bind('#accountPanel', () => profile(game.pack))
        async function transfer(load) {
          const u = await api('guest'),
            key = u.id + '-' + path()
          if (load) {
            const data = await api('read', { slot: path() })
            resume(data.body)
            store(key, data.rev)
            el.close()
          } else {
            const data = await api('save', {
              slot: path(),
              body: saveData(),
              rev: stored(key, 0),
            })
            store(key, data.rev)
            note('Saved revision ' + data.rev)
          }
        }
        bind('#history', async () => {
          const owner = await api('guest'),
            slot = path(),
            list = await api('history', { slot })
          q('#versions').replaceChildren()
          note(
            list.length
              ? 'Restoring an older save leaves the server copy unchanged.'
              : 'No earlier revisions for this slot.',
          )
          for (const item of list) {
            const b = document.createElement('button')
            b.textContent = 'Open revision ' + item.rev
            b.onclick = async () => {
              try {
                const d = await api('previous', { slot, rev: item.rev })
                resume(d.body)
                store(owner.id + '-' + slot, d.current)
                el.close()
              } catch (e) {
                note(e.message)
              }
            }
            q('#versions').append(b)
          }
        })
        bind('#cloudUp', () => transfer(false))
        bind('#cloudDown', () => transfer(true))
      }
    }
  }
  on($('#prefs'), 'click', options)
  const observer = new ResizeObserver(invalidate)
  for (const sel of [
    '#surface',
    '.scorebar',
    '.promptCard',
    '.movePad',
    '.overlay',
    '#keepsake',
  ])
    observer.observe($(sel))
  function loop(time) {
    const dt = Math.max(0, Math.min(0.1, (time - last) / 1000))
    last = time
    elapsed += dt
    sound?.pump(phase === 'play', game.settings.bpm || 92)
    if (phase === 'play') {
      if (replay) {
        acc += dt
        while (acc + 1e-9 >= 1 / 60 && replay) {
          acc -= 1 / 60
          while (
            replayPos < replay.log.length &&
            replay.log[replayPos][0] <= s.tick
          ) {
            const [, k, c] = replay.log[replayPos++]
            command(s, k, c)
            if (c.cell !== undefined) cursor = c.cell
            if (pack.clock === 'turn') {
              acc = -0.28
              break
            }
          }
          if (s.tick >= replay.tick && replayPos === replay.log.length) {
            const full = restore(replay)
            session = full
            s = full.s
            replay = null
            set(s.result ? 'end' : 'pause')
          } else step(s)
          dirty = true
        }
      } else if (fixed || pack.clock === 'audio') {
        if (fixed) sample()
        if (online && !ghost) taps.clear()
        if (ghost) {
          acc += dt
          const local = s.actors[seat]
          while (acc + 1e-9 >= 1 / 60 && !s.result) {
            acc -= 1 / 60
            for (const [i, a] of s.actors.entries()) if (i !== seat) a.dist = 0
            step(s)
            taps.clear()
          }
          for (const pos of positions) {
            const a = s.actors[pos.seat]
            if (!a || !Number.isFinite(pos.dist)) continue
            a.dist = pos.dist
            a.y = pos.y
          }
          if (time - lastSignal >= 135) {
            lastSignal = time
            client.position({ dist: local.dist, y: local.y, hp: s.hp[seat] })
          }
          if (!sentFinish && s.result) {
            sentFinish = true
            client.finish()
          }
        } else if (!online) {
          if (s.id === 'rhythm' && audio?.state === 'running' && !s.result) {
            const target = Math.floor((audio.currentTime - audioStart) * 60)
            if (target > s.tick) step(s, Math.min(36000, target - s.tick))
          } else {
            acc += dt * (game.profile === 'solo' && fixed ? prefs.pace || 1 : 1)
            while (acc + 1e-9 >= 1 / 60) {
              acc -= 1 / 60
              step(s)
              taps.clear()
            }
          }
          if (s.id === 'rhythm') {
            const beat = Math.floor((s.tick * s.opt.bpm) / 3600)
            if (beat !== lastBeat) {
              tone(beat % 4 === 0 ? 760 : 460)
              lastBeat = beat
            }
          }
        }
        dirty = true
      }
      if (!online && !replay && s.result && phase === 'play') commitResult()
    }
    const motion = motionAt(tween, time)
    if (stride && time >= stride.end) {
      stride = undefined
      stage.removeAttribute('data-busy')
      dirty = true
    }
    if (tween && !motion) {
      tween = null
      stage.removeAttribute('data-busy')
      dirty = true
    }
    if (
      !motion &&
      !stride &&
      !online &&
      !replay &&
      s.result &&
      phase === 'play'
    )
      finishView()
    const animateCast =
      !!game.avatar &&
      game.avatar !== 'bramble' &&
      !prefs.motion &&
      phase !== 'pause' &&
      phase !== 'room'
    if (dirty || animateCast) {
      const v = score(motion)
      if (animateCast) v.motionDt = dt
      if (online && s.actors && fixed)
        for (const p of s.actors) {
          if (p.renderX != null) {
            p.renderX += (p.x - p.renderX) * 0.45
            p.renderY += (p.y - p.renderY) * 0.45
            const i = v.items.indexOf(p)
            if (i >= 0) v.items[i] = { ...p, x: p.renderX, y: p.renderY }
          }
        }
      if (predict && phase === 'play' && seat >= 0) {
        const point = predict.sample(time),
          me = s.actors?.[seat]
        const index = v.items.findIndex(
          (x) => x.shape === 'hero' && x.label === me?.label,
        )
        if (point && index !== -1) v.items[index] = { ...me, ...point }
      }
      if (phase === 'play' && !replay) journey.overlay(v, s, prefs.hideGhost)
      if (motion) v.items = motion.items
      if (walking) roomView(v, s, stride, time, direction)
      if (s.id === 'match3') v.highlight = motion?.cells || hint
      v.power = phase === 'play' && game.talent && !s.spent
      if (standalone && phase === 'play' && !v.text)
        v.area = area ??= playArea($)
      else if (standalone && !art.scene && phase !== 'play')
        v.area = area ??= previewArea($)
      viewer.draw(s, v, phase === 'ready' || phase === 'room', prefs, cursor)
      if (s.id === 'match3') showReward($, viewer, motion)
      if (
        standalone &&
        s.id === 'runner' &&
        phase === 'play' &&
        !prefs.motion &&
        !replay
      ) {
        const count = s.actors[0].badges.length
        if (count > tokens) tokenStart = time
        tokens = count
        if (tokenStart !== undefined) {
          const t = Math.min(1, (time - tokenStart) / 490)
          showReward($, viewer, {
            token: true,
            origin: 41,
            flight: Math.min(1, 0.001 + t / 0.77),
            pulse: t < 0.77 ? 0 : Math.sin((Math.PI * (t - 0.77)) / 0.23),
          })
          if (t === 1) {
            tokenStart = undefined
            showReward($, viewer, null)
          }
        }
      }
      dirty = !!(tween || stride)
    }
    frame = requestAnimationFrame(loop)
  }
  set('ready')
  const code = new URLSearchParams(location.search).get('room')
  if (code && online && !studio) {
    $('#code').value = code
    enter('join')
  }
  frame = requestAnimationFrame(loop)
  return {
    dispose() {
      cancelAnimationFrame(frame)
      clearTimeout(noticeTimer)
      observer.disconnect()
      ctl.abort()
      client?.leave()
      viewer.dispose()
      audio?.close()
    },
    snapshot: () => s,
    // Only the standalone solo review URL exposes this read-only snapshot.
    // The reviewer still has to hit the rendered controls to make a move.
    inspect(cell) {
      if (!standalone) return
      if (cell === 'trace') {
        const { game: _, ...trace } = session.save()
        return trace
      }
      const p = s.actors?.[0]
      let target
      if (Number.isInteger(cell) && cell >= 0 && cell < 64) {
        const { x, y } = viewer.project(cell)
        target = { x, y, hit: viewer.pick(Math.round(x), Math.round(y)) }
      }
      return {
        phase,
        level: journey.index,
        tick: s.tick,
        seq: s.seq,
        inputs,
        last: lastInput && structuredClone(lastInput),
        score: s.scores[0],
        selected: s.selected,
        left: s.left,
        result: s.result,
        room: s.chamber,
        hero: s.hero,
        key: s.inventory?.key,
        hearts: s.hp[0],
        busy: !!(tween || stride),
        reduced: !!prefs.motion,
        target,
        actor: p && {
          x: p.x,
          y: p.y,
          ground: p.ground,
          tokens: p.badges?.length,
          gate: p.progress,
          alt: p.alt,
        },
        memory: viewer.memory?.(),
      }
    },
    diagnostic() {
      return {
        version: 1,
        level: journey.index,
        design: hash(base),
        session: online || privateLocal ? undefined : session.save(),
        tick: s.tick,
        seq: s.seq,
        trace: s.trace,
        pack: game.pack,
      }
    },
    openReport(r) {
      if (!studio || online) return
      level(r.level)
      resume({ game, session: r.session })
      set(s.result ? 'end' : 'pause')
    },
    preview(i, trace) {
      if (studio && base.stages?.[i]) {
        level(i)
        if (trace) resume({ game, session: trace }, true)
      }
    },
  }
}
