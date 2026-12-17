import { readFileSync, existsSync } from 'node:fs'
import { createHash } from 'node:crypto'
let model
function load() {
  if (model) return model
  const path = new URL('../foundry/router/trained/', import.meta.url)
  if (!existsSync(new URL('router.json', path))) return
  const bytes = readFileSync(new URL('router.json', path))
  const meta = JSON.parse(readFileSync(new URL('metrics.json', path)))
  if (createHash('sha256').update(bytes).digest('hex') !== meta.sha256)
    throw Error('Genre router checksum mismatch')
  const { version, vocab, idf, labels, scale, matrix } = JSON.parse(bytes)
  const raw = Buffer.from(matrix, 'base64')
  if (version !== 1 || raw.length !== vocab.length * labels.length)
    throw Error('Unsupported genre model')
  model = {
    lookup: new Map(vocab.map((s, i) => [s, i])),
    idf,
    labels,
    scale,
    weights: new Int8Array(raw.buffer, raw.byteOffset, raw.byteLength),
  }
  return model
}
export function rank(text) {
  const net = load()
  if (!net) return []
  const { lookup, idf, labels, scale, weights } = net
  const features = new Set()
  for (const word of text.toLowerCase().match(/[a-z0-9]+/g) || []) {
    if (word.length < 2) continue
    features.add(lookup.get('=' + word))
    const s = '^' + word + '$'
    for (let n = 3; n <= 5; n++)
      for (let i = 0; i + n <= s.length; i++)
        features.add(lookup.get(s.slice(i, i + n)))
  }
  features.delete(undefined)
  if (!features.size) return []
  let norm = 0
  const results = new Float64Array(labels.length)
  for (const i of features) {
    const value = idf[i]
    norm += value * value
    const offset = i * labels.length
    for (let j = 0; j < results.length; j++)
      results[j] += value * weights[offset + j]
  }
  let sum = 0
  for (let i = 0; i < results.length; i++) {
    results[i] = Math.exp((results[i] * scale) / Math.sqrt(norm))
    sum += results[i]
  }
  return labels
    .map((id, i) => ({ id, score: results[i] / sum }))
    .sort((a, b) => b.score - a.score)
}
