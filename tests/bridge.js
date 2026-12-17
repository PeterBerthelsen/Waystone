import { chromeOptions, actionTimeout } from './chrome.js'
// Isolated same-origin browser harness. No cloud credentials or real accounts.
import { createServer } from 'node:http'
import { readFileSync, readdirSync } from 'node:fs'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const folder = 'dist/hub/src/components/games/'
const slug = readdirSync(folder).find((n) => n.startsWith('waystone-lines-'))
const rules = await import('../' + folder + slug + '/rules.js')
const gameHTML = readFileSync('dist/hub/public/games/' + slug + '/index.html')
const server = createServer((req, res) => {
  res.setHeader('Content-Type', 'text/html')
  res.end(
    req.url === '/game'
      ? gameHTML
      : '<!doctype html><title>Test parent</title><iframe width="1100" height="720" src="/game"></iframe>',
  )
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const browser = await chromium.launch(chromeOptions)
try {
  const clients = [],
    errors = [],
    state = rules.newState(),
    ready = [false, false],
    nonces = []
  function broadcast() {
    return Promise.all(
      clients.map((page, i) =>
        page.evaluate(
          (msg) =>
            document
              .querySelector('iframe')
              .contentWindow.postMessage(msg, location.origin),
          {
            channel: 'waystone-v2',
            nonce: nonces[i],
            op: 'state',
            room: {
              code: 'TEST',
              seat: i,
              phase: state.result
                ? 'end'
                : ready.every(Boolean)
                  ? 'playing'
                  : 'lobby',
              seats: ready.map((r, j) => ({
                name: 'Tester ' + j,
                online: true,
                ready: r,
              })),
              state: ready.every(Boolean) ? state : null,
            },
          },
        ),
      ),
    )
  }
  for (let i = 0; i < 2; i++) {
    const p = await browser.newPage()
    p.on('pageerror', (e) => errors.push(e.message))
    p.setDefaultTimeout(actionTimeout(8000))
    clients.push(p)
    await p.exposeFunction('fromChild', async (b) => {
      try {
        assert.equal(b.content, rules.content)
        if (b.op === 'hello') nonces[i] = b.nonce
        else if (nonces[i] !== b.nonce) throw Error('Mismatched nonce')
        if (b.op === 'ready') ready[i] = true
        if (b.op === 'move') assert.ok(rules.apply(state, i, b.c, b.rev))
        await broadcast()
      } catch (e) {
        errors.push(e.message)
      }
    })
    await p.goto('http://127.0.0.1:' + server.address().port)
    await p.evaluate(() =>
      addEventListener('message', (e) => {
        if (
          e.source === document.querySelector('iframe').contentWindow &&
          e.origin === location.origin
        )
          window.fromChild(e.data)
      }),
    )
    const f = p.frameLocator('iframe')
    await f.locator('#play').click()
    await f.locator('.seatList:visible').waitFor()
    await f.getByRole('button', { name: 'Ready', exact: true }).click()
    await p.waitForFunction(
      () =>
        document.querySelector('iframe').contentDocument.querySelector('#play')
          .hidden ||
        document
          .querySelector('iframe')
          .contentDocument.querySelector('#banner').hidden,
    )
  }
  for (const p of clients)
    await p.frameLocator('iframe').locator('.scorebar:visible').waitFor()
  for (let j = 0; j < 7; j++) {
    const p = clients[j % 2]
    // Start each cursor at zero and use keyboard navigation.
    if (j < 2) {
      await p.keyboard.press('ArrowRight')
      if (j === 1) await p.keyboard.press('ArrowDown')
    } else await p.keyboard.press('ArrowRight')
    await p.keyboard.press('Enter')
    for (let n = 0; n < 100 && state.seq < j + 1 && !errors.length; n++)
      await p.waitForTimeout(20)
    assert.deepEqual(errors, [])
    assert.equal(state.seq, j + 1)
    await p.waitForTimeout(65)
  }
  assert.equal(state.winner, 0)
  for (const p of clients)
    await p.frameLocator('iframe').locator('#banner:visible').waitFor()
  console.log(
    'Hub bridge passed with two isolated iframe clients and the generated shared rules.',
  )
} finally {
  await browser.close()
  server.close()
}
