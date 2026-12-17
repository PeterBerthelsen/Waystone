import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { pathToFileURL } from 'node:url'
import { resolve, sep } from 'node:path'

const folder = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2]) + sep)
  : new URL('./demo/', import.meta.url)
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1180, height: 800 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push('Unexpected network request')
  })
  await page.goto(new URL('index.html', folder).href)
  const { proofs } = JSON.parse(readFileSync(new URL('tests.json', folder)))
  for (const [index, proof] of proofs.entries()) {
    await page
      .getByText(index ? 'Next level' : 'Play', { exact: true })
      .first()
      .click({ timeout: 8000 })
    await page.waitForTimeout(800)
    if (await page.getByText('Play', { exact: true }).first().isVisible())
      await page.getByText('Play', { exact: true }).first().click()
    await page.keyboard.press('ArrowDown')
    let prev = 0
    for (const [, seat, c] of proof.scenarios[0].replay.log) {
      const key = {
        1: 'ArrowRight',
        '-1': 'ArrowLeft',
        8: 'ArrowDown',
        '-8': 'ArrowUp',
      }[c.cell - prev]
      await page.keyboard.press(key)
      await page.keyboard.press('Enter')
      await page.waitForTimeout(125)
      prev = c.cell
    }
    await page.waitForTimeout(600)
    console.log((await page.locator('body').innerText()).slice(0, 550))
    await page
      .getByText(index === proofs.length - 1 ? /Campaign complete/ : /Next up/)
      .first()
      .waitFor({ state: 'visible', timeout: 4500 })
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
