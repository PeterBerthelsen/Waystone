// Recognize exact totals only. Relative edits and ranges remain model decisions.
export function requestedCount(prompt) {
  const nums =
    'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen'.split(
      ' ',
    )
  const text = prompt.toLowerCase()
  if (
    /\b(add|remove|more|fewer|at least|at most|between|extra|up to|another|minus|or|to \d+)\b|\d\s*[-–]\s*\d/.test(
      text,
    )
  )
    return
  const match = text.match(/\b(\d+|\w+)[ -]+(?:sections?|waves?)\b/)
  if (!match) return
  const n = /^\d+$/.test(match[1]) ? Number(match[1]) : nums.indexOf(match[1])
  if (n >= 0 && (n < 4 || n > 16))
    throw Error('Choose a length from 4 to 16 waves or sections.')
  return n > 0 ? n : undefined
}

// Preserve explicit asset choices even when a model copies the example's fox.
// Ambiguous and negated requests still go to the model for interpretation.
export function pins(prompt) {
  const t = prompt.toLowerCase()
  const fields = {}
  if (
    /\b(no|never|except|not|without|avoid|instead of|don't|other than)\b/.test(
      t,
    )
  )
    return fields
  const animals = new Set(
    [...t.matchAll(/\b(fox|hare|rabbit|bunny|panda)\b/g)].map((m) =>
      m[1].replace(/rabbit|bunny/, 'hare'),
    ),
  )
  if (animals.size === 1) fields.hero = [...animals][0]
  const scarf = t.match(
    /\b(teal|red|gold|violet) scarf\b|\bscarf (?:to |is |to be )?(teal|red|gold|violet)\b/,
  )
  if (scarf) fields.scarf = scarf[1] || scarf[2]
  if (/\bdouble[ -]jump\b/.test(t)) fields.ability = 'spring'
  return fields
}
export function constrain(game, prior, prompt) {
  const fixed = pins(prompt)
  const only = prompt.match(
    /\bonly (?:the )?(scarf|hero|character|ability|difficulty|world|seed|title)\b/i,
  )
  if (prior && only) {
    const key = only[1].toLowerCase().replace('character', 'hero')
    return { ...prior, [key]: fixed[key] ?? game[key] }
  }
  return { ...game, ...fixed }
}
