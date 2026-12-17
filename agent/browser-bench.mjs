// Run from the development checkout against exported projects in a separate clone.
import { chromium } from 'playwright'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { resolve, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const root = resolve(process.argv[2] || 'projects')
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
  for (const suite of process.argv.slice(3)) {
    const cases =
      suite === 'acceptance'
        ? ['']
        : JSON.parse(readFileSync(join(root, suite, 'bench.json'))).map(
            (x) => x.id,
          )
    for (const id of cases) {
      const folder = join(root, suite, id)
      const design = JSON.parse(readFileSync(join(folder, 'game.json')))
      const t = performance.now()
      await page.goto(pathToFileURL(join(folder, 'index.html')).href)
      await page.getByText('Play', { exact: true }).first().click()
      await page.locator('#surface').waitFor()
      const playMs = Math.round(performance.now() - t)
      await page.keyboard.press('ArrowUp')
      await page.waitForTimeout(design.view === '3d' ? 410 : 100)
      assert.equal(await page.title(), design.title)
      const row = {
        suite,
        pack: design.pack,
        view: design.view,
        playMs,
        errors: errors.splice(0),
      }
      console.log(suite, id, playMs, row.errors)
      rows.push(row)
    }
  }
  mkdirSync('agent/results', { recursive: true })
  writeFileSync(
    'agent/results/browser.json',
    JSON.stringify(rows, null, 2) + '\n',
  )
  assert.equal(rows.flatMap((r) => r.errors).length, 0)
} finally {
  await browser.close()
}
