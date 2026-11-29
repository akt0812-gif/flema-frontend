import { useEffect, useState } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from './firebase'
import { apiFetch } from './api'
import type { AppUser } from './types'
import AuthForm from './AuthForm'

function App() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [registering, setRegistering] = useState(false)
  const [profile, setProfile] = useState<AppUser | null>(null)
  const [profileError, setProfileError] = useState('')

  // ログイン状態が変わるたびに呼ばれる
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u)
      setChecking(false)
    })
    return unsubscribe
  }, [])

  // ログインしたら、DB に保存された自分の情報を取ってくる
  useEffect(() => {
    if (!user || registering) return
    let cancelled = false
    apiFetch<AppUser>('/me')
      .then((p) => {
        if (!cancelled) {
          setProfile(p)
          setProfileError('')
        }
      })
      .catch((e: Error) => {
        if (!cancelled) setProfileError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [user, registering])

  const handleLogout = async () => {
    setProfile(null)
    setProfileError('')
    await signOut(auth)
  }

  if (checking) return <p>読み込み中...</p>

  // 別のアカウントに切り替えたときに、前の人の情報を出さないようにする
  const myProfile = profile && user && profile.id === user.uid ? profile : null

  return (
    <div style={{ maxWidth: 420, margin: '40px auto', padding: '0 16px' }}>
      <h1>flema</h1>
      {user ? (
        <div style={{ display: 'grid', gap: 12 }}>
          {registering && <p>登録しています...</p>}
          {myProfile && <p>ようこそ、{myProfile.name} さん</p>}
          {profileError && <p style={{ color: 'tomato' }}>{profileError}</p>}
          <button onClick={handleLogout}>ログアウト</button>
        </div>
      ) : (
        <AuthForm onRegistering={setRegistering} />
      )}
    </div>
  )
}

export default App