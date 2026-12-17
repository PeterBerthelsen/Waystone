import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
const out = process.argv[3] || 'dist/checks'
mkdirSync(out, { recursive: true })
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1366, height: 820 },
  })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  await page.goto(pathToFileURL(process.argv[2]).href)
  await page.getByText('Play', { exact: true }).first().click()
  await page.waitForTimeout(660)
  await page.screenshot({ path: out + '/trail.png' })
  await page.keyboard.press('Space')
  await page.waitForTimeout(180)
  await page.screenshot({ path: out + '/leap.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.waitForTimeout(250)
  await page.screenshot({ path: out + '/phone.png' })
  console.log(await page.title(), errors)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
