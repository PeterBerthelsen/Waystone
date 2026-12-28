// Exercise the generated offline HTML through visible touch targets. The
// browser probe only reads state. No game commands run inside page.evaluate.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { record, restore } from '../core/runtime.js'
import { hash } from '../core/contract.js'
import { openBrowser } from '../agent/browser/open.mjs'
import { controls, tapCell, tapButton } from '../agent/browser/review.mjs'

const folder = resolve(process.env.SHOTS || 'dist/checks', 'phone')
mkdirSync(folder, { recursive: true })
const dir = mkdtempSync(join(folder, 'run-'))
const engine = process.argv[2] || 'chrome'
const { browser } = await openBrowser(engine, (code, message) => {
  throw Error(code + ' ' + message)
})
const failures = [],
  report = { browser: engine, version: browser.version(), runs: {} }

async function start(
  id,
  brief,
  { width = 320, height = 568, reduced = false, compact = false } = {},
) {
  const args = [
    'waystone.mjs',
    'build',
    brief,
    '--project',
    id,
    '--model',
    'off',
  ]
  if (compact) args.push('--art', 'compact')
  const build = JSON.parse(
    execFileSync(process.execPath, args, {
      env: { ...process.env, WAYSTONE_PROJECTS: dir },
      encoding: 'utf8',
    }),
  )
  const page = await browser.newPage({
    viewport: { width, height },
    offline: true,
    hasTouch: true,
    isMobile: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => failures.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) failures.push(r.url())
  })
  const info = (report.runs[id] = { shots: [], inputs: [] })
  const url = pathToFileURL(build.result.html).href + '?review=1'
  const replay = JSON.parse(readFileSync(join(dir, id, 'proof.json')))
    .replays[0]
  const state = () => page.evaluate(() => window.waystoneReview())
  const paint = () =>
    page.evaluate(
      () =>
        new Promise((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done())),
        ),
    )
  const settled = async () => {
    await page.waitForFunction(() => !window.waystoneReview().busy)
    await paint()
  }
  const phase = async (value) => {
    await page.waitForFunction(
      (p) => window.waystoneReview().phase === p,
      value,
    )
    await paint()
  }
  const shot = async (name) => {
    const file = id + '-' + name + '.png'
    await page.screenshot({ path: join(dir, file) })
    info.shots.push(file)
  }
  const button = async (selector) => {
    await tapButton(page, selector)
    await paint()
  }
  const cell = async (i) => {
    await tapCell(page, i)
    info.inputs.push(i)
  }
  const clear = async () => {
    for (const c of await controls(page))
      assert.deepEqual(c.issues, [], id + ' ' + c.selector + ' ' + c.issues)
  }
  const geometry = async () => {
    await paint()
    const misses = await page.evaluate(() =>
      Array.from({ length: 64 }, (_, i) => {
        const { x, y, hit } = window.waystoneReview(i).target
        return hit === i &&
          document.elementFromPoint(Math.round(x), Math.round(y))?.id ===
            'surface'
          ? -1
          : i
      }).filter((i) => i !== -1),
    )
    assert.deepEqual(misses, [], id + ' covered or misplaced cells')
  }
  await page.goto(url)
  await phase('ready')
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all([...document.images].map((img) => img.decode()))
    await Promise.allSettled(document.getAnimations().map((a) => a.finished))
  })
  await clear()
  await shot('opening')
  assert.equal((await state()).reduced, reduced)
  await button('#play')
  await phase('play')
  await clear()
  return {
    page,
    info,
    replay,
    state,
    settled,
    phase,
    paint,
    shot,
    button,
    cell,
    clear,
    geometry,
  }
}

const orchard =
  '2D orchard match-three called "Bramble Basket" with fruit, five colors, three stages, target 250, seed 41 and first skill'
