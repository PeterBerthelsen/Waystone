import { fable, bank } from './fragments.js'
import { request, model } from './model.js'
import { template } from '../core/catalog.js'
import { validate, hash, schema } from '../core/contract.js'
import { talents } from '../core/talents.js'
import { campaign } from '../core/campaign.js'
import { countLevels, direct } from './director.js'
import { compose } from './compose.js'

const word = (length) => ({ type: 'string', minLength: 1, maxLength: length })
const clean = (v, n) =>
  String(v ?? '')
    .replace(/[<>\x00-\x1f]/g, ' ')
    .trim()
    .slice(0, n)
async function fill(instruction, prompt, properties) {
  const opts = {
    model: await model(),
    temperature: 0.44,
    max_tokens: 480,
    messages: [
      {
        role: 'system',
        content: instruction + ' Use short English phrases. JSON only.',
      },
      { role: 'user', content: prompt },
    ],
    response_format: {
      type: 'json_schema',
      json_schema: {
        name: 'design',
        strict: true,
        schema: {
          type: 'object',
          properties,
          required: Object.keys(properties),
          additionalProperties: false,
        },
      },
    },
    chat_template_kwargs: { enable_thinking: false },
  }
  const answer = await request('/chat/completions', opts)
  return JSON.parse(
    answer.choices[0].message.content.split('</think>').pop().trim(),
  )
}
// Small-model mode delegates only flavor and bounded choices to the model.
// All settings, route structure and stage arithmetic come from the same validated pack.
export async function compact(intent, prompt, settings) {
  const { id, view, profile, players } = intent
  const defaults = template(id, { view, profile, players })
  const [a, b] = talents[id].map((t) => t[0])
  const style = await fill(
    'Invent a short title with two or three words. Choose an art theme and starting ability.',
    prompt,
    {
      title: word(36),
      theme: { enum: ['alpine', 'orchard', 'lagoon', 'ember'] },
      power: { enum: [a, b] },
      ...(id === 'story'
        ? {
            relic: { enum: ['key', 'bell', 'coin', 'compass'] },
            guide: { enum: ['gardener', 'postmaster', 'collector', 'sailor'] },
          }
        : {}),
    },
  )
  let game = {
    ...defaults,
    settings: { ...defaults.settings, ...settings },
    title: clean(style.title, 40).split(':')[0].trim() || defaults.title,
    theme: style.theme,
    seed: Number(
      prompt.match(/\bseed(?: of| is| =)? (\d+)\b/i)?.[1] ??
        parseInt(hash(prompt), 16) % 100000,
    ),
  }
  const avatar = prompt
    .toLowerCase()
    .match(/\b(bramble|stag|deer|hare|panda|fox)\b/)?.[1]
  if (view === '3d' && avatar && schema(id).properties.avatar)
    game.avatar = ['stag', 'deer'].includes(avatar) ? 'bramble' : avatar
  if (profile === 'room') {
    if (/private|invite.only/i.test(prompt)) game.private = true
    if (/no chat|mute|quiet room/i.test(prompt)) game.mute = true
  }
  if (id === 'story') game.story = fable(prompt, style)
  if (id === 'quiz') game.questions = bank(prompt, game.settings.rounds)
  if (id === 'quiz' && !game.questions) {
    game.questions = []
    for (
      let i = 0;
      i < game.settings.rounds * 3 &&
      game.questions.length < game.settings.rounds;
      i++
    ) {
      const q = await fill(
        'Write one simple trivia question with one true answer and three different wrong answers. All answers must be distinct.',
        prompt +
          '\nNew question ' +
          (i + 1) +
          '. Avoid repeating ' +
          game.questions.map((x) => x.prompt).join(', '),
        {
          question: word(92),
          correct: word(29),
          wrongA: word(29),
          wrongB: word(29),
          wrongC: word(29),
        },
      )
      const answers = [q.correct, q.wrongA, q.wrongB, q.wrongC].map((x) =>
        clean(x, 32),
      )
      const label = clean(q.question, 120)
      if (!label.endsWith('?')) continue
      if (
        label &&
        answers.every(Boolean) &&
        new Set(answers.map((x) => x.toLowerCase())).size === 4 &&
        !game.questions.some((x) => x.prompt === label)
      )
        game.questions.push({ prompt: label, answers, correct: 0 })
    }
  }
  game = compose(validate(game), prompt)
  if (profile !== 'solo') return game
  if (id === 'rogue' && /\brooms?\b/i.test(prompt) && countLevels(prompt))
    return direct(game, prompt)
  const out = campaign(game, countLevels(prompt) ?? 3)
  out.stages.forEach((l, i) => {
    if (style.power === b && l.talent !== 'draft')
      l.talent = l.talent === 'first' ? 'second' : 'first'
  })
  return validate(out)
}
