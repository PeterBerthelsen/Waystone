import { api } from './session.js'
export function download(file, object) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(object, null, 2)], { type: 'application/json' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}
export function stored(key, def) {
  try {
    return JSON.parse(localStorage.getItem('ws:' + key)) ?? def
  } catch {
    return def
  }
}
export function store(key, val) {
  localStorage.setItem('ws:' + key, JSON.stringify(val))
}
export function dialog(title, html) {
  const el = document.createElement('dialog')
  el.className = 'way-dialog'
  el.innerHTML =
    '<header><strong></strong><button aria-label="Close">×</button></header><div class="inside">' +
    html +
    '</div><p role="status"></p>'
  el.querySelector('strong').textContent = title
  el.querySelector('header button').onclick = () => el.close()
  el.onclose = () => el.remove()
  document.body.append(el)
  el.showModal()
  const q = (k) => el.querySelector(k),
    note = (t) => (q('[role=status]').textContent = t)
  function bind(k, fn) {
    q(k).onclick = async (e) => {
      e.preventDefault()
      try {
        await fn(e)
      } catch (err) {
        note(err.message)
      }
    }
  }
  return { el, q, note, bind }
}
export async function profile(pack) {
  const { el, q, note, bind } = dialog(
    'Player account',
    '<div id="who">Connecting…</div><div class="credentials"><label>Username<input autocomplete="username" maxlength="24"></label><label>Password<input autocomplete="current-password" type="password" minlength="12" placeholder="At least 12 characters"></label><div class="row"><button class="primary" id="signin">Sign in</button><button id="register">Register</button></div><button hidden id="google">Continue with Google</button></div><button id="logout">Sign out</button><div id="rankings"></div>',
  )
  q('#rankings').insertAdjacentHTML(
    'afterend',
    '<div id="accountExtras"><label><input type="checkbox" id="quiet"> Mute room signals</label><div id="awards"></div><div id="blocked"></div><details id="keyCreate"><summary>Recovery code</summary><label>Current password<input id="confirmPw" type="password" autocomplete="current-password"></label><button id="makeKey">Replace code</button><p id="keyHelp"></p><input id="newKey" aria-label="New recovery code" hidden readonly></details></div><details id="recover"><summary>Lost your password?</summary><label>Single-use recovery code<input id="oldKey" autocomplete="off"></label><label>New password<input id="newPw" type="password" autocomplete="new-password"></label><button id="redeem">Use saved code</button></details>',
  )
  bind('#makeKey', async () => {
    const { code } = await api('recovery', { password: q('#confirmPw').value })
    q('#confirmPw').value = ''
    q('#newKey').value = code
    q('#newKey').hidden = false
    q('#keyHelp').textContent =
      'Save this one-time code privately. It replaces the previous code.'
  })
  bind('#redeem', async () => {
    await api('redeem', {
      code: q('#oldKey').value.trim(),
      password: q('#newPw').value,
    })
    q('#oldKey').value = q('#newPw').value = ''
    await refresh()
    note('Password updated. Create a fresh recovery code.')
    window.dispatchEvent(new Event('accountchange'))
  })
  q('#quiet').onchange = async () => {
    try {
      await api('quiet', { enabled: q('#quiet').checked })
    } catch (e) {
      note(e.message)
    }
  }
  async function refresh() {
    const data = await api('status'),
      u = data.user
    q('#who').textContent = u
      ? u.name +
        (u.guest ? ' · Guest · Register to keep this profile' : ' · Signed in')
      : 'Play as a guest or create a local server account.'
    q('#logout').hidden = !u
    q('#newKey').hidden = true
    q('#newKey').value = ''
    q('#confirmPw').value = ''
    q('#rankings').textContent = ''
    q('#awards').textContent = ''
    q('#blocked').replaceChildren()
    q('#keyCreate').hidden = !u || !!u.guest
    q('#accountExtras').hidden = !u
    q('#recover').hidden = !!u
    if (u) {
      const extra = await api('progress')
      q('#quiet').checked = extra.quiet
      q('#awards').textContent = extra.awards
        .map((a) => a.pack.split('@')[0] + ' · ' + a.kind + ' × ' + a.total)
        .join(' / ')
      for (const a of extra.blocked) {
        const b = document.createElement('button')
        b.textContent = 'Unblock ' + a.name
        b.onclick = async () => {
          await api('unblock', { other: a.id })
          await refresh()
        }
        q('#blocked').append(b)
      }
    }
    q('.credentials').hidden = u && !u.guest
    q('#google').hidden = !data.google
    if (u && pack) {
      const ranks = await api('rank', { pack })
      q('#rankings').textContent = ranks.length
        ? 'Room results\n' +
          ranks
            .map(
              (x) => x.name + ' · ' + x.wins + ' wins · ' + x.points + ' best',
            )
            .join('\n')
        : 'No room results yet.'
    }
  }
  for (const op of ['login', 'register', 'logout']) {
    bind(op === 'login' ? '#signin' : '#' + op, async () => {
      await api(op, {
        name: q('input').value,
        password: q('[type=password]').value,
      })
      q('[type=password]').value = ''
      note('Profile updated.')
      await refresh()
      window.dispatchEvent(new Event('accountchange'))
    })
  }
  bind('#google', () => {
    location.href = '/google'
  })
  try {
    await refresh()
  } catch (e) {
    note(e.message)
  }
}
