// A matched third condition. Same model and channels, one round of measured contact feedback.
import { model, request } from './model.js'
import { character, readFrames } from './measure-motion.js'
import { measure } from '../render/measure.js'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tasks } from './motion-study.js'
const folder = process.argv[2] || 'dist/motion-study',
  dest = process.argv[3] || folder + '/results'
mkdirSync(dest, { recursive: true })
const records = [],
  mid = await model()
for (let trial = 0; trial < 2; trial++)
  for (const [action, duration] of tasks) {
    const source = JSON.parse(
      readFileSync(folder + '/raw-' + action + '-' + trial + '.json'),
    )
    if (source.model !== mid)
      throw Error('Repeat with the same model as the direct trial')
    const frames = readFrames(source.response, duration)
    const before = measure(
      await character('fox'),
      action,
      duration,
      frames,
      false,
    )
    const keyHeights = frames.map(([t]) => [
      t,
      before.contact[Math.round((t / duration) * (before.samples - 1))],
    ])
    const feedback =
      'Your animation was sampled on the actual rig. Here are [second, lowest foot height in CENTIMETERS] at your keys: ' +
      JSON.stringify(keyHeights) +
      '. Negative is underground. Deepest penetration including interpolated frames: ' +
      before.penetrationCm +
      ' cm. Keep contact within 1 cm of zero when grounded. For jumps only, the lowest foot should reach the requested height at apex. Keep the action, angles and times, correct the lift in METERS, and give the complete corrected frames JSON. No commentary.'
    const path = folder + '/feedback-' + action + '-' + trial + '.json'
    if (!existsSync(path)) {
      const res = await request('/chat/completions', {
        model: mid,
        temperature: 0.45,
        seed: source.seed,
        max_tokens: 1050,
        chat_template_kwargs: { enable_thinking: false },
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: source.system },
          { role: 'user', content: source.user },
          { role: 'assistant', content: source.response },
          { role: 'user', content: feedback },
        ],
      })
      writeFileSync(
        path,
        JSON.stringify(
          {
            model: mid,
            feedback,
            response: res.choices[0].message.content,
            usage: res.usage,
          },
          null,
          2,
        ),
      )
    }
    const reply = JSON.parse(readFileSync(path))
    let data = { trial, action, tokens: reply.usage.completion_tokens }
    try {
      data.frames = readFrames(reply.response, duration)
      data.stats = measure(
        await character('fox'),
        action,
        duration,
        data.frames,
        false,
      )
      data.onlyLift =
        frames.length === data.frames.length &&
        frames.every((r, i) =>
          r.every((v, j) => j === 1 || v === data.frames[i][j]),
        )
    } catch (error) {
      data.error = error.message
    }
    records.push(data)
    console.log(
      action,
      trial,
      before.penetrationCm,
      '->',
      data.stats?.penetrationCm,
      data.onlyLift,
      data.error || '',
    )
  }
writeFileSync(dest + '/feedback.json', JSON.stringify(records) + '\n')
