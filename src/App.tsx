import { type ReactNode } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth'
import { useCart } from './cart'
import { useRealtime } from './realtime'
import SearchBar from './SearchBar'
import ItemListPage from './pages/ItemListPage'
import ItemDetailPage from './pages/ItemDetailPage'
import SellPage from './pages/SellPage'
import LoginPage from './pages/LoginPage'
import MyPage from './pages/MyPage'
import CartPage from './pages/CartPage'
import EditItemPage from './pages/EditItemPage'
import NotificationsPage from './pages/NotificationsPage'
import UserPage from './pages/UserPage'
import AdminPage from './pages/AdminPage'
import BulkSellPage from './pages/BulkSellPage'

function Header() {
  const { user, profile, logout } = useAuth()
  const { items: cartItems } = useCart()
  const { unread, notices } = useRealtime()

  return (
    <header className="header">
      <Link to="/" className="logo">flema</Link>
      <SearchBar />
      <nav className="nav">
        {user ? (
          <>
                      {profile?.role === 'admin' && (
              <Link to="/admin" className="nav-user">
                管理
              </Link>
            )}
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
         <Route path="/sell/bulk" element={<RequireLogin><BulkSellPage /></RequireLogin>} />
        <Route path="/mypage" element={<RequireLogin><MyPage /></RequireLogin>} />
        <Route path="/cart" element={<RequireLogin><CartPage /></RequireLogin>} />
        <Route path="/users/:id" element={<UserPage />} />
        <Route path="/admin" element={<RequireLogin><AdminPage /></RequireLogin>} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<p className="container muted">ページが見つかりません</p>} />
      </Routes>
    </>
  )
}