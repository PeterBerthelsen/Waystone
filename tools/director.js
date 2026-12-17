import { talents } from '../core/talents.js'
import { campaign, guide } from '../core/campaign.js'
import { packOf } from '../core/catalog.js'
import { validate } from '../core/contract.js'
import { model, request } from './model.js'

export function countLevels(prompt) {
  const n = prompt
    .toLowerCase()
    .match(
      /\b(\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[ -]+(?:levels?|stages?|chapters?|rooms?)\b/,
    )
  if (!n) return null
  const count = /^\d/.test(n[1])
    ? +n[1]
    : 'zero one two three four five six seven eight nine ten eleven twelve'
        .split(' ')
        .indexOf(n[1])
  if (count < 1 || count > 12) throw Error('Choose 1 to 12 stages.')
  return count
}
export async function direct(base, prompt, prior, transport) {
  if (base.format !== 2 || base.profile !== 'solo') return base
  const roomEdit =
    prior?.rooms &&
    prompt.match(/\b(?:rewrite|regenerate|rename|edit) (?:only )?room (\d+)\b/i)
  if (roomEdit) {
    const g = structuredClone(prior),
      index = Number(roomEdit[1]) - 1,
      r = g.rooms[index]
    if (!r)
      throw Error('Select an existing room between 1 and ' + g.rooms.length)
    const name = prompt.match(
      /(?:called|named| to )\s*["“]?([^"”]{1,40})/i,
    )?.[1]
    if (name) r.name = name
    if (!/rename/i.test(prompt)) {
      r.seed = (r.seed + 7919) % 100000
      delete r.layout
    }
    return validate(g)
  }
  const pick =
    prior &&
    prompt.match(
      /\b(?:rewrite|regenerate|rename|edit) (?:only )?(?:level|stage|chapter|room) (\d+)\b/i,
    )
  if (
    base.pack === 'rogue@1' &&
    /\brooms?\b/i.test(prompt) &&
    countLevels(prompt)
  ) {
    const n = countLevels(prompt)
    if (n < 2 || n > 8) throw Error('Use 2 to 8 connected rooms')
    return validate({
      ...base,
      rooms: Array.from({ length: n }, (_, i) => ({
        name: [
          'Outer hall',
          'Great stair',
          'North court',
          'Atrium',
          'Moon garden',
          'The vault',
          'East wing',
          'Inner sanctum',
        ][i],
        seed: (base.seed + i * 401) % 100000,
      })),
    })
  }
  const count = countLevels(prompt)
  if (
    prior &&
    !pick &&
    !count &&
    !/new campaign|rebuild campaign/i.test(prompt)
  )
    return base
  const g = pick ? structuredClone(prior) : campaign(base, count ?? 3)
  const pos = pick ? +pick[1] - 1 : null
  if (pick && !g.stages?.[pos])
    throw Error('Choose an existing campaign stage.')
  const p = packOf(base),
    mid = transport ? null : await model()
  for (let i = pos ?? 0; i < (pick ? pos + 1 : g.stages.length); i += 3) {
    const group = g.stages.slice(i, pick ? i + 1 : i + 3)
    const messages = [
      {
        role: 'system',
        content:
          'Write short, distinct game level introductions. Return JSON only, exactly ' +
          group.length +
          ' rows in {"levels":[{"name":"Name","brief":"One short atmospheric sentence.","talent":"first","theme":"lagoon"}]}. Choose a palette from lagoon, orchard, alpine, ember per level. Choose which special move the player gets. Use each of first, second and draft once per set of three, in the order that fits the story. Draft allows a choice during play. First and second respectively are ' +
          JSON.stringify(talents[p.id]) +
          '. Each name 1 to 40 characters. Each brief 1 to 140 characters. Write sensory setting and story only, no instructions, timers, scores or amounts. The engine supplies each objective. No HTML or quotes inside fields. Rules ' +
          p.description +
          ' ' +
          guide(p.id),
      },
      {
        role: 'user',
        content:
          prompt +
          '\nGame ' +
          base.title +
          '. Levels ' +
          JSON.stringify(
            group.map((x, j) => [
              i + j + 1,
              x.name,
              { ...base.settings, ...x.settings },
            ]),
          ),
      },
    ]
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const opts = {
          model: mid,
          messages,
          max_tokens: 650,
          temperature: 0.38,
        }
        if (!process.env.WAYSTONE_PLAIN)
          Object.assign(opts, {
            response_format: { type: 'json_object' },
            chat_template_kwargs: { enable_thinking: false },
          })
        const raw = transport
          ? await transport(messages)
          : (await request('/chat/completions', opts)).choices[0].message
              .content
        const { levels } = JSON.parse(
          raw
            .split('</think>')
            .pop()
            .trim()
            .replace(/^```(?:json)?\s*|\s*```$/gi, ''),
        )
        if (
          !Array.isArray(levels) ||
          levels.length !== group.length ||
          levels.some((x) => !x?.name || !x?.brief)
        )
          throw Error('Use the requested number of name and brief pairs.')
        const updated = structuredClone(g)
        const used = new Set()
        levels.forEach(({ name, brief, talent, theme }, j) => {
          const level = updated.stages[i + j]
          Object.assign(level, { name, brief })
          if (pick && /rename/i.test(prompt)) return
          if (theme !== undefined) level.theme = theme
          if (talent !== undefined) level.talent = talent
          if (used.has(level.talent))
            level.talent = ['draft', 'first', 'second'].find(
              (t) => !used.has(t),
            )
          used.add(level.talent)
        })
        if (
          new Set(updated.stages.map((l) => l.name.toLowerCase().trim()))
            .size !== updated.stages.length
        )
          throw Error('Write distinct names for each level.')
        validate(updated)
        g.stages = updated.stages
        break
      } catch (e) {
        if (attempt === 2)
          throw Error('Stage ' + (i + 1) + ' authoring failed. ' + e.message)
        messages.push({
          role: 'user',
          content: e.message.slice(0, 200) + ' Return a corrected object.',
        })
      }
    }
  }
  return validate(g)
}
