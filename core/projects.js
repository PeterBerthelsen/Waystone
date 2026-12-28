import { hash, validate } from './contract.js'
import { atLevel } from './campaign.js'
import { restore, record, step } from './runtime.js'
export function reviseLevel(game, change) {
  if (!game.stages) throw Error('This design has no campaign')
  const i = game.stages.findIndex((l) => l.id === change.id)
  if (i < 0 || change.after.id !== change.id)
    throw Error('Unknown or renamed stage identifier')
  if (hash(game.stages[i]) !== change.base)
    throw Error('Conflicting revision of ' + change.id)
  const copy = structuredClone(game)
  copy.stages[i] = structuredClone(change.after)
  return validate(copy)
}
export function separate(game) {
  const { stages = [], ...base } = validate(game)
  return {
    base,
    order: stages.map((s) => s.id),
    files: Object.fromEntries(stages.map((s) => [s.id, s])),
  }
}
export function assemble({ base, order, files }) {
  if (
    Object.keys(files).length !== order.length ||
    !order.length ||
    order.some((id) => files[id]?.id !== id)
  )
    throw Error('Campaign stage inventory mismatch')
  return validate({ ...base, stages: order.map((id) => files[id]) })
}
export function rebase(variant, game) {
  if (variant.pack !== game.pack) throw Error('Incompatible source pack')
  const next = {
    ...game,
    ...variant.overrides,
    settings: { ...game.settings, ...variant.overrides.settings },
  }
  return validate(next)
}
export function replayReport(game, report) {
  if (report.version !== 1 || !report.session || report.design !== hash(game))
    throw Error('Choose the exact project and a local replay report.')
  if (hash(atLevel(game, report.level)) !== hash(report.session.game))
    throw Error('Stage version mismatch')
  return restore(report.session)
}
export function checkpoints(replay, interval = 60) {
  if (!Number.isInteger(interval) || interval < 1 || interval > 3600)
    throw Error('Invalid sample period')
  restore(replay)
  const r = record(replay.game, replay),
    samples = []
  function advance(t) {
    while (r.s.tick < t) {
      const n = Math.min(t - r.s.tick, interval - (r.s.tick % interval))
      step(r.s, n)
      if (r.s.tick % interval === 0)
        samples.push([r.s.tick, r.s.seq, hash(r.s)])
    }
  }
  for (const [t, k, c] of replay.log) {
    advance(t)
    r.send(k, c)
    if (!replay.tick) samples.push([t, r.s.seq, hash(r.s)])
  }
  advance(replay.tick)
  samples.push([r.s.tick, r.s.seq, hash(r.s)])
  return samples
}
export function difference(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++)
    if (JSON.stringify(a[i]) !== JSON.stringify(b[i]))
      return { sample: i, first: a[i], second: b[i] }
  return null
}
