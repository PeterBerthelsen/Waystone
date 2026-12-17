import { build } from './build.js'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
const js = (
  await build({
    bundle: true,
    minify: true,
    loader: { '.html': 'text', '.glb': 'binary' },
    stdin: {
      contents:
        "import {lab} from './studio/motion.js';lab(document.querySelector('motion-lab'))",
    },
    plugins: [
      {
        name: 'cast-only',
        setup(ctx) {
          ctx.onLoad({ filter: /\.glb$/ }, (args) =>
            /(fox|hare|panda)\.glb$/.test(args.path)
              ? null
              : { contents: 'export default null', loader: 'js' },
          )
        },
      },
    ],
  })
).outputFiles[0].text
const font = readFileSync(
  'node_modules/@fontsource-variable/dm-sans/files/dm-sans-latin-wght-normal.woff2',
).toString('base64')
const licenses = ['three', '@fontsource-variable/dm-sans']
  .map((n) => readFileSync('node_modules/' + n + '/LICENSE', 'utf8'))
  .join('\n')
  .replaceAll('--', '- -')
const html =
  '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>Waystone · Motion lab</title><style>@font-face{font-family:DM;src:url(data:font/woff2;base64,' +
  font +
  ') format("woff2");font-weight:100 1000}body{background:#101620;margin:0}</style></head><body><motion-lab></motion-lab><script>' +
  js.replaceAll('</script', '<\\/script') +
  '</script><!--' +
  licenses +
  '--></body></html>'
mkdirSync('dist/motion', { recursive: true })
writeFileSync('dist/motion/index.html', html)
console.log('Motion lab', Buffer.byteLength(html), 'bytes')
