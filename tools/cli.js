import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createContent as author, route, designBrief } from './author.js'
import { compileHTML } from './bundle.js'
import { campaign } from '../core/campaign.js'
import { sample, brief } from '../engine/blueprint.js'
import { packs, template } from '../core/catalog.js'
import { manifest, validate, schema } from '../core/contract.js'
import { finishDesign } from './finish.js'
import { check } from './check.js'
const [, , cmd, arg, output, prior] = process.argv
const read = (f) => validate(JSON.parse(readFileSync(f, 'utf8')))
try {
  if (cmd === 'brief') console.log(arg ? designBrief(arg) : brief)
  else if (cmd === 'list')
    console.table(
      packs.map(({ id, name, profiles }) => ({
        id,
        name,
        profiles: profiles.join(', '),
      })),
    )
  else if (cmd === 'route') console.log(route(arg))
  else if (cmd === 'schema') console.log(JSON.stringify(schema(arg), null, 2))
  else if (cmd === 'check') console.log(check(read(arg)))
  else if (['generate', 'build', 'new'].includes(cmd)) {
    const g =
      cmd === 'generate'
        ? await author(arg, prior ? read(prior) : null)
        : cmd === 'new'
          ? campaign(template(arg))
          : arg
            ? read(arg)
            : sample
    const slug =
      g.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || 'game'
    const path = output || 'dist/' + slug
    const html = await compileHTML(g)
    console.log(check(g))
    mkdirSync(path, { recursive: true })
    writeFileSync(path + '/game.json', JSON.stringify(g, null, 2) + '\n')
    writeFileSync(
      path + '/manifest.json',
      JSON.stringify(manifest(g), null, 2) + '\n',
    )
    if (g.format === 2 && g.profile === 'solo') {
      const { reports } = finishDesign(g, '', true)
      writeFileSync(
        path + '/playtest.json',
        JSON.stringify(reports, null, 2) + '\n',
      )
      console.log(
        reports.filter((x) => x.won).length +
          '/' +
          reports.length +
          ' stages cleared by simulation',
      )
      for (const r of reports)
        if (!r.won) console.warn('Stage ' + r.level + ' · ' + r.warning)
    }
    writeFileSync(path + '/index.html', html)
    console.log(g.title + ' → ' + path + '/index.html')
    if (g.profile === 'room')
      console.log('Run with node server/serve.js ' + JSON.stringify(path))
    if (g.profile === 'hub')
      console.log('Requires the Family Hub wrapper in integration/.')
  } else
    throw Error(
      'Use list, route PROMPT, brief [PACK], schema PACK, new PACK [DIR], check FILE, build [FILE] [DIR], generate PROMPT [DIR] [BASE.json]',
    )
} catch (e) {
  console.error(e.message)
  process.exitCode = 1
}
