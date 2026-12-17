import { chromeOptions, actionTimeout } from './chrome.js'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
import { packs } from '../core/catalog.js'
import { manifest } from '../core/contract.js'
const browser = await chromium.launch(chromeOptions)
try {
  const files = JSON.parse(readFileSync('dist/gallery/catalog.json'))
  assert.deepEqual(
    files.map((v) => v.id),
    packs.map((p) => p.id),
  )
  const p = await browser.newPage({
    offline: true,
    viewport: { width: 1060, height: 750 },
  })
  const errors = []
  p.setDefaultTimeout(actionTimeout(6500))
  p.on('pageerror', (e) => errors.push(String(e)))
  p.on('request', (r) => {
    if (/^https?:/.test(r.url())) errors.push(r.url())
  })
  const url = (id) => pathToFileURL('dist/gallery/' + id + '.html').href
  await p.goto(url('index'))
  assert.equal(await p.locator('a').count(), files.length)
  await p.fill('input', 'Orchard Rush')
  assert.equal(await p.locator('a:visible').count(), 1)
  await p.fill('input', '')
  await p.click('#model')
  await p.waitForSelector('a[href="qwen-match3.html"]')
  await p.screenshot({ path: 'dist/gallery/qwen-preview.png' })
  await p.click('#tiny')
  await p.waitForSelector('a[href="compact-match3.html"]')
  await p.click('#stock')
  await p.waitForSelector('a[href="match3.html"]')
  await p.screenshot({ path: 'dist/gallery/preview.png' })
  for (const f of files.flatMap((x) => [
    x,
    { id: 'qwen-' + x.id, ...x.alt },
    { id: 'compact-' + x.id, ...x.compact },
  ])) {
    assert.equal(
      createHash('sha256')
        .update(readFileSync('dist/gallery/' + f.id + '.html'))
        .digest('hex'),
      f.sha256,
    )
    await p.goto(url(f.id))
    assert.deepEqual(
      manifest(await p.evaluate(() => window.design)),
      f.manifest,
    )
    await p.click('#play')
    await p.waitForSelector('.scorebar:visible')
    await p.waitForTimeout(120)
    assert.equal(
      await p
        .locator('#surface')
        .evaluate((e) => e.width > 300 && e.height > 200),
      true,
      f.id,
    )
    assert.deepEqual(errors, [], f.id + ' ' + errors.join(', '))
  }
  console.log(
    files.length * 3 +
      ' offline games verified with manifests, digests, title screen and gameplay.',
  )
} finally {
  await browser.close()
}
