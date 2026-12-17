import { initializeApp } from 'firebase/app'
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth'
const auth = getAuth(initializeApp(FIREBASE_CONFIG))
document.querySelector('button').onclick = async () => {
  try {
    const { user } = await signInWithPopup(auth, new GoogleAuthProvider())
    const response = await fetch('/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ op: 'google', token: await user.getIdToken() }),
    })
    if (!response.ok) throw Error((await response.json()).error)
    await signOut(auth)
    location.replace('/')
  } catch (e) {
    document.querySelector('p').textContent = e.message
  }
}
