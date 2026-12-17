import { createContent, route } from './author.js'
import { model } from './model.js'
import { check } from './check.js'
import { mkdirSync, writeFileSync } from 'node:fs'
const suite = [
  [
    'Make a 2D match-three puzzle, 5 colors and 30 moves.',
    'match3',
    'solo',
    1,
    '2d',
  ],
  [
    'A 3D online two-player card game with hidden hands, 5 tricks.',
    'cards',
    'room',
    2,
    '3d',
  ],
  [
    'A four-player online cave expedition in 3D with a stag.',
    'expedition',
    'room',
    4,
    '3d',
  ],
  ['A 2D board game for two players on one screen.', 'lines', 'local', 2, '2d'],
  [
    'Create an original visual novel about a lost bell in an underwater city.',
    'story',
    'solo',
    1,
    '2d',
  ],
  ['A 2D quiz with three questions about planets.', 'quiz', 'solo', 1, '2d'],
  ['A 6 player online volleyball game.', null],
  ['A 2D farm game where winter comes after 16 days.', 'farm', 'solo', 1, '2d'],
]
const report = { model: await model(), rows: [] }
mkdirSync('dist/evaluation', { recursive: true })
for (const [prompt, id, profile, players, view] of suite) {
  const start = Date.now(),
    item = { prompt, expected: { id, profile, players, view } }
  try {
    item.actual = route(prompt)
    const g = await createContent(prompt)
    item.matches = Object.entries(item.expected).every(
      ([k, v]) => v === item.actual[k],
    )
    item.probe = check(g)
    const constraints = {
      match3: g.settings.colors === 5 && g.settings.moves === 30,
      cards: g.settings.rounds === 5,
      expedition: g.avatar === 'bramble',
      quiz: g.questions?.length === 3,
      story: g.story?.length === 7 && /bell/i.test(JSON.stringify(g.story)),
      farm: g.settings.days === 16,
    }
    item.contentMatches = constraints[id] ?? true
    item.matches &&=
      item.contentMatches &&
      g.pack === id + '@1' &&
      g.profile === profile &&
      g.view === view &&
      g.players === players
    writeFileSync('dist/evaluation/' + id + '.json', JSON.stringify(g, null, 2))
  } catch (e) {
    item.error = e.message
    item.matches = id === null && !item.actual
  }
  item.ms = Date.now() - start
  report.rows.push(item)
  console.log(id, item.matches, item.ms, item.error || '')
  writeFileSync('dist/evaluation/results.json', JSON.stringify(report, null, 2))
}
if (report.rows.some((i) => !i.matches)) process.exitCode = 1
