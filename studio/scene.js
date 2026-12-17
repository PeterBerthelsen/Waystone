import { create, display } from '../core/runtime.js'
import { spatial } from '../render/spatial.js'
import { themes } from '../core/catalog.js'
import { importTiled } from '../core/tools.js'
export function editMap({ q, bind, note, el }, draft, live) {
  q('#editZone').innerHTML =
    '<h3>Collision layer</h3><p>Paint a cell in either view. All props block movement. Select an identical prop to erase it.</p><div class="row"><select id="brush" aria-label="Brush"><option>Erase</option><option>Wall</option><option>Pine</option><option>Tower</option><option>Boulder</option></select><label>Orbit<input type="range" min="-14" max="14" value="0" id="turntable"></label></div><div class="mapViews"><div id="map"></div><canvas id="modelView" aria-label="3D map preview"></canvas></div><div id="cellReadout"></div><div class="row"><button id="empty">Clear</button><button id="tiled">Import Tiled JSON</button><input hidden id="mapFile" type="file" accept=".json"></div>'
  draft.layout ??= Array.from(live.snapshot().walls)
  const brush = q('#brush')
  brush.selectedIndex = 1
  const surface = q('#modelView')
  let preview,
    cursor = -1
  try {
    preview = spatial(surface, themes[draft.theme])
  } catch {
    surface.hidden = true
  }
  const state = create({ ...draft, avatar: undefined })
  function redraw() {
    state.walls = draft.layout
    preview?.draw(
      state,
      display(state),
      false,
      { motion: true, orbit: +q('#turntable').value },
      cursor,
    )
  }
  function change(i) {
    if (i < 0) return
    cursor = i
    const value = brush.selectedIndex
    draft.layout[i] = draft.layout[i] === value ? 0 : value
    paint()
  }
  function paint() {
    q('#map').replaceChildren()
    draft.layout.forEach((a, i) => {
      const b = document.createElement('button')
      b.setAttribute('aria-label', 'Tile ' + i)
      b.textContent = a
        ? ['', '■', '▲', '♜', '◆'][a]
        : i === 0
          ? 'S'
          : i === 63
            ? 'E'
            : '·'
      b.classList.toggle('wall', !!a)
      b.onclick = () => change(i)
      q('#map').append(b)
    })
    q('#cellReadout').textContent =
      draft.layout.filter(Boolean).length +
      ' / 18 blockers' +
      (cursor < 0
        ? ''
        : '   ·   Cell ' + ((cursor % 8) + 1) + ', ' + ((cursor >> 3) + 1))
    redraw()
  }
  paint()
  q('#turntable').oninput = redraw
  surface.onclick = (e) => change(preview.pick(e.clientX, e.clientY))
  const observer = new ResizeObserver(redraw)
  observer.observe(surface)
  el.addEventListener(
    'close',
    () => {
      observer.disconnect()
      preview?.dispose()
    },
    { once: true },
  )
  bind('#empty', () => {
    draft.layout.fill(0)
    paint()
  })
  bind('#tiled', () => q('#mapFile').click())
  q('#mapFile').onchange = async (e) => {
    try {
      const file = e.target.files[0]
      if (file.size > 100000) throw Error('Map too large')
      const data = importTiled(JSON.parse(await file.text()))
      if (data.objects.length)
        throw Error(
          'This editor accepts collision-only maps. Remove the object layers first.',
        )
      draft.layout.splice(0, 64, ...data.layout)
      paint()
    } catch (e) {
      note(e.message)
    }
  }
}
