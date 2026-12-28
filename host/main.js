import { play } from './play.js'
try {
  const game = play(window.design)
  if (
    window.design.profile === 'solo' &&
    new URLSearchParams(location.search).get('review') === '1'
  )
    window.waystoneReview = game.inspect
  window.addEventListener('pagehide', (e) => {
    if (!e.persisted) game.dispose()
  })
} catch (e) {
  document.querySelector('#objective').textContent = e.message
}