async function cascade() {
  const {
    page,
    state,
    replay,
    button,
    cell,
    geometry,
    settled,
    shot,
    phase,
    info,
  } = await start('cascade', orchard)
  await geometry()
  const proof = record(replay.game)
  const [a, b] = replay.log.map(([, , c]) => c.cell)
  assert([a, b].every(Number.isInteger))
  let bad
  for (let i = 0; i < 63; i++) {
    if (i % 8 === 7) continue
    const probe = record(replay.game)
    probe.send(0, { cell: i })
    probe.send(0, { cell: i + 1 })
    if (probe.s.left === proof.s.left) {
      bad = i
      break
    }
  }
  await cell(bad)
  await cell(bad + 1)
  assert((await state()).busy)
  await cell(8)
  await settled()
  const returned = await state()
  assert.equal(returned.inputs, 2)
  assert.equal(returned.selected, -1)
  assert.equal(returned.left, proof.s.left)
  assert.equal(returned.score, 0)
  await shot('returned')
  await cell(a)
  await shot('selected')
  await cell(b)
  await cell(7)
  assert.equal((await state()).inputs, 4)
  assert((await state()).busy)
  await page.waitForSelector('#reward:visible')
  await shot('cascade')
  await settled()
  const scored = await state()
  proof.send(0, { cell: a })
  proof.send(0, { cell: b })
  assert.equal(scored.score, proof.s.scores[0])
  assert.equal(scored.left, proof.s.left)
  info.openingPoints = scored.score
  await shot('settled')
  await page.setViewportSize({ width: 568, height: 320 })
  await geometry()
  const [c, d] = replay.log.slice(2, 4).map(([, , m]) => m.cell)
  await cell(c)
  await cell(d)
  assert((await state()).busy)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.waitForFunction(() => window.waystoneReview().reduced)
  await settled()
  assert.equal(await page.locator('#reward').isVisible(), false)
  assert.equal(await page.locator('#burst i').count(), 0)
  assert.equal((await state()).left, scored.left - 1)
  await shot('reduced')
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.waitForFunction(() => !window.waystoneReview().reduced)
  await button('#reset')
  await button('#retry')
  await geometry()
  await cell(a)
  await cell(b)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await phase('pause')
  assert.equal((await state()).busy, false)
  assert.equal((await state()).score, scored.score)
  assert.equal(await page.locator('#reward').isVisible(), false)
  await button('#play')
  await phase('play')
  assert.equal((await state()).inputs, 2)
  await page.close()
}

async function inputOptions() {
  const { page, state, button, geometry, phase, settled, replay, shot, info } =
    await start('options', orchard)
  await button('#prefs')
  await phase('pause')
  const modal = page.locator('dialog[open]')
  assert.equal(
    await modal.locator('label:has(#contrast)').innerText(),
    'Numbered pieces',
  )
  assert.equal(await modal.locator('#overhead').isVisible(), false)
  await modal.locator('#contrast').check()
  await modal.locator('#motion').check()
  await modal.locator('#iso').check()
  await modal.locator('button[aria-label="Close"]').tap()
  await button('#play')
  assert((await state()).reduced)
  await geometry()
  const [from, to] = await page.evaluate(
    (pair) => pair.map((i) => window.waystoneReview(i).target),
    replay.log.slice(0, 2).map(([, , m]) => m.cell),
  )
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await page.mouse.up()
  await settled()
  const swapped = await state()
  assert.equal(swapped.inputs, 2)
  assert.equal(swapped.left, replay.game.settings.moves - 1)
  assert(swapped.score > 0)
  info.dragPoints = swapped.score
  await shot('dragged')
  await page.reload()
  await phase('ready')
  assert((await state()).reduced)
  await button('#play')
  await geometry()
  await page.locator('#actions [data-action="0"]').focus()
  await page.keyboard.press('Enter')
  await settled()
  const hint = await state()
  assert(hint.selected >= 0)
  assert.equal(hint.left, replay.game.settings.moves)
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'surface')
  await shot('hint')
  await page.keyboard.press('Enter')
  await settled()
  const confirmed = await state()
  assert.equal(confirmed.inputs, 2)
  assert.equal(confirmed.left, hint.left - 1)
  assert(confirmed.score > 0)
  info.hintPoints = confirmed.score
  await page.close()
}

async function winAndReload() {
  const brief = orchard.replace('target 250', 'target 100')
  const {
    page,
    cell,
    state,
    button,
    phase,
    replay,
    settled,
    shot,
    clear,
    info,
  } = await start('winning', brief, { width: 568, height: 320 })
  assert.equal(replay.log.length, 2)
  const win = async () => {
    for (const [, , m] of replay.log) await cell(m.cell)
  }
  await win()
  const won = await state()
  assert(won.busy && won.result)
  await page.reload()
  await phase('ready')
  assert.equal((await state()).level, 1)
  const stars = await page.locator('#stageCount').textContent()
  assert.match(stars, /^[1-3] \/ 9/)
  await button('#levelsButton')
  assert.equal(await page.locator('#levelList button:disabled').count(), 1)
  await page.locator('#levelList button').first().tap()
  await phase('ready')
  await button('#play')
  await win()
  await settled()
  await phase('end')
  await page.waitForTimeout(650)
  await clear()
  await shot('win')
  assert.equal(await page.locator('#stageCount').textContent(), stars)
  info.stars = stars
  await button('#retry')
  const again = await state()
  assert.equal(again.inputs, 0)
  assert.equal(again.level, 0)
  assert.equal(again.score, 0)
  assert.equal(again.left, replay.game.settings.moves)
  assert.equal(await page.locator('#burst i').count(), 0)
  await shot('retry')
  await page.close()
}

