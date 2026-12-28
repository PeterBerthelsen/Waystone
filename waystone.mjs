#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import {
  existsSync,
  readFileSync,
  mkdirSync,
  writeFileSync,
  renameSync,
  lstatSync,
} from 'node:fs'
import { resolve, join } from 'node:path'
import { createHash } from 'node:crypto'
import { cpus, freemem, totalmem } from 'node:os'
import { createInterface } from 'node:readline'
import { performance } from 'node:perf_hooks'
const root = fileURLToPath(new URL('.', import.meta.url))
process.chdir(root)
const projects = resolve(root, process.env.WAYSTONE_PROJECTS || 'projects')
const version = 1
const commands = [
  'doctor',
  'setup',
  'list',
  'build',
  'play',
  'resume',
  'verify',
  'review',
  'repair',
  'export',
  'launch',
  'specialist',
]
const read = (p) => JSON.parse(readFileSync(p, 'utf8'))
const sha = (b) => createHash('sha256').update(b).digest('hex')
function fail(code, message, hint) {
  throw Object.assign(new Error(message), { code, hint })
}
const programs = () =>
  ['esbuild', 'three', '@fontsource-variable/dm-sans'].filter(
    (p) => !existsSync(join(root, 'node_modules', p, 'package.json')),
  )
function checkNode() {
  const [major, minor] = process.versions.node.split('.').map(Number)
  return major > 22 || (major === 22 && minor >= 13)
}
function setup() {
  if (!checkNode())
    fail(
      'NODE_VERSION',
      'Waystone requires Node 22.13 or newer.',
      'Switch Node versions and rerun setup.',
    )
  if (!programs().length) return { installed: false }
  const cmd = process.platform === 'win32' ? 'npm.cmd' : 'npm'
  const lean = !existsSync(join(root, 'node_modules'))
  const r = spawnSync(
    cmd,
    [
      ...(lean ? ['ci', '--prefix', 'agent/runtime'] : ['install']),
      '--prefer-offline',
      '--no-fund',
      '--no-audit',
    ],
    { encoding: 'utf8', timeout: 300000, shell: process.platform === 'win32' },
  )
  if (lean && r.status === 0)
    renameSync(
      join(root, 'agent/runtime/node_modules'),
      join(root, 'node_modules'),
    )
  if (r.status !== 0 || programs().length)
    fail(
      'DEPENDENCIES',
      r.error?.message || r.stderr?.slice(-600) || 'Dependency setup failed.',
      'Check npm connectivity, then retry node waystone.mjs setup.',
    )
  return { installed: true, profile: lean ? 'solo' : 'full' }
}
async function findModel(choice) {
  if (choice === 'off') return null
  const urls = process.env.WAYSTONE_API
    ? [process.env.WAYSTONE_API]
    : [8000, 11434, 1234, 8080].map(
        (port) => 'http://127.0.0.1:' + port + '/v1',
      )
  const results = await Promise.all(
    urls.map(async (raw) => {
      const u = new URL(raw)
      if (
        !['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname) ||
        !['https:', 'http:'].includes(u.protocol) ||
        u.username ||
        u.password
      )
        fail(
          'MODEL_URL',
          'Use a loopback model API.',
          'Set WAYSTONE_API to your local server, including /v1.',
        )
      const base = u.href.replace(/\/$/, '')
      const headers =
        process.env.WAYSTONE_KEY && process.env.WAYSTONE_API
          ? { Authorization: 'Bearer ' + process.env.WAYSTONE_KEY }
          : {}
      try {
        const res = await fetch(base + '/models', {
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(1600),
        })
        if (!res.ok) return []
        const list = (await res.json()).data || []
        return list
          .filter(
            (x) => typeof x.id === 'string' && !/embed|rerank/i.test(x.id),
          )
          .map((x) => ({ base, id: x.id }))
      } catch {
        return []
      }
    }),
  )
  const candidates = results.flat()
  const id = choice && choice !== 'auto' ? choice : process.env.WAYSTONE_MODEL
  const chosen = id ? candidates.find((x) => x.id === id) : candidates[0]
  if (id && !chosen)
    fail(
      'MODEL_UNAVAILABLE',
      'Requested local model was not listed.',
      'Start the model server or use --model off.',
    )
  return chosen || null
}
function host() {
  const blender = spawnSync(process.env.BLENDER || 'blender', ['--version'], {
    encoding: 'utf8',
    timeout: 8000,
  })
  return {
    node: process.versions.node,
    nodeReady: checkNode(),
    platform: process.platform,
    cores: cpus().length,
    memoryGB: +(totalmem() / 2 ** 30).toFixed(1),
    freeGB: +(freemem() / 2 ** 30).toFixed(1),
    lowMemory:
      totalmem() < 8 * 2 ** 30 || process.env.WAYSTONE_LOW_MEMORY === '1',
    missing: programs(),
    blender:
      blender.status === 0
        ? blender.stdout.split('\n')[0]
        : 'Using prebuilt GLB assets',
  }
}
function child(dir) {
  if (existsSync(dir) && lstatSync(dir).isSymbolicLink())
    fail(
      'PATH',
      'Symbolic link in managed output.',
      'Choose a plain project directory.',
    )
}
function location(project) {
  if (
    !/^[a-z0-9][a-z0-9_-]{0,62}$/.test(project) ||
    typeof project !== 'string'
  )
    fail(
      'PROJECT',
      'Use a short lowercase project slug.',
      'Example --project snow-run',
    )
  child(projects)
  const dir = join(projects, project)
  child(dir)
  return dir
}
async function specialist(name) {
  const registry = read('agent/registry.json')
  const item = registry.files.find((f) => f.name === name)
  if (!item)
    fail(
      'SPECIALIST',
      'Unknown specialist.',
      'Available names ' + registry.files.map((f) => f.name).join(', '),
    )
  const dir = resolve(root, '.local/models', registry.release, name)
  const shipped = join(root, 'foundry/wave3/models', name)
  const verify = (d) =>
    item.files.every(
      (f) =>
        existsSync(join(d, f.path)) &&
        sha(readFileSync(join(d, f.path))) === f.sha256,
    )
  for (const d of [dir, shipped])
    if (verify(d))
      return {
        path: d,
        release: registry.release,
        verified: true,
        source: 'local',
      }
  const base = process.env.WAYSTONE_RELEASE_URL || registry.download
  if (!base)
    fail(
      'RELEASE_URL',
      'Weights are optional and no release host was found.',
      'Set WAYSTONE_RELEASE_URL to the versioned release directory or use a bundled checkout.',
    )
  mkdirSync(dir, { recursive: true })
  for (const f of item.files) {
    const final = join(dir, f.path)
    const local = [final, join(shipped, f.path)].find(
      (path) => existsSync(path) && sha(readFileSync(path)) === f.sha256,
    )
    if (local) {
      if (local !== final) {
        writeFileSync(final + '.part', readFileSync(local))
        renameSync(final + '.part', final)
      }
      continue
    }
    const u = new URL(base.replace(/\/$/, '') + '/' + name + '--' + f.path)
    if (
      u.protocol !== 'https:' &&
      !(
        ['localhost', '127.0.0.1'].includes(u.hostname) &&
        u.protocol === 'http:'
      )
    )
      fail(
        'RELEASE_URL',
        'Use HTTPS or a loopback release server.',
        'Set WAYSTONE_RELEASE_URL.',
      )
    const res = await fetch(u, { signal: AbortSignal.timeout(60000) })
    if (!res.ok)
      fail(
        'RELEASE_UNAVAILABLE',
        'No published artifact at ' + u.pathname,
        'Set a mirror or use the full engine kit. Game builds work without weights.',
      )
    const bytes = Buffer.from(await res.arrayBuffer())
    if (bytes.length !== f.bytes || sha(bytes) !== f.sha256)
      fail(
        'HASH_MISMATCH',
        'Invalid release file ' + f.path,
        'Check your release mirror. No unverified weights were installed.',
      )
    writeFileSync(final + '.part', bytes)
    renameSync(final + '.part', final)
  }
  return {
    path: dir,
    release: registry.release,
    verified: verify(dir),
    source: 'download',
  }
}
async function action(op, opt = {}) {
  if (!commands.includes(op))
    fail('COMMAND', 'Unknown command.', 'Choose ' + commands.join(', '))
  if (op === 'doctor' || op === 'setup') {
    const setupResult = op === 'setup' ? setup() : {}
    return { ...setupResult, ...host(), model: await findModel(opt.model) }
  }
  if (op === 'list') {
    const { packs } = await import('./core/catalog.js')
    return packs.map(({ id, name, aliases, options }) => ({
      id,
      name,
      example: id === 'expedition' ? 'cave exploration' : aliases[0],
      settings: options,
    }))
  }
  if (op === 'specialist') return specialist(opt.name)
  if (
    ['build', 'play'].includes(op) &&
    (!opt.brief?.trim() || opt.brief.length > 1800)
  )
    fail(
      'BRIEF',
      'Supply a 1–1800 character game brief.',
      'Example node waystone.mjs build "3D endless runner with three levels"',
    )
  const slug =
    opt.project || (opt.brief ? 'game-' + sha(opt.brief).slice(0, 10) : '')
  const dir = location(slug)
  const fresh = !existsSync(join(dir, 'state.json'))
  if (fresh && !['build', 'play'].includes(op))
    fail('NOT_FOUND', 'No project ' + slug, 'Build it first.')
  if (fresh && existsSync(dir))
    fail(
      'EXISTS',
      'Project directory is already in use.',
      'Choose a fresh --project.',
    )
  if (!fresh) {
    for (const file of ['state.json', 'game.json', 'proof.json', 'index.html'])
      child(join(dir, file))
  }
  setup()
  if (
    op === 'review' &&
    opt.browser &&
    !['chrome', 'chromium', 'webkit'].includes(opt.browser)
  )
    fail(
      'BROWSER',
      'Unknown review browser.',
      'Use --browser chrome, chromium or webkit.',
    )
  const { workflow } = await import('./agent/flow.mjs')
  const result = await workflow(op, opt, {
    dir,
    slug,
    findModel,
    fail,
    sha,
    read,
    low: totalmem() < 8 * 2 ** 30 || process.env.WAYSTONE_LOW_MEMORY === '1',
  })
  if (op === 'play' || op === 'launch' || (opt.open && result.html)) {
    const [cmd, args] =
      process.platform === 'darwin'
        ? ['open', [result.html]]
        : process.platform === 'win32'
          ? ['rundll32.exe', ['url.dll,FileProtocolHandler', result.html]]
          : ['xdg-open', [result.html]]
    const launch = spawnSync(cmd, args, { timeout: 7000, stdio: 'ignore' })
    result.launched = launch.status === 0
    if (!result.launched)
      result.hint = 'Open the verified HTML file in a browser.'
  }
  return result
}
async function invoke(op, opt) {
  const start = performance.now()
  try {
    return {
      version,
      ok: true,
      op,
      result: await action(op, opt),
      ms: Math.round(performance.now() - start),
    }
  } catch (e) {
    return {
      version,
      ok: false,
      op,
      error: {
        code: e.code || 'BUILD',
        message: e.message,
        ...(e.report && { report: e.report }),
        hint:
          e.hint ||
          'Run doctor, check your brief against list, and retry or resume.',
      },
    }
  }
}
const send = (x) => process.stdout.write(JSON.stringify(x) + '\n')
if (process.argv[2] === 'mcp') {
  const input = createInterface({ input: process.stdin, crlfDelay: Infinity })
  const tools = commands.map((op) => ({
    name: 'waystone_' + op,
    description: {
      play: 'Create a new game and open it on this desktop.',
      build: 'Build a new game from a brief and export an offline HTML file.',
      resume: 'Resume work on a saved game after an interruption.',
      doctor: 'Discover local hardware and inference.',
      setup: 'Install locked dependencies.',
      list: 'List supported game genres.',
      verify:
        'Verify a saved game by solving every stage and checking its winning replay.',
      review:
        'Test the exported controls with phone taps. Save screenshots and a report at three screen sizes.',
      repair: 'Repair an unsolved stage while preserving requested settings.',
      export:
        'Rebuild the HTML of an existing project after edits or a change of art.',
      launch: 'Open an existing game on this desktop.',
      specialist: 'Fetch a checksum-pinned optional model.',
    }[op],
    inputSchema: {
      type: 'object',
      properties:
        op === 'specialist'
          ? { name: { type: 'string' } }
          : ['setup', 'doctor', 'list'].includes(op)
            ? {}
            : {
                project: { type: 'string' },
                ...(['build', 'play'].includes(op)
                  ? { brief: { type: 'string' } }
                  : {}),
                ...(['build', 'play', 'export'].includes(op)
                  ? { art: { type: 'string', enum: ['painted', 'compact'] } }
                  : {}),
                ...(op === 'review'
                  ? {
                      browser: {
                        type: 'string',
                        enum: ['chrome', 'chromium', 'webkit'],
                      },
                    }
                  : { model: { type: 'string' } }),
              },
      required:
        op === 'specialist'
          ? ['name']
          : ['play', 'build'].includes(op)
            ? ['brief']
            : ['setup', 'doctor', 'list'].includes(op)
              ? []
              : ['project'],
      additionalProperties: false,
    },
  }))
  for await (const line of input) {
    let m
    try {
      m = JSON.parse(line)
    } catch {
      send({
        jsonrpc: '2.0',
        id: null,
        error: { code: -32700, message: 'Invalid JSON' },
      })
      continue
    }
    if (m?.id === undefined) continue
    const reply = { jsonrpc: '2.0', id: m.id }
    if (m.method === 'initialize')
      reply.result = {
        protocolVersion: [
          '2024-11-05',
          '2025-03-26',
          '2025-06-18',
          '2025-11-25',
        ].includes(m.params?.protocolVersion)
          ? m.params.protocolVersion
          : '2025-11-25',
        capabilities: { tools: {} },
        serverInfo: { name: 'waystone', version: read('package.json').version },
      }
    else if (m.method === 'ping') reply.result = {}
    else if (m.method === 'tools/list') reply.result = { tools }
    else if (
      m.method === 'tools/call' &&
      tools.some((t) => t.name === m.params?.name)
    ) {
      const args = m.params.arguments || {}
      const tool = tools.find((t) => t.name === m.params.name)
      if (
        !Object.entries(args).every(
          ([k, v]) =>
            Object.hasOwn(tool.inputSchema.properties, k) &&
            typeof v === 'string' &&
            (!tool.inputSchema.properties[k].enum ||
              tool.inputSchema.properties[k].enum.includes(v)),
        ) ||
        tool.inputSchema.required.some((k) => !args[k])
      )
        reply.error = { code: -32602, message: 'Check tool arguments.' }
      else {
        const data = await invoke(m.params.name.slice(9), args)
        reply.result = {
          content: [{ type: 'text', text: JSON.stringify(data) }],
          structuredContent: data,
          isError: !data.ok,
        }
      }
    } else reply.error = { code: -32601, message: 'Unknown method or tool' }
    send(reply)
  }
} else {
  const [op = 'doctor', ...args] = process.argv.slice(2)
  const opts = {}
  for (let i = 0; i < args.length; i++) {
    const k = args[i]
    if (k === '--open' && !['verify', 'review'].includes(op)) opts.open = true
    else if (
      (['--project', '--model', '--brief', '--name'].includes(k) ||
        (k === '--browser' && op === 'review') ||
        (k === '--art' && ['build', 'play', 'export'].includes(op))) &&
      args[i + 1] &&
      !args[i + 1].startsWith('--')
    )
      opts[k.slice(2)] = args[++i]
    else if (!k.startsWith('--') && i === 0)
      opts[
        op === 'specialist'
          ? 'name'
          : ['build', 'play'].includes(op)
            ? 'brief'
            : 'project'
      ] = k
    else {
      send({
        ok: false,
        version,
        error: {
          code: 'ARGUMENT',
          message: 'Unknown argument ' + k,
          hint: 'See README.md',
        },
      })
      process.exit(1)
    }
  }
  const reply = await invoke(op, opts)
  send(reply)
  if (!reply.ok) process.exitCode = 1
}
