import { talents } from '../core/talents.js'
import { validate, hash } from '../core/contract.js'
import { packOf } from '../core/catalog.js'
import { plan, atLevel } from '../core/campaign.js'
import { dialog, download } from '../host/ui.js'
import { editMap } from './scene.js'
import { create } from '../core/runtime.js'

export function levels(project, apply, preview, api) {
  const panel = dialog(
    'Campaign editor',
    '<div class="chapterEdit"><div><div id="track"></div><div class="row"><button id="appendLevel">Add</button><button id="removeLevel">Remove</button></div></div><div><label>Stage name<input id="stageTitle" maxlength="48"></label><label>Introduction<textarea id="intro" rows="3" maxlength="160"></textarea></label><div class="bankAnswers"><label>Challenge<select id="tier"><option value="0">Opening</option><option value="1">Advanced</option><option value="2">Final</option></select></label><label>Seed<input id="levelSeed" type="number" min="0" max="99999"></label></div><div class="bankAnswers"><label>Special move<select id="perk"></select></label><label>Palette<select id="palette"><option value="">Inherit</option><option>orchard</option><option>alpine</option><option>lagoon</option><option>ember</option></select></label></div><div id="tuning" class="bankAnswers"></div><div class="row"><button id="tiles">Edit map</button><button id="fresh">Inherit settings</button><button id="patch">Export change</button></div></div></div><div class="row"><button id="tryLevel" class="primary">Apply & preview</button><button id="verifyRun">Test every level</button><button id="solution">Watch solution</button></div><div id="verified"></div>',
  )
  const { el, q, bind, note } = panel
  el.classList.add('broad')
  let i = 0
  const g = structuredClone(project)
  g.stages ??= plan(g)
  const p = packOf(g)
  const original = structuredClone(g)
  function stage() {
    return g.stages[i]
  }
  function show() {
    q('#track').replaceChildren()
    for (const [j, l] of g.stages.entries()) {
      const b = document.createElement('button')
      b.textContent = j + 1 + ' · ' + l.name
      b.className = i === j ? 'selected' : ''
      b.onclick = () => {
        i = j
        show()
      }
      q('#track').append(b)
    }
    const l = stage()
    q('#perk').replaceChildren(
      ...['None', ...talents[p.id].map((x) => x[0]), 'Choose during play'].map(
        (text, j) => new Option(text, ['', 'first', 'second', 'draft'][j]),
      ),
    )
    for (const [key, selector] of [
      ['talent', '#perk'],
      ['theme', '#palette'],
      ['name', '#stageTitle'],
      ['brief', '#intro'],
      ['tier', '#tier'],
      ['seed', '#levelSeed'],
    ]) {
      const input = q(selector)
      input.value = key === 'seed' && i === 0 ? g.seed : (l[key] ?? '')
      input.disabled = key === 'seed' && i === 0
      input.oninput = () => {
        l[key] = ['tier', 'seed'].includes(key)
          ? Number(input.value)
          : input.value
        if (['brief', 'theme', 'talent'].includes(key) && !l[key]) delete l[key]
        if (key === 'name')
          q('#track').children[i].textContent = i + 1 + ' · ' + l.name
      }
    }
    q('#patch').disabled = !original.stages.find((x) => x.id === l.id)
    q('#tiles').hidden = p.family !== 'grid' && p.id !== 'push'
    q('#removeLevel').disabled = g.stages.length <= 1 || i === 0
    q('#appendLevel').disabled = g.stages.length >= 12
    q('#tuning').replaceChildren()
    for (const [key, [min, max]] of Object.entries(p.options)) {
      const label = document.createElement('label'),
        input = document.createElement('input')
      label.textContent = key + ' · ' + min + '–' + max
      input.type = 'number'
      input.min = min
      input.max = max
      input.placeholder = String(g.settings[key])
      input.value = l.settings[key] ?? ''
      input.oninput = () => {
        if (!input.value) delete l.settings[key]
        else l.settings[key] = +input.value
      }
      label.append(input)
      q('#tuning').append(label)
    }
  }
  bind('#appendLevel', () => {
    const next = plan(g, g.stages.length + 1).at(-1)
    let n = g.stages.length + 1
    while (g.stages.some((l) => l.id === 'level-' + n)) n++
    next.id = 'level-' + n
    g.stages.push(next)
    i = g.stages.length - 1
    show()
  })
  bind('#removeLevel', () => {
    g.stages.splice(i, 1)
    i--
    show()
  })
  bind('#fresh', () => {
    stage().settings = {}
    delete stage().layout
    show()
  })
  bind('#patch', () => {
    validate(g)
    const after = stage()
    download(after.id + '.patch.json', {
      id: after.id,
      base: hash(original.stages.find((l) => l.id === after.id)),
      after,
    })
  })
  bind('#tiles', () => {
    const game = validate(atLevel(g, i))
    const modal = dialog(
      'Stage map',
      '<div id="editZone"></div><button id="saveMap" class="primary">Keep changes</button>',
    )
    modal.el.classList.add('broad')
    editMap(modal, game, { snapshot: () => create(game) })
    modal.bind('#saveMap', () => {
      validate(game)
      stage().layout = game.layout
      modal.el.close()
    })
  })
  bind('#tryLevel', async () => {
    await apply(validate(g))
    preview(i)
    el.close()
  })
  bind('#solution', async () => {
    const snapshot = validate(g)
    const index = i,
      trace = await api('solution', atLevel(snapshot, index))
    if (index !== i || hash(snapshot) !== hash(g))
      throw Error('Stage changed while solving. Try again.')
    await apply(snapshot)
    preview(index, trace)
    el.close()
  })
  bind('#verifyRun', async () => {
    const version = hash(g)
    q('#verified').textContent = 'Simulating…'
    try {
      const list = await api('prove', validate(g))
      if (version !== hash(g))
        throw Error('Design changed during testing. Run the check again.')
      q('#verified').textContent = list
        .map(
          (x, j) =>
            j +
            1 +
            ' · ' +
            (x.won
              ? 'Clear in ' +
                x.actions +
                ' actions' +
                (x.seconds ? ' · ' + x.seconds + 's' : '') +
                ' · ' +
                x.score +
                ' points'
              : 'Needs a playtest · ' + x.reason),
        )
        .join('\n')
    } catch (e) {
      q('#verified').textContent = ''
      throw e
    }
  })
  el.oninput = () => {
    q('#verified').textContent = ''
  }
  show()
}
