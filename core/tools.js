import { hash, validate } from './contract.js'
import { template } from './catalog.js'
export function importTiled(doc) {
  if (
    doc.width !== 8 ||
    doc.height !== 8 ||
    doc.orientation !== 'orthogonal' ||
    doc.infinite ||
    !Array.isArray(doc.layers)
  )
    throw Error('Use a finite 8×8 orthogonal Tiled map.')
  const walls = doc.layers.find((l) => l.name === 'Collision')
  if (
    !walls ||
    walls.type !== 'tilelayer' ||
    walls.data?.length !== 64 ||
    !Array.isArray(walls.data) ||
    walls.x ||
    walls.y ||
    walls.offsetx ||
    walls.offsety ||
    walls.compression ||
    walls.encoding
  )
    throw Error('Expected an uncompressed Collision layer with no offsets.')
  if (!walls.data.every((v) => Number.isInteger(v) && v >= 0 && v < 0x10000000))
    throw Error('Unsupported tile flip, rotation or ID.')
  const objects = []
  for (const layer of doc.layers)
    if (layer !== walls) {
      if (layer.type !== 'objectgroup' || layer.offsetx || layer.offsety)
        throw Error('Only Collision and unrotated object groups are supported.')
      for (const o of layer.objects) {
        if (o.rotation || o.gid || !(doc.tilewidth > 0 && doc.tileheight > 0))
          throw Error('Use point objects without rotation.')
        const x = o.x / doc.tilewidth,
          y = o.y / doc.tileheight
        if (
          !Number.isInteger(x) ||
          !Number.isInteger(y) ||
          x < 0 ||
          x > 7 ||
          y < 0 ||
          y > 7
        )
          throw Error('Objects must be snapped to cells.')
        objects.push({ id: o.id, x, y, name: o.name })
      }
    }
  return { layout: walls.data.map((v) => +!!v), objects }
}
export function patch(base, edits, revision) {
  if (hash(base) !== revision) throw Error('Stale base revision')
  const g = structuredClone(base)
  for (const [key, value] of Object.entries(edits)) {
    if (!Object.hasOwn(g, key) || key === 'format' || key === 'pack')
      throw Error('Unknown or immutable field ' + key)
    g[key] = value
  }
  return validate(g)
}
export function prefab(base, variants) {
  return variants.map(({ id, edits }) => ({
    id,
    game: patch(base, edits, hash(base)),
    overrides: Object.keys(edits),
  }))
}
export function gridToScreen(x, y, kind = 'orthogonal', zoom = 1) {
  const pt =
    kind === 'iso'
      ? [(x - y) / 2, (x + y) / 4]
      : kind === 'hex'
        ? [x + 0.5 * (y & 1), y * 0.75]
        : [x, y]
  return pt.map((n) => n * zoom)
}
export function screenToGrid(u, v, kind = 'orthogonal', zoom = 1) {
  const x = u / zoom,
    y = v / zoom,
    row = Math.round(y / 0.75)
  return (
    kind === 'iso'
      ? [y * 2 + x, y * 2 - x]
      : kind === 'hex'
        ? [x - 0.5 * (row & 1), row]
        : [x, y]
  ).map(Math.round)
}
export function sceneGraph(nodes, first) {
  const map = new Map(nodes.map((n) => [n.id, n]))
  if (map.size !== nodes.length || !map.has(first))
    throw Error('Invalid initial scene or duplicate scene')
  for (const n of map.values())
    for (const next of n.exits)
      if (!map.has(next)) throw Error('Missing destination ' + next)
  let current = first
  const suspended = new Map()
  return {
    get id() {
      return current
    },
    enter(id, state) {
      if (!map.get(current).exits.includes(id)) throw Error('No linked exit')
      suspended.set(current, structuredClone(state))
      current = id
      return structuredClone(suspended.get(id) ?? map.get(id).start)
    },
  }
}
export function animationFrame(clip, seconds) {
  const total = clip.frames.reduce((n, t) => n + t.ms, 0)
  if (!total || !clip.frames.every((f) => Number.isFinite(f.ms) && f.ms > 0))
    throw Error('Invalid frame duration')
  let ms = clip.loop
    ? (seconds * 1000) % total
    : Math.min(total - 1, seconds * 1000)
  for (const frame of clip.frames) {
    ms -= frame.ms
    if (ms < 0) return frame
  }
}
export function review(g) {
  const notes = []
  if (!g.format) return notes
  if (g.pack === 'match3@1' && g.settings.target / g.settings.moves > 55)
    notes.push(
      'Target above 55 points per move. Try a lower score or more moves.',
    )
  if (g.pack === 'farm@1' && g.settings.days < 10)
    notes.push(
      'Short growing season. Plant multiple cells before ending a day.',
    )
  if (g.pack === 'world@1' || g.pack === 'royale@1')
    notes.push('Small-room prototype. Maximum four human players.')
  if (g.profile === 'room')
    notes.push(
      'Online build. Run a Waystone room server and use a separate browser profile for each seat.',
    )
  if (g.profile === 'hub')
    notes.push(
      'Requires its generated Family Hub parent. Use a local profile to play separately.',
    )
  if (g.view === '3d' && g.avatar)
    notes.push(
      'Skinned or articulated character on the lead seat. Additional players use tokens.',
    )
  return notes
}
