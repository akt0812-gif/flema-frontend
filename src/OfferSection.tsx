import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { apiFetch } from './api'
import { useAuth } from './auth'
import { useRealtime } from './realtime'
import type { BuyerAssist, Item, MarketAdvice, Offer, SellerAssist } from './types'

const STATUS_LABELS: Record<Offer['status'], string> = {
  pending: '返事待ち',
  accepted: '受け入れ済み',
  declined: 'お断り',
  canceled: '取り消し',
}

const yen = (n: number) => `¥${n.toLocaleString()}`

// お願いできるいちばん安い値段(元の値段の半分。ただし300円より下にはしない)
const minOfferPrice = (price: number) => Math.max(300, Math.ceil(price / 2))

// 商品詳細の「値下げのお願い」。買う人と出品者で中身が変わる
export default function OfferSection({ item }: { item: Item }) {
  const { user } = useAuth()
  const location = useLocation()
  const { subscribe } = useRealtime()
  const isSeller = !!user && user.uid === item.seller_id
  const [offers, setOffers] = useState<Offer[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      setOffers(await apiFetch<Offer[]>(`/items/${item.id}/offers`))
      setError('')
    } catch (e) {
      setError((e as Error).message)
    }
  }, [item.id])

  useEffect(() => {
    if (user) load()
  }, [user, load])

  // 相手が返事をした・お願いが届いたら、すぐ読み直す
  useEffect(() => {
    if (!user) return
    return subscribe((ev) => {
      if (ev.type === 'offer' && ev.item_id === item.id) load()
    })
  }, [user, subscribe, item.id, load])

  if (!user) {
    if (item.status !== 'on_sale') return null
    return (
      <section className="section">
        <h2 className="section-title">値下げのお願い</h2>
        <p className="muted">
          <Link to="/login" state={{ from: location.pathname }} className="text-link">ログイン</Link>
          すると、出品者に値下げをお願いできます
        </p>
      </section>
    )
  }

  return (
    <section className="section">
      <h2 className="section-title">{isSeller ? '届いた値下げのお願い' : '値下げのお願い'}</h2>
      {error && <p className="error">{error}</p>}
      {!offers && !error && <p className="muted">読み込み中…</p>}
      {offers &&
        (isSeller ? (
          <SellerOffers item={item} offers={offers} onChanged={load} />
        ) : (
          <BuyerOffer item={item} offers={offers} onChanged={load} />
        ))}
    </section>
  )
}

function MarketPanel({ market }: { market: MarketAdvice }) {
  return (
    <div className="panel">
      <span className="ai-badge">AI の相場の目安</span>
      <p>
        <strong>
          {yen(market.market_low)} 〜 {yen(market.market_high)}
        </strong>
      </p>
      <p className="muted">{market.market_reason}</p>
      <p className="fine-print">写真と、このアプリの似た服の値段から AI が考えた目安です。</p>
    </div>
  )
}

// ---------- 買う人 ----------
function BuyerOffer({ item, offers, onChanged }: { item: Item; offers: Offer[]; onChanged: () => Promise<void> }) {
  const latest = offers[0]
  const minPrice = minOfferPrice(item.price)
  const [price, setPrice] = useState('')
  const [message, setMessage] = useState('')
  const [assist, setAssist] = useState<BuyerAssist | null>(null)
  const [assisting, setAssisting] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const p = Number(price)
  const priceOK = Number.isInteger(p) && p >= minPrice && p < item.price

  const handleAssist = async () => {
    setAssisting(true)
    setError('')
    try {
      const data = await apiFetch<BuyerAssist>(`/items/${item.id}/offer-assist`, {
        method: 'POST',
        body: JSON.stringify({ price: p }),
      })
      setAssist(data)
      setMessage(data.draft)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setAssisting(false)
    }
  }

  const handleSend = async (e: FormEvent) => {
    e.preventDefault()
    setSending(true)
    setError('')
    try {
      await apiFetch<Offer>(`/items/${item.id}/offers`, {
        method: 'POST',
        body: JSON.stringify({ price: p, message: message.trim() }),
      })
      setPrice('')
      setMessage('')
      setAssist(null)
      await onChanged()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setSending(false)
    }
  }

  const handleCancel = async () => {
    if (!window.confirm('値下げのお願いを取り消しますか?')) return
    setError('')
    try {
      await apiFetch<Offer>(`/offers/${latest.id}/cancel`, { method: 'POST' })
      await onChanged()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  if (latest?.status === 'accepted') {
    return (
      <div className="panel offer-accepted">
        <strong>
          値下げが受け入れられました。あなたは {yen(latest.price)} で買えます
        </strong>
        {latest.reply && <p>出品者より: {latest.reply}</p>}
        <p className="muted">カートに入れると、この値段で計算されます。</p>
      </div>
    )
  }

  if (latest?.status === 'pending') {
    return (
      <div className="panel">
        <strong>{yen(latest.price)} でお願い中(返事待ち)</strong>
        <p className="muted">{latest.message}</p>
        {error && <p className="error">{error}</p>}
        <button type="button" className="text-button" style={{ justifySelf: 'start' }} onClick={handleCancel}>
          お願いを取り消す
        </button>
      </div>
    )
  }

  if (item.status !== 'on_sale') return <p className="muted">この服は売り切れました。</p>

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {latest?.status === 'declined' && (
        <div className="panel">
          <strong>前回のお願い({yen(latest.price)})は、お断りされました</strong>
          {latest.reply && <p>出品者より: {latest.reply}</p>}
        </div>
      )}
      <form onSubmit={handleSend} className="panel">
        <label className="field">
          希望の値段
          <input
            type="number"
            inputMode="numeric"
            min={minPrice}
            max={item.price - 1}
            step={100}
            value={price}
            onChange={(e) => {
              setPrice(e.target.value)
              setAssist(null)
            }}
            placeholder={`${minPrice}`}
          />
          <span className="hint">
            {yen(minPrice)} 〜 {yen(item.price - 1)} の間で(元の値段の半分まで)
          </span>
        </label>
        <button type="button" className="btn btn-ai" style={{ justifySelf: 'start' }} onClick={handleAssist} disabled={!priceOK || assisting}>
          {assisting ? 'AI が考えています…' : 'AI に相場とお願いの文を手伝ってもらう'}
        </button>
        {assist && <MarketPanel market={assist} />}
        <label className="field">
          出品者へのひとこと
          <textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={3} maxLength={500} placeholder="例: 大切に着ますので、¥4,500 でお譲りいただけないでしょうか。" />
        </label>
        {error && <p className="error">{error}</p>}
        <button type="submit" className="btn" style={{ justifySelf: 'end' }} disabled={!priceOK || message.trim() === '' || sending}>
          {sending ? '送っています…' : '値下げをお願いする'}
        </button>
        <p className="fine-print">受け入れられると、あなただけこの値段で買えます。1つの服につき、返事待ちのお願いは1件までです。</p>
      </form>
    </div>
  )
}

// ---------- 出品者 ----------
function SellerOffers({ item, offers, onChanged }: { item: Item; offers: Offer[]; onChanged: () => Promise<void> }) {
  if (offers.length === 0) return <p className="muted">まだ値下げのお願いはありません。</p>
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {offers.map((o) => (o.status === 'pending' ? <PendingOffer key={o.id} item={item} offer={o} onChanged={onChanged} /> : <PastOffer key={o.id} offer={o} />))}
    </div>
  )
}

