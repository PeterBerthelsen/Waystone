import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const out = process.env.SHOTS || 'dist/checks'
mkdirSync(out, { recursive: true })
try {
  const page = await browser.newPage({ viewport: { width: 1400, height: 870 } })
  page.setDefaultTimeout(15000)
  const errors = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') console.error(m.text().slice(0, 300))
  })
  async function snap(name) {
    await page.waitForTimeout(550)
    await page.screenshot({ path: out + '/' + name + '.png' })
  }
  await page.goto(process.env.STUDIO || 'http://127.0.0.1:4177/')
  await page.waitForSelector('#play:not(:empty),output:not([hidden])')
  await snap('studio')
  assert.equal(await page.locator('h1').innerText(), 'Suncrest Run')
  await page.click('#play')
  await page.keyboard.down('w')
  await page.waitForFunction(() =>
    document.querySelector('#progress').textContent.includes('1 /'),
  )
  await page.keyboard.up('w')
  await snap('trail')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('h1').innerText(), 'Paused')
  await page.click('[data-hero="hare"]')
  await page.selectOption('#world', 'frost')
  await snap('winter')
  await page.click('#source')
  const g = JSON.parse(await page.inputValue('#raw'))
  assert.equal(g.hero, 'hare')
  assert.equal(g.world, 'frost')
  await page.click('#design')
  await page.click('#undo')
  assert.equal(await page.inputValue('#world'), 'meadow')
  await page.selectOption('#mode', 'survive')
  await page.click('#play')
  await snap('arena')
  await page.click('#reset')
  const download = page.waitForEvent('download')
  await page.click('#export')
  const file = resolve(out, 'export.html')
  await (await download).saveAs(file)
  await page.goto(pathToFileURL(file).href)
  await page.waitForSelector('#play:not(:empty)')
  await page.click('#play')
  await page.waitForFunction(() =>
    document.querySelector('#progress').textContent.includes('Wave 1'),
  )
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(process.env.STUDIO || 'http://127.0.0.1:4177/')
  await page.waitForSelector('#play:not(:empty)')
  await snap('mobile')
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth),
    390,
  )
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  mobile.on('pageerror', (e) => errors.push(e.message))
  await mobile.goto(pathToFileURL(file).href)
  await mobile.tap('#play:not(:empty)')
  await mobile.waitForSelector('#stick')
  await mobile.tap('#jump')
  await mobile.tap('#dash')
  await mobile.tap('#reset')
  assert.equal(await mobile.locator('h1').innerText(), 'Paused')
  assert.deepEqual(errors, [])
  console.log(
    'Preview, movement, editing, undo, arena, offline export and mobile checks passed.',
  )
} finally {
  await browser.close()
}
