import { useState, type FormEvent } from 'react'
import { createUserWithEmailAndPassword, signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from './firebase'
import { apiFetch } from './api'
import { useAuth } from './auth'

type Mode = 'login' | 'signup'

export default function AuthForm() {
  const { setRegistering } = useAuth()
  const [mode, setMode] = useState<Mode>('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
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
        // 登録中は /me を見に行かない(保存が終わる前に見に行くと「未登録」になるため)
        setRegistering(true)
        await createUserWithEmailAndPassword(auth, email, password)
        await apiFetch('/users', { method: 'POST', body: JSON.stringify({ name: name.trim() }) })
      } else {
        await signInWithEmailAndPassword(auth, email, password)
      }
    } catch (err) {
      setError(toMessage(err))
    } finally {
      setRegistering(false)
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="form">
      <h1 className="page-title" style={{ marginBottom: 0 }}>{mode === 'login' ? 'ログイン' : '会員登録'}</h1>

      {mode === 'signup' && (
        <label>
          名前(ほかの人に表示されます)
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={50} />
        </label>
      )}
      <label>
        メールアドレス
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
      </label>
           <div className="field">
        <label htmlFor="password">パスワード(6文字以上)</label>
        <div className="password-field">
          <input
            id="password"
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            required
          />
          {/* 押すたびに、打った文字を見せる・隠すを切りかえる */}
          <button
            type="button"
            className="password-toggle"
            onClick={() => setShowPassword(!showPassword)}
            aria-pressed={showPassword}
          >
            {showPassword ? '隠す' : '表示'}
          </button>
        </div>
      </div>
      {error && <p className="error">{error}</p>}

      <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
        {loading ? '送信中…' : mode === 'login' ? 'ログイン' : '登録する'}
      </button>
      <button
        type="button"
        className="text-button"
        style={{ justifySelf: 'center' }}
        onClick={() => {
          setMode(mode === 'login' ? 'signup' : 'login')
          setError('')
        }}
      >
        {mode === 'login' ? 'はじめての方は、アカウントを作る' : 'アカウントをお持ちの方は、ログイン'}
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
  if (err instanceof Error && err.message) return err.message
  return 'エラーが発生しました'
}