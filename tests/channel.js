import { chromeOptions, actionTimeout } from './chrome.js'
import { channel } from '../tools/channel.js'
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from 'node:http'
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const dir = mkdtempSync(join(tmpdir(), 'waystone channel '))
const server = createServer((req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (!/^(sw\.js|index\.html|release\.json|[a-f0-9]{64}\.html)$/.test(file)) {
    res.writeHead(404)
    res.end()
    return
  }
  res.setHeader(
    'Content-Type',
    file.endsWith('.js')
      ? 'text/javascript'
      : file.endsWith('.json')
        ? 'application/json'
        : 'text/html',
  )
  res.end(readFileSync(join(dir, file)))
})
await new Promise((ok) => server.listen(0, '127.0.0.1', ok))
const b = await chromium.launch(chromeOptions)
try {
  const p = await b.newPage()
  p.setDefaultTimeout(actionTimeout(8500))
  const a = await channel('stage', 'content/showcase/quiz.json', dir)
  const second = await channel('stage', 'content/showcase/story.json', dir)
  await channel('promote', a.id, dir)
  await p.goto('http://127.0.0.1:' + server.address().port + '/')
  const f = p.frameLocator('iframe')
  const expectTitle = async (title) => {
    await f.getByRole('heading', { name: title, exact: true }).waitFor()
  }
  await expectTitle(a.title)
  await channel('promote', second.id, dir)
  await expectTitle(a.title)
  const file = join(dir, second.id + '.html'),
    data = readFileSync(file)
  writeFileSync(file, data.subarray(0, 400))
  await p.reload()
  await expectTitle(a.title)
  await assert.rejects(channel('promote', second.id, dir), /mismatch/)
  writeFileSync(file, data)
  await p.reload()
  await expectTitle(second.title)
  await p.context().setOffline(true)
  await p.reload()
  await expectTitle(second.title)
  await p.context().setOffline(false)
  await channel('rollback', null, dir)
  await p.reload()
  await expectTitle(a.title)
  console.log(
    'Promotion, running version isolation, corrupt download, offline restart and rollback passed',
  )
} finally {
  await b.close()
  server.close()
  rmSync(dir, { recursive: true, force: true })
}
