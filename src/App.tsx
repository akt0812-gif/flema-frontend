import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from './auth'
import ItemListPage from './pages/ItemListPage'
import ItemDetailPage from './pages/ItemDetailPage'
import SellPage from './pages/SellPage'
import LoginPage from './pages/LoginPage'
import MyPage from './pages/MyPage'

function Header() {
  const { user, profile, logout } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [q, setQ] = useState(params.get('q') ?? '')

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const t = q.trim()
    navigate(t ? `/?q=${encodeURIComponent(t)}` : '/')
  }

  return (
    <header className="header">
      <Link to="/" className="logo">flema</Link>
      <form className="search" onSubmit={handleSearch}>
        <input type="search" placeholder="なにをお探しですか?" value={q} onChange={(e) => setQ(e.target.value)} />
      </form>
      <nav className="nav">
        {user ? (
          <>
            <Link to="/mypage" className="muted">{profile?.name ?? 'マイページ'}</Link>
            <button onClick={() => logout()}>ログアウト</button>
          </>
        ) : (
          <Link to="/login">ログイン</Link>
        )}
        <Link to="/sell" className="sell-button">出品</Link>
      </nav>
    </header>
  )
}

// ログインしていなければ、ログイン画面へ送る
function RequireLogin({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth()
  const location = useLocation()
  if (checking) return <p className="container">読み込み中...</p>
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

export default function App() {
  return (
    <>
      <Header />
      <Routes>
        <Route path="/" element={<ItemListPage />} />
        <Route path="/items/:id" element={<ItemDetailPage />} />
        <Route path="/sell" element={<RequireLogin><SellPage /></RequireLogin>} />
        <Route path="/mypage" element={<RequireLogin><MyPage /></RequireLogin>} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<p className="container">ページが見つかりません</p>} />
      </Routes>
    </>
  )
}