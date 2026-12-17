import { chromeOptions, actionTimeout } from './chrome.js'
import { chromium } from 'playwright'
import { start } from '../server/http.js'
import { packs, template } from '../core/catalog.js'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { create } from '../core/runtime.js'
import { legal } from '../packs/table.js'
const out = process.env.SHOTS || 'dist/checks'
mkdirSync(out, { recursive: true })
const server = await start({ port: 0, dbPath: ':memory:' })
const browser = await chromium.launch(chromeOptions)
const errors = []
async function page(url = server.url) {
  const p = await browser.newPage({ viewport: { width: 1350, height: 850 } })
  p.setDefaultTimeout(actionTimeout(10000))
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message)
  })
  await p.goto(url)
  await p.waitForSelector('#play:not(:empty),.lobby:not([hidden])', {
    state: 'attached',
  })
  return p
}
async function snap(p, name) {
  await p.waitForTimeout(200)
  await p.screenshot({ path: out + '/' + name + '.png' })
}
try {
  const p = await page()
  await p.click('#booth')
  await p.waitForSelector('#clip option[value=Idle]', { state: 'attached' })
  await p.selectOption('#clip', 'Run')
  await snap(p, 'art')
  await p.click('#side')
  await snap(p, 'side')
  await p.click('[aria-label=Close]')
  await p.click('#library')
  await snap(p, 'library')
  await p.click('[data-pack="match3"]')
  await snap(p, 'match')
  await p.click('#play')
  const swap = legal(create(template('match3')).board)
  for (const pos of swap) {
    await p.keyboard.press('ArrowLeft')
    break
  }
  await p.keyboard.press('Home')
  const b = await p.locator('#surface').boundingBox()
  const d = Math.floor(
    Math.min(
      b.width * 0.938,
      b.height * 0.79,
      Math.max(b.height * 0.42, b.height - 89 - 92 - 12),
    ) / 8,
  )
  for (const pos of swap)
    await p.mouse.click(
      b.x + b.width * 0.5 - 4 * d + ((pos % 8) + 0.5) * d,
      b.y + (b.height - 3) * 0.5 - 4 * d + ((pos >> 3) + 0.5) * d,
    )
  await p.waitForFunction(() =>
    document.querySelector('.scorebar').textContent.includes('23 moves'),
  )
  await snap(p, 'matchplay')
  await p.click('#prefs')
  await p.click('#saveLocal')
  await p.click('[aria-label=Close]')
  await p.click('#reset')
  await p.click('#prefs')
  await p.click('#resume')
  await p.waitForFunction(() =>
    document.querySelector('.scorebar').textContent.includes('23 moves'),
  )
  await p.selectOption('#field-view', '3d')
  await p.click('#play')
  await snap(p, 'match3d')
  await p.selectOption('#genre', 'cards')
  await p.selectOption('#field-profile', 'room')
  await p.click('#make')
  await p.waitForFunction(() =>
    document.querySelector('h1').innerText.startsWith('Room '),
  )
  const code = (await p.locator('h1').innerText()).slice(5)
  const q = await page(server.url + '/play?room=' + code)
  await q.waitForSelector('.seatList:not([hidden])')
  await p.click('#play')
  await q.click('#play')
  await p.waitForSelector('#actions button:enabled')
  await q.waitForSelector('#actions button:disabled')
  await snap(p, 'cards')
  await p.locator('#actions button').first().click()
  await q.locator('#actions button:enabled').first().click()
  await p.waitForFunction(() =>
    document.querySelector('#text').textContent.includes('Trick 2'),
  )
  await q.close()
  for (const entry of packs) {
    await p.selectOption('#genre', entry.id)
    await p.click('#play')
    await p.waitForSelector('.scorebar:visible').catch((e) => {
      throw Error(entry.id + ' ' + errors.join(',') + ' ' + e.message)
    })
    await p.waitForTimeout(65)
    assert.ok(await p.isVisible('.scorebar'), entry.id)
    if (
      [
        'builder',
        'rpg',
        'race',
        'platform',
        'quiz',
        'story',
        'defense',
        'runner',
        'expedition',
      ].includes(entry.id)
    )
      await snap(p, entry.id)
    if (errors.length) throw Error(entry.id + ' ' + errors.join(','))
  }
  await p.selectOption('#genre', 'expedition')
  await p.selectOption('#field-view', '3d')
  await p.selectOption('#field-avatar', 'bramble')
  await p.click('#play')
  await snap(p, 'deer')
  await p.selectOption('#genre', 'story')
  await p.click('#toolbox')
  await p.fill('[aria-label=Narration]', 'The blue river divides.')
  await p.click('button:has-text("Branch to new scene")')
  await p.fill('[aria-label=Narration]', 'The river leads home.')
  await p.click('#commit')
  await p.click('#play')
  await p.waitForSelector('#actions button:nth-child(3)')
  await p.click('#actions button:nth-child(3)')
  await p.waitForFunction(
    () =>
      document.querySelector('#objective').textContent ===
      'The river leads home.',
  )
  await p.selectOption('#genre', 'quiz')
  await p.click('#toolbox')
  await p.fill(
    '[aria-label=Prompt]',
    'Identify the animal that builds a lodge.',
  )
  await p.click('#commit')
  await p.click('#source')
  assert.match(
    JSON.parse(await p.inputValue('#raw')).questions[0].prompt,
    /Identify/,
  )
  await p.click('#design')
  await p.selectOption('#genre', 'rogue')
  await p.click('#toolbox')
  await p.selectOption('#brush', { index: 2 })
  await p.click('#empty')
  await p.click('[aria-label="Tile 12"]')
  await p.click('[aria-label="Tile 13"]')
  await p.selectOption('#brush', { index: 3 })
  await p.click('[aria-label="Tile 42"]')
  await p.locator('#turntable').fill('5')
  await snap(p, 'scene')
  await p.click('#add')
  await p.click('#commit')
  await p.click('#source')
  assert.equal(JSON.parse(await p.inputValue('#raw')).rules.length, 1)
  assert.equal(JSON.parse(await p.inputValue('#raw')).layout[42], 3)
  await p.click('#design')
  const download = p.waitForEvent('download')
  await p.click('#export')
  const file = resolve(out, 'offline.html')
  await (await download).saveAs(file)
  const offline = await page(pathToFileURL(file).href)
  await offline.click('#play')
  await offline.waitForSelector('.scorebar:visible')
  await p.setViewportSize({ width: 390, height: 844 })
  await snap(p, 'small')
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth),
    390,
  )
  assert.deepEqual(errors, [])
  console.log(
    'All packs played in Studio, isolated client trick, saves, inspectors, both renderers and offline export passed',
  )
} finally {
  await browser.close()
  await server.close()
}
