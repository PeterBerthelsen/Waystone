// Opt-in offline builder. Studio's default route and server are unchanged.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { template, catalog } from '../core/catalog.js'
import { campaign } from '../core/campaign.js'
import { schema, validate, hash } from '../core/contract.js'
import { standard, checkClip, actions } from '../core/motion.js'
import { requestedSettings, route } from '../tools/author.js'
import { countLevels } from '../tools/director.js'
import { compose } from '../tools/compose.js'
import { finishDesign } from '../tools/finish.js'
import { compileHTML } from '../tools/bundle.js'
import { fable } from '../tools/fragments.js'
import { talents } from '../core/talents.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const work = resolve(root, '../../work/foundry')
const local =
  existsSync(resolve(work, 'venv/bin/python')) &&
  existsSync(resolve(work, 'base/model.safetensors'))
const python =
  process.env.PY || (local ? resolve(work, 'venv/bin/python') : 'python3')
const [prompt, target] = process.argv.slice(2)
if (!target || !prompt)
  throw Error('Usage: node foundry/build.mjs "game brief" new-directory')
const dest = resolve(target)
if (existsSync(dest)) throw Error('Choose a fresh output directory.')
process.chdir(root)
const { id, profile } = route(prompt)
if (id === 'legacy' || profile !== 'solo')
  throw Error('Use a named solo pack for this pilot.')
const pin = requestedSettings(id, prompt)
const base = template(id)
const lower = prompt.toLowerCase()
const find = (re) => lower.match(re)?.[1]
const clause = (re) =>
  prompt
    .split(/[,;\n]|\.(?!\d)/)
    .find((s) => re.test(s))
    ?.trim() || prompt
const power = prompt
  .match(/\b(?:power|ability|perk)\s*(?:to\b|that\b|:)\s*([^,.;\n]+)/i)?.[1]
  ?.trim()
const namedPower = talents[id].findIndex(([name]) =>
  lower.includes('power ' + name.toLowerCase()),
)
const avatar = find(/\b(fox|hare|panda|bramble|stag|deer)\b/)
const anim = clause(/\b(animat\w*|motion|gait)\b/i)
const action =
  /\b(animat\w*|motion|gait)\b/i.test(prompt) &&
  actions.find((a) => new RegExp('\\b' + a + '\\b', 'i').test(anim))
const style = anim
  .toLowerCase()
  .match(/\b(joyful|gentle|tired|nervous|neutral|majestic)\b/)?.[1]
const queries = {
  art: clause(
    /palette|theme|snow|ice|volcano|ocean|forest|garden|beach|tropical|lava|harvest|autumn|coral/i,
  ),
  renderer: prompt,
  balancer: clause(/challenge|easy|hard|difficulty|relax|expert|beginner/i),
  pace: prompt,
  mechanic: clause(/power|talent|perk|ability/i),
}
if (schema(id).properties.avatar)
  queries.sculptor = clause(/hero|character|actor|avatar/i)
if (catalog[id].family === 'grid')
  queries.architect = clause(
    /terrain|cover|obstacle|wood|ruin|trees|rock|pines|map/i,
  )
if (id === 'story') queries.narrator = prompt
if (power) queries['power_' + id] = power
if (action) queries.performance = anim
const models = JSON.parse(
  execFileSync(python, ['foundry/advise.py'], {
    input: JSON.stringify({ queries, action, style }),
    encoding: 'utf8',
    env: {
      ...(local ? { QWEN_DIR: resolve(work, 'base') } : {}),
      ...process.env,
      TOKENIZERS_PARALLELISM: 'false',
    },
  }),
)
const applied = {}
function use(name, fallback) {
  if (!models[name]?.selected) return fallback
  return (applied[name] = models[name].selected)
}
const explicitView = find(/\b(2d|3d)\b/)
base.view =
  explicitView ||
  (avatar || action
    ? '3d'
    : /flat|pixel|spatial|poly|dimensional|sprite/i.test(prompt)
      ? use('renderer', '2d')
      : '2d')
