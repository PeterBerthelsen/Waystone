import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { packs, template, catalog } from '../../core/catalog.js'
import { schema, validate } from '../../core/contract.js'
import { kit } from '../../core/talents.js'
import { campaign, atLevel, guide } from '../../core/campaign.js'
import { medals } from '../../core/medals.js'
import { create, restore } from '../../core/runtime.js'
import { solve } from '../../tools/verify-packs.js'
import { finishDesign } from '../../tools/finish.js'
import assert from 'node:assert/strict'
const path = resolve(process.argv[2]),
  out = resolve(process.argv[3])
const data = JSON.parse(readFileSync(path))
const entries = [],
  proofs = []
mkdirSync(out + '/proofs', { recursive: true })
const categories = ['table', 'frontier', 'arcade', 'journey']
const types = [
  'Gem swap',
  'Line game',
  'Card game',
  'Trivia',
  'Box puzzle',
  'Secret votes',
  'Branching story',
  'Escape room',
  'Rhythm',
  'Tactics',
  'Creature RPG',
  'Roguelike',
  'Survival',
  'Town builder',
  'Automation',
  'Farming',
  'Block building',
  'Empire',
  'Tower defense',
  'Real-time strategy',
  'Lane arena',
  'Platformer',
  'Exploration',
  'Endless runner',
  'Arcade arena',
  'Dungeon',
  'Cave expedition',
  'Action RPG',
  'Duel',
  'Stealth',
  'Vertical arcade',
  'Capture points',
  'Circuit racing',
  'Flight',
  'Football',
  'Last survivor',
  'Shared world',
]
const genres = Object.fromEntries(packs.map((p, i) => [p.id, types[i]]))
for (const [zone, type] of categories.entries()) {
  for (const spec of data[type]) {
    const id = spec.pack,
      p = catalog[id]
    const game = template(id, {
      seed: 807 + entries.length * 231,
      theme: ['orchard', 'alpine', 'ember', 'lagoon'][zone],
    })
    game.view =
      ['action', 'platform'].includes(p.family) ||
      ['rogue', 'rpg', 'survival'].includes(id)
        ? '3d'
        : '2d'
    if (game.view === '3d' && schema(id).properties.avatar) game.avatar = 'fox'
    Object.assign(game.settings, spec.settings)
    const attempts = []
    let checked
    for (let pass = 0; pass < 3; pass++) {
      const g = campaign(
        pass === 2 ? { ...game, settings: template(id).settings } : game,
        3,
      )
      for (const [i, l] of g.stages.entries()) {
        l.talent = [
          spec.talent,
          'draft',
          spec.talent === 'first' ? 'second' : 'first',
        ][i]
        if (!pass) l.tier = Math.min(2, Math.max(0, i + spec.tier - 1))
        if (id === 'world')
          l.settings.target = Math.max(
            l.settings.target || g.settings.target,
            l.tier * 6 + 2,
          )
      }
      const result = finishDesign(g, '')
      if (result.reports.every((r) => r.won)) {
        checked = result
        break
      }
      attempts.push({
        pass,
        unsolved: result.reports.filter((r) => !r.won).map((r) => r.level),
      })
    }
    if (!checked) throw Error('No full campaign solution for ' + id)
    const design = validate(checked.game)
    const trials = design.stages.map((stage, i) => {
      const g = atLevel(design, i),
        run = solve(g),
        snapshot = restore(JSON.parse(JSON.stringify(run.replay)))
      assert.equal(snapshot.s.winner, 0)
      assert(snapshot.s.result)
      assert.equal(run.replay.checksum, checked.reports[i].checksum)
      const [label, earned] = medals(snapshot.s)[spec.medal]
      const [preview] = medals(create(g))[spec.medal]
      assert.equal(label, preview)
      stage.brief = 'Bonus · ' + label + '   +' + spec.reward + ' crystals'
      return { label, earned, replay: run.replay }
    })
    const description = kit(id, spec.talent)
      .map(([n]) => n)
      .join(' or ')
    writeFileSync(out + '/proofs/' + id + '.json', JSON.stringify(trials))
    entries.push({
      id,
      zone,
      genre: genres[id],
      design,
      description,
      guide: guide(id),
      summary: p.description,
      spec,
      goals: trials.map((r) => r.label),
    })
    proofs.push({ id, attempts, reports: checked.reports })
    console.log(id, design.view, attempts.length)
  }
}
assert.equal(new Set(entries.map((x) => x.id)).size, 37)
writeFileSync(out + '/games.json', JSON.stringify(entries, null, 2))
writeFileSync(out + '/checks.json', JSON.stringify(proofs, null, 2))
