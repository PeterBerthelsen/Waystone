import { build } from './build.js'
import { compileHTML } from './bundle.js'
import { manifest, validate } from '../core/contract.js'
import { template } from '../core/catalog.js'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const [, , source, base = 'dist/hub'] = process.argv
const g = source?.endsWith('.json')
  ? validate(JSON.parse(readFileSync(source, 'utf8')))
  : validate(template(source || 'lines', { profile: 'hub', players: 2 }))
if (g.profile !== 'hub') throw Error('Choose a public Hub profile')
const slug = 'waystone-' + g.pack.split('@')[0] + '-' + manifest(g).content
const folder = base + '/src/components/games/' + slug,
  web = base + '/public/games/' + slug
mkdirSync(folder, { recursive: true })
mkdirSync(web, { recursive: true })
writeFileSync(web + '/index.html', await compileHTML(g))
copyFileSync('integration/HubGame.tsx', folder + '/HubGame.tsx')
const contents = `import {create,command} from './core/runtime.js'
const g=${JSON.stringify(g)}
export const content=${JSON.stringify(manifest(g).content)},seats=g.players,slug='${slug}',ghost=g.pack==='runner@1'
export const newState=()=>create(g)
export const apply=(s,seat,c,rev)=>command(s,seat,c,rev)`
await build({
  stdin: { contents, resolveDir: process.cwd() },
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: folder + '/rules.js',
})
writeFileSync(
  folder + '/rules.d.ts',
  `export const content:string,seats:number,slug:string,ghost:boolean
export function newState():unknown
export function apply(s:unknown,seat:number,c:unknown,revision:number):boolean`,
)
writeFileSync(
  base + '/' + slug + '.json',
  JSON.stringify(
    {
      id: slug,
      name: g.title,
      tagline: 'Private family room',
      category: 'tabletop',
      tech: g.view === '3d' ? 'Three.js 3D' : '2D Canvas',
      multiplayer: g.players + 'P Online',
    },
    null,
    2,
  ),
)
console.log('Generated Hub component', folder)
