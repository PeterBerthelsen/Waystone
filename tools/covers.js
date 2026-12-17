// Render each cover from the released game itself with overlays hidden.
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { mkdirSync, writeFileSync } from 'node:fs'
import { packs } from '../core/catalog.js'
const b = await chromium.launch({ channel: 'chrome' })
const covers = {}
try {
  const p = await b.newPage({
    offline: true,
    viewport: { width: 480, height: 328 },
  })
  p.setDefaultTimeout(6500)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  for (const game of packs) {
    await p.goto(pathToFileURL('dist/gallery/' + game.id + '.html').href)
    await p.click('#play')
    await p.addStyleTag({
      content:
        '.overlay,.notice,.scorebar,.promptCard,.movePad,.shade,#banner,.packLegend{display:none!important}#stage{height:100vh!important;width:100vw!important}',
    })
    if (game.id === 'lines')
      for (const key of [
        'ArrowRight',
        'ArrowDown',
        'ArrowDown',
        'ArrowRight',
        'ArrowRight',
        'Enter',
        'ArrowRight',
        'Enter',
        'ArrowRight',
        'Enter',
      ])
        await p.keyboard.press(key)
    if (game.id === 'farm')
      for (let i = 0; i < 12; i++) {
        await p.keyboard.press('ArrowRight')
        await p.keyboard.press('Enter')
        if (i % 3) await p.keyboard.press('Enter')
      }
    if (game.id === 'builder')
      for (let i = 0; i < 5; i++) {
        await p.keyboard.press('ArrowRight')
        await p.keyboard.press('Enter')
        await p.keyboard.press('ArrowDown')
        await p.keyboard.press(i % 2 ? '2' : '3')
        await p.keyboard.press('Enter')
        await p.keyboard.press('1')
        await p.keyboard.press('ArrowUp')
      }
    if (game.id === 'factory')
      for (let i = 0; i < 7; i++) {
        await p.keyboard.press('ArrowRight')
        await p.keyboard.press('Enter')
        await p.keyboard.press('ArrowDown')
        await p.keyboard.press('Enter')
      }
    if (['defense', 'rts', 'moba'].includes(game.id)) {
      await p.mouse.click(235, 123)
      await p.mouse.click(268, 159)
      await p.keyboard.press('1')
      await p.waitForTimeout(2200)
    }
    await p.waitForTimeout(
      ['expedition', 'dungeon', 'flight', 'race'].includes(game.id) ? 550 : 90,
    )
    const isText = ['quiz', 'story', 'cards', 'party'].includes(game.id)
    const shot = await p.screenshot({
      type: 'jpeg',
      quality: 87,
      clip: { x: 0, y: isText ? 0 : 25, width: 480, height: 292 },
    })
    covers[game.id] = 'data:image/jpeg;base64,' + shot.toString('base64')
    if (errors.length) throw Error(game.id + errors.join(','))
  }
  writeFileSync('content/covers.json', JSON.stringify(covers))
  console.log('Rendered', Object.keys(covers).length, 'covers')
} finally {
  await b.close()
}
