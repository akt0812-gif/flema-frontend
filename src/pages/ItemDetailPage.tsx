import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { SoldCorner } from '../ItemCard'
import { formatMeasure, sellerMeasures } from '../measures'
import MessageSection from '../MessageSection'
import SizeSection from '../SizeSection'
import TryOnModal from '../TryOnModal'
import { CATEGORY_LABELS, type Item } from '../types'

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
  if (!item) return <p className="container muted">読み込み中…</p>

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
      <p>
        購入しました。<Link to="/mypage" className="text-link">マイページ</Link>で確認できます
      </p>
    )
  } else if (user && item.seller_id === user.uid) {
    action = <p className="muted">あなたの出品です</p>
  } else if (item.status === 'sold') {
    action = <button type="button" className="btn btn-block" disabled>売り切れました</button>
  } else if (!user) {
    action = (
      <Link to="/login" state={{ from: location.pathname }} className="btn btn-primary btn-block">
        ログインして購入する
      </Link>
    )
  } else {
    action = (
      <button type="button" className="btn btn-primary btn-block" onClick={handleBuy} disabled={buying}>
        {buying ? '購入しています…' : '購入する'}
      </button>
    )
  }

  const measures = sellerMeasures(item)

  return (
    <main className="container detail">
      <div className="detail-photo">
        <div className="card-photo">
          <img src={item.image_url} alt={item.title} />
          {item.status === 'sold' && <SoldCorner />}
        </div>
      </div>

      <div className="detail-info">
        <div className="detail-head">
          <h1 className="detail-title">{item.title}</h1>
          <p className="detail-price">¥{item.price.toLocaleString()}</p>
        </div>

        <div className="actions">
          {action}
          {buyError && <p className="error">{buyError}</p>}
          {user ? (
            <button type="button" className="btn btn-ai btn-block" onClick={() => setShowTryOn(true)}>
              AI で試着する
            </button>
          ) : (
            <p className="muted">
              <Link to="/login" state={{ from: location.pathname }} className="text-link">ログイン</Link>
              すると、AI で試着できます
            </p>
          )}
        </div>

        <dl className="spec">
          <dt>サイズ</dt>
          <dd>{item.size_label}</dd>
          <dt>種類</dt>
          <dd>{CATEGORY_LABELS[item.category]}</dd>
          {item.brand && (
            <>
              <dt>ブランド</dt>
              <dd>{item.brand}</dd>
            </>
          )}
          {measures.length > 0 && (
            <>
              <dt>実寸</dt>
              <dd>{measures.map((m) => formatMeasure(m)).join(' / ')}</dd>
            </>
          )}
          <dt>出品者</dt>
          <dd>{item.seller_name}</dd>
        </dl>

        <p className="description">{item.description}</p>

        <SizeSection item={item} />
        <MessageSection item={item} />
      </div>

      {showTryOn && <TryOnModal item={item} onClose={() => setShowTryOn(false)} />}
    </main>
  )
}