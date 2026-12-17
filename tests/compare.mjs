import { chromium } from 'playwright'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { readFileSync, existsSync, statSync } from 'node:fs'
import assert from 'node:assert/strict'
import { resolve, sep, extname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createHash } from 'node:crypto'
const root = resolve(process.argv[2] || 'dist/comparison')
const server = createServer((req, res) => {
  const file = resolve(
    root,
    req.url.replace(/^\/Waystone\//, '') || 'index.html',
  )
  if (
    !file.startsWith(root + sep) ||
    !existsSync(file) ||
    !statSync(file).isFile()
  ) {
    res.writeHead(404)
    res.end()
    return
  }
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'application/javascript; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.jpg': 'image/jpeg',
    '.woff2': 'font/woff2',
    '.json': 'application/json',
  }
  res.setHeader(
    'Content-Type',
    types[extname(file)] || 'application/octet-stream',
  )
  res.end(readFileSync(file))
})
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-unsafe-swiftshader'],
})
try {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const site = 'http://127.0.0.1:' + server.address().port + '/Waystone/'
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    permissions: ['clipboard-read', 'clipboard-write'],
  })
  const errors = []
  page.setDefaultTimeout(7000)
  // Pointer coordinates must account for the embedded canvas scaling.
  async function clickInside(panel, target) {
    const box = await panel.locator('iframe').boundingBox()
    const { x, y } = await target.evaluate((el) => {
      const r = el.getBoundingClientRect()
      return {
        x: (r.x + r.width / 2) / innerWidth,
        y: (r.y + r.height / 2) / innerHeight,
      }
    })
    await page.mouse.click(box.x + box.width * x, box.y + box.height * y)
  }
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (r.url().startsWith('http') && !r.url().startsWith(site))
      errors.push(r.url())
  })
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.url())
  })
  await page.goto(site)
  for (const id of ['runner', 'match3', 'race']) {
    await page.click('[data-game=' + id + ']')
    const meta = JSON.parse(readFileSync(root + '/records/' + id + '.json'))
    assert.equal(await page.innerText('#brief'), meta.prompt)
    await page.click('#copyBrief')
    assert.equal(
      await page.evaluate(() => navigator.clipboard.readText()),
      meta.prompt,
    )
    await page.click('#about')
    for (const [link, side] of [
      ['#source', 'direct'],
      ['#export', 'waystone'],
    ]) {
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.click(link),
      ])
      assert.equal(
        createHash('sha256')
          .update(readFileSync(await file.path()))
          .digest('hex'),
        meta.sha256[side],
      )
    }
    await page.keyboard.press('Escape')
    const panels = page.locator('article')
    const direct = panels.first().frameLocator('iframe')
    const engine = panels.last().frameLocator('iframe')
    await panels.first().locator('.poster').click()
    await direct.locator('body').waitFor({ state: 'attached' })
    if (id === 'runner') {
      await page.waitForTimeout(220)
      await page.keyboard.press('ArrowLeft')
      await page.frames()[1].waitForFunction(() => playerLane === 0)
    }
    if (id === 'match3') {
      await page.waitForTimeout(450)
      await clickInside(panels.first(), direct.locator('.cell').nth(27))
      await direct.locator('.cell.selected').waitFor()
    }
    if (id === 'race') {
      await page.waitForTimeout(250)
      await page.keyboard.down('ArrowUp')
      await page
        .frames()[1]
        .waitForFunction(() => player.speed > 0, null, { timeout: 12000 })
      await page.keyboard.up('ArrowUp')
    }
    await panels.last().locator('.poster').click()
    await engine.locator('#surface').waitFor()
    await page.waitForTimeout(420)
    assert.equal(await engine.locator('#play').isVisible(), false)
    if (id === 'runner') {
      await page.keyboard.press('Escape')
      await engine.locator('#play').waitFor()
      await clickInside(panels.last(), engine.locator('#play'))
      await engine.locator('#play').waitFor({ state: 'hidden' })
    }
    await panels.last().locator('.expand').click()
    assert.equal(await page.locator('.big').count(), 1)
    await page.keyboard.press('Escape')
    await page.locator('.big').waitFor({ state: 'detached' })
    await panels.first().locator('.reset').click()
    await direct.locator('canvas, .cell').first().waitFor({ state: 'attached' })
    await panels.first().locator('.stop').click()
    assert.equal(await page.locator('iframe').count(), 1)
    console.log(id, 'passed')
  }
  await page.click('#get')
  await page.click('#copyCommand')
  assert(
    (await page.evaluate(() => navigator.clipboard.readText())).includes(
      'node waystone.mjs play',
    ),
  )
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.context().setOffline(true)
  await page.goto(pathToFileURL(root + '/index.html').href + '#match3')
  assert.equal(
    await page.locator('[aria-pressed="true"]').textContent(),
    'Match three',
  )
  assert(
    await page.evaluate(
      () => document.documentElement.scrollWidth === innerWidth,
    ),
  )
  await page.locator('.expand').last().click()
  await page.frameLocator('iframe').locator('#surface').waitFor()
  await page.locator('.big .stop').click()
  await page.click('#get')
  if (await page.locator('#fetchKit[download]').count()) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#fetchKit'),
    ])
    assert.equal(
      statSync(await file.path()).size,
      statSync(root + '/Waystone.zip').size,
    )
  }
  assert.deepEqual(errors, [])
  console.log(
    'Offline mobile view, source downloads, clipboard, relative URLs and panel controls passed.',
  )
} finally {
  await browser.close()
  server.close()
}
