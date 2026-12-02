import { useState, type FormEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import AuthForm from '../AuthForm'

export default function LoginPage() {
  const { user, profile, checking, profileError, reloadProfile } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  if (checking) return <p className="container muted">読み込み中…</p>
  if (user && profile) return <Navigate to={from} replace />
  if (user && profileError) {
    return (
      <main className="container" style={{ maxWidth: 440 }}>
        <RegisterNameForm onDone={reloadProfile} />
      </main>
    )
  }
  if (user) return <p className="container muted">読み込み中…</p>
  return (
    <main className="container" style={{ maxWidth: 440 }}>
      <AuthForm />
    </main>
  )
}

function RegisterNameForm({ onDone }: { onDone: () => Promise<void> }) {
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await apiFetch('/users', { method: 'POST', body: JSON.stringify({ name: name.trim() }) })
      await onDone()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form">
      <h1 className="page-title" style={{ marginBottom: 0 }}>名前の登録</h1>
      <p className="muted" style={{ margin: 0 }}>アカウントの登録が途中で止まっていました。ほかの人に表示する名前を入力してください。</p>
      <label>
        名前
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} />
      </label>
      {error && <p className="error">{error}</p>}
      <button type="submit" className="btn btn-primary btn-block" disabled={loading || name.trim() === ''}>
        登録する
      </button>
    </form>
  )
}