import { medals } from '../core/medals.js'
import { kit } from '../core/talents.js'
import { atLevel, guide, openLevel, progress, won } from '../core/campaign.js'
import { hash } from '../core/contract.js'
import { packOf } from '../core/catalog.js'
import { stored, store, dialog } from './ui.js'
import { opening } from '../core/opening.js'

export function chapters(base, studio) {
  const key = 'journey-' + hash(base),
    levels = base.stages || [],
    pack = packOf(base)
  let book = stored(key, {}),
    index = studio ? 0 : Math.max(0, openLevel(base, book))
  const current = () => levels[index]
  const record = () => book[current()?.id || 'single']
  const total = () =>
    levels.reduce((sum, l) => sum + (book[l.id]?.stars || 0), 0)
  const hasNext = (s) => s.winner === 0 && index < levels.length - 1
  const moving =
    ['runner', 'flight', 'race'].includes(pack.id) && base.profile === 'solo'
  let track = [],
    rival = []
  function prepare() {
    const game = atLevel(base, index)
    track = []
    rival = moving ? stored('ghost-' + hash(game), []) : []
    return game
  }
  function done(s, notify) {
    if (base.profile !== 'solo' || s.winner !== 0) return
    const prev = record()?.best
    book = progress(base, book, index, s)
    try {
      store(key, book)
      if (moving && (!prev || s.tick <= prev) && track.length)
        store('ghost-' + hash(s.game), track)
    } catch {
      notify('Browser storage full. Export your checkpoint to keep this run.')
    }
  }
  function overlay(v, s, hide) {
    if (!moving || s.tick === 0) return
    const p = s.actors[0],
      i = Math.floor(s.tick / 5)
    track[i] = [p.x, p.y, p.angle || 0, p.dist || 0].map((x) => +x.toFixed(3))
    const r = rival[i]
    if (!r || hide) return
    const x = pack.id === 'runner' ? 1 + r[3] - p.dist : r[0]
    if (x >= 0 && x <= 7)
      v.items.unshift({
        x,
        y: r[1],
        angle: r[2],
        shape: p.shape,
        label: 'PB',
        color: 5,
        ghost: true,
      })
  }
  function paint($, s, phase, choose) {
    const container = $('#chapter'),
      end = phase === 'end',
      ready = phase === 'ready'
    container.hidden = !levels.length || (!end && !ready)
    $('#retry').hidden =
      !(end && hasNext(s)) && !(phase === 'pause' && base.profile === 'solo')
    if (container.hidden) return
    const l = current()
    $('#stageName').textContent =
      index + 1 + ' / ' + levels.length + '   ·   ' + l.name
    $('#stageCount').textContent = total() + ' / ' + levels.length * 3 + ' ★'
    $('#mission').textContent = ''
    $('#medals').replaceChildren()
    $('#levelsButton').onclick = () => showLevels(choose)
    if (end) {
      const earned =
        s.winner === 0 ? 1 + medals(s).filter(([, met]) => met).length : 0
      if (earned) {
        for (let n = 0; n < 3; n++) {
          const star = document.createElement('span')
          star.textContent = n < earned ? '★' : '☆'
          $('#medals').append(star)
        }
      }
      $('#mission').textContent =
        s.winner === 0
          ? earned +
            ' / 3 stars · ' +
            (hasNext(s)
              ? 'Next up · ' + levels[index + 1].name
              : openLevel(base, book) < 0
                ? 'Campaign complete'
                : 'Level clear')
          : opening(s.game).action
      if (s.id === 'story' && s.winner === null)
        $('#mission').textContent =
          'This path leads to a different ending. Follow the suggested choices.'
      $('#play').textContent = hasNext(s)
        ? 'Next level'
        : s.winner === 0
          ? 'Play again'
          : 'Retry level'
    }
  }
  function showLevels(choose) {
    const { el, q } = dialog('Choose a level', '<div id="levelList"></div>')
    const list = q('#levelList')
    for (const [j, stage] of levels.entries()) {
      const b = document.createElement('button')
      const earned = won(base, book, j)
      const status = document.createElement('span')
      b.textContent = j + 1 + ' · ' + stage.name
      b.disabled = !studio && j > 0 && !won(base, book, j - 1)
      const stars = book[stage.id]?.stars || 0
      status.textContent = b.disabled
        ? 'Locked'
        : earned
          ? '★'.repeat(stars)
          : 'Play'
      b.append(status)
      b.setAttribute(
        'aria-label',
        'Level ' +
          (j + 1) +
          ' · ' +
          stage.name +
          (b.disabled ? ', locked' : ', ' + stars + ' stars'),
      )
      b.setAttribute('aria-current', j === index ? 'step' : 'false')
      b.title =
        stage.name + (earned ? ' · ' + '★'.repeat(book[stage.id].stars) : '')
      b.className = earned ? 'earned' : ''
      b.onclick = () => {
        el.close()
        choose(j)
      }
      list.append(b)
    }
  }
  function help(s, keyboard) {
    const { q } = dialog(
      'How to play',
      '<h3></h3><p id="task"></p><p id="tip"></p><div id="achievements"></div>',
    )
    q('h3').textContent = base.title
    const first = opening(s.game)
    q('#task').textContent =
      base.profile === 'solo'
        ? first.action + ' ' + first.payoff
        : pack.description
    const words = (value) =>
      s.id === 'match3' ? value.replaceAll('gem', 'piece') : value
    q('#tip').textContent = words(current()?.brief || guide(pack.id))
    if (keyboard) {
      const p = document.createElement('p')
      p.textContent = keyboard
      q('#achievements').append(p)
    }
    if (s.game.profile === 'solo') {
      for (const [name, desc] of kit(s.id, s.game.talent)) {
        const text = document.createElement('p')
        text.textContent = name + ' · ' + words(desc)
        q('#achievements').append(text)
      }
      const stars = document.createElement('p')
      stars.textContent = medals(s)
        .map(([label]) => '☆ ' + label)
        .join('   ')
      q('#achievements').append(stars)
    }
    for (const [j, l] of levels.entries()) {
      const r = book[l.id],
        p = document.createElement('p')
      p.textContent =
        j +
        1 +
        '. ' +
        l.name +
        '   ·   ' +
        (r
          ? '★'.repeat(r.stars) +
            ' · ' +
            (pack.clock === 'turn'
              ? r.best + ' actions'
              : (r.best / 60).toFixed(2) + ' seconds') +
            (r.endings.length ? ' · ' + r.endings.length + ' endings' : '')
          : words(l.brief || 'Unfinished'))
      q('#achievements').append(p)
    }
  }
  return {
    prepare,
    done,
    overlay,
    paint,
    hasNext,
    help,
    select(i) {
      index = i
      return prepare()
    },
    get index() {
      return index
    },
    get book() {
      return structuredClone(book)
    },
  }
}