base.theme = find(/\b(alpine|ember|orchard|lagoon)\b/) || use('art', base.theme)
base.title =
  prompt.match(/\b(?:named|called|title)\s*["“]([^"”]{1,40})["”]/i)?.[1] ||
  base.title
base.seed = Number(
  find(/\bseed(?: of| is| =)? (\d+)\b/) ?? parseInt(hash(prompt), 16) % 100000,
)
Object.assign(base.settings, pin)
if (
  base.view === '3d' &&
  schema(id).properties.avatar &&
  (action || avatar || /hero|avatar|character/i.test(prompt))
) {
  base.avatar = ['stag', 'deer'].includes(avatar)
    ? 'bramble'
    : avatar || use('sculptor', 'fox')
}
if (action) {
  if (!base.avatar || base.avatar === 'bramble')
    throw Error('Motion requires a supported 3D pack and a fox, hare or panda.')
  const m = models.motion
  // Duration extrapolation was unreliable on unseen combinations. The rig owns timing.
  const clip = standard(action)
  try {
    const generated = JSON.parse(m.raw)
    const seconds = Number(
      anim.match(/\b(\d+(?:\.\d+)?)\s*(?:seconds?|s)\b/i)?.[1] ?? clip.seconds,
    )
    base.motion = {
      [action]: checkClip(action, { ...clip, ...generated, seconds }),
    }
    applied.motion = { action, style: m.style, seconds }
  } catch (err) {
    m.warning = err.message
    base.motion = { [action]: clip }
  }
}
if (id === 'story') {
  const motif = use('narrator', 'post')
  const [guide, relic] = {
    tide: ['sailor', 'compass'],
    time: ['clockmaker', 'watch'],
    court: ['queen', 'crown'],
    music: ['musician', 'flute'],
    post: ['postmaster', 'letter'],
  }[motif]
  base.story = fable(prompt, { guide, relic, theme: base.theme })
}
const terrain =
  find(
    /\b(dense forest|sparse pines|ruins|rocky|boulders|forest|grove|pines)\b/,
  ) ||
  (/map|terrain|cover|obstacle|trees/i.test(prompt)
    ? use('architect', 'open')
    : 'open')
let game = compose(
  base,
  { pines: 'sparse pines', forest: 'dense forest' }[terrain] || terrain,
)
const count =
  countLevels(prompt) ||
  (/campaign|marathon|stages|chapters/i.test(prompt)
    ? { short: 1, medium: 3, long: 6 }[use('pace', 'medium')]
    : 1)
const difficulty = /\b(easy|beginner)\b/i.test(prompt)
  ? 'easy'
  : /\b(hard|expert)\b/i.test(prompt)
    ? 'hard'
    : /difficulty|challenge|forgiving|relax|stress|tough|brutal/i.test(prompt)
      ? use('balancer', 'standard')
      : 'standard'
const ability =
  namedPower >= 0
    ? ['first', 'second'][namedPower]
    : power
      ? use('power_' + id, 'draft')
      : /talent|ability|power|perk/i.test(prompt)
        ? use('mechanic', 'draft')
        : 'rotate'
game = campaign(game, count)
for (const stage of game.stages) {
  for (const key of Object.keys(pin)) delete stage.settings[key]
  if (ability !== 'rotate') stage.talent = ability
  if (difficulty === 'easy') stage.tier = Math.max(0, stage.tier - 1)
  if (difficulty === 'hard') stage.tier = Math.min(2, stage.tier + 1)
}
const { game: verified, reports } = finishDesign(validate(game), prompt)
if (reports.length !== count || reports.some((r) => !r.won))
  throw Error('No verified solo solution for every stage. No build exported.')
const html = await compileHTML(verified)
mkdirSync(dest, { recursive: true })
writeFileSync(resolve(dest, 'index.html'), html)
for (const [name, obj] of Object.entries({
  game: verified,
  proof: { prompt, applied, models, reports },
}))
  writeFileSync(
    resolve(dest, name + '.json'),
    JSON.stringify(obj, null, 2) + '\n',
  )
console.log(
  JSON.stringify(
    {
      id,
      title: verified.title,
      theme: verified.theme,
      applied,
      ability,
      verified: reports.length,
    },
    null,
    2,
  ),
)
