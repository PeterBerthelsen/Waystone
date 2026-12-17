import { DatabaseSync } from 'node:sqlite'
import { promisify } from 'node:util'
import { scrypt, randomBytes, createHash, timingSafeEqual } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
const derive = promisify(scrypt)
const token = () => randomBytes(24).toString('base64url')
const digest = (s) => createHash('sha256').update(s).digest('hex')
const password = (p, salt) =>
  derive(p, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 })
export const reject = (why, status = 400) => {
  throw Object.assign(Error(why), { status })
}
export function accounts(path) {
  if (path !== ':memory:')
    mkdirSync(dirname(path), { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(path)
  db.exec(`PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS members(id TEXT PRIMARY KEY,name TEXT,login TEXT UNIQUE,salt TEXT,proof BLOB,external TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS recovery(owner TEXT PRIMARY KEY,proof TEXT UNIQUE);
 CREATE TABLE IF NOT EXISTS rewards(owner TEXT,event TEXT,pack TEXT,kind TEXT,at INTEGER,PRIMARY KEY(owner,event,kind));
 CREATE TABLE IF NOT EXISTS history(owner TEXT,slot TEXT,rev INTEGER,body TEXT,PRIMARY KEY(owner,slot,rev));
 CREATE TABLE IF NOT EXISTS preferences(owner TEXT PRIMARY KEY,quiet INTEGER);
 CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,id TEXT,until INTEGER);
 CREATE TABLE IF NOT EXISTS saves(owner TEXT,slot TEXT,rev INTEGER,body TEXT,PRIMARY KEY(owner,slot));
 CREATE TABLE IF NOT EXISTS scores(match TEXT,player TEXT,pack TEXT,pts INTEGER,won INTEGER,at INTEGER,PRIMARY KEY(match,player));
 CREATE TABLE IF NOT EXISTS rooms(code TEXT PRIMARY KEY,body TEXT);
 CREATE TABLE IF NOT EXISTS blocks(owner TEXT,other TEXT,PRIMARY KEY(owner,other));
 CREATE TABLE IF NOT EXISTS reports(owner TEXT,other TEXT,reason TEXT,at INTEGER);`)
  db.exec(`CREATE TRIGGER IF NOT EXISTS archive_save BEFORE UPDATE ON saves
 BEGIN
 INSERT OR IGNORE INTO history VALUES(OLD.owner,OLD.slot,OLD.rev,OLD.body);
 DELETE FROM history WHERE owner=OLD.owner AND slot=OLD.slot AND rev<=OLD.rev-3;
 END;`)
  const query = (q, ...a) => db.prepare(q).get(...a),
    run = (q, ...a) => db.prepare(q).run(...a)
  const session = (req) =>
    digest(
      (req.headers.cookie || '')
        .split('; ')
        .find((x) => x.startsWith('waystone='))
        ?.slice(9) || '',
    )
  const publicUser = (id) =>
    query(
      'SELECT id,name,login IS NULL AND external IS NULL AS guest FROM members WHERE id=?',
      id,
    )
  function identify(req) {
    const id = query(
      'SELECT id FROM sessions WHERE key=? AND until>?',
      session(req),
      Date.now(),
    )?.id
    return id && publicUser(id)
  }
  function issue(req, res, id) {
    const key = token()
    run(
      'DELETE FROM sessions WHERE key=? OR until<=?',
      session(req),
      Date.now(),
    )
    run(
      'INSERT INTO sessions VALUES(?,?,?)',
      digest(key),
      id,
      Date.now() + 86400000 * 7,
    )
    res.setHeader(
      'Set-Cookie',
      'waystone=' +
        key +
        '; HttpOnly; SameSite=Strict; Path=/; Max-Age=604800' +
        (process.env.WAYSTONE_ORIGIN?.startsWith('https://') ? '; Secure' : ''),
    )
    return publicUser(id)
  }
  const blocked = (id, other) =>
    !!query(
      'SELECT 1 FROM blocks WHERE (owner=? AND other=?) OR (owner=? AND other=?)',
      id,
      other,
      other,
      id,
    )
  let deriving = 0
  async function request(req, res, b) {
    const u = identify(req),
      op = b.op
    if (op === 'status')
      return { user: u || null, google: !!process.env.WAYSTONE_FIREBASE }
    if (op === 'logout') {
      run('DELETE FROM sessions WHERE key=?', session(req))
      return { ok: true }
    }
    if (op === 'guest' && u) return u
    if (op === 'guest') {
      const id = token()
      run(
        'INSERT INTO members (id,name) VALUES(?,?)',
        id,
        'Guest ' + id.slice(0, 4),
      )
      return issue(req, res, id)
    }
    if (op === 'redeem') {
      const key = digest(String(b.code))
      const row = query('SELECT owner FROM recovery WHERE proof=?', key)
      if (!row || u)
        reject('Sign out and enter a valid single-use recovery code.', 401)
      if (
        typeof b.password !== 'string' ||
        b.password.length < 12 ||
        b.password.length > 128
      )
        reject('Choose a 12–128 character password.')
      if (deriving >= 3) reject('Busy. Try again.', 429)
      const salt = token()
      let proof
      deriving++
      try {
        proof = await password(b.password, salt)
      } finally {
        deriving--
      }
      db.exec('BEGIN IMMEDIATE')
      try {
        if (!run('DELETE FROM recovery WHERE proof=?', key).changes)
          reject('Code already used.', 401)
        run('DELETE FROM sessions WHERE id=?', row.owner)
        run(
          'UPDATE members SET salt=?,proof=? WHERE id=?',
          salt,
          proof,
          row.owner,
        )
        db.exec('COMMIT')
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
      return issue(req, res, row.owner)
    }
    if (op === 'register' || op === 'login') {
      if (
        typeof b.name !== 'string' ||
        !/^[A-Za-z0-9_-]{3,24}$/.test(b.name) ||
        typeof b.password !== 'string' ||
        b.password.length < 12 ||
        b.password.length > 128
      )
        reject(
          'Use 3–24 letters, digits, _ or - and a 12–128 character password.',
        )
      if (deriving >= 3) reject('Sign-in busy. Retry shortly.', 429)
      const login = b.name.toLowerCase(),
        row = query('SELECT * FROM members WHERE login=?', login)
      const salt = row?.salt || token()
      deriving++
      let proof
      try {
        proof = await password(b.password, salt)
      } finally {
        deriving--
      }
      if (op === 'login') {
        if (!row || !timingSafeEqual(row.proof, proof))
          reject('Check your username and password.', 401)
        const latest = query('SELECT salt FROM members WHERE id=?', row.id)
        if (latest.salt !== row.salt) reject('Please sign in again.', 401)
        return issue(req, res, row.id)
      }
      if (row || query('SELECT id FROM members WHERE login=?', login))
        reject('Username in use. Your current save was preserved.', 409)
      if (u && !u.guest) reject('Sign out before making another account.')
      const id = u?.id || token()
      if (u) {
        if (
          !run(
            'UPDATE members SET login=?,name=?,salt=?,proof=? WHERE id=? AND login IS NULL AND external IS NULL',
            login,
            b.name,
            salt,
            proof,
            id,
          ).changes
        )
          reject('Account already upgraded', 409)
      } else
        run(
          'INSERT INTO members (id,name,login,salt,proof) VALUES(?,?,?,?,?)',
          id,
          b.name,
          login,
          salt,
          proof,
        )
      return issue(req, res, id)
    }
    if (op === 'google' && process.env.WAYSTONE_FIREBASE) {
      const { getAuth } = await import('firebase-admin/auth')
      const { initializeApp, getApps } = await import('firebase-admin/app')
      if (!getApps().length)
        initializeApp({
          projectId: JSON.parse(process.env.WAYSTONE_FIREBASE).projectId,
        })
      const claim = await getAuth()
        .verifyIdToken(b.token, true)
        .catch(() => null)
      if (!claim || claim.firebase.sign_in_provider !== 'google.com')
        reject('Invalid sign-in', 401)
      const existing = query(
        'SELECT id FROM members WHERE external=?',
        claim.uid,
      )
      if (existing && u?.guest)
        reject(
          'Already linked. Export the local save and sign out before switching accounts.',
          409,
        )
      const id = existing?.id || u?.id || token()
      if (!existing) {
        if (u && !u.guest) reject('Sign out before linking another profile')
        if (u) run('UPDATE members SET external=? WHERE id=?', claim.uid, id)
        else
          run(
            'INSERT INTO members (id,name,external) VALUES(?,?,?)',
            id,
            'Explorer ' + id.slice(0, 5),
            claim.uid,
          )
      }
      return issue(req, res, id)
    }
    if (!u) reject('Sign in first', 401)
    if (op === 'recovery') {
      const row = query(
        'SELECT * FROM members WHERE id=? AND login IS NOT NULL',
        u.id,
      )
      if (!row || typeof b.password !== 'string' || b.password.length > 128)
        reject('Use a registered username and current password.', 401)
      if (deriving >= 3) reject('Busy. Try again.', 429)
      deriving++
      let proof
      try {
        proof = await password(b.password, row.salt)
      } finally {
        deriving--
      }
      if (identify(req)?.id !== u.id || !timingSafeEqual(proof, row.proof))
        reject('Check your current password.', 401)
      const code = token()
      run('INSERT OR REPLACE INTO recovery VALUES(?,?)', u.id, digest(code))
      return { code }
    }
    if (op === 'progress') {
      return {
        quiet: !!query('SELECT quiet FROM preferences WHERE owner=?', u.id)
          ?.quiet,
        awards: db
          .prepare(
            'SELECT pack,kind,count(*) AS total FROM rewards WHERE owner=? GROUP BY pack,kind',
          )
          .all(u.id),
        blocked: db
          .prepare(
            'SELECT m.id,m.name FROM members m JOIN blocks b ON m.id=b.other WHERE owner=?',
          )
          .all(u.id),
      }
    }
    if (op === 'quiet' && typeof b.enabled === 'boolean') {
      run(
        'INSERT OR REPLACE INTO preferences VALUES(?,?)',
        u.id,
        Number(b.enabled),
      )
      return { ok: true }
    }
    if (op === 'unblock') {
      run('DELETE FROM blocks WHERE owner=? AND other=?', u.id, String(b.other))
      return { ok: true }
    }
    if (op === 'block' || op === 'report') {
      if (
        typeof b.other !== 'string' ||
        !publicUser(b.other) ||
        b.other === u.id
      )
        reject('Invalid player')
      if (op === 'block')
        run('INSERT OR IGNORE INTO blocks VALUES(?,?)', u.id, b.other)
      else
        run(
          'INSERT INTO reports VALUES(?,?,?,?)',
          u.id,
          b.other,
          String(b.reason).slice(0, 240),
          Date.now(),
        )
      return { ok: true }
    }
    if (op === 'rank')
      return db
        .prepare(
          'SELECT m.name, MAX(sc.pts) AS points, SUM(won) AS wins FROM scores sc JOIN members m ON sc.player=m.id WHERE pack=? GROUP BY sc.player ORDER BY wins DESC,points DESC LIMIT 10',
        )
        .all(String(b.pack))
    if (typeof b.slot !== 'string' || !/^[-a-zA-Z0-9_]{1,64}$/.test(b.slot))
      reject('Invalid save slot')
    const current = query(
      'SELECT rev,body FROM saves WHERE owner=? AND slot=?',
      u.id,
      b.slot,
    )
    if (op === 'history')
      return db
        .prepare(
          'SELECT rev FROM history WHERE owner=? AND slot=? ORDER BY rev DESC',
        )
        .all(u.id, b.slot)
    if (op === 'previous') {
      const old = query(
        'SELECT body,rev FROM history WHERE owner=? AND slot=? AND rev=?',
        u.id,
        b.slot,
        b.rev,
      )
      if (!old) reject('Revision unavailable', 404)
      return { body: JSON.parse(old.body), rev: old.rev, current: current?.rev }
    }
    if (op === 'read')
      return current
        ? { rev: current.rev, body: JSON.parse(current.body) }
        : { rev: 0 }
    if (op === 'save') {
      const body = JSON.stringify(b.body)
      if (!body || body.length > 180000) reject('Save too large')
      if (b.rev !== (current?.rev || 0))
        reject(
          'Save conflict. Download your copy or reload the newer save.',
          409,
        )
      if (
        !current &&
        query('SELECT count(*) AS n FROM saves WHERE owner=?', u.id).n >= 50
      )
        reject('Save slot limit reached')
      run(
        'INSERT INTO saves VALUES(?,?,?,?) ON CONFLICT(owner,slot) DO UPDATE SET rev=excluded.rev,body=excluded.body',
        u.id,
        b.slot,
        b.rev + 1,
        body,
      )
      return { rev: b.rev + 1 }
    }
    reject('Unknown account operation')
  }
  function reward(user, event, pack, kind) {
    return (
      run(
        'INSERT OR IGNORE INTO rewards VALUES(?,?,?,?,?)',
        user,
        event,
        pack,
        kind,
        Date.now(),
      ).changes > 0
    )
  }
  return {
    db,
    request,
    identify,
    blocked,
    run,
    reward,
    quiet: (user) =>
      !!query('SELECT quiet FROM preferences WHERE owner=?', user)?.quiet,
  }
}
