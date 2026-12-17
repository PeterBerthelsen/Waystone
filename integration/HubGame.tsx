'use client'
import React, { useEffect, useRef, useState } from 'react'
import {
  doc,
  runTransaction,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore'
import { useAuth } from '@/context/AuthContext'
import { db } from '@/lib/firebase'
import { getTodayDateKey, type GameRoom } from '@/lib/types'
import { MultiplayerRoomBar } from '@/components/games/MultiplayerRoomBar'
import { sendRoomSignal, subscribeRoomSignals } from '@/lib/multiplayer'
import { newState, apply, content, seats, slug, ghost } from './rules'

const channel = 'waystone-v2'
export function HubGame({
  initialJoinCode,
}: {
  initialJoinCode?: string | null
}) {
  const { actorId, member } = useAuth()
  const [room, setRoom] = useState<GameRoom | null>(null)
  const [nonce, setNonce] = useState('')
  const [warning, warn] = useState('')
  const frame = useRef<HTMLIFrameElement>(null)
  const last = useRef(0),
    start = useRef(Date.now()),
    scored = useRef('')
  const key = room?.code
  const seat = room?.players?.[actorId]?.seat
  useEffect(() => {
    if (!member || !actorId || !key || seat === undefined || !room) return
    const current = room
    const user = member
    const post = (data: Record<string, unknown>) =>
      frame.current?.contentWindow?.postMessage(
        { channel, nonce, ...data },
        location.origin,
      )
    async function receive(e: MessageEvent) {
      if (
        e.origin !== location.origin ||
        e.source !== frame.current?.contentWindow ||
        e.data?.channel !== channel ||
        e.data?.content !== content
      )
        return
      const b = e.data
      if (b.op === 'hello') {
        if (typeof b.nonce === 'string') {
          setNonce(b.nonce)
          warn('')
        }
        return
      }
      if (b.nonce !== nonce || !nonce) return
      try {
        if (b.op === 'leave') {
          setNonce('')
          setRoom(null)
          return
        }
        if (
          b.op === 'position' &&
          ghost &&
          typeof b.dist === 'number' &&
          typeof b.y === 'number' &&
          Date.now() - last.current >= 125
        ) {
          last.current = Date.now()
          await sendRoomSignal(
            current.code,
            actorId,
            user.displayName,
            seat!,
            Date.now(),
            { dist: b.dist, y: b.y, hp: b.hp, done: !!b.done, content },
          )
          return
        }
        if (
          b.op !== 'move' &&
          b.op !== 'ready' &&
          !(b.op === 'finish' && ghost)
        )
          return
        await runTransaction(db, async (tx) => {
          const ref = doc(db, 'gameRooms', current.code),
            snap = await tx.get(ref)
          if (!snap.exists()) throw Error('Room closed')
          const r = snap.data() as GameRoom,
            shared = r.state
          if (
            r.gameId !== slug ||
            shared.content !== content ||
            r.players[actorId]?.seat !== seat
          )
            throw Error('Wrong room version or player')
          const ready = { ...(shared.ready as Record<string, boolean>) }
          let state = shared.snapshot
            ? JSON.parse(String(shared.snapshot))
            : null
          let status = r.status
          if (b.op === 'ready') {
            if (status === 'finished')
              throw Error('Create a new room to rematch')
            ready[String(seat)] = true
            if (Object.keys(ready).length === seats && !state) {
              state = newState()
              status = 'playing'
            }
          } else {
            if (status !== 'playing' || !state) throw Error('Match unavailable')
            if (ghost && b.op === 'finish') {
              state.winner = seat
              state.result = 'Runner ' + (seat! + 1) + ' finishes'
            } else if (ghost || !apply(state, seat!, b.c, b.rev))
              throw Error('Turn changed. Check the board.')
            if (state.result) status = 'finished'
          }
          tx.update(ref, {
            state: { content, ready, snapshot: JSON.stringify(state) },
            status,
            updatedAt: serverTimestamp(),
          })
        })
      } catch (e) {
        post({ error: e instanceof Error ? e.message : 'Room unavailable' })
      }
    }
    window.addEventListener('message', receive)
    return () => window.removeEventListener('message', receive)
  }, [actorId, member, room, seat, key, nonce])
  useEffect(() => {
    if (
      !nonce ||
      !room ||
      seat === undefined ||
      !member ||
      room.gameId !== slug
    )
      return
    const { state, players, code } = room
    if (state.content !== content) {
      warn('Game version mismatch')
      return
    }
    const game = JSON.parse(String(state.snapshot || 'null'))
    const list = Object.values(players)
      .sort((a, b) => a.seat - b.seat)
      .map((p) => ({
        name: p.name,
        ready: !!(state.ready as Record<string, boolean>)?.[String(p.seat)],
        online: true,
      }))
    const phase =
      room.status === 'finished' ? 'end' : game ? 'playing' : 'lobby'
    frame.current?.contentWindow?.postMessage(
      {
        channel,
        nonce,
        op: 'state',
        room: { code, seat, state: game, phase, seats: list },
      },
      location.origin,
    )
    if (!game) start.current = Date.now()
    if (phase === 'end' && game && scored.current !== code) {
      scored.current = code
      const dateKey = getTodayDateKey()
      const score = {
        gameId: slug,
        dateKey,
        playerEmail: actorId,
        playerName: member.displayName,
        playerPhoto: member.photoURL || '',
        won: game.winner === seat,
        attempts: 1,
        score: Math.round(game.scores[seat] || 0),
        durationSec: Math.min(
          86400,
          Math.floor((Date.now() - start.current) / 1000),
        ),
        gridEmoji: '',
        createdAt: serverTimestamp(),
      }
      const payload = JSON.stringify({
        content,
        code,
        result: game.result,
        score: score.score,
      })
      void Promise.all([
        setDoc(
          doc(db, 'gameScores', slug + '_' + dateKey + '_' + actorId),
          score,
        ),
        setDoc(doc(db, 'gameSaves', actorId, 'games', slug), {
          gameId: slug,
          actorId,
          payload,
          updatedAt: serverTimestamp(),
        }),
      ]).catch(() => warn('Game ended. Result could not be saved.'))
    }
  }, [nonce, room, seat, actorId, member])
  useEffect(() => {
    if (!key || !ghost || !nonce) return
    return subscribeRoomSignals(key, (data) => {
      const positions = Object.values(data)
        .filter((a) => a.payload.content === content && a.seat !== seat)
        .map((a) => ({
          seat: a.seat,
          dist: a.payload.dist,
          y: a.payload.y,
          hp: a.payload.hp,
        }))
      frame.current?.contentWindow?.postMessage(
        { channel, nonce, op: 'ghost', positions },
        location.origin,
      )
    })
  }, [key, nonce, seat])
  if (!member || !actorId) return null
  return (
    <div>
      <MultiplayerRoomBar
        gameId={slug}
        maxPlayers={seats}
        initialJoinCode={initialJoinCode}
        initialState={{ content, ready: {} }}
        activeRoom={room}
        onRoomChange={setRoom}
      />
      {warning && <p>{warning}</p>}
      {room && seat !== undefined && (
        <iframe
          key={room.code + actorId}
          title={slug}
          ref={frame}
          src={'/games/' + slug + '/index.html'}
          allowFullScreen
          style={{ width: '100%', height: 'min(76dvh,800px)', border: 0 }}
        />
      )}
    </div>
  )
}
