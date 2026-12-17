import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
const root = fileURLToPath(new URL('../../', import.meta.url))
const dir = resolve(
  process.argv[2] || new URL('release/', import.meta.url).pathname,
)
const text = (name) => readFileSync(resolve(root, name), 'utf8')
const bytes = (name) => readFileSync(resolve(dir, 'assets', name))
const opts = {
  bundle: true,
  absWorkingDir: root,
  write: false,
  minify: true,
  loader: { '.woff2': 'dataurl', '.glb': 'binary' },
  logLevel: 'silent',
}
const [js, css, app] = await Promise.all([
  build({
    ...opts,
    stdin: {
      contents: `
import {play} from './host/play.js'
import {medals} from './core/medals.js'
import {setCompanion} from './render/cast.js'
const portal=window.parent.waystonePortal
if(portal.skin)setCompanion(new Uint8Array(portal.skin))
const controller=play(portal.game,document,false,(s,i)=>portal.win(i,medals(s).map(v=>v[1])))
window.addEventListener('pagehide',()=>controller.dispose(),{once:true})
`,
      resolveDir: root,
    },
    plugins: [
      {
        name: 'prebuilt',
        setup(b) {
          b.onLoad({ filter: /\.glb$/ }, (a) =>
            /\/(gull|courier|moon_gate)\.glb$/.test(a.path)
              ? null
              : { contents: 'export default null', loader: 'js' },
          )
        },
      },
    ],
  }),
  build({ ...opts, entryPoints: ['host/pack.css'] }),
  build({ ...opts, entryPoints: ['foundry/wave3/hub.js'] }),
])
const script = (v) => v.replaceAll('</script', '<\\/script')
const portal =
  '<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>' +
  css.outputFiles[0].text +
  '</style></head><body class="solo">' +
  text('host/shell.html') +
  '<script>' +
  script(js.outputFiles[0].text) +
  '</script></body></html>'
const plan = JSON.parse(readFileSync(dir + '/plans.json'))
const assets = Object.fromEntries(
  [...plan.cast.map((d) => d.species), ...plan.prop.map((d) => d.mesh)].map(
    (k) => [k, bytes(k + '.glb').toString('base64')],
  ),
)
const data = {
  plan,
  assets,
  portal,
  crew: bytes('crew.png').toString('base64'),
  games: JSON.parse(readFileSync(dir + '/games.json')),
}
const template = text('foundry/wave3/hub.html')
const font = readFileSync(
  root +
    'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
).toString('base64')
const page =
  template
    .replace('FONT_DATA', font)
    .replace('/*HUB_DATA*/', () =>
      script(
        'window.WILD=' + JSON.stringify(data) + ';' + app.outputFiles[0].text,
      ),
    ) +
  '<!--' +
  ['three', '@fontsource-variable/dm-sans']
    .map((x) => text('node_modules/' + x + '/LICENSE'))
    .join('\n')
    .replaceAll('--', '- -') +
  '-->'
writeFileSync(dir + '/index.html', page)
console.log(
  'Portable atlas',
  Buffer.byteLength(page),
  'bytes',
  createHash('sha256').update(page).digest('hex'),
)
