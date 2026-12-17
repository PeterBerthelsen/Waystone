import { packs } from '../core/catalog.js'
import { arcadeGame, atLevel, guide } from '../core/campaign.js'
import { talents } from '../core/talents.js'
import { medals } from '../core/medals.js'
import { create } from '../core/runtime.js'
import { readFileSync, writeFileSync } from 'node:fs'
const rows = JSON.parse(readFileSync('content/tour/results.json')).rows
const lines = [
  '# Single-prompt playbook',
  '',
  'Choose a genre below and paste the example into Studio. Each heading opens the corresponding original campaign. Use **Campaign** to change the special move, stage palette, difficulty tier or tuning after generation. **Test every level** searches for a winning route. **Watch solution** plays one such route inside Studio without awarding progress.',
  '',
  'The first star comes from finishing. Two extra stars reward the goals shown on the title screen. The targets below are for the first stage of the original. Targets may change as difficulty increases.',
  '',
  'Each stage with a special move has one charge. In a draft, using one move spends the shared charge. Choose with the on-screen buttons or Q and E. A move that needs a selected target keeps its charge until you make a legal selection.',
  '',
]
for (const { id, name } of packs) {
  const row = rows.find((r) => r.id === id)
  const game = arcadeGame(id)
  lines.push(
    '## [' + name + '](../dist/gallery/' + id + '.html)',
    '',
    '> ' + row.prompt,
    '',
    guide(id),
    '',
    ...talents[id].map(
      ([key, text], i) =>
        '- **' + (i ? 'E' : 'Q') + ' · ' + key + '**  ' + text,
    ),
    '- **Opening goals**  ' +
      medals(create(atLevel(game, 0)))
        .map(([label]) => label)
        .join(' and '),
    '',
    '[Play Qwen4](../dist/gallery/qwen-' +
      id +
      '.html) · [Qwen4 project](../content/tour/' +
      id +
      '.json) · [Play compact](../dist/gallery/compact-' +
      id +
      '.html) · [Compact project](../content/compact/' +
      id +
      '.json) · [Schema](packs/' +
      id +
      '.schema.json)',
    '',
  )
}
writeFileSync('docs/PLAYBOOK.md', lines.join('\n'))
