import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signOut, type User } from 'firebase/auth'
import { auth } from './firebase'
import { apiFetch } from './api'
import type { AppUser } from './types'

type AuthState = {
  user: User | null
  profile: AppUser | null
  checking: boolean
  profileError: string
  setRegistering: (registering: boolean) => void
  reloadProfile: () => Promise<void>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [registering, setRegistering] = useState(false)
  const [profile, setProfile] = useState<AppUser | null>(null)
  const [profileError, setProfileError] = useState('')

  // ログイン状態が変わるたびに呼ばれる
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u)
      setChecking(false)
      if (!u) {
        setProfile(null)
        setProfileError('')
      }
    })
  }, [])

  const reloadProfile = useCallback(async () => {
    try {
      setProfile(await apiFetch<AppUser>('/me'))
      setProfileError('')
    } catch (e) {
      setProfile(null)
      setProfileError((e as Error).message)
    }
  }, [])

  // ログインしたら、DB に保存された自分の情報を取ってくる(会員登録の途中は待つ)
  useEffect(() => {
    if (!user || registering) return
    reloadProfile()
  }, [user, registering, reloadProfile])

  const logout = useCallback(async () => {
    setProfile(null)
    await signOut(auth)
  }, [])

  const value: AuthState = {
    user,
    // 別のアカウントに切り替えたときに、前の人の情報を出さない
    profile: profile && user && profile.id === user.uid ? profile : null,
    checking,
    profileError,
    setRegistering,
    reloadProfile,
    logout,
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth は AuthProvider の中で使ってください')
  return ctx
}