function PastOffer({ offer }: { offer: Offer }) {
  return (
    <div className="offer-row">
      <span>
        {offer.buyer_name} さん {yen(offer.price)}
      </span>
      <span className={`offer-status offer-${offer.status}`}>{STATUS_LABELS[offer.status]}</span>
    </div>
  )
}

function PendingOffer({ item, offer, onChanged }: { item: Item; offer: Offer; onChanged: () => Promise<void> }) {
  const [reply, setReply] = useState('')
  const [assist, setAssist] = useState<SellerAssist | null>(null)
  const [assisting, setAssisting] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const handleAssist = async () => {
    setAssisting(true)
    setError('')
    try {
      const data = await apiFetch<SellerAssist>(`/offers/${offer.id}/assist`, { method: 'POST' })
      setAssist(data)
      setReply(data.reply)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setAssisting(false)
    }
  }

  const respond = async (accept: boolean) => {
    const ok = window.confirm(
      accept
        ? `${offer.buyer_name} さんのお願い(${yen(offer.price)})を受けますか?\nこの人だけ、この値段で買えるようになります。`
        : `${offer.buyer_name} さんのお願いをお断りしますか?`,
    )
    if (!ok) return
    setBusy(true)
    setError('')
    try {
      await apiFetch<Offer>(`/offers/${offer.id}/${accept ? 'accept' : 'decline'}`, {
        method: 'POST',
        body: JSON.stringify({ reply: reply.trim() }),
      })
      await onChanged()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const discount = Math.round((1 - offer.price / item.price) * 100)

  return (
    <div className="panel">
      <div className="offer-row">
        <strong>
          {offer.buyer_name} さん: {yen(offer.price)}
        </strong>
        <span className="muted">
          今の値段 {yen(item.price)} から {discount}% 引き
        </span>
      </div>
      <p>{offer.message}</p>
      <button type="button" className="btn btn-ai" style={{ justifySelf: 'start' }} onClick={handleAssist} disabled={assisting || busy}>
        {assisting ? 'AI が考えています…' : 'AI に相談する(相場と返事の下書き)'}
      </button>
      {assist && (
        <>
          <MarketPanel market={assist} />
          <p className={assist.recommendation === 'accept' ? 'verdict verdict-just' : 'verdict verdict-small'}>
            AI の目安: {assist.recommendation === 'accept' ? '受けてもよさそうです' : 'お断りがよさそうです'}
          </p>
        </>
      )}
      <label className="field">
        返事(任意)
        <textarea value={reply} onChange={(e) => setReply(e.target.value)} rows={3} maxLength={500} placeholder="例: ご検討ありがとうございます。この値段でお譲りします。" />
      </label>
      {error && <p className="error">{error}</p>}
      <div className="offer-actions">
        <button type="button" className="btn" onClick={() => respond(false)} disabled={busy}>
          お断りする
        </button>
        <button type="button" className="btn btn-primary" onClick={() => respond(true)} disabled={busy || item.status !== 'on_sale'}>
          受ける
        </button>
      </div>
      <p className="fine-print">最後に決めるのはあなたです。AI の目安は参考にしてください。</p>
    </div>
  )
}