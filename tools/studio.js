import { start } from '../server/http.js'
const service = await start({
  port: Number(process.env.PORT || 4177),
  dbPath: process.env.WAYSTONE_DB,
})
console.log('Waystone Studio  ' + service.url)
process.once('SIGTERM', () => service.close())
process.once('SIGINT', () => service.close())
