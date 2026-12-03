import { useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from './auth'
import { useCart } from './cart'
import { useRealtime } from './realtime'
import ItemListPage from './pages/ItemListPage'
import ItemDetailPage from './pages/ItemDetailPage'
import SellPage from './pages/SellPage'
import LoginPage from './pages/LoginPage'
import MyPage from './pages/MyPage'
import CartPage from './pages/CartPage'
import EditItemPage from './pages/EditItemPage'
import NotificationsPage from './pages/NotificationsPage'

function Header() {
  const { user, profile, logout } = useAuth()
  const { items: cartItems } = useCart()
  const { unread, notices } = useRealtime()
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
      <form className="search" role="search" onSubmit={handleSearch}>
        <input
          type="search"
          aria-label="服を探す"
          placeholder="服の名前やブランドで探す"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </form>
      <nav className="nav">
        {user ? (
          <>
            <Link to="/mypage" className="nav-user">{profile?.name ?? 'マイページ'}</Link>
                        <Link to="/notifications" className="nav-user" aria-label={`お知らせ(新着${notices}件)`}>
              お知らせ
              {notices > 0 && <span className="count-badge">{notices}</span>}
            </Link>
            <Link to="/mypage?tab=threads" className="nav-user" aria-label={`メッセージ(新着${unread}件)`}>
              メッセージ
              {unread > 0 && <span className="count-badge">{unread}</span>}
            </Link>
            <Link to="/cart" className="nav-user" aria-label={`カート(${cartItems.length}点)`}>
              カート
              {cartItems.length > 0 && <span className="count-badge">{cartItems.length}</span>}
            </Link>
            <button type="button" className="text-button" onClick={() => logout()}>ログアウト</button>
          </>
        ) : (
          <Link to="/login" className="nav-user">ログイン</Link>
        )}
        <Link to="/sell" className="btn btn-primary btn-small">出品</Link>
      </nav>
    </header>
  )
}

// ログインしていなければ、ログイン画面へ送る
function RequireLogin({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth()
  const location = useLocation()
  if (checking) return <p className="container muted">読み込み中…</p>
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
                <Route path="/items/:id/edit" element={<RequireLogin><EditItemPage /></RequireLogin>} />
        <Route path="/notifications" element={<RequireLogin><NotificationsPage /></RequireLogin>} />
        <Route path="/sell" element={<RequireLogin><SellPage /></RequireLogin>} />
        <Route path="/mypage" element={<RequireLogin><MyPage /></RequireLogin>} />
        <Route path="/cart" element={<RequireLogin><CartPage /></RequireLogin>} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<p className="container muted">ページが見つかりません</p>} />
      </Routes>
    </>
  )
}