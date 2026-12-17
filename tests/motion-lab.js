import { chromeOptions, actionTimeout } from './chrome.js'
import { start } from '../server/http.js'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync, readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { NodeIO } from '@gltf-transform/core'
const app = await start({ port: 0, dbPath: ':memory:' })
const browser = await chromium.launch(chromeOptions)
const out = process.env.SHOTS || 'dist/checks'
mkdirSync(out, { recursive: true })
try {
  const errors = []
  const p = await browser.newPage({
    viewport: { width: 1220, height: 878 },
    reducedMotion: 'reduce',
  })
  p.setDefaultTimeout(actionTimeout(9000))
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await p.goto(pathToFileURL('dist/motion/index.html').href)
  await p.locator('#left').filter({ hasText: 'below floor' }).waitFor()
  assert.equal(await p.innerText('#toggle'), 'Play')
  await p.click('#feedback')
  assert.equal(await p.innerText('#rawLabel'), 'Qwen retry')
  assert.match(await p.innerText('#left'), /12.7 cm/)
  await p.click('#feedback')
  await p.locator('#time').fill('465')
  await p.waitForTimeout(190)
  await p.screenshot({ path: out + '/motion-lab.png' })
  for (const actor of ['fox', 'panda', 'hare']) {
    await p.selectOption('#actor', actor)
    for (const action of [
      'Walk',
      'Bow',
      'Idle',
      'Run',
      'React',
      'Wave',
      'Jump',
    ]) {
      await p.locator('.tabs button', { hasText: action }).click()
      await p.locator('#time').fill('420')
      await p.waitForTimeout(65)
      if (actor === 'fox' && action === 'Wave')
        await p.screenshot({ path: out + '/wave.png' })
      assert.equal(await p.innerText('#right'), 'No floor penetration')
    }
  }
  await p.setViewportSize({ width: 390, height: 844 })
  await p.selectOption('#trial', '1')
  await p.click('summary')
  await p.locator('#time').fill('500')
  await p.click('#addBeat')
  await p.locator('[aria-label=Gaze]').fill('25')
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  )
  await p.screenshot({ path: out + '/motion-phone.png', fullPage: true })
  await p.setViewportSize({ width: 1400, height: 990 })
  await p.goto(app.url)
  await p.waitForSelector('#play:not(:empty)')
  await p.setInputFiles('#import', 'dist/copper-skies/game.json')
  await p.waitForFunction(
    () => document.querySelector('h1').textContent === 'Copper Skies',
  )
  await p.click('#motionLab')
  await p
    .locator('#motionDialog #left')
    .filter({ hasText: 'below floor' })
    .waitFor()
  if (process.env.LIVE_MOTION) {
    await p.fill(
      '#motionDialog #prompt',
      'The fox springs 0.42 m into the air, looks left in midair and lands with its arms wide.',
    )
    await p.click('#compare')
    await p.waitForSelector('#compare:enabled', { timeout: 260000 })
    console.log('Live comparison', await p.innerText('#motionDialog #note'))
    assert.equal(await p.innerText('#motionDialog #note'), 'Both takes ready.')
  }
  await p.locator('#motionDialog [aria-label=Energy]').fill('0.77')
  await p.screenshot({ path: out + '/motion-studio.png' })
  const event = p.waitForEvent('download')
  await p.click('#glb')
  const file = await (await event).path()
  const doc = await new NodeIO().readBinary(Uint8Array.from(readFileSync(file)))
  assert.equal(doc.getRoot().listAnimations().length, 4)
  await p.click('#motionDialog #apply')
  await p.click('#source')
  const updated = JSON.parse(await p.inputValue('#raw'))
  assert.equal(updated.motion.Jump.energy, 0.77)
  await p.click('#play')
  await p.keyboard.press('Space')
  await p.waitForTimeout(160)
  await p.screenshot({ path: out + '/motion-game.png' })
  assert.deepEqual(errors, [])
  console.log(
    'Motion study, all characters, phone controls, JSON edits, GLB download and Studio preview passed',
  )
} finally {
  await browser.close()
  await app.close()
}
