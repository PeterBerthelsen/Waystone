import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { openBrowser } from './open.mjs'
import { restore } from '../../core/runtime.js'

const screens = [
  { width: 320, height: 568 },
  { width: 568, height: 320 },
  { width: 390, height: 844, reduced: true },
]

const check = (ok, message) => {
  if (!ok) throw Error(message)
}
const inspect = (page, cell) =>
  page.evaluate((i) => window.waystoneReview(i), cell)
const nextPaint = (page) =>
  page.evaluate(
    () =>
      new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(() => done())),
      ),
  )

// Never use locator.tap(), which scrolls a clipped control into view first.
export async function controls(page) {
  return page.evaluate(() => {
    const visible = [
      ...document.querySelectorAll('#stage button, #stick'),
    ].filter((b) => b.offsetHeight)
    return visible.map((b) => {
      const { left, top, right, bottom, width, height } =
        b.getBoundingClientRect()
      const x = Math.round(left + width / 2),
        y = Math.round(top + height / 2)
      const hit = document.elementFromPoint(x, y)
      const selector = b.id
        ? '#' + b.id
        : '[data-action="' + b.dataset.action + '"]'
      const issues = []
      if (
        left < -0.5 ||
        top < -0.5 ||
        right > innerWidth + 0.5 ||
        bottom > innerHeight + 0.5
      )
        issues.push('off screen')
      if (width < 43.9 || height < 43.9) issues.push('below 44px')
      if (!b.contains(hit))
        issues.push('covered by ' + (hit?.id || hit?.tagName || 'viewport'))
      if (b.scrollWidth > b.clientWidth + 2 && b.id !== 'stick')
        issues.push('text clipped')
      return { selector, x, y, width, height, issues }
    })
  })
}

export async function tapButton(page, selector) {
  const control = (await controls(page)).find((c) => c.selector === selector)
  check(control, 'Missing button ' + selector)
  check(!control.issues.length, selector + ' ' + control.issues.join(', '))
  await page.touchscreen.tap(control.x, control.y)
}

export async function tapCell(page, index) {
  const { target } = await inspect(page, index)
  check(target?.hit === index, 'Cell ' + index + ' maps to ' + target?.hit)
  const { x, y } = target
  const hit = await page.evaluate(
    ({ x, y }) => document.elementFromPoint(Math.round(x), Math.round(y))?.id,
    { x, y },
  )
  check(
    hit === 'surface',
    'Cell ' + index + ' is covered by ' + (hit || 'a panel'),
  )
  await page.touchscreen.tap(Math.round(x), Math.round(y))
}

async function decision(page, replay, row) {
  const id = replay.game.pack.split('@')[0]
  const count = ['match3', 'builder', 'sandbox', 'tactics'].includes(id) ? 2 : 1
  // Only the final steering state before a simulation step takes effect.
  // A press released on the same tick must not become a real phone tap.
  const route = replay.log.filter(([tick, k, c], i, log) => {
    if (k) return false
    if (!c.axis) return true
    const next = log[i + 1]
    return (
      Object.values(c.axis).some(Boolean) &&
      !(next?.[0] === tick && next[1] === k && next[2].axis)
    )
  })
  check(route.length, 'The replay has no player decision')
  const start = await inspect(page)
  for (const [tick, , command] of route.slice(0, count)) {
    const before = await inspect(page)
    let expected = command
    if (id === 'runner' || id === 'rhythm') {
      await page.waitForFunction(
        (t) => window.waystoneReview().tick >= t,
        Math.max(1, tick - 2),
      )
      if (id === 'runner') {
        expected = { cell: 1 }
        await tapButton(page, '#padA')
      } else await tapCell(page, 48 + 2 * command.action)
    } else if (command.axis) {
      // Use the game's touch alternative to the solver's keyboard direction.
      const { x, y } = command.axis
      if (!x && !y) {
        await tapButton(page, command.axis.a ? '#padA' : '#padB')
      } else {
        const aim = (n) => Math.max(0, Math.min(7, Math.round(n)))
        const cell =
          aim(before.actor.x + x * 3) + 8 * aim(before.actor.y + y * 3)
        expected = { cell }
        await tapCell(page, cell)
      }
    } else if (command.cell !== undefined) await tapCell(page, command.cell)
    else await tapButton(page, '[data-action="' + command.action + '"]')
    await page.waitForFunction(
      (n) => window.waystoneReview().inputs > n,
      before.inputs,
      { timeout: 2500 },
    )
    const observed = await inspect(page)
    check(
      expected.axis
        ? observed.last[2].axis?.[expected.axis.a ? 'a' : 'b']
        : JSON.stringify(observed.last[2]) === JSON.stringify(expected),
      'The game received a different input',
    )
    row.taps.push(observed.last)
    await nextPaint(page)
  }
  await page.waitForFunction(() => !window.waystoneReview().busy)
  if (id === 'runner')
    await page.waitForFunction(
      () => window.waystoneReview().actor.tokens > 0,
      undefined,
      { timeout: 4000 },
    )
  else if (id === 'race' || id === 'flight')
    await page.waitForFunction(
      () => window.waystoneReview().actor.gate > 0,
      undefined,
      { timeout: 4000 },
    )
  else if (start.actor && !['defense', 'rts'].includes(id))
    await page.waitForFunction(
      (p) => {
        const a = window.waystoneReview().actor
        return Math.hypot(a.x - p.x, a.y - p.y) >= 0.18
      },
      start.actor,
      { timeout: 2500 },
    )
  const after = await inspect(page)
  if (id === 'match3' || id === 'rhythm')
    check(after.score > 0, 'The opening did not score')
  row.after = after
  // Recreate the actual touch session, including neutral inputs and time
  // between taps. The saved solver route was only a guide to where to tap.
  const trace = await inspect(page, 'trace')
  row.trace = trace
  const observed = restore({ ...trace, game: replay.game })
  check(
    observed.log.length >= row.taps.length,
    'Missing input in the recorded game',
  )
}

