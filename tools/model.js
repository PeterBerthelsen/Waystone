import { requestedCount, constrain, pins } from './intent.js'
import { brief, validate } from '../engine/blueprint.js'
const url = new URL(process.env.WAYSTONE_API || 'http://127.0.0.1:8000/v1/')
if (
  !['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname) ||
  !['http:', 'https:'].includes(url.protocol)
)
  throw Error('Use a loopback model endpoint')
const base = url.href.replace(/\/$/, '')
export async function request(path, data) {
  const headers = { 'Content-Type': 'application/json' }
  if (process.env.WAYSTONE_KEY)
    headers.Authorization = 'Bearer ' + process.env.WAYSTONE_KEY
  const r = await fetch(base + path, {
    method: data ? 'POST' : 'GET',
    body: JSON.stringify(data),
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(data ? 90000 : 4000),
  }).catch(() => {
    throw Error(
      'Cannot reach local model at ' +
        base +
        '. Check that your server is running.',
    )
  })
  if (!r.ok)
    throw Error('Local inference returned HTTP ' + r.status + ' at ' + base)
  return r.json()
}
export async function model() {
  if (process.env.WAYSTONE_MODEL) return process.env.WAYSTONE_MODEL
  const list = (await request('/models')).data
  if (!list?.[0]?.id) throw Error('No models found at ' + base)
  return (list.find((m) => /qwen4/i.test(m.id)) || list[0]).id
}
export function parse(text) {
  if (typeof text !== 'string') throw Error('Empty reply')
  const clean = text
    .split('</think>')
    .pop()
    .trim()
    .replace(/^```(?:json)?\s*|\s*```$/gi, '')
  return validate(JSON.parse(clean))
}
export async function generateLegacy(prompt, prior, complete) {
  if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 1800)
    throw Error('Enter a prompt up to 1800 characters.')
  const original = prompt
  const fixed = pins(prompt)
  if (Object.keys(fixed).length)
    prompt += '\nRequired choices ' + JSON.stringify(fixed)
  const count = requestedCount(original)
  if (count)
    prompt += '\nThe course array must contain exactly ' + count + ' elements.'
  const messages = [
    { role: 'system', content: brief },
    {
      role: 'user',
      content:
        (prior
          ? 'Current game ' +
            JSON.stringify(validate(prior)) +
            '\nEdit request: '
          : 'New game: ') + prompt,
    },
  ]
  if (!complete) {
    const id = await model()
    complete = async (messages) => {
      const opts = { model: id, messages, temperature: 0.4, max_tokens: 768 }
      if (!process.env.WAYSTONE_PLAIN)
        Object.assign(opts, {
          chat_template_kwargs: { enable_thinking: false },
          response_format: { type: 'json_object' },
        })
      const r = await request('/chat/completions', opts)
      return r.choices?.[0]?.message?.content
    }
  }
  for (let i = 0; i < 3; i++) {
    const answer = await complete(messages)
    try {
      const game = validate(constrain(parse(answer), prior, original))
      if (count && count !== game.course.length)
        throw Error(
          'course has ' +
            game.course.length +
            ' elements. Return exactly ' +
            count +
            ' elements.',
        )
      return game
    } catch (e) {
      if (i === 2) throw Error('Invalid design after 3 attempts. ' + e.message)
      messages.push(
        { role: 'assistant', content: String(answer).slice(-1400) },
        {
          role: 'user',
          content: 'Correct this JSON. ' + e.message.slice(0, 550),
        },
      )
    }
  }
}

export const generate = generateLegacy
