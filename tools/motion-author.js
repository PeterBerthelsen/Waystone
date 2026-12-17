import { actions, standard, checkClip, looping } from '../core/motion.js'
import { model, request } from './model.js'
export async function directMotion(
  { action, prompt, duration, seed = 41 },
  transport,
) {
  if (
    !actions.includes(action) ||
    typeof prompt !== 'string' ||
    !prompt.trim() ||
    prompt.length > 1800
  )
    throw Error('Select an action and supply a prompt up to 1800 characters.')
  if (
    duration !== undefined &&
    (!Number.isFinite(duration) || duration < 0.35 || duration > 5)
  )
    throw Error('Duration must be between 0.35 and 5 seconds.')
  const id = transport ? 'fixture' : await model()
  const example = standard(action)
  const system =
    'Direct one ' +
    action +
    ' animation for a stylized biped fox facing +Z, with single-segment legs. The engine solves the main action, contact, timing, arcs and overlapping movement. Return only JSON shaped exactly like ' +
    JSON.stringify(example) +
    '. seconds is duration 0.35 to 5. Energy controls amplitude, weight controls compression and anticipation, follow controls delayed ears, tail and scarf. All three are 0 to 1. ' +
    (action === 'Jump' ? 'height is jump height 0.08 to 0.85 metres. ' : '') +
    'Use 1 to 4 expressive accents. Each accent is exactly [phase,gaze,nod,spread]. Phase is a fraction 0.05 to 0.95 in increasing order with spacing at least 0.05. Gaze is head turn -38 to 38 degrees, nod is head pitch -18 to 18 degrees, positive down, spread is extra arm opening -10 to 28 degrees. Endpoints are implicit. No other fields.'
  const user =
    action +
    ', ' +
    (duration ? duration + ' seconds. ' : '') +
    (looping(action) ? 'Seamless loop.' : 'Begin and end at neutral.') +
    ' ' +
    prompt
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ]
  const attempts = []
  for (let i = 0; i < 3; i++) {
    const opts = {
      model: id,
      temperature: 0.45,
      seed: seed + i,
      max_tokens: 390,
      messages,
    }
    if (!process.env.WAYSTONE_PLAIN)
      Object.assign(opts, {
        response_format: { type: 'json_object' },
        chat_template_kwargs: { enable_thinking: false },
      })
    const res = transport
      ? { choices: [{ message: { content: await transport(messages) } }] }
      : await request('/chat/completions', opts)
    const response = res.choices[0].message.content
    attempts.push({ response, usage: res.usage })
    try {
      const data = JSON.parse(
        response
          .split('</think>')
          .pop()
          .trim()
          .replace(/^```(?:json)?\s*|\s*```$/gi, ''),
      )
      if (duration !== undefined) data.seconds = duration
      const clip = checkClip(action, data)
      return {
        clip,
        system,
        user,
        attempts,
        usage: {
          completion_tokens: attempts.reduce(
            (sum, r) => sum + (r.usage?.completion_tokens || 0),
            0,
          ),
        },
      }
    } catch (e) {
      if (i === 2)
        throw Error('Invalid animation after three attempts. ' + e.message)
      messages.push(
        { role: 'assistant', content: response.slice(0, 1100) },
        {
          role: 'user',
          content: 'Correct only the invalid fields. ' + e.message,
        },
      )
    }
  }
}

export function requestedMotion(prompt) {
  if (!/\b(?:animat\w*|motion|gait|stride|poses?|footwork)\b/i.test(prompt))
    return []
  const match = {
    Idle: /\bidl|breath/i,
    Walk: /\bwalk|stroll/i,
    Run: /\brun|sprint|stride|gait/i,
    Jump: /jump|leap|hop\b/i,
    React: /recoil|react|flinch/i,
    Wave: /wav(?:e|ing)|greet/i,
    Bow: /\bbow\b/i,
  }
  const found = actions.filter((name) => match[name].test(prompt))
  return found.length ? found : ['Idle', 'Run']
}
