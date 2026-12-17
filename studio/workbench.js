import covers from '../content/covers.json'
import compact from '../content/compact-editions.json'
import editions from '../content/editions.json'
import { campaign, arcadeGame } from '../core/campaign.js'
import { template, packs, packOf, themes } from '../core/catalog.js'
import { hash, validate, manifest } from '../core/contract.js'
import { editMap } from './scene.js'
import { create, probeGame } from '../core/runtime.js'
import { editBank } from './content.js'
import { dialog, stored, store, download } from '../host/ui.js'
import { examples } from '../engine/blueprint.js'
export function library(current, apply) {
  const { q, el, bind, note } = dialog(
    'Game library',
    '<input type="search" placeholder="Search games and genres" aria-label="Search library"><div class="row"><button id="copy">Save a copy</button><button id="rename">Rename current</button></div><div class="files"></div>',
  )
  el.classList.add('broad')
  const files = stored('library', [])
  function render() {
    q('.files').replaceChildren()
    const filter = q('input').value.toLowerCase()
    function add(title, items) {
      const group = document.createElement('div')
      group.className = 'gallery'
      for (const { game, prompt, desc, keywords } of items) {
        const p = packOf(game)
        if (
          ![game.title, p?.id, p?.family, keywords, desc, prompt]
            .join(' ')
            .toLowerCase()
            .includes(filter)
        )
          continue
        const b = document.createElement('button')
        b.className = 'tile'
        b.style.setProperty('--hue', themes[game.theme || 'alpine'][2])
        b.dataset.pack = p?.id || 'legacy'
        const t = document.createElement('b')
        t.textContent = game.title
        const sub = document.createElement('span')
        sub.textContent = desc || p?.id + ' · ' + game.view || 'Legacy'
        if (p && covers[p.id]) {
          const img = document.createElement('img')
          img.src = covers[p.id]
          img.alt = ''
          b.append(img)
        }
        b.append(t, sub)
        b.onclick = async () => {
          try {
            await apply(validate(game), prompt || '')
            el.close()
          } catch (e) {
            note(e.message)
          }
        }
        group.append(b)
      }
      if (group.childElementCount) {
        const h = document.createElement('h3')
        h.textContent = title
        q('.files').append(h, group)
      }
    }
    if (q('#smallModel').checked) {
      add('Compact campaigns', compact)
      return
    }
    if (q('#editions').checked) {
      add('Qwen4 campaigns', editions)
      return
    }
    add('Saved copies', files)
    add(
      '3D trails & survival',
      examples.map((e) => ({ ...e, desc: e.game.mode + ' · 3D' })),
    )
    for (const [key, title] of Object.entries({
      table: 'Puzzles, cards & stories',
      grid: 'Worlds & strategy',
      platform: 'Movement',
      action: 'Action & simulation',
    })) {
      add(
        title,
        packs
          .filter((p) => p.family === key)
          .map((p) => ({
            game: arcadeGame(p.id),
            prompt: 'Create a ' + p.id + ' game. ' + p.description,
            desc: p.aliases[0] + ' · ' + p.clock,
            keywords: p.aliases.join(' '),
          })),
      )
    }
  }
  q('.files').insertAdjacentHTML(
    'beforebegin',
    '<label><input type="checkbox" id="editions"> Show Qwen4 campaigns</label><label><input type="checkbox" id="smallModel"> Show Qwen 0.5B campaigns</label>',
  )
  q('#editions').onchange = () => {
    q('#smallModel').checked = false
    render()
  }
  q('#smallModel').onchange = () => {
    q('#editions').checked = false
    render()
  }
  bind('#copy', () => {
    const title = prompt('Save a copy as', current.title)
    if (!title) return
    files.unshift({
      game: validate({ ...current, title }),
      desc:
        new Date().toLocaleDateString() +
        ' · ' +
        (current.pack || current.mode),
    })
    store('library', files)
    render()
    note('Saved in this browser')
  })
  bind('#rename', async () => {
    const title = prompt('Project title', current.title)
    if (title) {
      await apply({ ...current, title })
      el.close()
    }
  })
  q('input').oninput = render
  render()
}
export function inspector(game, apply) {
  const p = packOf(game),
    root = document.querySelector('#custom')
  root.replaceChildren()
  const field = (k, label, values, value, change) => {
    const l = document.createElement('label')
    l.textContent = label
    const el = document.createElement('select')
    el.id = 'field-' + k
    for (const v of values)
      el.add(
        new Option(
          String(v).replace(/^./, (m) => m.toUpperCase()),
          v,
        ),
      )
    el.value = value
    el.onchange = () => change(el.value)
    l.append(el)
    root.append(l)
  }
  field('view', 'Renderer', ['2d', '3d'], game.view, (view) => {
    const g = { ...game, view }
    if (view === '2d') {
      delete g.avatar
      delete g.motion
    }
    apply(g)
  })
  if (
    game.view === '3d' &&
    [
      'expedition',
      'platform',
      'runner',
      'arena',
      'dungeon',
      'loot',
      'world',
      'explore',
      'rpg',
      'rogue',
      'survival',
      'stealth',
      'capture',
    ].includes(p.id)
  )
    field(
      'avatar',
      'Character',
      ['token', 'bramble', 'fox', 'hare', 'panda'],
      game.avatar || 'token',
      (avatar) => {
        const g = { ...game, avatar }
        if (avatar === 'token') delete g.avatar
        if (!g.avatar || g.avatar === 'bramble') delete g.motion
        apply(g)
      },
    )
  field('theme', 'Palette', Object.keys(themes), game.theme, (theme) =>
    apply({ ...game, theme }),
  )
  field('profile', 'Multiplayer', p.profiles, game.profile, (profile) => {
    const { stages, mute, private: privacy, ...base } = game
    const next = { ...base, profile, players: profile === 'solo' ? 1 : 2 }
    apply(profile === 'solo' ? campaign(next) : next)
  })
  if (game.profile === 'room')
    for (const [fieldName, text] of [
      ['private', 'Invite only · no spectators'],
      ['mute', 'Disable signals'],
    ]) {
      const l = document.createElement('label'),
        input = document.createElement('input')
      input.type = 'checkbox'
      input.checked = !!game[fieldName]
      input.onchange = () => apply({ ...game, [fieldName]: input.checked })
      l.append(input, text)
      root.append(l)
    }
  if (game.profile !== 'solo') {
    const values = [2, 3, 4].filter((players) => {
      try {
        validate({ ...game, players })
        return true
      } catch {
        return false
      }
    })
    field('players', 'Seats', values, game.players, (players) =>
      apply({ ...game, players: +players }),
    )
  }
  for (const [key, [min, max]] of Object.entries({
    ...p.options,
    seed: [0, 99999],
  })) {
    const l = document.createElement('label')
    l.textContent =
      key[0].toUpperCase() + key.slice(1) + ' · ' + min + '–' + max
    const input = document.createElement('input')
    input.type = 'number'
    input.min = min
    input.max = max
    input.value = key === 'seed' ? game.seed : game.settings[key]
    input.onchange = () =>
      apply(
        key === 'seed'
          ? { ...game, seed: +input.value }
          : { ...game, settings: { ...game.settings, [key]: +input.value } },
      )
    l.append(input)
    root.append(l)
  }
}
export function tools(game, apply, live) {
  const p = packOf(game)
  const { el, q, bind, note } = dialog(
    'Scene & rules',
    '<div id="summary"></div><div id="editZone"></div><h3>Behavior sheet</h3><p>Trigger a bounded effect every N events.</p><div id="sheet"></div><div class="row"><button id="add">Add rule</button><button id="commit" class="primary">Apply & restart</button><button id="manifest">Manifest</button><button id="report">Diagnostics</button></div>',
  )
  el.classList.add('broad')
  const draft = structuredClone(game)
  const rules = draft.rules ?? []
  const m = manifest(game)
  q('#summary').textContent =
    m.pack +
    ' · ' +
    m.content +
    ' · ' +
    m.renderer +
    ' · ' +
    m.profile +
    ' · ' +
    m.players +
    ' seat(s)'
  function sheet() {
    q('#sheet').replaceChildren()
    for (const [j, r] of rules.entries()) {
      const row = document.createElement('div')
      row.className = 'row rule'
      for (const [key, list] of Object.entries({
        event: ['move', 'point', 'pickup', 'round'],
        every: null,
        effect: ['bonus', 'heal', 'spark'],
        amount: null,
      })) {
        const c = document.createElement(list ? 'select' : 'input')
        c.setAttribute('aria-label', key)
        if (list) for (const k of list) c.add(new Option(k, k))
        else {
          c.type = 'number'
          c.min = 1
          c.max = key === 'amount' ? 20 : 100
        }
        c.value = r[key]
        c.onchange = () => (r[key] = list ? c.value : +c.value)
        row.append(c)
      }
      const b = document.createElement('button')
      b.textContent = 'Remove'
      b.onclick = () => {
        rules.splice(j, 1)
        sheet()
      }
      row.append(b)
      q('#sheet').append(row)
    }
  }
  sheet()
  bind('#add', () => {
    if (rules.length < 12) {
      rules.push({ event: 'point', every: 3, effect: 'bonus', amount: 5 })
      sheet()
    }
  })
  if (p.id === 'rogue') {
    q('#editZone').innerHTML =
      '<h3>Connected rooms</h3><p>Reach the key and gate to cross a room. Each room retains its own map and pickups.</p><div id="roomPlan"></div><div class="row"><button id="moreRooms">Add room</button><button id="lessRooms">Remove last room</button></div>'
    let rooms = draft.rooms || [
      {
        name: 'Entrance',
        seed: draft.seed,
        ...(draft.layout ? { layout: draft.layout } : {}),
      },
    ]
    function planRooms() {
      q('#roomPlan').replaceChildren()
      rooms.forEach((r, j) => {
        const row = document.createElement('div')
        row.className = 'row roomEntry'
        const name = document.createElement('input')
        name.value = r.name
        name.maxLength = 40
        name.setAttribute('aria-label', 'Room ' + (j + 1) + ' name')
        name.oninput = () => (r.name = name.value)
        const seed = document.createElement('input')
        seed.type = 'number'
        seed.min = 0
        seed.max = 99999
        seed.value = r.seed
        seed.setAttribute('aria-label', 'Room ' + (j + 1) + ' seed')
        seed.oninput = () => (r.seed = +seed.value)
        const b = document.createElement('button')
        b.textContent = 'Map ' + (j + 1)
        if (!draft.rooms && j === 0) {
          b.textContent = 'Map below'
          b.disabled = true
        }
        b.onclick = () => {
          try {
            const { rooms: omit, layout, stages, ...base } = draft
            const game = validate({
              ...base,
              seed: r.seed,
              ...(r.layout ? { layout: r.layout } : {}),
            })
            const modal = dialog(
              'Room ' + (j + 1) + ' · ' + r.name,
              '<div id="editZone"></div><button id="keepRoom" class="primary">Keep map</button>',
            )
            modal.el.classList.add('broad')
            editMap(modal, game, { snapshot: () => create(game) })
            modal.bind('#keepRoom', () => {
              validate(game)
              r.layout = game.layout
              modal.el.close()
            })
          } catch (e) {
            note(e.message)
          }
        }
        row.append(name, seed, b)
        q('#roomPlan').append(row)
      })
      q('#moreRooms').disabled = rooms.length >= 8
      q('#lessRooms').disabled = rooms.length <= 1
    }
    if (!draft.rooms) {
      q('#editZone').insertAdjacentHTML('beforeend', '<div id="baseMap"></div>')
      const maps = {
        el,
        q: (k) => (k === '#editZone' ? q('#baseMap') : q(k)),
        bind,
        note,
      }
      editMap(maps, draft, live)
      rooms[0].layout = draft.layout
    }
    bind('#moreRooms', () => {
      rooms.push({
        name: 'Room ' + (rooms.length + 1),
        seed: (game.seed + 401 * rooms.length) % 100000,
      })
      planRooms()
    })
    bind('#lessRooms', () => {
      rooms.pop()
      planRooms()
    })
    el.syncPlan = () => {
      if (rooms.length > 1) {
        draft.rooms = rooms
        delete draft.layout
      } else {
        delete draft.rooms
        draft.seed = rooms[0].seed
        if (rooms[0].layout) draft.layout = rooms[0].layout
      }
    }
    planRooms()
  } else if (p.family === 'grid' || p.id === 'push')
    editMap({ el, q, bind, note }, draft, live)
  const content =
    p.id === 'story' ? 'story' : p.id === 'quiz' ? 'questions' : null
  if (content) editBank(q('#editZone'), draft, content, note)
  bind('#commit', async () => {
    el.syncPlan?.()
    draft.rules = rules
    const clean = validate(draft)
    probeGame(clean)
    await apply(clean)
    el.close()
  })
  bind('#manifest', () => download('manifest.json', m))
  bind('#report', () => {
    const s = live.snapshot()
    download('diagnostics.json', {
      ...live.diagnostic(),
      m,
      tick: s.tick,
      commands: s.seq,
      trace: s.trace,
      probe: probeGame(game),
    })
  })
}
