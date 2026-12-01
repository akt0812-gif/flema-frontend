import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import MessageSection from '../MessageSection'
import TryOnModal from '../TryOnModal'
import type { Item } from '../types'

export default function ItemDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const location = useLocation()
  const [item, setItem] = useState<Item | null>(null)
  const [error, setError] = useState('')
  const [buying, setBuying] = useState(false)
  const [buyError, setBuyError] = useState('')
  const [bought, setBought] = useState(false)
  const [showTryOn, setShowTryOn] = useState(false)

  useEffect(() => {
    let cancelled = false
    apiFetch<Item>(`/items/${id}`)
      .then((data) => {
        if (!cancelled) setItem(data)
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message)
      })
    return () => {
      cancelled = true
    }
  }, [id])

  if (error) return <p className="container error">{error}</p>
  if (!item) return <p className="container">読み込み中...</p>

  const handleBuy = async () => {
    const ok = window.confirm(
      `「${item.title}」を ¥${item.price.toLocaleString()} で購入しますか?\n(デモのため、実際の支払いは発生しません)`,
    )
    if (!ok) return
    setBuying(true)
    setBuyError('')
    try {
      const updated = await apiFetch<Item>(`/items/${item.id}/purchase`, { method: 'POST' })
      setItem(updated)
      setBought(true)
    } catch (e) {
      setBuyError((e as Error).message)
    } finally {
      setBuying(false)
    }
  }

  // 状況によって、購入ボタンのところに出すものを変える
  let action: ReactNode
  if (bought) {
    action = (
      <p style={{ margin: 0 }}>
        購入しました。<Link to="/mypage" style={{ color: '#7aa7ff' }}>マイページ</Link>で確認できます
      </p>
    )
  } else if (user && item.seller_id === user.uid) {
    action = <p className="muted" style={{ margin: 0 }}>あなたの出品です</p>
  } else if (item.status === 'sold') {
    action = <button disabled>売り切れました</button>
  } else if (!user) {
    action = (
      <Link to="/login" state={{ from: location.pathname }} className="sell-button" style={{ textAlign: 'center' }}>
        ログインして購入する
      </Link>
    )
  } else {
    action = (
      <button onClick={handleBuy} disabled={buying} className="sell-button" style={{ border: 'none' }}>
        {buying ? '購入しています...' : '購入する'}
      </button>
    )
  }

  const measures = (
    [
      ['着丈', item.length_cm],
      ['身幅', item.width_cm],
      ['肩幅', item.shoulder_cm],
      ['袖丈', item.sleeve_cm],
    ] as const
  ).filter(([, v]) => v !== null)

  return (
    <main className="container detail">
      <div style={{ position: 'relative' }}>
        <img src={item.image_url} alt={item.title} className="detail-image" />
        {item.status === 'sold' && <span className="sold">SOLD</span>}
      </div>
      <div className="form">
        <h1 style={{ margin: 0 }}>{item.title}</h1>
        <p className="price" style={{ margin: 0, fontSize: '1.8rem' }}>¥{item.price.toLocaleString()}</p>

        {action}
        {buyError && <p className="error">{buyError}</p>}

        {user ? (
          <button
            type="button"
            onClick={() => setShowTryOn(true)}
            style={{ background: 'transparent', borderColor: '#7aa7ff', color: '#7aa7ff', fontWeight: 600 }}
          >
            AI で試着する
          </button>
        ) : (
          <p className="muted" style={{ margin: 0 }}>
            <Link to="/login" state={{ from: location.pathname }} style={{ color: '#7aa7ff' }}>ログイン</Link>
            すると、AI で試着できます
          </p>
        )}

        <p style={{ margin: 0 }}>
          サイズ: {item.size_label}
          {measures.length > 0 && <span className="muted">(実寸あり)</span>}
        </p>
        {measures.length > 0 && (
          <p className="muted" style={{ margin: 0 }}>
            {measures.map(([label, v]) => `${label} ${v}cm`).join(' / ')}
          </p>
        )}
        {item.brand && <p style={{ margin: 0 }}>ブランド: {item.brand}</p>}
        <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{item.description}</p>
        <p className="muted" style={{ margin: 0 }}>出品者: {item.seller_name}</p>

        <MessageSection item={item} />
      </div>

      {showTryOn && <TryOnModal item={item} onClose={() => setShowTryOn(false)} />}
    </main>
  )
}