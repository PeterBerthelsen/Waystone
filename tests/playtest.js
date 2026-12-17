import { chromeOptions, actionTimeout } from './chrome.js'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { compileHTML } from '../tools/bundle.js'
import { template } from '../core/catalog.js'
import { arcadeGame } from '../core/campaign.js'
import { mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
const out = process.env.SHOTS || 'dist/checks'
mkdirSync(out, { recursive: true })
const browser = await chromium.launch(chromeOptions)
try {
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1060, height: 780 },
  })
  p.setDefaultTimeout(actionTimeout(6000))
  const errors = []
  p.on('pageerror', (error) => errors.push(error.message))
  async function open(g) {
    const file = out + '/test-' + g.pack.split('@')[0] + '.html'
    writeFileSync(file, await compileHTML(g))
    await p.goto(pathToFileURL(file).href)
    await p.waitForSelector('#play:visible')
  }
  async function shot(name) {
    await p.waitForTimeout(240)
    await p.screenshot({ path: out + '/' + name + '.png' })
  }
  for (const id of ['cards', 'party']) {
    await open(
      template(id, { profile: 'local', players: 2, settings: { rounds: 3 } }),
    )
    await p.click('#play')
    for (let n = 0; n < 6; n++) {
      if (await p.locator('#banner:visible').count()) {
        assert.equal(await p.innerText('#play'), 'Reveal')
        assert.equal(await p.locator('#actions button').count(), 0)
        assert.equal(await p.isVisible('#surface'), false)
        if (n === 1) await shot('pass')
        await p.click('#play')
      }
      await p.locator('#actions button').first().click()
      await p.waitForTimeout(65)
    }
    await p.waitForSelector('#banner:visible')
    assert.equal(await p.innerText('#play'), 'Play again')
  }
  await open(template('race', { profile: 'couch', players: 2, view: '3d' }))
  await p.click('#prefs')
  await p.check('#split')
  await p.keyboard.press('Escape')
  await p.click('#play')
  await p.keyboard.down('KeyW')
  await p.waitForTimeout(320)
  await p.keyboard.up('KeyW')
  await shot('couch')
  await open(arcadeGame('world'))
  await p.click('#play')
  await p.click('#actions button:first-child')
  await p.waitForSelector('#chart span')
  await p.waitForFunction(() =>
    document.querySelector('.scorebar').textContent.includes('1, 0'),
  )
  assert.match(await p.innerText('.scorebar'), /1, 0/)
  await shot('island')
  await open(arcadeGame('match3'))
  await p.click('#play')
  await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Enter')
  await p.click('#talents button')
  await p.waitForSelector('#talents button', { state: 'detached' })
  assert.match(await p.innerText('.scorebar'), /◆ [1-9]/)
  await shot('cascade')
  await p.setViewportSize({ width: 390, height: 844 })
  await open(arcadeGame('runner'))
  await shot('runner-start')
  await p.click('#play')
  await p.keyboard.press('KeyQ')
  await p.waitForSelector('#talents button', { state: 'detached' })
  await p.click('#prefs')
  await p.selectOption('#pace', '0.6')
  await p.check('#large')
  await p.keyboard.press('Escape')
  await p.click('#play')
  await shot('runner-live')
  assert.deepEqual(errors, [])
  console.log(
    'Two private games completed. Split cameras, island travel, powers and slow play passed.',
  )
} finally {
  await browser.close()
}