async function tour() {
  const brief =
    'A 3D roguelike called "The Lantern Key" with an owl, three linked rooms, a pine grove, a quarry and a watchtower. Seed 41, 3 foes, orchard and first skill.'
  const {
    page,
    state,
    cell,
    replay,
    settled,
    shot,
    button,
    geometry,
    clear,
    phase,
    info,
  } = await start('rooms', brief)
  await geometry()
  const route = record(replay.game)
  let revisited = false
  for (const [k, [seatTick, seat, m]] of replay.log.entries()) {
    const old = route.s.chamber
    assert.equal(seatTick, 0)
    assert(route.send(seat, m))
    await cell(m.cell)
    await settled()
    const actual = await state()
    assert.equal(actual.hero, route.s.hero, 'hero at move ' + k)
    assert.equal(actual.room, route.s.chamber, 'chamber at move ' + k)
    assert.equal(actual.hearts, route.s.hp[0])
    assert.equal(actual.key, route.s.inventory.key)
    if (k === 0) await shot('first-step')
    if (old !== actual.room) {
      await clear()
      await shot('room-' + (actual.room + 1))
      if (!revisited) {
        await button('[data-action="0"]')
        await settled()
        assert.equal((await state()).room, 0)
        assert((await state()).key)
        await cell(63)
        await settled()
        assert.equal((await state()).room, 1)
        assert.equal((await state()).score, actual.score)
        revisited = true
        await page.setViewportSize({ width: 568, height: 320 })
        await geometry()
      }
    }
  }
  assert(revisited)
  await phase('end')
  assert.equal((await state()).score, restore(replay).s.scores[0])
  assert.equal(hash(route.s), replay.checksum)
  info.provedMoves = replay.log.length
  info.rooms = route.s.visits
  await page.waitForTimeout(650)
  await clear()
  await shot('end')
  await button('#play')
  assert.equal((await state()).room, 0)
  assert.equal((await state()).inputs, 0)
  await page.close()
}

async function lens() {
  const { page, state, cell, button, geometry, shot, paint } = await start(
    'lens',
    'A 2D escape room with first skill, seed 41',
  )
  await button('[data-action="11"]')
  assert.equal((await state()).selected, 9)
  for (const [width, height] of [
    [320, 568],
    [568, 320],
  ]) {
    await page.setViewportSize({ width, height })
    await paint()
    assert.equal(await page.locator('.promptCard.question').count(), 0)
    assert.match(
      await page.locator('.scorebar').textContent(),
      /Row 2 · Column 2/,
    )
    await geometry()
    await shot('clue-' + width)
  }
  await cell(9)
  await paint()
  assert.equal((await state()).score, 1)
  assert.match(await page.locator('.scorebar').textContent(), /1 \/ 3 clues/)
  await page.close()
}

async function runner() {
  const { page, button, shot, state, phase, info, replay, clear } = await start(
    'runner',
    'A 3D endless runner called "Snowbound" with a raccoon, snow, 65 metres, three stages, first skill and seed 41',
  )
  const tick = replay.log[0][0]
  await page.waitForFunction((t) => window.waystoneReview().tick >= t, tick - 2)
  await button('#padA')
  await page.waitForFunction(() => window.waystoneReview().actor.tokens > 0)
  await shot('token')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await phase('pause')
  const paused = await state()
  await page.waitForTimeout(250)
  assert.equal((await state()).tick, paused.tick)
  await button('#play')
  await page.waitForFunction(
    (t) => window.waystoneReview().tick > t,
    paused.tick,
  )
  assert.equal((await state()).actor.tokens, 1)
  const before = (await state()).memory
  for (let i = 0; i < 12; i++) {
    await button('#reset')
    await button('#retry')
    await phase('play')
    assert.equal((await state()).inputs, 0)
    assert.equal((await state()).actor.tokens, 0)
  }
  const after = (await state()).memory
  assert.deepEqual(after, before)
  info.memory = { before, after }
  await page.waitForFunction(
    () => window.waystoneReview().phase === 'end',
    undefined,
    { timeout: 30000 },
  )
  await page.waitForTimeout(600)
  const lost = await state()
  assert.equal(lost.hearts, 0)
  assert.equal(lost.inputs, 0)
  assert.equal(await page.locator('#play').innerText(), 'Retry level')
  await clear()
  await shot('loss')
  info.loss = { tick: lost.tick, metres: lost.score }
  await button('#play')
  await phase('play')
  assert((await state()).hearts > 0)
  assert.equal((await state()).level, 0)
  await page.close()
}

try {
  for (const task of [
    inputOptions,
    cascade,
    winAndReload,
    tour,
    lens,
    runner,
  ]) {
    await task()
    console.log(engine, task.name, 'passed')
  }
  assert.deepEqual(failures, [])
  console.log('Evidence', dir)
} finally {
  for (const tab of browser.contexts().flatMap((c) => c.pages()))
    await tab.screenshot({ path: join(dir, 'failure.png') }).catch(() => {})
  writeFileSync(
    join(dir, 'report.json'),
    JSON.stringify({ ...report, failures }, null, 2) + '\n',
  )
  await browser.close()
}
