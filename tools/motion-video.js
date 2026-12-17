// Capture the actual two rigs in the offline viewer. Each shot samples a known phase.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
const fps = 30,
  rows = JSON.parse(readFileSync('content/motion/study.json')).slice(0, 7)
const b = await chromium.launch({ channel: 'chrome' })
const file = process.argv[2] || 'dist/motion/comparison.mp4'
const enc = spawn(
  'ffmpeg',
  [
    '-v',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-framerate',
    String(fps),
    '-i',
    '-',
    '-an',
    '-vcodec',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-crf',
    '17',
    '-movflags',
    '+faststart',
    file,
  ],
  { stdio: ['pipe', 'inherit', 'inherit'] },
)
const done = once(enc, 'close')
try {
  const p = await b.newPage({
    offline: true,
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  })
  await p.goto(pathToFileURL('dist/motion/index.html').href)
  await p.waitForFunction(
    () =>
      document.querySelector('motion-lab').shadowRoot.getElementById('left')
        .textContent.length,
  )
  await p.evaluate(async () => {
    const root = document.querySelector('motion-lab').shadowRoot,
      css = document.createElement('style')
    css.textContent =
      'main{padding:22px 0 0}header select,header button,.line,.controls,#time,#editor,#hint{display:none!important}header{padding-bottom:13px}header span{font-size:17px}.stage canvas{height:516px}#brief{margin:14px 0;font-size:18px}.side b{font-size:21px}.side span{font-size:16px}.keys{font-size:16px;margin:0}.keys strong{font-size:16px}.transport{padding:14px 22px}#shot{color:#63eac2;font-size:20px}'
    root.append(css)
    const label = document.createElement('b')
    label.id = 'shot'
    root.querySelector('header').append(label)
    await document.fonts.ready
    window.seekFrame = async (action, phase, yaw) => {
      if (action) {
        root.querySelectorAll('.tabs button')[action.index].click()
        label.textContent = action.name + '   /   ' + action.rate + '×'
        root.querySelector('[data-angle="' + yaw + '"]').click()
      }
      const el = root.querySelector('#time')
      el.value = phase
      el.dispatchEvent(new Event('input'))
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      )
    }
  })
  for (const [index, loops, rate, yaw] of [
    [3, 2, 0.75, '-.64'],
    [1, 2, 0.85, '1.57'],
    [2, 3, 0.75, '1.57'],
    [4, 2, 0.65, '-.64'],
    [5, 1, 0.8, '-.64'],
    [6, 1, 0.8, '-.64'],
    [0, 1, 1, '-.64'],
  ]) {
    const row = rows[index],
      frames = Math.round((fps * row.duration * loops) / rate)
    for (let i = 0; i < frames; i++) {
      await p.evaluate(
        (args) => window.seekFrame(...args),
        [
          i === 0 ? { index, name: row.action, rate } : null,
          Math.round((((i * loops) / frames) % 1) * 1000),
          yaw,
        ],
      )
      const buffer = await p.screenshot({ type: 'jpeg', quality: 95 })
      if (!enc.stdin.write(buffer)) await once(enc.stdin, 'drain')
    }
    console.log(row.action, frames)
  }
} finally {
  enc.stdin.end()
  await b.close()
  if ((await done)[0] !== 0) throw Error('Video export failed.')
}
