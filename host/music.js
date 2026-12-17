// Schedule a short original loop on the audio clock. The context belongs to this player.
export function music(audio, prefs, game) {
  const bass = audio.createGain()
  bass.connect(audio.destination)
  const scales = {
    lagoon: [0, 2, 4, 7, 9],
    alpine: [0, 3, 5, 7, 10],
    ember: [0, 2, 3, 7, 8],
    orchard: [0, 4, 5, 7, 11],
  }
  const scale = scales[game.theme]
  let counter = 0,
    nextTime = 0
  function note(midi, start, amp, len = 0.27) {
    const o = audio.createOscillator(),
      g = audio.createGain()
    o.type = 'sine'
    o.frequency.value = 440 * 2 ** ((midi - 69) / 12)
    g.gain.setValueAtTime(0, start)
    g.gain.linearRampToValueAtTime(amp, start + 0.014)
    g.gain.exponentialRampToValueAtTime(0.0001, start + len)
    o.connect(g).connect(bass)
    o.start(start)
    o.stop(start + len + 0.01)
  }
  function pump(playing, bpm) {
    const active = playing && prefs.music > 0
    const t = audio.currentTime
    const volume = active ? prefs.music / 100 : 0
    if (bass.gain.value !== volume) bass.gain.value = volume
    if (!active || audio.state !== 'running') return
    if (nextTime < t - 0.15) nextTime = t
    while (nextTime < t + 0.13) {
      const chord = [0, 3, 1, 2][(counter >> 3) % 4]
      if (counter % 4 === 0) note(43 + scale[chord], nextTime, 0.15, 0.69)
      const key = (game.seed + (counter % 8) + chord) % 5
      if (counter % 8 !== 5)
        note(
          60 + scale[key] + (counter % 4 === 1 ? 12 : 0),
          nextTime,
          0.072,
          0.43,
        )
      nextTime += 30 / bpm
      counter++
    }
  }
  return { pump }
}
