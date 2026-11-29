import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from './firebase'
import { apiFetch } from './api'

type Mode = 'login' | 'signup'

type Props = {
  onRegistering: (registering: boolean) => void
}

export default function AuthForm({ onRegistering }: Props) {
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')

    if (mode === 'signup' && name.trim() === '') {
      setError('名前を入力してください')
      return
    }

    setLoading(true)
    try {
      if (mode === 'signup') {
        // 登録中は、App が /me を見に行かないようにする(保存が終わる前に見に行くと「未登録」になるため)
        onRegistering(true)
        await createUserWithEmailAndPassword(auth, email, password)
        await apiFetch('/users', {
          method: 'POST',
          body: JSON.stringify({ name: name.trim() }),
        })
      } else {
        await signInWithEmailAndPassword(auth, email, password)
      }
    } catch (err) {
      setError(toMessage(err))
    } finally {
      onRegistering(false)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 12 }}>
      <h2>{mode === 'login' ? 'ログイン' : '会員登録'}</h2>

      {mode === 'signup' && (
        <label style={{ display: 'grid', gap: 4 }}>
          名前
          <input value={name} onChange={(e) => setName(e.target.value)} />
        </label>
      )}

      <label style={{ display: 'grid', gap: 4 }}>
        メールアドレス
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>

      <label style={{ display: 'grid', gap: 4 }}>
        パスワード(6文字以上)
        <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>

      {error && <p style={{ color: 'tomato', margin: 0 }}>{error}</p>}

      <button type="submit" disabled={loading}>
        {loading ? '送信中...' : mode === 'login' ? 'ログイン' : '登録する'}
      </button>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'login' ? 'signup' : 'login')
          setError('')
        }}
        style={{ background: 'none', border: 'none', color: '#7aa7ff', cursor: 'pointer' }}
      >
        {mode === 'login' ? 'アカウントを作る' : 'ログインに戻る'}
      </button>
    </form>
  )
}

// Firebase や Go のエラーを、日本語のメッセージにする
function toMessage(err: unknown): string {
  const code = (err as { code?: string }).code ?? ''
  switch (code) {
    case 'auth/invalid-email':
      return 'メールアドレスの形式が正しくありません'
    case 'auth/email-already-in-use':
      return 'このメールアドレスはすでに登録されています'
    case 'auth/weak-password':
      return 'パスワードは6文字以上にしてください'
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'メールアドレスかパスワードが違います'
    case 'auth/too-many-requests':
      return '試行回数が多すぎます。しばらく待ってからお試しください'
  }
  // Go から返ってきたエラー(ApiError)は、そのメッセージを出す
  if (err instanceof Error && err.message) return err.message
  return 'エラーが発生しました'
}