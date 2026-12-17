import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const out = resolve(process.env.W || '../../dist/atlas-checks')
mkdirSync(out, { recursive: true })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 820 },
    offline: true,
  })
  const errors = []
  page.setDefaultTimeout(15000)
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log('PAGE ERROR', e.message.slice(0, 280))
  })
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning')
      console.log(m.text().slice(0, 180))
  })
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.goto(new URL('./release/index.html', import.meta.url).href)
  await page.locator('#loading').waitFor({ state: 'hidden' })
  const snap = async (name) => {
    await page.waitForTimeout(450)
    await page.screenshot({ path: out + '/' + name + '.png' })
  }
  await snap('atlas')
  await page.click('#party')
  await snap('roster')
  await page.locator('#crew button').nth(3).click()
  await page.click('#next')
  await snap('snow')
  await page.click('#journalOpen')
  assert.equal(await page.locator('#list .item').count(), 37)
  await page.fill('#find', 'runner')
  await page.locator('#list .item').first().click()
  const game = page.frameLocator('iframe')
  await game.getByText('Play', { exact: true }).first().click()
  await snap('race')
  await page.click('#back')
  await page.click('#journalOpen')
  await page.fill('#find', 'Roguelike')
  await page.locator('#list .item').first().click()
  await game.getByText('Play', { exact: true }).first().click()
  const steps = JSON.parse(
    readFileSync(new URL('./release/proofs/rogue.json', import.meta.url)),
  )[0].replay.log
  await page.waitForTimeout(500)
  await page.keyboard.press('ArrowDown')
  let prev = 0
  for (const [, seat, cmd] of steps) {
    const key = {
      1: 'ArrowRight',
      '-1': 'ArrowLeft',
      8: 'ArrowDown',
      '-8': 'ArrowUp',
    }[cmd.cell - prev]
    await page.keyboard.press(key)
    await page.keyboard.press('Enter')
    await page.waitForTimeout(105)
    prev = cmd.cell
  }
  await game
    .getByText(/Next up/)
    .first()
    .waitFor()
  await page.click('#back')
  const reward = await page.innerText('#balance')
  assert(+reward > 0)
  await page.reload()
  await page.locator('#loading').waitFor({ state: 'hidden' })
  assert.equal(await page.innerText('#balance'), reward)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#prev')
  await snap('handheld')
  await page.click('#help')
  await page.fill('#seed', '490')
  await page.click('#roll')
  await page.keyboard.down('ArrowUp')
  await page.waitForTimeout(550)
  await page.keyboard.up('ArrowUp')
  await snap('regenerated')
  assert.deepEqual(errors, [])
  console.log(
    '37 entries. Browser replay, reward persistence, seed change and mobile layout checked.',
  )
} finally {
  await browser.close()
}
