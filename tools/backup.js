// Online backup using SQLite's backup API. Refuse to overwrite a file or create an empty source.
import { DatabaseSync, backup } from 'node:sqlite'
import { existsSync, mkdirSync, chmodSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
const [, , input, output] = process.argv
if (
  !input ||
  !output ||
  !existsSync(input) ||
  existsSync(output) ||
  resolve(input) === resolve(output)
)
  throw Error('Provide an existing database and an unused destination path')
mkdirSync(dirname(output), { recursive: true, mode: 0o700 })
function verify(db) {
  const result = db.prepare('PRAGMA integrity_check').all()
  if (result.length !== 1 || result[0].integrity_check !== 'ok')
    throw Error('Database integrity check failed')
  for (const table of [
    'rooms',
    'scores',
    'saves',
    'members',
    'sessions',
    'blocks',
    'reports',
  ])
    db.prepare('SELECT * FROM ' + table + ' LIMIT 0').all()
}
const db = new DatabaseSync(input, { readOnly: true })
try {
  verify(db)
  await backup(db, output)
} finally {
  db.close()
}
chmodSync(output, 0o600)
const result = new DatabaseSync(output, { readOnly: true })
try {
  verify(result)
  console.log('Verified database copy', output)
} finally {
  result.close()
}
