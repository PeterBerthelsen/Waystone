import { chromeOptions, actionTimeout } from './chrome.js'
import { chromium } from 'playwright'
import { start } from '../server/http.js'
import { readFileSync, mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const shots = process.env.SHOTS || 'dist/checks'
mkdirSync(shots, { recursive: true })
const app = await start({ port: 0, dbPath: ':memory:' })
const b = await chromium.launch(chromeOptions)
const problems = []
try {
  const p = await b.newPage({ viewport: { width: 1390, height: 920 } })
  p.on('pageerror', (e) => problems.push(e.message))
  p.setDefaultTimeout(actionTimeout(9000))
  const shot = async (name) => {
    await p.waitForTimeout(180)
    await p.screenshot({ path: shots + '/' + name + '.png' })
  }
  const pack = async (id) => {
    await p.selectOption('#genre', id)
    await p.waitForSelector('#play:not(:empty)')
  }
  await p.goto(app.url)
  await p.click('#library')
  await p.check('#editions')
  assert.equal(await p.locator('.files button').count(), 37)
  await shot('editions')
  await p.click('[data-pack=match3]')
  await p.click('#levels')
  await p.click('#track button:nth-child(2)')
  await p.fill('#stageTitle', 'The second harvest')
  await p.click('#verifyRun')
  await p.waitForFunction(() =>
    document.querySelector('#verified').textContent.includes('3 · Clear'),
  )
  await shot('chapterEditor')
  await p.click('#tryLevel')
  await p.waitForFunction(() =>
    document.querySelector('#stageName').textContent.includes('second harvest'),
  )
  await p.click('#play')
  await p.click('#toolbox')
  const dl = p.waitForEvent('download')
  await p.click('#report')
  const file = shots + '/diagnostic.json'
  await (await dl).saveAs(file)
  await p.click('dialog button[aria-label=Close]')
  await p.setInputFiles('#import', file)
  await p.waitForFunction(
    () => document.querySelector('h1').innerText === 'Paused',
  )
  await p.setInputFiles('#import', {
    name: 'new.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"format":99}'),
  })
  assert.equal(
    await p.locator('dialog textarea').inputValue(),
    JSON.stringify({ format: 99 }, null, 2),
  )
  await p.click('dialog button[aria-label=Close]')
  await p.setInputFiles('#import', 'content/showcase/lanterns.json')
  await p.waitForFunction(
    () => document.querySelector('h1').innerText === 'The Six Lanterns',
  )
  await p.click('#toolbox')
  assert.equal(await p.locator('.roomEntry').count(), 6)
  await p.click('.roomEntry:nth-child(3) button')
  await p.selectOption('#brush', { index: 2 })
  await p.click('#empty')
  await p.click('[aria-label="Tile 10"]')
  await p.click('#keepRoom')
  await p.click('#commit')
  await p.click('#source')
  assert.equal(JSON.parse(await p.inputValue('#raw')).rooms[2].layout[10], 2)
  for (const id of [
    'quiz',
    'story',
    'runner',
    'race',
    'cards',
    'farm',
    'platform',
    'expedition',
  ]) {
    await p.goto(pathToFileURL('dist/gallery/' + id + '.html').href)
    await p.click('#play')
    await shot('new-' + id)
  }
  await p.goto(app.url)
  await pack('quiz')
  await p.click('#levels')
  await p.click('#solution')
  await p.waitForFunction(() =>
    document.querySelector('.scorebar').textContent.includes('Replay'),
  )
  await p.waitForSelector('#banner:visible')
  assert.match(await p.innerText('h1'), /correct/)
  await p.goto(pathToFileURL('dist/gallery/quiz.html').href)
  async function level(j) {
    await p.click('#play')
    const trace = JSON.parse(readFileSync('dist/campaigns/quiz.json'))[j]
    for (const [, , c] of trace.log) {
      await p.locator('#actions button').nth(c.action).click()
      await p.waitForTimeout(42)
    }
    await p.waitForSelector('#banner:visible')
  }
  await level(0)
  assert.equal(await p.innerText('#play'), 'Next level')
  await p.reload()
  assert.match(await p.innerText('#stageName'), /^2/)
  await level(1)
  await level(2)
  assert.match(await p.innerText('#mission'), /Campaign complete/)
  await shot('complete')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.goto(pathToFileURL('dist/gallery/qwen-story.html').href)
  await shot('portrait')
  await p.click('#play')
  await shot('reading')
  for (const button of await p.locator('#actions button').all()) {
    const box = await button.boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= 390)
  }
  assert.deepEqual(problems, [])
  console.log(
    'Campaign editor, linked rooms, portable debug report, progression, finale and mobile controls passed',
  )
} finally {
  await b.close()
  await app.close()
}
