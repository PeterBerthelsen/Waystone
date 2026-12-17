// Versioned offline builds with a local atomic release pointer. No cloud publishing.
import { createHash, randomUUID } from 'node:crypto'
import {
  readFileSync,
  writeFileSync,
  existsSync,
  renameSync,
  mkdirSync,
} from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { validate, manifest } from '../core/contract.js'
import { compileHTML } from './bundle.js'
const sha = (body) => createHash('sha256').update(body).digest('hex')
export async function channel(cmd, input, folder = 'dist/channel') {
  const root = resolve(folder)
  mkdirSync(root, { recursive: true })
  function atomic(name, data) {
    const tmp = resolve(root, randomUUID() + '.tmp')
    writeFileSync(tmp, data)
    renameSync(tmp, resolve(root, name))
  }
  const pointer = resolve(root, 'release.json')
  const prev = existsSync(pointer) ? JSON.parse(readFileSync(pointer)) : null
  let id
  if (cmd === 'stage') {
    const g = validate(JSON.parse(readFileSync(input)))
    if (['room', 'hub'].includes(g.profile))
      throw Error(
        'Only self-contained offline builds can use a static channel.',
      )
    const html = await compileHTML(g)
    id = sha(html)
    const info = {
      id,
      title: g.title,
      bytes: Buffer.byteLength(html),
      manifest: manifest(g),
    }
    atomic(id + '.html', html)
    atomic(id + '.json', JSON.stringify(info, null, 2))
    return info
  } else if (cmd === 'promote') id = input
  else if (cmd === 'rollback') id = prev?.previous
  else throw Error('Expected stage, promote or rollback')
  if (!/^[0-9a-f]{64}$/.test(id || '')) throw Error('Missing release digest')
  const body = readFileSync(resolve(root, id + '.html'))
  if (sha(body) !== id) throw Error('Build digest mismatch')
  const next = JSON.parse(readFileSync(resolve(root, id + '.json')))
  if (next.id !== id || next.bytes !== body.length)
    throw Error('Release metadata mismatch')
  if (id === prev?.id) return prev
  next.previous = prev?.id || null
  for (const name of ['index.html', 'sw.js'])
    atomic(name, readFileSync('integration/channel/' + name))
  atomic('release.json', JSON.stringify(next, null, 2))
  return next
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , cmd, arg, path] = process.argv
  console.log(await channel(cmd, arg, cmd === 'rollback' ? arg : path))
}
