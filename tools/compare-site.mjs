// Stage only the public comparison. No inference, GPU, account or build dependencies.
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  rmSync,
  realpathSync,
  existsSync,
} from 'node:fs'
import { createHash } from 'node:crypto'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { restore } from '../core/runtime.js'
import { atLevel } from '../core/campaign.js'
import { hash } from '../core/contract.js'

process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const args = process.argv.slice(2)
const arg = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined)
const repo = arg('--repo') || process.env.GITHUB_REPOSITORY
const kit = arg('--kit')
const dist = 'dist/comparison'
const src = 'compare/'
if (repo)
  assert(
    /^[a-z0-9][a-z0-9-]*\/[a-z0-9_.-]+$/i.test(repo) && !repo.endsWith('/..'),
    'Use OWNER/REPO',
  )
if (kit) assert(kit.endsWith('.zip') && existsSync(kit), 'Supply a source ZIP')
const release = kit
  ? { zip: 'Waystone.zip' }
  : repo
    ? { repo: 'https://github.com/' + repo }
    : {}
const read = (f) => readFileSync(src + f, 'utf8')
const sha = (s) => createHash('sha256').update(s).digest('hex')
const files = [
  'mark.svg',
  'compare.js',
  'style.css',
  'sky.js',
  'data.js',
  'dm-sans.woff2',
  'font-license.txt',
  'records/race-original.txt',
]
const cases = JSON.parse(
  read('data.js')
    .trim()
    .replace(/^window.runs\s*=\s*/, '')
    .replace(/;$/, ''),
)
for (const id of ['runner', 'match3', 'race']) {
  const file = 'records/' + id + '.json'
  const r = JSON.parse(read(file))
  files.push(file)
  assert.equal(r.prompt, cases[id].brief)
  assert.equal(r.prompt, r.direct.config.messages[1].content)
  assert.equal(r.model, r.direct.config.model)
  assert.equal(
    r.model,
    r.waystone.direction.attempted || r.waystone.direction.via,
  )
  assert.equal(r.waystone.design.pack, id + '@1')
  assert(Object.values(r.waystone.checks).every(Boolean))
  assert.equal(r.waystone.replays.length, 3)
  for (const [i, replay] of r.waystone.replays.entries()) {
    assert.equal(hash(replay.game), hash(atLevel(r.waystone.design, i)))
    const s = restore(replay).s
    assert(s.result && s.winner === 0)
    assert.equal(replay.checksum, r.waystone.stages[i].checksum)
  }
  for (const side of ['direct', 'waystone']) {
    const key = id + '-' + side,
      js = 'games/' + key + '.js'
    const line = read(js).trim(),
      prefix = 'window.gameSources[' + JSON.stringify(key) + ']='
    assert(line.startsWith(prefix) && line.endsWith(';'))
    const html = JSON.parse(line.slice(prefix.length, -1))
    assert.equal(sha(html), r.sha256[side])
    if (id === 'race' && side === 'direct') {
      const { repair } = r.direct
      let text = read('records/race-original.txt')
      const edits = JSON.parse(
        repair.response.replace(/^```json|```$/g, ''),
      ).edits
      for (const n of repair.applied) {
        const edit = edits[n - 1]
        text = text.replace(edit.from, edit.to)
      }
      assert.equal(sha(text), sha(html))
    }
    files.push(js, 'posters/' + key + '.jpg')
  }
}
mkdirSync('dist', { recursive: true })
assert.equal(realpathSync('dist'), resolve('dist'))
rmSync(dist, { recursive: true, force: true })
for (const file of files) {
  assert.equal(realpathSync(src + file), resolve(src + file))
  mkdirSync(dirname(dist + '/' + file), { recursive: true })
  copyFileSync(src + file, dist + '/' + file)
}
if (kit) copyFileSync(kit, dist + '/Waystone.zip')
const html = read('index.html').replace(
  '<!-- deployment -->',
  '<script>window.waystoneRelease=' + JSON.stringify(release) + '</script>',
)
writeFileSync(dist + '/index.html', html)
if (args.includes('--link')) {
  assert(repo, 'Specify --repo OWNER/REPO for the public link')
  const [owner, name] = repo.split('/')
  const base =
    'https://' +
    owner.toLowerCase() +
    '.github.io/' +
    (name.toLowerCase() === owner.toLowerCase() + '.github.io'
      ? ''
      : name + '/')
  const text = readFileSync('README.md', 'utf8')
  const next = text.replace(
    /(<!-- play -->[\s\S]*?\]\()([^)]+)(\)<!-- end-play -->)/g,
    (_, start, old, end) => start + base + end,
  )
  assert(next.includes(base))
  writeFileSync('README.md', next)
}
console.log(
  'Verified 6 game hashes and 9 winning replays. Open ' + dist + '/index.html',
)
