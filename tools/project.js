import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  assemble,
  separate,
  reviseLevel,
  checkpoints,
  difference,
} from '../core/projects.js'
import { validate } from '../core/contract.js'
const [, , cmd, src, dest, out] = process.argv
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const write = (p, v) => {
  writeFileSync(p, JSON.stringify(v, null, 2) + '\n', { flag: 'wx' })
}
if (cmd === 'split') {
  const { base, order, files } = separate(read(src))
  if (!order.length || existsSync(dest))
    throw Error('Choose a campaign and a fresh folder')
  mkdirSync(dest, { recursive: true })
  write(resolve(dest, 'project.json'), { base, order })
  for (const id of order) write(resolve(dest, id + '.json'), files[id])
} else if (cmd === 'join') {
  const { base, order } = read(resolve(src, 'project.json'))
  if (
    !Array.isArray(order) ||
    order.length > 12 ||
    !order.every((id) => /^level-[a-z0-9-]+$/.test(id))
  )
    throw Error('Invalid stage order')
  const files = Object.fromEntries(
    order.map((id) => [id, read(resolve(src, id + '.json'))]),
  )
  write(dest, assemble({ base, order, files }))
} else if (cmd === 'apply')
  write(out, reviseLevel(validate(read(src)), read(dest)))
else if (cmd === 'compare') {
  const a = read(src),
    b = read(dest),
    first = difference(
      checkpoints(a.session || a, 1),
      checkpoints(b.session || b, 1),
    )
  console.log(first || 'Identical tick and command checksums')
  if (first) process.exitCode = 1
} else
  throw Error(
    'Use split game.json dir, join dir game.json, apply game.json patch.json output.json or compare trace1.json trace2.json',
  )
