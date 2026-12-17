// Opt in to a real local inference test. Uses only a synthetic request and example blueprint.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(process.env.STUDIO || 'http://127.0.0.1:4177/')
  await page.waitForSelector('#play:not(:empty)')
  await page.fill(
    '#prompt',
    'A hard autumn sprint called Leaf Race. A red panda with a gold scarf. Exactly six sections, including a gap. Give the runner double jump.',
  )
  async function generate() {
    const r = page.waitForResponse((r) => r.url().endsWith('/generate'), {
      timeout: 300000,
    })
    await page.click('#generate')
    const response = await r
    const game = await response.json()
    console.log(game)
    assert.ok(response.ok(), game.error)
    await page.waitForSelector('#generate:enabled')
    await page.click('#source')
    assert.deepEqual(JSON.parse(await page.inputValue('#raw')), game)
    await page.click('#design')
    return game
  }
  const game = await generate()
  assert.equal(game.course.length, 6)
  assert.equal(game.mode, 'sprint')
  assert.equal(game.hero, 'panda')
  assert.equal(game.ability, 'spring')
  await page.check('#edit')
  await page.fill(
    '#prompt',
    'Change only the scarf to violet. Keep everything else exactly the same.',
  )
  const edit = await generate()
  assert.deepEqual(edit, { ...game, scarf: 'violet' })
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
