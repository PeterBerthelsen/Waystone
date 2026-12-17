import { chromeOptions, actionTimeout } from './chrome.js'
import { chromium } from 'playwright'
import { start } from '../server/http.js'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const shots = process.env.SHOTS || 'dist/checks'
mkdirSync(shots, { recursive: true })
const server = await start({ port: 0, dbPath: ':memory:' })
const b = await chromium.launch(chromeOptions)
try {
  const p = await b.newPage({ viewport: { width: 1250, height: 850 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(String(e)))
  p.setDefaultTimeout(actionTimeout(8000))
  await p.goto(server.url)
  await p.click('#booth')
  for (const [id, clip] of [
    ['courier', 'Fly'],
    ['moon_gate', 'Open'],
    ['gull', 'Turn'],
  ]) {
    await p.selectOption('#modelId', id)
    await p.waitForSelector('#clip option[value="' + clip + '"]', {
      state: 'attached',
    })
    await p.selectOption('#clip', clip)
    await p.waitForTimeout(320)
    await p
      .locator('dialog canvas')
      .screenshot({ path: shots + '/' + id + '.png' })
  }
  const download = p.waitForEvent('download')
  await p.click('#strip')
  await (await download).saveAs(shots + '/walk.png')
  for (const id of ['flight', 'race', 'dungeon']) {
    await p.goto(pathToFileURL('dist/gallery/' + id + '.html').href)
    await p.click('#play')
    await p.waitForTimeout(670)
    const game = await p.evaluate(() => window.design)
    assert.equal(game.view, '3d')
    await p.screenshot({ path: shots + '/3d-' + id + '.png' })
  }
  assert.deepEqual(errors, [])
  console.log('Workshop models, rig clips, 2D atlas and 3D player pages passed')
} finally {
  await b.close()
  await server.close()
}
