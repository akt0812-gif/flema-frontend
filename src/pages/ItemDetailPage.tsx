import { useEffect, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../api'
import { useAuth } from '../auth'
import { useCart } from '../cart'
import { HeartIcon, SoldCorner } from '../ItemCard'
import { useLikes } from '../likes'
import MeasureList from '../MeasureList'
import { sellerMeasures } from '../measures'
import MessageSection from '../MessageSection'
import OfferSection from '../OfferSection'
import OutfitSection from '../OutfitSection'
import SizeSection from '../SizeSection'
import TradeSection from '../TradeSection'
import ReportSection from '../ReportSection'
import TryOnModal from '../TryOnModal'
import { findColor, findCondition, findGender, findSub, kindLabel } from '../catalog'
import ColorDot from '../ColorDot'
import type { Item } from '../types'

export default function ItemDetailPage() {
  const { id } = useParams()
  const { user, checking } = useAuth()
  const { has, add } = useCart()
  const { has: isLiked, toggle } = useLikes()
  const location = useLocation()
  const navigate = useNavigate()
  const [item, setItem] = useState<Item | null>(null)
  const [error, setError] = useState('')
  const [adding, setAdding] = useState(false)
  const [cartError, setCartError] = useState('')
  const [liking, setLiking] = useState(false)
  // 試着のポップアップ(null なら閉じている。中身は最初から選んでおく「一緒に着る服」)
  const [tryOnExtras, setTryOnExtras] = useState<Item[] | null>(null)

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

  // トップの「AI 試着を体験する」から来たとき(?tryon=1)は、試着の画面を開いておく。
  // ?with=id,id があれば、その服(販売中のものだけ)を一緒に着る服として選んでおく
  // (ログインしていなければ、ログインのあとでここに戻ってくる)
  const tryOnParams = new URLSearchParams(location.search)
  const wantsTryOn = tryOnParams.get('tryon') === '1'
  const withIds = tryOnParams.get('with') ?? ''
  useEffect(() => {
    if (!wantsTryOn || !item || checking) return
    if (!user) {
      navigate('/login', { replace: true, state: { from: location.pathname + location.search } })
      return
    }
    let cancelled = false
    const ids = withIds.split(',').filter((x) => x && x !== item.id).slice(0, 2)
    Promise.all(ids.map((x) => apiFetch<Item>(`/items/${x}`).catch(() => null))).then((found) => {
      if (cancelled) return
      setTryOnExtras(found.filter((g): g is Item => !!g && g.status === 'on_sale'))
      navigate(location.pathname, { replace: true }) // ?tryon=1 を消す(閉じたあとに、また開かないように)
    })
    return () => {
      cancelled = true
    }
  }, [wantsTryOn, withIds, item, checking, user, navigate, location.pathname, location.search])

  if (error) return <p className="container error">{error}</p>
  if (!item) return <p className="container muted">読み込み中…</p>

  const handleAdd = async () => {
    setAdding(true)
    setCartError('')
    try {
      await add([item.id])
    } catch (e) {
      setCartError((e as Error).message)
    } finally {
      setAdding(false)
    }
  }

  const handleLike = async () => {
    setLiking(true)
    setCartError('')
    try {
      const count = await toggle(item)
      setItem({ ...item, like_count: count })
    } catch (e) {
      setCartError((e as Error).message)
    } finally {
      setLiking(false)
    }
  }
    // 取り下げる / 公開に戻す
  const changeVisibility = async (hide: boolean) => {
    if (hide && !window.confirm('取り下げると、一覧や検索に出なくなります。カートに入れている人のカートからも外れます。取り下げますか?')) return
    setAdding(true)
    setCartError('')
    try {
      setItem(await apiFetch<Item>(`/items/${item.id}/${hide ? 'hide' : 'unhide'}`, { method: 'POST' }))
    } catch (e) {
      setCartError((e as Error).message)
    } finally {
      setAdding(false)
    }
  }
    // 削除する(売れた服のほかは、確認待ち・却下・取り下げ中でも消せる。元には戻せない)
  const deleteItem = async () => {
    if (!window.confirm('この出品を削除しますか?削除すると元に戻せません。')) return
    setAdding(true)
    setCartError('')
    try {
      await apiFetch(`/items/${item.id}/delete`, { method: 'POST' })
      navigate('/mypage', { replace: true })
    } catch (e) {
      setCartError((e as Error).message)
      setAdding(false)
    }
  }
  // いいねのボタン(自分の出品は数だけ、未ログインならログインへ)
  const liked = isLiked(item.id)
  const likeLabel = (
    <>
      <HeartIcon filled={liked} />
      いいね {item.like_count}
    </>
  )
  let likeButton: ReactNode
  if (user && item.seller_id === user.uid) {
    likeButton = <span className="like-button is-static">{likeLabel}</span>
  } else if (!user) {
    likeButton = (
      <Link to="/login" state={{ from: location.pathname }} className="like-button">
        {likeLabel}
      </Link>
    )
  } else {
    likeButton = (
      <button type="button" className="like-button" aria-pressed={liked} onClick={handleLike} disabled={liking}>
        {likeLabel}
      </button>
    )
  }

  // 状況によって、ボタンのところに出すものを変える
  let action: ReactNode
  if (user && item.seller_id === user.uid) {
        // 出品者: 編集・取り下げ・公開に戻す
    action = (
      <div className="seller-actions">
        {item.status === 'hidden' && <p className="notice">この服は取り下げ中です。ほかの人には見えません。</p>}
                {item.status === 'pending' && (
          <p className="notice notice-warn">
            確認待ちです。AI のチェックで確認が必要になりました。管理者が確認するまで、ほかの人には見えません。
            {item.moderation_note && <><br />理由: {item.moderation_note}</>}
          </p>
        )}
        {item.status === 'rejected' && (
          <p className="notice notice-danger">
            公開できませんでした。理由: {item.moderation_note}
            <br />
            編集して直すと、管理者がもう一度確認します。
          </p>
        )}
        {item.status === 'sold' ? (
          <p className="muted">あなたの出品です(売れました)</p>
        ) : (
          <div className="seller-buttons">
            <Link to={`/items/${item.id}/edit`} className="btn">編集する</Link>
                        {item.status === 'on_sale' && (
              <button type="button" className="btn" onClick={() => changeVisibility(true)} disabled={adding}>
                取り下げる
              </button>
            )}
            {item.status === 'hidden' && (
              <button type="button" className="btn btn-primary" onClick={() => changeVisibility(false)} disabled={adding}>
                公開に戻す
              </button>
            )}
                        <button type="button" className="btn btn-danger-text" onClick={deleteItem} disabled={adding}>
              削除する
            </button>
          </div>
        )}
      </div>
    )
    } else if (item.status !== 'on_sale' && item.status !== 'sold') {
    // 確認待ち・却下・取り下げ中の服は、出品者のほかには管理者にだけ見える
    action = (
      <p className="notice notice-warn">
        {item.status === 'pending' ? '確認待ちの出品です' : item.status === 'rejected' ? '却下した出品です' : '取り下げ中の出品です'}(管理者として見ています)。
        {item.moderation_note && <><br />理由: {item.moderation_note}</>}
        <br />
        <Link to="/admin" className="text-link">管理者ページへ</Link>
      </p>
    )
  } else if (item.status === 'sold') {
    action = <button type="button" className="btn btn-block" disabled>売り切れました</button>
  } else if (!user) {
    action = (
      <Link to="/login" state={{ from: location.pathname }} className="btn btn-primary btn-block">
        ログインしてカートに入れる
      </Link>
    )
  } else if (has(item.id)) {
    action = (
      <Link to="/cart" className="btn btn-block">
        カートに入っています(カートを見る)
      </Link>
    )
  } else {
    action = (
      <button type="button" className="btn btn-primary btn-block" onClick={handleAdd} disabled={adding}>
        {adding ? 'カートに入れています…' : 'カートに入れる'}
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
          <div className="price-row">
            <p className="detail-price">¥{item.price.toLocaleString()}</p>
            {likeButton}
          </div>
        </div>

        <div className="actions">
          {action}
          {cartError && <p className="error">{cartError}</p>}
          {user ? (
            <button type="button" className="btn btn-ai btn-block" onClick={() => setTryOnExtras([])}>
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
          {findGender(item.gender) && (
            <>
              <dt>対象</dt>
              <dd>{findGender(item.gender)?.label}</dd>
            </>
          )}
                    <dt>サイズ</dt>
          <dd>{item.size_label}</dd>
          {findCondition(item.condition) && (
            <>
              <dt>状態</dt>
              <dd>{findCondition(item.condition)?.label}</dd>
            </>
          )}
                    <dt>分類</dt>
          <dd>
            {findSub(item.subcategory) ? (
              <Link to={`/?sub=${item.subcategory}`} className="text-link">{kindLabel(item)}</Link>
            ) : (
              kindLabel(item)
            )}
          </dd>
          {findColor(item.color) && (
            <>
              <dt>色</dt>
              <dd className="color-value">
                <ColorDot color={item.color} />
                {findColor(item.color)?.label}
              </dd>
            </>
          )}
          {item.brand && (
            <>
              <dt>ブランド</dt>
              <dd>{item.brand}</dd>
            </>
          )}
          {measures.length > 0 && (
            <>
              <dt>実寸</dt>
              <dd>
                <MeasureList measures={measures} />
              </dd>
            </>
          )}
          <dt>出品者</dt>
                    <dd>
            <Link to={`/users/${item.seller_id}`} className="text-link">
              {item.seller_name}
            </Link>
          </dd>
        </dl>

        <p className="description">{item.description}</p>
                <TradeSection item={item} />
                {item.status !== 'sold' && <OfferSection item={item} />}
        {item.status !== 'sold' && <OutfitSection item={item} onTryOn={(extras) => setTryOnExtras(extras)} />}
        <SizeSection item={item} />
        <MessageSection item={item} />
                <ReportSection item={item} />
      </div>

      {tryOnExtras && (
        <TryOnModal
          key={tryOnExtras.map((g) => g.id).join(',')}
          item={item}
          initialExtras={tryOnExtras}
          onClose={() => setTryOnExtras(null)}
        />
      )}
    </main>
  )
}