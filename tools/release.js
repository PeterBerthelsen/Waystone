import { packs, template } from '../core/catalog.js'
import { manifest, schema, validate } from '../core/contract.js'
import {
  mkdirSync,
  writeFileSync,
  readFileSync,
  copyFileSync,
  existsSync,
} from 'node:fs'
import { compileHTML, bundle } from './bundle.js'
import { createHash } from 'node:crypto'
import { designBrief } from './author.js'
import { campaign, arcadeGame } from '../core/campaign.js'
import { demo } from './verify-packs.js'
import { execFileSync } from 'node:child_process'
const json = (path, v) => writeFileSync(path, JSON.stringify(v, null, 2) + '\n')
const digest = (x) => createHash('sha256').update(x).digest('hex')
const write = (id, g) => {
  validate(g)
  json('content/examples/' + id + '.json', g)
}
mkdirSync('content/examples', { recursive: true })
mkdirSync('docs/packs', { recursive: true })
mkdirSync('dist/gallery', { recursive: true })
const editions = JSON.parse(readFileSync('content/tour/results.json')).rows.map(
  (r) => ({
    game: JSON.parse(readFileSync('content/tour/' + r.id + '.json')),
    prompt: r.prompt,
    desc: r.id + ' · 3 levels',
  }),
)
if (
  editions.length !== 37 ||
  new Set(editions.map((e) => e.game.pack)).size !== 37
)
  throw Error('Incomplete Qwen edition library')
json('content/editions.json', editions)
const small = JSON.parse(readFileSync('content/compact/results.json')).rows.map(
  (r) => ({
    game: validate(
      JSON.parse(readFileSync('content/compact/' + r.id + '.json')),
    ),
    prompt: r.prompt,
    desc: r.id + ' · compact',
  }),
)
if (small.length !== 37 || new Set(small.map((e) => e.game.pack)).size !== 37)
  throw Error('Incomplete compact library')
json('content/compact-editions.json', small)
const copper = validate(
  JSON.parse(readFileSync('content/motion/copper-skies.json')),
)
mkdirSync('dist/copper-skies', { recursive: true })
json('dist/copper-skies/game.json', copper)
json('dist/copper-skies/manifest.json', manifest(copper))
writeFileSync('dist/copper-skies/index.html', await compileHTML(copper))
const outputs = []
const build2 = await bundle(false, null, '2d')
for (const p of packs) {
  const g = demo(p.id)
  if (p.id === 'cards') Object.assign(g, { profile: 'room', players: 2 })
  if (p.id === 'expedition') Object.assign(g, { profile: 'room', players: 4 })
  write(p.id, g.profile === 'solo' ? arcadeGame(p.id) : g)
  json('docs/packs/' + p.id + '.schema.json', schema(p.id))
  writeFileSync('docs/packs/' + p.id + '.txt', designBrief(p.id) + '\n')
  const sample = arcadeGame(p.id)
  const html = sample.view === '2d' ? build2(sample) : await compileHTML(sample)
  const bytes = Buffer.byteLength(html)
  if (bytes > (sample.view === '2d' ? 250000 : 2600000))
    throw Error('Bundle budget exceeded for ' + p.id)
  writeFileSync('dist/gallery/' + p.id + '.html', html)
  const model = validate(
    JSON.parse(readFileSync('content/tour/' + p.id + '.json')),
  )
  if (model.pack !== sample.pack || !model.stages?.length)
    throw Error('Invalid campaign ' + p.id)
  const altHTML = model.view === '2d' ? build2(model) : await compileHTML(model)
  if (Buffer.byteLength(altHTML) > (model.view === '2d' ? 250000 : 2600000))
    throw Error('Budget exceeded for ' + model.title)
  writeFileSync('dist/gallery/qwen-' + p.id + '.html', altHTML)
  const tiny = small.find((e) => e.game.pack === sample.pack).game
  const tinyHTML = tiny.view === '2d' ? build2(tiny) : await compileHTML(tiny)
  if (Buffer.byteLength(tinyHTML) > (tiny.view === '2d' ? 250000 : 2600000))
    throw Error('Budget exceeded for ' + tiny.title)
  writeFileSync('dist/gallery/compact-' + p.id + '.html', tinyHTML)
  outputs.push({
    compact: {
      name: tiny.title,
      description: p.description,
      manifest: manifest(tiny),
      sha256: digest(tinyHTML),
      bytes: Buffer.byteLength(tinyHTML),
    },
    family: p.family,
    aliases: p.aliases,
    alt: {
      name: model.title,
      description: model.stages[0].brief || p.description,
      manifest: manifest(model),
      sha256: digest(altHTML),
      bytes: Buffer.byteLength(altHTML),
    },
    id: p.id,
    name: p.name,
    tag: p.aliases[0],
    description: p.description,
    bytes,
    sha256: digest(html),
    manifest: manifest(sample),
  })
}
json('dist/gallery/catalog.json', outputs)
const embed = (data) => JSON.stringify(data).replaceAll('<', '\\u003c')
const index = readFileSync('tools/arcade.html', 'utf8')
  .replace('__DATA__', () => embed(outputs))
  .replace('__ART__', () => readFileSync('content/covers.json', 'utf8'))
writeFileSync('dist/gallery/index.html', index)
console.log(outputs.length * 3, 'playable campaign exports')
