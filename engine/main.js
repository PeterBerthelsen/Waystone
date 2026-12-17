import { player } from './player.js'
player(window.design, true)
  .then((p) => window.addEventListener('pagehide', p.dispose, { once: true }))
  .catch((e) => (document.querySelector('#objective').textContent = e.message))
