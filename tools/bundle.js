import { propFor } from '../core/catalog.js'
import { build } from './build.js'
import { readFileSync } from 'node:fs'
import { validate } from '../core/contract.js'
const read = (p) => readFileSync(p, 'utf8')
export async function bundle(studio = false, onlyHero, view, prop, owlBytes) {
  const opts = {
    bundle: true,
    minify: true,
    write: false,
    loader: { '.html': 'text', '.glb': 'binary', '.woff2': 'dataurl' },
  }
  if (view === '2d')
    opts.plugins = [
      {
        name: 'flat',
        setup(ctx) {
          ctx.onLoad({ filter: /spatial\.js$/ }, () => ({
            contents:
              'export function spatial(){throw Error("3D is not bundled")}',
            loader: 'js',
          }))
        },
      },
    ]
  if (onlyHero || view === '3d')
    opts.plugins = [
      {
        name: 'single-cast',
        setup(ctx) {
          ctx.onLoad({ filter: /\.glb$/ }, (args) =>
            owlBytes && args.path.endsWith('/owl.glb')
              ? { contents: owlBytes, loader: 'binary' }
              : [onlyHero, prop]
                    .filter(Boolean)
                    .some((id) => args.path.endsWith('/' + id + '.glb'))
                ? null
                : { contents: 'export default null', loader: 'js' },
          )
        },
      },
    ]
  const [js, css] = await Promise.all(
    ['js', 'css'].map(
      async (ext) =>
        (
          await build({
            ...opts,
            entryPoints: [
              (studio
                ? 'studio/main'
                : view
                  ? 'host/' + (ext === 'css' ? 'pack' : 'main')
                  : 'engine/main') +
                '.' +
                ext,
            ],
          })
        ).outputFiles[0].text,
    ),
  )
  const html = read(view ? 'host/shell.html' : 'engine/player.html')
  const body = studio
    ? read('studio/layout.html').replace('<!--PLAYER-->', html)
    : html
  const licenses = [
    ...(view === '2d' ? [] : ['three']),
    '@fontsource-variable/dm-sans',
  ]
    .map((x) => read('node_modules/' + x + '/LICENSE'))
    .join('\n')
  return (input, media) => {
    const game = studio ? null : validate(input)
    const title = studio
      ? 'Waystone Studio'
      : game.title.replaceAll('&', '&amp;')
    const art = media
      ? 'window.waystoneArt=' +
        JSON.stringify(media).replaceAll('<', '\\u003c') +
        ';'
      : ''
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="icon" href="data:,"><title>${title}</title><style>${css}</style></head><body class="${studio ? 'editor' : 'solo'}">${body}<script>${art}window.design=${JSON.stringify(game).replaceAll('<', '\\u003c')};${js.replace(/<\/script/gi, '<\\/script')}</script><!--${licenses.replaceAll('--', '- -')}--></body></html>`
  }
}

export async function compileHTML(input, owlBytes) {
  const game = validate(input)
  return (
    await bundle(
      false,
      game.hero || game.avatar,
      game.view,
      propFor(game),
      owlBytes,
    )
  )(game)
}
