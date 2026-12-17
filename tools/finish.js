import { atLevel, progress } from '../core/campaign.js'
import { validate, hash } from '../core/contract.js'
import { restore } from '../core/runtime.js'
import { solve } from './verify-packs.js'

// A search failure is inconclusive. Keep the original design if no alternative earns a verified clear.
export function finishDesign(input, prompt = '', edit = false, onClear) {
  const game = validate(input),
    reports = []
  if (game.format !== 2 || game.profile !== 'solo') return { game, reports }
  for (let i = 0; i < (game.stages?.length || 1); i++) {
    const base = atLevel(game, i),
      pinned = edit || /\bseed\b/i.test(prompt) || !!game.rooms
    const report = {
      level: i + 1,
      original: base.seed,
      seed: base.seed,
      attempts: 0,
      won: false,
    }
    reports.push(report)
    for (let j = 0; j < (pinned ? 1 : 7); j++) {
      const g = { ...base, seed: (base.seed + 104729 * j) % 100000 }
      report.attempts++
      try {
        const run = solve(g)
        if (!run.result || run.winner !== 0) continue
        const final = restore(JSON.parse(JSON.stringify(run.replay))).s
        if (final.winner !== 0 || !final.result || !final.seq) continue
        if (j) {
          if (!i) game.seed = g.seed
          if (game.stages) game.stages[i].seed = g.seed
        }
        Object.assign(report, {
          won: true,
          seed: g.seed,
          actions: run.commands,
          ticks: run.tick,
          checksum: run.replay.checksum,
          content: hash(g),
          stars: Object.values(progress(game, {}, i, final))[0].stars,
        })
        onClear?.(i, run.replay)
        break
      } catch {
        /* A solver may have no strategy for a custom map. */
      }
    }
    if (!report.won)
      report.warning = 'No verified route. Playtest this level manually.'
  }
  return { game: validate(game), reports }
}
