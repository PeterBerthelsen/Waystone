import { request, model } from './model.js'
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs'
export const tasks = [
  [
    'Idle',
    2.4,
    'A curious fox breathes slowly and tilts its head to listen. Subtle, grounded.',
  ],
  [
    'Walk',
    1.04,
    'A relaxed confident walk. Two alternating footfalls, opposite arm swing, feet supported.',
  ],
  [
    'Run',
    0.64,
    'A fast determined sprint. Two alternating strides, strong forward lean and brief flight.',
  ],
  [
    'Jump',
    1,
    'Jump in place, reaching 0.55 m above the ground. Crouch, take off, tuck, land softly and recover.',
  ],
  [
    'React',
    0.72,
    'Recoil from a surprise, flinch backwards quickly, then recover on both feet.',
  ],
  [
    'Wave',
    1.6,
    'A joyful one-arm greeting. Raise the right arm high, wave twice and return to neutral.',
  ],
  [
    'Bow',
    1.8,
    'Take a deep, graceful bow, hold the lowest point, then straighten slowly. Keep both feet planted.',
  ],
]
export const channels = [
  'seconds',
  'liftM',
  'bodyPitch',
  'headPitch',
  'armL',
  'armR',
  'legL',
  'legR',
  'tailYaw',
  'ears',
]
const rig =
  'Animate a stylized biped fox facing +Z with rigid pivots. Each leg is a single segment from hip 0.425 m above the ground to foot. Body rotates around a pivot 0.52 m up. Arms and legs hang down at zero and inherit body pitch. Positive pitch leans the torso forward and moves a limb backward. Angles in degrees. '
export async function directFrames(action, duration, prompt, loop, seed) {
  const system =
    rig +
    'Return only JSON {"frames":[[...],...]}. Each row is exactly 10 numbers in order ' +
    channels.join(', ') +
    '. Give 6 to 12 keyframes from 0 to the exact duration. Lift is vertical displacement in meters relative to standing. All zero is neutral. Interpolation is smooth cubic. No other fields.'
  const user =
    action +
    ', ' +
    duration +
    ' seconds. ' +
    (loop ? 'Seamless loop.' : 'Begin and end at neutral.') +
    ' ' +
    prompt
  const res = await request('/chat/completions', {
    model: await model(),
    temperature: 0.45,
    max_tokens: 1050,
    seed,
    chat_template_kwargs: { enable_thinking: false },
    response_format: { type: 'json_object' },
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
  })
  return {
    response: res.choices[0].message.content,
    usage: res.usage,
    system,
    user,
  }
}
if (process.argv[1]?.endsWith('/motion-study.js')) {
  const folder = process.argv[2] || 'dist/motion-study'
  mkdirSync(folder, { recursive: true })
  const mode = process.argv[3] || 'raw'
  for (let trial = 0; trial < 2; trial++)
    for (const [index, [action, duration, prompt]] of tasks.entries()) {
      const path = folder + '/' + mode + '-' + action + '-' + trial + '.json'
      if (existsSync(path)) continue
      const seed = 1700 + trial * 100 + index,
        start = Date.now(),
        loop = index < 3
      try {
        const result =
          mode === 'raw'
            ? await directFrames(action, duration, prompt, loop, seed)
            : await (
                await import('./motion-author.js')
              ).directMotion({ action, duration, prompt, seed })
        const row = {
          model: await model(),
          trial,
          mode,
          action,
          duration,
          prompt,
          loop,
          seed,
          elapsedMs: Date.now() - start,
          ...result,
        }
        writeFileSync(path, JSON.stringify(row, null, 2) + '\n')
        console.log(
          mode,
          trial,
          action,
          row.elapsedMs,
          row.usage?.completion_tokens,
        )
      } catch (e) {
        console.error(action, e.message)
        process.exitCode = 1
      }
    }
}
