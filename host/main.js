import { play } from './play.js'
try {
  const game = play(window.design)
  window.addEventListener('pagehide', () => game.dispose(), { once: true })
} catch (e) {
  document.querySelector('#objective').textContent = e.message
}
