// Resolve only project modules. Do not scan parent directories for tsconfig or packages.
import { build as esbuild } from 'esbuild'
import { readFileSync, writeFileSync, statSync } from 'node:fs'
import { dirname, resolve, extname, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
export async function build({
  plugins = [],
  loader = {},
  outfile,
  stdin,
  ...options
}) {
  const root = process.cwd()
  const local = {
    name: 'waystone-graph',
    setup(ctx) {
      ctx.onResolve({ filter: /.*/ }, (a) => {
        const candidate =
          a.kind === 'entry-point' ||
          a.path.startsWith('.') ||
          a.path.startsWith('/')
            ? resolve(
                a.importer && a.importer !== '<stdin>'
                  ? dirname(a.importer)
                  : root,
                a.path,
              )
            : fileURLToPath(import.meta.resolve(a.path))
        if (!candidate.startsWith(root + sep))
          throw Error('Unexpected project import ' + a.path)
        const path = [
          candidate,
          candidate + '.js',
          candidate + '/index.js',
        ].find((f) => statSync(f, { throwIfNoEntry: false })?.isFile())
        if (!path) throw Error('Missing project resource ' + a.path)
        return { path, namespace: 'waystone' }
      })
      ctx.onLoad({ filter: /.*/, namespace: 'waystone' }, (a) => {
        const ext = extname(a.path)
        return {
          contents: readFileSync(a.path),
          loader:
            loader[ext] || { '.css': 'css', '.json': 'json' }[ext] || 'js',
        }
      })
    },
  }
  const result = await esbuild({
    ...options,
    stdin: stdin ? { ...stdin, resolveDir: undefined } : undefined,
    plugins: [...plugins, local],
    absWorkingDir: tmpdir(),
    tsconfigRaw: {},
    write: false,
  })
  if (outfile) writeFileSync(outfile, result.outputFiles[0].contents)
  return result
}
