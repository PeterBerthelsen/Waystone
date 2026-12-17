import { chromium } from 'playwright'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const root = new URL('./release/', import.meta.url)
const games = JSON.parse(readFileSync(new URL('games.json', root)))
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const rows = []
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1120, height: 820 },
  })
  page.setDefaultTimeout(9000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.goto(new URL('index.html', root).href)
  await page.locator('#loading').waitFor({ state: 'hidden' })
  for (const [i, g] of games.entries()) {
    const t = Date.now()
    await page.click('#journalOpen')
    await page.locator('#list .item').nth(i).click()
    const frame = page.frameLocator('iframe')
    await frame.getByText('Play', { exact: true }).first().click()
    await frame.locator('#surface').waitFor()
    await page.waitForTimeout(g.design.view === '3d' ? 480 : 130)
    assert.equal(await page.innerText('#playing'), g.design.title)
    await page.keyboard.press('ArrowUp')
    await page.waitForTimeout(90)
    await page.click('#back')
    const row = {
      id: g.id,
      view: g.design.view,
      ms: Date.now() - t,
      errors: errors.splice(0),
    }
    console.log(row)
    rows.push(row)
  }
  writeFileSync(
    new URL('browser.json', root),
    JSON.stringify(rows, null, 2) + '\n',
  )
  assert.equal(rows.length, 37)
  assert.equal(rows.flatMap((r) => r.errors).length, 0)
} finally {
  await browser.close()
}
