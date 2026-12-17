import { packs } from '../../core/catalog.js'
import { guide } from '../../core/campaign.js'
import { talents } from '../../core/talents.js'
import { model, request } from '../../tools/model.js'
import { existsSync, writeFileSync, readFileSync } from 'node:fs'
const dest = process.argv[2]
const teacher = await model()
const output = existsSync(dest)
  ? JSON.parse(readFileSync(dest))
  : { teacher, rows: {} }
for (const p of packs) {
  if (output.rows[p.id]?.length >= 14) continue
  const system =
    'Write 22 diverse user requests for an original small game, one request per line. No bullets or commentary. Each line is 5 to 16 words. Identify the game through mechanics. Avoid its exact title, engine jargon, named IP, genre labels and file names. Vary the verbs, age of audience, theme and tone. Focus on the specific way to play. Include 7 concise fragments and 15 natural questions or requests.'
  const user =
    p.aliases[0] +
    ' game. ' +
    p.description +
    ' ' +
    guide(p.id) +
    ' Optional abilities ' +
    talents[p.id].map((x) => x[1]).join(' ')
  try {
    const reply = await request('/chat/completions', {
      model: teacher,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
      temperature: 0.79,
      max_tokens: 530,
      chat_template_kwargs: { enable_thinking: false },
    })
    const text = reply.choices[0].message.content.split('</think>').pop()
    const rows = text
      .trim()
      .split('\n')
      .map((s) =>
        s
          .trim()
          .replace(/^([0-9]+[.)]|[-*])\s*/, '')
          .trim(),
      )
      .filter((x) => x.length > 16 && x.length <= 160 && !/[<>{}]/.test(x))
    output.rows[p.id] = Array.from(new Set(rows)).slice(0, 24)
    console.log(p.id, rows.length, rows[0])
    writeFileSync(dest, JSON.stringify(output, null, 2) + '\n')
  } catch (e) {
    console.log('Failed', p.id, e.message)
  }
}
