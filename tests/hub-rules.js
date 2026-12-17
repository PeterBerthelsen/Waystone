// Uses only a local emulator and a synthetic project namespace.
import { readFileSync } from 'node:fs'
import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from '@firebase/rules-unit-testing'
import {
  setDoc,
  getDoc,
  doc,
  serverTimestamp,
  Timestamp,
  setLogLevel,
} from 'firebase/firestore'
const rules = readFileSync(process.argv[2], 'utf8')
const env = await initializeTestEnvironment({
  projectId: 'demo-waystone',
  firestore: {
    host: '127.0.0.1',
    port: Number(process.env.EMULATOR_PORT || 8190),
    rules,
  },
})
setLogLevel('silent')
try {
  await env.clearFirestore()
  const email = 'parent@example.org'
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'members', email), {
      active: true,
      role: 'adult',
      features: { gameHub: true },
    })
    await setDoc(doc(db, 'guestSessions', 'visitor'), {
      active: true,
      role: 'guest',
      features: { gameHub: true },
      expiresAt: Timestamp.fromMillis(Date.now() + 600000),
      passCode: 'DIRECT',
    })
  })
  const member = env
    .authenticatedContext('adult', {
      email,
      email_verified: true,
      firebase: { sign_in_provider: 'google.com' },
    })
    .firestore()
  const guest = env
    .authenticatedContext('visitor', {
      firebase: { sign_in_provider: 'anonymous' },
    })
    .firestore()
  const denied = env.unauthenticatedContext().firestore()
  const room = {
    code: 'LAB9',
    gameId: 'waystone-lines',
    mode: 'vs',
    hostId: email,
    hostName: 'Test',
    status: 'waiting',
    maxPlayers: 2,
    players: { [email]: { seat: 0 } },
    state: { rev: 0 },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
  await assertSucceeds(setDoc(doc(member, 'gameRooms/LAB9'), room))
  await assertSucceeds(getDoc(doc(guest, 'gameRooms/LAB9')))
  await assertFails(getDoc(doc(denied, 'gameRooms/LAB9')))
  const signal = {
    actorId: 'guest_visitor',
    name: 'Tester',
    seat: 1,
    seq: 1,
    payload: { dist: 1.2 },
    updatedAt: serverTimestamp(),
  }
  await assertSucceeds(
    setDoc(doc(guest, 'gameRooms/LAB9/signals/guest_visitor'), signal),
  )
  await assertFails(
    setDoc(doc(guest, 'gameRooms/LAB9/signals/' + email), signal),
  )
  const key = 'gameSaves/guest_visitor/games/waystone-lines'
  const save = {
    actorId: 'guest_visitor',
    gameId: 'waystone-lines',
    payload: '{}',
    updatedAt: serverTimestamp(),
  }
  await assertSucceeds(setDoc(doc(guest, key), save))
  await assertFails(getDoc(doc(member, key)))
  await assertFails(
    setDoc(doc(guest, key), { ...save, payload: 'x'.repeat(24001) }),
  )
  const score = {
    gameId: 'waystone-lines',
    dateKey: '2026-12-15',
    playerEmail: email,
    playerName: 'Test',
    playerPhoto: '',
    won: true,
    attempts: 1,
    score: 1,
    durationSec: 30,
    gridEmoji: '',
    createdAt: serverTimestamp(),
  }
  const scoreId = 'gameScores/waystone-lines_2026-12-15_' + email
  await assertSucceeds(setDoc(doc(member, scoreId), score))
  await assertFails(setDoc(doc(guest, scoreId), score))
  console.log(
    'Emulated Hub permissions passed · member, guest, denied, signals, private saves and score isolation',
  )
} finally {
  await env.cleanup()
}
