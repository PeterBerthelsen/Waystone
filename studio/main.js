import { lab } from './motion.js'
import { schema } from '../core/contract.js'
import { campaign } from '../core/campaign.js'
import { levels } from './levels.js'
import { dialog } from '../host/ui.js'
import { reviseLevel, replayReport } from '../core/projects.js'
import { review } from '../core/tools.js'
import { booth } from './art.js'
import { check } from '../tools/check.js'
import { packs, template, idOf, packOf } from '../core/catalog.js'
import { validate } from '../core/contract.js'
import { play } from '../host/play.js'
import shell from '../host/shell.html'
import original from '../engine/player.html'
import { library, inspector, tools } from './workbench.js'
import { profile } from '../host/ui.js'
import { examples, choices } from '../engine/blueprint.js'
import { player, $, icon } from '../engine/player.js'
let current = examples[0].game,
  notice,
  promptIndex = 0,
  revision = 0
const undo = [],
  redo = []
const storageKey = 'waystone-studio-v1'
const label = (s) => s[0].toUpperCase() + s.slice(1)
function toast(msg) {
  const el = $('output')
  el.hidden = false
  el.textContent = msg
  clearTimeout(notice)
  notice = setTimeout(() => (el.hidden = true), 6500)
}
async function api(path, body) {
  const r = await fetch(
    '/' + path,
    body
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        }
      : {},
  )
  if (!r.ok) throw Error((await r.json()).error)
  return ['export', 'motion.glb'].includes(path) ? r.blob() : r.json()
}
function download(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 8000)
}
async function init() {
  let prompt = examples[0].prompt
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey))
    if (saved) {
      current = validate(saved.game)
      prompt = saved.prompt
    }
  } catch {}
  $('#prompt').value = prompt
  let p,
    legacyPlayer,
    active,
    seq = 0
  const viewport = $('#viewport')
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
    el.removeAttribute('data-icon')
  })
  async function mount(g) {
    const ticket = ++seq
    const modern = g.format === 2
    if (p && !modern && active === 'legacy') {
      await p.load(g)
      return
    }
    p?.dispose()
    p = null
    active = idOf(g)
    viewport.innerHTML = modern ? shell : original
    if (modern) {
      p = play(g, viewport, true)
      return
    }
    const next = await player(g)
    if (ticket !== seq) {
      next.dispose()
      return
    }
    p = next
    for (const b of document.querySelectorAll('[data-hero]'))
      b.querySelector('img').src = p.pictures[b.dataset.hero]
  }
  window.addEventListener('pagehide', () => p?.dispose(), { once: true })
  $('#genre').add(new Option('Classic · Trail & arena', 'legacy'))
  for (const entry of packs)
    $('#genre').add(new Option(entry.aliases[0] + ' · ' + entry.name, entry.id))
  $('#genre').onchange = () => {
    const id = $('#genre').value
    const g = id === 'legacy' ? examples[0].game : campaign(template(id))
    $('#prompt').value =
      id === 'legacy'
        ? examples[0].prompt
        : 'Create a ' + id + ' game. ' + packOf(g).description
    update(g).catch((e) => toast(e.message))
  }
  $('#library').onclick = () =>
    library(current, async (g, prompt) => {
      $('#prompt').value = prompt
      await update(g)
      tab(false)
    })
  $('#profile').onclick = () => profile(current.pack)
  $('#levels').onclick = () =>
    levels(current, update, (i, r) => p.preview(i, r), api)
  let routeVersion = 0
  async function forecast() {
    const n = ++routeVersion,
      v = $('#selection'),
      prompt = $('#prompt').value
    if (!prompt.trim()) {
      v.textContent = ''
      return
    }
    try {
      const x = await api('route', {
        prompt,
        prior: $('#edit').checked ? current : null,
      })
      if (n === routeVersion) {
        v.className = ''
        v.textContent = [
          x.id,
          x.view.toUpperCase(),
          x.profile,
          x.players + 'P',
        ].join('  ·  ')
      }
    } catch (e) {
      if (n === routeVersion) {
        v.className = 'error'
        v.textContent = e.message
      }
    }
  }
  let awaiting
  $('#prompt').oninput = () => {
    clearTimeout(awaiting)
    awaiting = setTimeout(forecast, 250)
  }
  $('#edit').onchange = forecast
  $('#toolbox').onclick = () => tools(current, update, p)
  $('#motionLab').onclick = () => {
    const el = document.createElement('dialog')
    el.id = 'motionDialog'
    el.setAttribute('aria-label', 'Motion lab')
    document.body.append(el)
    el.showModal()
    const version = revision
    lab(el, {
      api,
      game: current,
      canApply:
        current.view === '3d' && !!schema(idOf(current)).properties.avatar,
      apply: async (game) => {
        if (version !== revision)
          throw Error(
            'The project changed. Reopen Motion lab to apply your edits.',
          )
        await update(game)
        toast(
          'Applied ' +
            Object.keys(game.motion).join(', ') +
            ' to ' +
            game.title,
        )
      },
    })
  }
  $('#booth').onclick = () => booth().catch((e) => toast(e.message))
  const oldhint =
    'Use 4–16 sections. For survival, use patrol, weave and boost.\n\nAll trail sections\n' +
    choices.course.join(' · ')
  function fromUI(g) {
    update(g).catch((e) => {
      render()
      toast(e.message)
    })
  }

  function render() {
    $('#file span').textContent = current.title
    $('#undo').disabled = !undo.length
    $('#redo').disabled = !redo.length
    $('#raw').value = JSON.stringify(current, null, 2)
    const proof = check(current)
    const modern = current.format === 2
    $('#genre').value = idOf(current)
    $('#legacy').hidden = modern
    $('#toolbox').hidden = !modern
    $('#levels').hidden = !modern || current.profile !== 'solo'
    forecast()
    $('#custom').hidden = !modern
    $('#hint').textContent = modern ? packOf(current).description : oldhint
    $('#cap').textContent = modern
      ? current.pack +
        '  ·  ' +
        packOf(current).clock +
        ' clock  ·  ' +
        (current.profile === 'room'
          ? 'Requires room server'
          : current.profile === 'hub'
            ? 'Requires Hub parent'
            : current.players + 'P')
      : ''
    $('#review').textContent = review(current).join(' ')
    if (modern) inspector(current, fromUI)
    $('#test').textContent =
      proof.status === 'passed'
        ? modern
          ? proof.reason
          : 'Simulated clear · ' +
            proof.time +
            ' s · ' +
            proof.shards +
            ' shards'
        : 'Playtest needed · ' + proof.reason
    $('#ability option[value=magnet]').disabled = current.mode === 'survive'
    for (const f of ['mode', 'world', 'difficulty', 'ability'])
      $('#' + f).value = current[f]
    document.querySelectorAll('[data-hero],[data-scarf]').forEach((b) => {
      const selected =
        b.dataset.hero === current.hero || b.dataset.scarf === current.scarf
      b.classList.toggle('selected', selected)
      b.setAttribute('aria-pressed', String(selected))
    })
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ game: current, prompt: $('#prompt').value }),
      )
    } catch {}
  }
  async function update(game, history = true) {
    const next = validate(game)
    check(next)
    if (history) {
      undo.push(current)
      redo.length = 0
    }
    current = next
    revision++
    render()
    await mount(current)
  }
  for (const key of choices.hero) {
    const b = document.createElement('button')
    b.dataset.hero = key
    b.innerHTML = '<img alt="">' + label(key)
    b.onclick = () => update({ ...current, hero: key })
    $('#cast').append(b)
  }
  choices.scarf.forEach((key, i) => {
    const b = document.createElement('button')
    b.title = label(key) + ' scarf'
    b.setAttribute('aria-label', b.title)
    b.dataset.scarf = key
    b.style.background = ['#26bcc2', '#f15b55', '#ffbc47', '#9673f9'][i]
    b.onclick = () => update({ ...current, scarf: key })
    $('#scarves').append(b)
  })
  for (const [key, name] of [
    ['world', 'Environment'],
    ['mode', 'Game mode'],
    ['difficulty', 'Difficulty'],
    ['ability', 'Ability'],
  ]) {
    const wrapper = document.createElement('label')
    wrapper.textContent = name
    const sel = document.createElement('select')
    sel.id = key
    for (const option of choices[key])
      sel.add(
        new Option(
          {
            standard: 'Standard',
            ward: 'Ward · Block one hit',
            magnet: 'Magnet · Attract shards',
            spring: 'Spring · Double jump',
            gust: 'Gust · Faster dash recharge',
            meadow: 'Sunlit meadow',
            autumn: 'Autumn woods',
            twilight: 'Twilight grove',
            frost: 'Frost valley',
          }[option] || label(option),
          option,
        ),
      )
    sel.onchange = () => {
      const game = { ...current, [key]: sel.value }
      if (game.mode === 'survive' && game.ability === 'magnet')
        game.ability = 'standard'
      if (game.mode === 'survive' && current.mode !== 'survive')
        game.course = game.course.map((b, i) =>
          i === 0
            ? 'patrol'
            : b === 'boost'
              ? 'boost'
              : i % 2
                ? 'weave'
                : 'patrol',
        )
      update(game)
    }
    wrapper.append(sel)
    $('#settings').append(wrapper)
  }
  $('#hint').textContent =
    'Use 4–16 sections. For survival, use patrol, weave and boost.\n\nAll trail sections\n' +
    choices.course.join(' · ')
  render()
  await mount(current)
  $('#undo').onclick = () => {
    redo.push(current)
    update(undo.pop(), false)
  }
  $('#redo').onclick = () => {
    undo.push(current)
    update(redo.pop(), false)
  }
  $('#inspire').onclick = () => {
    $('#prompt').value = [
      ...examples.map((x) => x.prompt),
      ...packs.map((x) => 'Create a ' + x.id + ' game. ' + x.description),
    ][++promptIndex % (examples.length + packs.length)]
  }
  $('#file').onclick = () => ($('#menu').hidden = !$('#menu').hidden)
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.projects')) $('#menu').hidden = true
  })
  for (const { game, prompt } of examples) {
    const b = document.createElement('button')
    b.textContent = game.title
    b.onclick = () => {
      $('#menu').hidden = true
      $('#prompt').value = prompt
      update(game)
    }
    $('#games').append(b)
  }
  function tab(json) {
    $('#form').hidden = json
    $('#json').hidden = !json
    $('#source').classList.toggle('active', json)
    $('#design').classList.toggle('active', !json)
    $('.scroll').scrollTop = 0
  }
  $('#design').onclick = () => tab(false)
  $('#source').onclick = () => tab(true)
  $('#save').onclick = () => {
    try {
      const game = validate(JSON.parse($('#raw').value))
      download(
        new Blob([JSON.stringify(game, null, 2)], { type: 'application/json' }),
        game.title + '.json',
      )
    } catch (e) {
      toast(e.message)
    }
  }
  $('#apply').onclick = async () => {
    try {
      await update(JSON.parse($('#raw').value))
      toast('Blueprint applied')
    } catch (e) {
      toast(e.message)
    }
  }
  $('#upload').onclick = () => {
    $('#menu').hidden = true
    $('#import').click()
  }
  $('#import').onchange = async (e) => {
    try {
      const file = e.target.files[0]
      if (file.size > 2100000) throw Error('Blueprint too large')
      const raw = JSON.parse(await file.text())
      if (raw.format > 2) {
        const { el, q } = dialog(
          'Newer blueprint · Read only',
          '<p>This version cannot be played here. Your current project is unchanged.</p><textarea rows="18" readonly></textarea>',
        )
        el.classList.add('broad')
        q('textarea').value = JSON.stringify(raw, null, 2)
        return
      }
      if (raw.version === 1 && raw.session && raw.design) {
        replayReport(current, raw)
        p.openReport(raw)
        toast('Restored the recorded playtest')
        return
      }
      if (raw.after && raw.base && raw.id) {
        await update(reviseLevel(current, raw))
        toast('Stage updated')
        return
      }
      const g = validate(raw)
      $('#prompt').value = ''
      await update(g)
    } catch (e) {
      toast(e.message)
    } finally {
      e.target.value = ''
    }
  }
  $('#export').onclick = async () => {
    try {
      const game = current
      download(await api('export', game), game.title + '.html')
      if (game.profile === 'room')
        toast(
          'Host the exported client on your Waystone room server. Save the blueprint for the server build.',
        )
      if (game.profile === 'hub')
        toast('This game requires the Family Hub parent wrapper.')
    } catch (e) {
      toast(e.message)
    }
  }
  async function status() {
    try {
      const { model } = await api('model')
      $('#model').textContent = 'Local · ' + model
      $('.model i').style.background = ''
    } catch {
      $('#model').textContent = 'Local model offline'
      $('.model i').style.background = '#a5a6ac'
    }
  }
  status()
  $('#generate').onclick = async () => {
    const b = $('#generate'),
      old = b.innerHTML,
      id = revision
    b.disabled = true
    b.textContent = 'Designing locally…'
    try {
      const game = await api('generate', {
        prompt: $('#prompt').value,
        prior: $('#edit').checked ? current : null,
      })
      if (id !== revision)
        throw Error('Preview changed during generation. Kept your edits.')
      const changes = Object.keys(game).filter(
        (k) => JSON.stringify(game[k]) !== JSON.stringify(current[k]),
      )
      await update(game)
      if (game.stages) {
        const version = revision
        b.textContent = 'Testing every level…'
        const rows = await api('prove', game)
        if (version !== revision) return
        const misses = rows.flatMap((row, i) => (row.won ? [] : [i + 1]))
        const label =
          rows.length -
          misses.length +
          ' / ' +
          rows.length +
          ' levels cleared in simulation' +
          (misses.length ? ' · Check levels ' + misses.join(', ') : '')
        $('#test').textContent = label
        toast('Generated ' + game.title + ' · ' + label)
      } else toast('Generated ' + game.title + ' · ' + changes.join(', '))
    } catch (e) {
      toast(e.message)
    } finally {
      b.innerHTML = old
      b.disabled = false
      status()
    }
  }
}
init().catch((e) => toast('Studio could not start. ' + e.message))
