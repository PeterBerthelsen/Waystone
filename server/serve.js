import { start } from './http.js'
const dir = process.argv[2]
if (!dir) throw Error('Provide a directory containing index.html and game.json')
const service = await start({
  dir,
  host: process.env.WAYSTONE_BIND || '127.0.0.1',
  port: Number(process.env.PORT || 4180),
  dbPath: process.env.WAYSTONE_DB || '.local/game.sqlite',
})
console.log('Waystone game server', service.url)
async function drain() {
  service.drain()
  const deadline = Date.now() + 30000
  while (service.status().playing && Date.now() < deadline)
    await new Promise((resolve) => setTimeout(resolve, 300))
  await service.close()
}
process.once('SIGTERM', drain)
process.once('SIGINT', () => {
  if (!service.status().draining) drain()
})
