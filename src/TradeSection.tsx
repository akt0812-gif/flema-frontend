import { useEffect, useState, type FormEvent } from 'react'
import { apiFetch } from './api'
import { useAuth } from './auth'
import type { Item, Review, Trade } from './types'

const STEPS = ['購入', '発送', '受け取り', '評価'] as const

// 今の様子が、4つの段階のどこまで進んだか(0〜4)
const DONE: Record<Trade['status'], number> = { purchased: 1, shipped: 2, received: 3, completed: 4 }

// 商品の詳細に出す「取引の状況」。購入者と出品者にだけ見える
export default function TradeSection({ item }: { item: Item }) {
  const { user } = useAuth()
  const [trade, setTrade] = useState<Trade | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const party = !!user && item.status === 'sold'

  useEffect(() => {
    if (!party) return
    let cancelled = false
    apiFetch<Trade>(`/items/${item.id}/trade`)
      .then((t) => {
        if (!cancelled) setTrade(t)
      })
      .catch(() => {
        // 購入者でも出品者でもない人には「取引が見つかりません」が返る → 何も出さない
      })
    return () => {
      cancelled = true
    }
  }, [party, item.id])

  if (!party || !trade) return null

  // 発送・受け取り・評価のボタンを押す(返ってきた新しい様子で、画面を書きかえる)
  const post = async (path: string, body?: object) => {
    setBusy(true)
    setError('')
    try {
      setTrade(await apiFetch<Trade>(`/items/${item.id}/trade/${path}`, { method: 'POST', body: JSON.stringify(body ?? {}) }))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const isSeller = trade.role === 'seller'
  const partner = isSeller ? `購入者: ${trade.buyer_name} さん` : `出品者: ${trade.seller_name} さん`
  const done = DONE[trade.status]

  return (
    <section className="section">
      <div className="section-head">
        <h2 className="section-title">取引の状況</h2>
        <span className="muted" style={{ fontSize: '0.85rem' }}>{partner}</span>
      </div>

      <ol className="trade-steps">
        {STEPS.map((label, i) => (
          <li key={label} className={i < done ? 'is-done' : i === done ? 'is-current' : ''}>
            <span className="trade-dot" aria-hidden="true" />
            {label}
          </li>
        ))}
      </ol>

      {trade.status === 'purchased' &&
        (isSeller ? (
          <div className="panel">
            <p>購入されました。服を発送したら「発送しました」を押してください。購入者にお知らせが届きます。</p>
            <button type="button" className="btn btn-primary" style={{ justifySelf: 'start' }} onClick={() => post('ship')} disabled={busy}>
              {busy ? '送っています…' : '発送しました'}
            </button>
          </div>
        ) : (
          <p className="notice">出品者の発送を待っています。発送されると、お知らせが届きます。</p>
        ))}

      {trade.status === 'shipped' &&
        (isSeller ? (
          <p className="notice">購入者の受け取りを待っています。</p>
        ) : (
          <div className="panel">
            <p>発送されました。届いたら中身を確かめて「受け取りました」を押してください。</p>
            <button type="button" className="btn btn-primary" style={{ justifySelf: 'start' }} onClick={() => post('receive')} disabled={busy}>
              {busy ? '送っています…' : '受け取りました'}
            </button>
          </div>
        ))}

      {(trade.status === 'received' || trade.status === 'completed') && (
        <>
          {trade.my_review ? (
            <ReviewCard title="あなたの評価" review={trade.my_review} />
          ) : (
            <ReviewForm partner={isSeller ? trade.buyer_name : trade.seller_name} busy={busy} onSubmit={(rating, comment) => post('review', { rating, comment })} />
          )}
          {trade.their_review && trade.my_review && <ReviewCard title={`${trade.their_review.reviewer_name} さんからの評価`} review={trade.their_review} />}
          {trade.their_review && !trade.my_review && <p className="muted">相手からの評価が届いています。あなたが評価すると見られます。</p>}
          {trade.status === 'completed' && <p className="notice trade-complete">取引が完了しました。ありがとうございました。</p>}
        </>
      )}

      {error && <p className="error">{error}</p>}
    </section>
  )
}

function ReviewForm({ partner, busy, onSubmit }: { partner: string; busy: boolean; onSubmit: (rating: 'good' | 'bad', comment: string) => void }) {
  const [rating, setRating] = useState<'good' | 'bad' | ''>('')
  const [comment, setComment] = useState('')

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    if (rating) onSubmit(rating, comment)
  }

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <p>{partner} さんとの取引はどうでしたか?評価は相手のページに出ます。</p>
      <div className="segmented" role="group" aria-label="評価" style={{ justifySelf: 'start' }}>
        <button type="button" aria-pressed={rating === 'good'} onClick={() => setRating('good')}>
          良かった
        </button>
        <button type="button" aria-pressed={rating === 'bad'} onClick={() => setRating('bad')}>
          残念だった
        </button>
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        maxLength={200}
        placeholder="ひとこと(任意) 例: 丁寧に包んでくださり、ありがとうございました"
      />
      <button type="submit" className="btn btn-primary" style={{ justifySelf: 'start' }} disabled={busy || !rating}>
        {busy ? '送っています…' : '評価する'}
      </button>
    </form>
  )
}

export function ReviewCard({ title, review }: { title: string; review: Review }) {
  return (
    <div className="review-card">
      <div className="review-head">
        <span className={review.rating === 'good' ? 'review-rating is-good' : 'review-rating is-bad'}>
          {review.rating === 'good' ? '良かった' : '残念だった'}
        </span>
        <span className="muted">{title}</span>
      </div>
      {review.comment && <p>{review.comment}</p>}
    </div>
  )
}