export async function checkScreen(browser, url, screen, replay, out) {
  const { width, height, reduced = false } = screen
  const name = width + 'x' + height
  const row = { ...screen, taps: [], screenshots: [], issues: [] }
  const page = await browser.newPage({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    offline: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (err) => row.issues.push(err.message))
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()))
      row.issues.push('External request during offline play')
  })
  const shot = async (state) => {
    const file = name + '-' + state + '.jpg'
    await page.screenshot({ path: join(out, file), quality: 88 })
    row.screenshots.push(file)
  }
  const measure = async (stage) => {
    const list = await controls(page)
    row[stage] = list
    for (const c of list)
      for (const issue of c.issues)
        row.issues.push(stage + ' ' + c.selector + ' ' + issue)
  }
  try {
    await page.goto(url)
    await page.waitForFunction(
      () => typeof window.waystoneReview === 'function',
    )
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map((img) => img.decode()))
      await Promise.allSettled(
        document
          .getAnimations()
          .filter((a) => a.effect?.getTiming().iterations !== Infinity)
          .map((a) => a.finished),
      )
    })
    const start = await inspect(page)
    check(
      start.phase === 'ready' && start.reduced === reduced,
      'Incorrect opening state or motion preference',
    )
    await measure('opening')
    await shot('opening')
    await tapButton(page, '#play')
    await nextPaint(page)
    check((await inspect(page)).phase === 'play', 'Play did not start the game')
    await measure('play')
    await shot('play')
    await decision(page, replay, row)
    await shot('payoff')
    if (row.after.phase !== 'end') {
      await tapButton(page, '#reset')
      await nextPaint(page)
      const paused = await inspect(page)
      check(paused.phase === 'pause', 'Pause did not stop the game')
      await measure('pause')
      await tapButton(page, '#play')
      await nextPaint(page)
      const resumed = await inspect(page)
      check(
        resumed.phase === 'play' && resumed.inputs === paused.inputs,
        'Resume lost or repeated an input',
      )
      await tapButton(page, '#reset')
      await nextPaint(page)
    }
    const retry = (await controls(page)).some((c) => c.selector === '#retry')
    await tapButton(page, retry ? '#retry' : '#play')
    await nextPaint(page)
    const again = await inspect(page)
    check(
      again.phase === 'play' &&
        again.level === 0 &&
        !again.inputs &&
        !again.busy,
      'Retry did not restart stage one',
    )
    row.retried = true
  } catch (err) {
    row.issues.push(err.message.split('\n')[0])
    await shot('failure').catch(() => {})
  } finally {
    await page.close()
  }
  return row
}

export async function review({
  dir,
  slug,
  html,
  proof,
  browser: preferred,
  sha,
  fail,
}) {
  const { name, browser } = await openBrowser(preferred, fail)
  const temp = mkdtempSync(join(tmpdir(), 'waystone-play-'))
  const out = mkdtempSync(join(dir, 'review-'))
  const report = join(out, 'report.json')
  const trials = []
  try {
    // Open an isolated copy of the exact verified bytes. No project scripts,
    // accounts, saved games or profile data enter the temporary browser.
    const file = join(temp, 'index.html')
    writeFileSync(file, html, { flag: 'wx' })
    const url = pathToFileURL(file).href + '?review=1'
    for (const screen of screens)
      trials.push(
        await checkScreen(browser, url, screen, proof.replays[0], out),
      )
    writeFileSync(
      report,
      JSON.stringify(
        {
          version: 1,
          project: slug,
          browser: name,
          browserVersion: browser.version(),
          sha256: sha(html),
          firstPlay: proof.firstPlay,
          trials,
        },
        null,
        2,
      ) + '\n',
    )
  } finally {
    await browser.close()
    rmSync(temp, { force: true, recursive: true })
  }
  const problems = trials.filter((t) => t.issues.length)
  if (problems.length) {
    const t = problems[0]
    throw Object.assign(Error(t.width + '×' + t.height + ' ' + t.issues[0]), {
      code: 'REVIEW_FAILED',
      report,
      hint: 'Inspect the screenshots and input trace. Fix the first blocked move, export and review again.',
    })
  }
  return {
    project: slug,
    browser: name,
    passed: trials.length,
    report,
    checks: [
      'Play',
      'opening input',
      'replayed touch trace',
      'pause and resume or result',
      'retry',
      'reduced motion',
      'offline',
    ],
  }
}
