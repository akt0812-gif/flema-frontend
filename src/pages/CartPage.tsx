import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCart } from '../cart'
import type { Item } from '../types'

export default function CartPage() {
  const { items, remove, checkout } = useCart()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [purchased, setPurchased] = useState<Item[] | null>(null)

  const available = items.filter((it) => it.status === 'on_sale')
  const soldCount = items.length - available.length
    // 値下げが受け入れられた服は、その値段で数える
  const total = available.reduce((sum, it) => sum + (it.offer_price ?? it.price), 0)

  const handleRemove = async (itemId: string) => {
    setError('')
    try {
      await remove(itemId)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const handleCheckout = async () => {
    const ok = window.confirm(
      `${available.length}点を合計 ¥${total.toLocaleString()} で購入しますか?\n(デモのため、実際の支払いは発生しません)`,
    )
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      setPurchased(await checkout())
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  if (purchased) {
    return (
      <main className="container" style={{ maxWidth: 720 }}>
        <h1 className="page-title">購入しました</h1>
        <p style={{ marginTop: 0 }}>
          {purchased.length}点を購入しました。購入した服は
          <Link to="/mypage" className="text-link">マイページ</Link>の「購入した商品」で確認できます。
        </p>
        <div className="cart-list">
          {purchased.map((it) => (
            <CartRow key={it.id} item={it} />
          ))}
        </div>
        <Link to="/" className="btn">買い物を続ける</Link>
      </main>
    )
  }

  return (
    <main className="container" style={{ maxWidth: 720 }}>
      <h1 className="page-title">カート</h1>
      {items.length === 0 ? (
        <div className="empty">
          <p>カートは空です。気になる服を「カートに入れる」で集めて、まとめて購入できます。</p>
        </div>
      ) : (
        <>
          <div className="cart-list">
            {items.map((it) => (
              <CartRow
                key={it.id}
                item={it}
                showSold
                action={
                  <button type="button" className="text-button" onClick={() => handleRemove(it.id)}>
                    削除
                  </button>
                }
              />
            ))}
          </div>
          <div className="cart-summary">
            <div className="cart-total">
              <span>合計({available.length}点)</span>
              <span>¥{total.toLocaleString()}</span>
            </div>
            {soldCount > 0 && <p className="error">売り切れの服があります。削除してから購入してください。</p>}
            {error && <p className="error">{error}</p>}
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={handleCheckout}
              disabled={busy || available.length === 0 || soldCount > 0}
            >
              {busy ? '購入しています…' : 'まとめて購入する'}
            </button>
            <p className="fine-print">デモのため、実際の支払いは発生しません。</p>
          </div>
        </>
      )}
    </main>
  )
}

function CartRow({ item, action, showSold }: { item: Item; action?: ReactNode; showSold?: boolean }) {
  return (
    <div className="cart-row">
      <Link to={`/items/${item.id}`}>
        <img src={item.image_url} alt="" />
      </Link>
      <div className="cart-body">
        <Link to={`/items/${item.id}`} className="thread-title">{item.title}</Link>
        <span className="muted">
          サイズ {item.size_label}　出品者 {item.seller_name}
        </span>
        {showSold && item.status === 'sold' && <span className="error">売り切れ</span>}
      </div>
      <div className="cart-side">
                {item.offer_price !== undefined ? (
          <span className="cart-price">
            <s className="muted">¥{item.price.toLocaleString()}</s> ¥{item.offer_price.toLocaleString()}
            <span className="offer-tag">値下げ</span>
          </span>
        ) : (
          <span className="cart-price">¥{item.price.toLocaleString()}</span>
        )}
        {action}
      </div>
    </div>
  )
}