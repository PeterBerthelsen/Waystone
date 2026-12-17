import { measure } from '../render/measure.js'
import { checkClip, rigid } from '../core/motion.js'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { tasks } from './motion-study.js'

export function readFrames(response, duration) {
  const rows = JSON.parse(
    response
      .split('</think>')
      .pop()
      .trim()
      .replace(/^```(?:json)?\s*|\s*```$/gi, ''),
  ).frames
  if (
    !Array.isArray(rows) ||
    rows.length < 6 ||
    rows.length > 12 ||
    rows[0][0] !== 0 ||
    rows.at(-1)[0] !== duration ||
    rows.some(
      (r, i) =>
        !Array.isArray(r) ||
        r.length !== 10 ||
        !r.every(Number.isFinite) ||
        (i && r[0] <= rows[i - 1][0]) ||
        Math.abs(r[1]) > 2 ||
        r.slice(2).some((x) => Math.abs(x) > 360),
    )
  )
    throw Error('Unusable keyframes')
  return rows
}
export async function character(name) {
  if (!rigid.includes(name)) throw Error('Unsupported cast')
  const data = Uint8Array.from(readFileSync('assets/' + name + '.glb'))
  return (await new GLTFLoader().parseAsync(data.buffer, '')).scene
}
if (process.argv[1]?.endsWith('/measure-motion.js')) {
  const folder = process.argv[2] || 'dist/motion-study',
    dest = process.argv[3] || 'content/motion'
  mkdirSync(dest, { recursive: true })
  const rows = []
  for (let trial = 0; trial < 2; trial++)
    for (const [action, duration, prompt] of tasks) {
      const read = (mode) =>
        JSON.parse(
          readFileSync(
            folder + '/' + mode + '-' + action + '-' + trial + '.json',
          ),
        )
      const r = read('raw'),
        a = read('assisted')
      const frames = readFrames(r.response, duration),
        clip = checkClip(action, a.clip)
      const raw = measure(
        await character('fox'),
        action,
        duration,
        frames,
        false,
      )
      const guided = measure(
        await character('fox'),
        action,
        duration,
        clip,
        true,
      )
      console.log(
        action,
        trial,
        raw.penetrationCm,
        guided.penetrationCm,
        raw.unsupportedPct,
        guided.unsupportedPct,
        raw.handAboveShoulderPct ?? raw.opposedPct ?? '',
        guided.handAboveShoulderPct ?? guided.opposedPct ?? '',
      )
      rows.push({
        trial,
        action,
        duration,
        prompt,
        frames,
        clip,
        raw,
        guided,
        model: r.model,
        seed: r.seed,
        tokens: [r.usage.completion_tokens, a.usage.completion_tokens],
        requests: [1, a.attempts.length],
      })
    }
  writeFileSync(dest + '/study.json', JSON.stringify(rows) + '\n')
  const set = Object.fromEntries(
    rows.filter((r) => !r.trial).map((r) => [r.action, r.clip]),
  )
  writeFileSync(dest + '/fox.json', JSON.stringify(set, null, 2) + '\n')
}
